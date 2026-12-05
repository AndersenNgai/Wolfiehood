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
        email: 'trader@example.com', username: 'Trader', password: 'password-123',
    }).expect(201);
    await agent.post('/api/auth/login').send({
        email: 'trader@example.com', password: 'password-123',
    }).expect(200);
    return agent;
}

async function addStock(symbol = 'AAA', close: number | null = 25.5) {
    await query(
        `INSERT INTO stocks (symbol, name, exchange, type)
         VALUES ($1, $1, 'NYSE', 'stock')`, [symbol]
    );
    if (close !== null) {
        await query(
            `INSERT INTO prices (symbol, date, open, high, low, close, volume) VALUES
                ($1, '2026-06-01', 20, 20, 20, 20, 900),
                ($1, '2026-06-02', $2, $2, $2, $2, 1000)`, [symbol, close]
        );
    }
}

describe('POST /api/trades', () => {
    it('executes a BUY at the server verified latest close and updates cash, holdings, and trades atomically', async () => {
        const agent = await createLoggedInAgent();
        await addStock('AAA', 25.5);

        const response = await agent.post('/api/trades').send({
            symbol: 'aaa', action: 'BUY', shares: 3,
        }).expect(201);

        expect(response.body).toMatchObject({
            action: 'BUY', symbol: 'AAA', shares: 3, price: 25.5, total: 76.5,
        });
        expect(response.body.id).toMatch(/^[0-9a-f-]{36}$/i);

        const [user] = await query<{ cash: string }>(
            `SELECT cash::text AS cash FROM users WHERE email = 'trader@example.com'`
        );
        const [holding] = await query<{ shares: string; average_cost: string }>(
            `SELECT shares::text AS shares, average_cost::text AS average_cost FROM holdings WHERE symbol = 'AAA'`
        );
        const [trade] = await query<{ type: string; shares: string; price: string; trade_date: string }>(
            `SELECT type, shares::text AS shares, price::text AS price,
                    executed_at::date::text AS trade_date
             FROM trades WHERE symbol = 'AAA'`
        );
        expect(Number(user.cash)).toBe(99923.5);
        expect(Number(holding.shares)).toBe(3);
        expect(Number(holding.average_cost)).toBe(25.5);
        expect(trade).toEqual({ type: 'BUY', shares: '3.0000', price: '25.5000', trade_date: response.body.date });
    });

    it('updates remaining shares on a partial sale and removes a holding when fully sold', async () => {
        const agent = await createLoggedInAgent();
        await addStock();
        await agent.post('/api/trades').send({ symbol: 'AAA', action: 'BUY', shares: 5 }).expect(201);

        const partialSale = await agent.post('/api/trades')
            .send({ symbol: 'AAA', action: 'SELL', shares: 2 }).expect(201);
        expect(partialSale.body).toMatchObject({ action: 'SELL', shares: 2, price: 25.5, total: 51 });
        const [remaining] = await query<{ shares: string }>(
            `SELECT shares::text AS shares FROM holdings WHERE symbol = 'AAA'`
        );
        expect(Number(remaining.shares)).toBe(3);

        await agent.post('/api/trades').send({ symbol: 'AAA', action: 'SELL', shares: 3 }).expect(201);
        const remainingRows = await query('SELECT 1 FROM holdings WHERE symbol = $1', ['AAA']);
        expect(remainingRows).toHaveLength(0);

        const [user] = await query<{ cash: string }>(
            `SELECT cash::text AS cash FROM users WHERE email = 'trader@example.com'`
        );
        expect(Number(user.cash)).toBe(100000);
        const tradeCount = await query<{ count: string }>(
            `SELECT COUNT(*)::text AS count FROM trades WHERE symbol = 'AAA'`
        );
        expect(tradeCount[0].count).toBe('3');
    });

    it('rejects unauthenticated requests and invalid trade bodies', async () => {
        await request(app).post('/api/trades')
            .send({ symbol: 'AAA', action: 'BUY', shares: 1 }).expect(401);

        const agent = await createLoggedInAgent();
        await addStock();
        await agent.post('/api/trades').send({ symbol: 'AAA', action: 'HOLD', shares: 1 }).expect(400);
        await agent.post('/api/trades').send({ symbol: 'AAA', action: 'BUY', shares: 0 }).expect(400);
        await agent.post('/api/trades').send({ symbol: 'AAA', action: 'BUY', shares: 1.5 }).expect(400);
        await agent.post('/api/trades').send({ symbol: '', action: 'BUY', shares: 1 }).expect(400);
    });

    it('leaves the account unchanged when cash or shares are insufficient', async () => {
        const agent = await createLoggedInAgent();
        await addStock('AAA', 25.5);
        await query(`UPDATE users SET cash = 10 WHERE email = 'trader@example.com'`);

        await agent.post('/api/trades').send({ symbol: 'AAA', action: 'BUY', shares: 1 }).expect(400);
        await query(`UPDATE users SET cash = 100000 WHERE email = 'trader@example.com'`);
        await agent.post('/api/trades').send({ symbol: 'AAA', action: 'SELL', shares: 1 }).expect(400);

        const [counts] = await query<{ holdings: string; trades: string }>(`
            SELECT
                (SELECT COUNT(*)::text FROM holdings WHERE symbol = 'AAA') AS holdings,
                (SELECT COUNT(*)::text FROM trades WHERE symbol = 'AAA') AS trades
        `);
        expect(counts).toEqual({ holdings: '0', trades: '0' });
    });

    it('returns 404 for an unknown stock and 400 when the stock has no closing price', async () => {
        const agent = await createLoggedInAgent();
        await agent.post('/api/trades').send({ symbol: 'MISSING', action: 'BUY', shares: 1 }).expect(404);

        await addStock('NO_PRICE', null);
        const response = await agent.post('/api/trades')
            .send({ symbol: 'NO_PRICE', action: 'BUY', shares: 1 }).expect(400);
        expect(response.body.error).toContain('closing price');
    });
});

describe('GET /api/trades', () => {
    it('returns only the logged-in user’s trades in newest-first pages', async () => {
        const agent = await createLoggedInAgent();
        await addStock();
        const [user] = await query<{ id: string }>(
            `SELECT id FROM users WHERE email = 'trader@example.com'`
        );

        for (let index = 1; index <= 27; index++) {
            const date = new Date(Date.UTC(2026, 0, index)).toISOString().slice(0, 10);
            await query(`
                INSERT INTO trades (user_id, symbol, type, shares, price, executed_at)
                VALUES ($1, 'AAA', 'BUY', $2, 10, $3::date)
            `, [user.id, index, date]);
        }

        await request(app).post('/api/auth/register').send({
            email: 'another@example.com', username: 'Another', password: 'password-123',
        }).expect(201);
        const [anotherUser] = await query<{ id: string }>(
            `SELECT id FROM users WHERE email = 'another@example.com'`
        );
        await query(`
            INSERT INTO trades (user_id, symbol, type, shares, price, executed_at)
            VALUES ($1, 'AAA', 'SELL', 99, 10, '2026-02-01'::date)
        `, [anotherUser.id]);

        const firstPage = await agent.get('/api/trades').expect(200);
        expect(firstPage.body.totalCount).toBe(27);
        expect(firstPage.body.page).toBe(1);
        expect(firstPage.body.totalPages).toBe(2);
        expect(firstPage.body.trades).toHaveLength(25);
        expect(firstPage.body.trades[0]).toMatchObject({
            date: '2026-01-27', action: 'BUY', symbol: 'AAA', shares: 27, price: 10, total: 270,
        });

        const secondPage = await agent.get('/api/trades?page=2').expect(200);
        expect(secondPage.body.trades.map((trade: { shares: number }) => trade.shares)).toEqual([2, 1]);
    });

    it('requires login and rejects an invalid page number', async () => {
        await request(app).get('/api/trades').expect(401);
        const agent = await createLoggedInAgent();
        await agent.get('/api/trades?page=0').expect(400);
        await agent.get('/api/trades?page=1.5').expect(400);
    });
});
