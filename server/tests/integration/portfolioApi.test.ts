import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { useTestDatabase } from '../helpers/database';

const { query } = useTestDatabase();
const app = createApp({ logRequests: false });

beforeEach(async () => {
    await query('TRUNCATE stocks CASCADE');
    await query('TRUNCATE users CASCADE');
});

async function createLoggedInAgent() {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
        email: 'portfolio@example.com', username: 'Portfolio User', password: 'password-123',
    }).expect(201);
    await agent.post('/api/auth/login').send({
        email: 'portfolio@example.com', password: 'password-123',
    }).expect(200);
    return agent;
}

async function addStock(symbol: string) {
    await query(
        `INSERT INTO stocks (symbol, name, exchange, type) VALUES ($1, $1, 'NYSE', 'stock')`,
        [symbol]
    );
}

async function addPrice(symbol: string, date: string, close: number) {
    await query(
        `INSERT INTO prices (symbol, date, open, high, low, close, volume)
         VALUES ($1, $2, $3, $3, $3, $3, 1000)`,
        [symbol, date, close]
    );
}

describe('GET /api/portfolio', () => {
    it('returns latest-close equity, return, and symbol-sorted holding values', async () => {
        const agent = await createLoggedInAgent();
        await addStock('BBB');
        await addStock('AAA');
        await addPrice('AAA', '2026-06-01', 25);
        await addPrice('AAA', '2026-06-02', 30);
        await addPrice('BBB', '2026-06-01', 22);
        await addPrice('BBB', '2026-06-02', 20);

        const [user] = await query<{ id: string }>(
            `SELECT id FROM users WHERE email = 'portfolio@example.com'`
        );
        await query('UPDATE users SET cash = 99900 WHERE id = $1', [user.id]);
        await query(`INSERT INTO holdings (user_id, symbol, shares, average_cost) VALUES
            ($1, 'BBB', 2, 30), ($1, 'AAA', 5, 20)`, [user.id]);

        const response = await agent.get('/api/portfolio').expect(200);
        expect(response.body).toEqual({
            asOfDate: '2026-06-02',
            equity: 100090,
            totalReturnPercent: 0.09,
            cash: 99900,
            holdingsValue: 190,
            holdings: [
                {
                    symbol: 'AAA', shares: 5, avgCost: 20, price: 30,
                    dayChangePercent: 20, value: 150, gainPercent: 50,
                },
                {
                    symbol: 'BBB', shares: 2, avgCost: 30, price: 20,
                    dayChangePercent: -9.09, value: 40, gainPercent: -33.33,
                },
            ],
        });
    });

    it('returns the cash-only portfolio when there are no holdings or market prices', async () => {
        const agent = await createLoggedInAgent();
        const response = await agent.get('/api/portfolio').expect(200);
        expect(response.body).toEqual({
            asOfDate: null,
            equity: 100000,
            totalReturnPercent: 0,
            cash: 100000,
            holdingsValue: 0,
            holdings: [],
        });
    });

    it('requires login', async () => {
        await request(app).get('/api/portfolio').expect(401);
    });
});
