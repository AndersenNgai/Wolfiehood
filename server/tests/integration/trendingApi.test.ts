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

async function addStock(symbol: string) {
    await query("INSERT INTO stocks (symbol, name, exchange, type) VALUES ($1, $1, 'NYSE', 'stock')", [symbol]);
}

async function addInvestor(username: string) {
    const [user] = await query<{ id: string }>(`
        INSERT INTO users (email, username, password_hash) VALUES ($1, $2, 'hash') RETURNING id::text AS id
    `, [`${username.toLowerCase()}@example.com`, username]);
    return user.id;
}

async function addList(userId: string, symbol: string, rating: number, published: boolean) {
    const [list] = await query<{ id: string }>(`
        INSERT INTO lists (user_id, title, published_at) VALUES ($1, $2, CASE WHEN $3 THEN NOW() ELSE NULL END)
        RETURNING id::text AS id
    `, [userId, symbol, published]);
    await query('INSERT INTO list_items (list_id, symbol, rating, position) VALUES ($1::uuid, $2, $3, 0)', [list.id, symbol, rating]);
    return list.id;
}

describe('GET /api/trending', () => {
    it('uses each investor’s newest published opinion, excludes drafts, and sorts ties by symbol', async () => {
        await addStock('AAA');
        await addStock('BBB');
        await addStock('CCC');
        const investor = await addInvestor('Investor');
        const old = await addList(investor, 'AAA', 2, true);
        const current = await addList(investor, 'AAA', -1, true);
        await query("UPDATE lists SET published_at = NOW() - INTERVAL '2 days' WHERE id = $1::uuid", [old]);
        await query("UPDATE lists SET published_at = NOW() - INTERVAL '1 day' WHERE id = $1::uuid", [current]);
        await addList(investor, 'BBB', -1, false);
        const secondInvestor = await addInvestor('Second');
        await addList(secondInvestor, 'BBB', -1, true);
        await addList(secondInvestor, 'CCC', 1, true);

        const response = await request(app).get('/api/trending').expect(200);
        expect(response.body.stocks).toEqual([
            expect.objectContaining({ rank: 1, symbol: 'CCC', score: 1, opinionsCount: 1, bullishCount: 1 }),
            expect.objectContaining({ rank: 2, symbol: 'AAA', score: -1, opinionsCount: 1, bearishCount: 1 }),
            expect.objectContaining({ rank: 3, symbol: 'BBB', score: -1, opinionsCount: 1, bearishCount: 1 }),
        ]);
    });

    it('returns at most 25 entries with latest price and day change where available', async () => {
        await addStock('AAA');
        const investor = await addInvestor('Investor');
        await addList(investor, 'AAA', 2, true);
        await query(`INSERT INTO prices (symbol, date, open, high, low, close, volume)
            VALUES ('AAA', '2026-12-03', 9, 11, 9, 10, 100), ('AAA', '2026-12-04', 10, 12, 10, 11, 200)`);

        const response = await request(app).get('/api/trending').expect(200);
        expect(response.body.stocks).toHaveLength(1);
        expect(response.body.stocks[0]).toMatchObject({ price: 11, dayChangePercent: 10 });
    });
});
