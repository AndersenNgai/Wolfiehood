import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { useTestDatabase } from '../helpers/database';

const { query } = useTestDatabase();
const app = createApp({ logRequests: false });
const SYMBOL = 'AAA';

beforeEach(async () => {
    await query('TRUNCATE stocks CASCADE');
});

async function addStock(symbol: string, type: 'stock' | 'ETF' = 'stock') {
    await query(
        `INSERT INTO stocks (symbol, name, sector, exchange, type, is_sp500, is_dow, is_nasdaq)
         VALUES ($1, 'Example Corp', 'Technology', 'NYSE', $2, true, false, true)`,
        [symbol, type]
    );
}

async function addPrice(date: string, open: number, high: number, low: number, close: number, volume: number) {
    await query(
        `INSERT INTO prices (symbol, date, open, high, low, close, volume)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [SYMBOL, date, open, high, low, close, volume]
    );
}

describe('GET /api/stocks/:symbol', () => {
    it('returns latest prices, historical stats and returns, annual fundamentals, and published-list ratings', async () => {
        await addStock(SYMBOL);
        const priceDates = [
            ['2025-06-02', 100], // 1 year baseline
            ['2025-12-02', 105], // 6 month baseline
            ['2026-03-02', 110], // 3 month baseline
            ['2026-05-02', 115], // 1 month baseline
            ['2026-05-26', 118], // 1 week baseline
            ['2026-06-01', 110], // previous close
            ['2026-06-02', 120], // latest close
        ] as const;
        for (const [date, close] of priceDates) {
            await addPrice(date, close - 1, close + 2, close - 2, close, 1000 + close);
        }

        await query(
            `INSERT INTO fundamentals (symbol, revenue, net_income, eps, assets, liabilities, equity)
             VALUES ($1, 5000000, 1000000, 2.5, 9000000, 3000000, 6000000)`,
            [SYMBOL]
        );

        const [user] = await query<{ id: string }>(
            `INSERT INTO users (email, username, password_hash)
             VALUES ('research@example.com', 'Researcher', 'hash') RETURNING id`
        );
        const [publishedA] = await query<{ id: string }>(
            `INSERT INTO lists (user_id, title, published_at) VALUES ($1, 'Published A', NOW()) RETURNING id`,
            [user.id]
        );
        const [publishedB] = await query<{ id: string }>(
            `INSERT INTO lists (user_id, title, published_at) VALUES ($1, 'Published B', NOW()) RETURNING id`,
            [user.id]
        );
        const [draft] = await query<{ id: string }>(
            `INSERT INTO lists (user_id, title) VALUES ($1, 'Draft') RETURNING id`, [user.id]
        );
        await query(
            `INSERT INTO list_items (list_id, symbol, rating, target_price, position) VALUES
                ($1, $4, 2, 200, 0), ($2, $4, 1, 100, 0), ($3, $4, -2, NULL, 0)`,
            [publishedA.id, publishedB.id, draft.id, SYMBOL]
        );

        const response = await request(app).get(`/api/stocks/${SYMBOL}`).expect(200);
        expect(response.body).toMatchObject({
            symbol: SYMBOL,
            name: 'Example Corp',
            exchange: 'NYSE',
            sector: 'Technology',
            isSP500: true,
            isDow: false,
            isNasdaq: true,
            price: 120,
            dayChangePercent: 9.09,
            openPrice: 119,
            dayHighPrice: 122,
            dayLowPrice: 118,
            volume: 1120,
            week52high: 122,
            week52low: 103,
            averageVolume: 1113,
            marketCap: null,
            PERatio: null,
            date: '2026-06-02',
            revenue: 5000000,
            netIncome: 1000000,
            eps: 2.5,
            totalAssets: 9000000,
            liabilities: 3000000,
            equity: 6000000,
            '1W': 1.69,
            '1M': 4.35,
            '3M': 9.09,
            '6M': 14.29,
            '1Y': 20,
            ratingsCount: 2,
            strongBuyCount: 1,
            buyCount: 1,
            holdCount: 0,
            sellCount: 0,
            strongSellCount: 0,
            averageTargetPrice: 150,
        });
    });

    it('returns nullable returns when there is too little price history and no fundamentals', async () => {
        await addStock('ETF1', 'ETF');
        await query(
            `INSERT INTO prices (symbol, date, open, high, low, close, volume)
             VALUES ('ETF1', '2026-06-02', 9, 11, 8, 10, 500)`
        );
        const response = await request(app).get('/api/stocks/etf1').expect(200);

        expect(response.body).toMatchObject({
            symbol: 'ETF1',
            price: 10,
            dayChangePercent: null,
            openPrice: 9,
            week52high: 11,
            averageVolume: 500,
            date: '2026-06-02',
            revenue: null,
            '1W': null,
            '1Y': null,
            ratingsCount: 0,
            averageTargetPrice: null,
        });
    });

    it('returns 404 for a symbol that is not in the imported universe', async () => {
        await request(app).get('/api/stocks/UNKNOWN').expect(404);
    });
});
