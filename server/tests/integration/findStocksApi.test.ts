import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { useTestDatabase } from '../helpers/database';

const { query } = useTestDatabase();
const app = createApp({ logRequests: false });
const PREVIOUS_DATE = '2026-06-01';
const LATEST_DATE = '2026-06-02';

beforeEach(async () => {
    await query('TRUNCATE stocks CASCADE');
});

async function addStock(
    symbol: string,
    options: { name?: string; sector?: string | null; type?: 'stock' | 'ETF'; sp500?: boolean; dow?: boolean; nasdaq?: boolean } = {}
) {
    await query(
        `INSERT INTO stocks (symbol, name, sector, exchange, type, is_sp500, is_dow, is_nasdaq)
         VALUES ($1, $2, $3, 'NYSE', $4, $5, $6, $7)`,
        [symbol, options.name ?? symbol, options.sector ?? null, options.type ?? 'stock',
            options.sp500 ?? false, options.dow ?? false, options.nasdaq ?? false]
    );
}

async function addPrice(symbol: string, date: string, close: number, volume: number) {
    await query(
        `INSERT INTO prices (symbol, date, open, high, low, close, volume)
         VALUES ($1, $2, $3, $3, $3, $3, $4)`,
        [symbol, date, close, volume]
    );
}

async function addPricedStock(
    symbol: string,
    close: number,
    previousClose: number,
    volume: number,
    options: Parameters<typeof addStock>[1] = {}
) {
    await addStock(symbol, options);
    await addPrice(symbol, PREVIOUS_DATE, previousClose, volume);
    await addPrice(symbol, LATEST_DATE, close, volume);
}

describe('GET /api/stocks', () => {
    it('applies all supplied filters together and returns price and day-change data', async () => {
        await addPricedStock('AAA', 110, 100, 1000, {
            name: 'Alpha Analytics', sector: 'Technology', type: 'stock', sp500: true,
        });
        await addPricedStock('AAB', 110, 100, 1000, {
            name: 'Alpha Analytics ETF', sector: 'Technology', type: 'ETF', sp500: true,
        });
        await addPricedStock('AAC', 110, 100, 1000, {
            name: 'Alpha Analytics Other', sector: 'Technology', type: 'stock',
        });
        await addPricedStock('ZZZ', 110, 100, 1000, {
            name: 'Alpha Analytics Outside Price', sector: 'Technology', type: 'stock', sp500: true,
        });

        const response = await request(app)
            .get('/api/stocks')
            .query({ search: 'alpha', index: 'S&P 500', sector: 'Technology', type: 'stock', minPrice: 100, maxPrice: 120 })
            .expect(200);

        expect(response.body).toEqual({
            stocks: [{
                symbol: 'AAA', name: 'Alpha Analytics', sector: 'Technology',
                price: 110, dayChangePercent: 10, volume: 1000,
            }, {
                symbol: 'ZZZ', name: 'Alpha Analytics Outside Price', sector: 'Technology',
                price: 110, dayChangePercent: 10, volume: 1000,
            }],
            stockCount: 2,
            page: 1,
            totalPages: 1,
        });
    });

    it('sorts by price in either direction and keeps stocks without a price last', async () => {
        await addPricedStock('LOW', 10, 10, 10);
        await addPricedStock('HIGH', 30, 10, 30);
        await addStock('MISSING');

        const descending = await request(app).get('/api/stocks').query({ sort: 'price-hi-lo' }).expect(200);
        expect(descending.body.stocks.map((stock: { symbol: string }) => stock.symbol))
            .toEqual(['HIGH', 'LOW', 'MISSING']);
        expect(descending.body.stocks[2].price).toBeNull();

        const ascending = await request(app).get('/api/stocks').query({ sort: 'price-lo-hi' }).expect(200);
        expect(ascending.body.stocks.map((stock: { symbol: string }) => stock.symbol))
            .toEqual(['LOW', 'HIGH', 'MISSING']);
    });

    it('sorts by name, daily change, and volume using the selected direction', async () => {
        await addPricedStock('AAA', 110, 100, 300, { name: 'Zulu' });
        await addPricedStock('BBB', 120, 100, 100, { name: 'Alpha' });
        await addPricedStock('CCC', 105, 100, 200, { name: 'Mike' });

        const nameAscending = await request(app).get('/api/stocks').query({ sort: 'name-az' }).expect(200);
        expect(nameAscending.body.stocks.map((stock: { symbol: string }) => stock.symbol))
            .toEqual(['BBB', 'CCC', 'AAA']);

        const changeDescending = await request(app).get('/api/stocks')
            .query({ sort: 'day-change-hi-lo' }).expect(200);
        expect(changeDescending.body.stocks.map((stock: { symbol: string }) => stock.symbol))
            .toEqual(['BBB', 'AAA', 'CCC']);

        const volumeAscending = await request(app).get('/api/stocks')
            .query({ sort: 'volume-lo-hi' }).expect(200);
        expect(volumeAscending.body.stocks.map((stock: { symbol: string }) => stock.symbol))
            .toEqual(['BBB', 'CCC', 'AAA']);
    });

    it('filters by index, type, and case-insensitive sector and searches symbol or name', async () => {
        await addPricedStock('NASDAQ1', 20, 19, 10, {
            name: 'Acme Holdings', sector: 'Financials', type: 'stock', nasdaq: true,
        });
        await addPricedStock('NYSE1', 20, 19, 10, {
            name: 'Acme ETF', sector: 'Financials', type: 'ETF', sp500: true,
        });

        const nameSearch = await request(app).get('/api/stocks')
            .query({ search: 'acme', index: 'NASDAQ', sector: 'financials', type: 'stock' }).expect(200);
        expect(nameSearch.body.stocks.map((stock: { symbol: string }) => stock.symbol)).toEqual(['NASDAQ1']);

        const symbolSearch = await request(app).get('/api/stocks').query({ search: 'NYSE1' }).expect(200);
        expect(symbolSearch.body.stocks.map((stock: { symbol: string }) => stock.symbol)).toEqual(['NYSE1']);
    });

    it('pages results and reports the filtered total and page count', async () => {
        for (let index = 1; index <= 27; index++) await addStock(`PAGE${String(index).padStart(2, '0')}`);

        const firstPage = await request(app).get('/api/stocks').query({ page: 1 }).expect(200);
        expect(firstPage.body.stocks).toHaveLength(25);
        expect(firstPage.body.stockCount).toBe(27);
        expect(firstPage.body.totalPages).toBe(2);

        const secondPage = await request(app).get('/api/stocks').query({ page: 2 }).expect(200);
        expect(secondPage.body.stocks.map((stock: { symbol: string }) => stock.symbol))
            .toEqual(['PAGE26', 'PAGE27']);
    });

    it('returns an empty page when there are no matches and rejects invalid query values', async () => {
        const empty = await request(app).get('/api/stocks').query({ search: 'not found' }).expect(200);
        expect(empty.body).toEqual({ stocks: [], stockCount: 0, page: 1, totalPages: 0 });

        await request(app).get('/api/stocks').query({ index: 'Russell 2000' }).expect(400);
        await request(app).get('/api/stocks').query({ type: 'bond' }).expect(400);
        await request(app).get('/api/stocks').query({ minPrice: 20, maxPrice: 10 }).expect(400);
        await request(app).get('/api/stocks').query({ page: 0 }).expect(400);
        await request(app).get('/api/stocks').query({ sort: 'random' }).expect(400);
    });
});
