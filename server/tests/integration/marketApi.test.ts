import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { useTestDatabase } from '../helpers/database';

const { query } = useTestDatabase();
const app = createApp({ logRequests: false });

const PREVIOUS_CLOSE_DATE = '2026-06-01';
const LATEST_CLOSE_DATE = '2026-06-02';

interface StockFlags {
    isSp500?: boolean;
    isDow?: boolean;
    isNasdaq?: boolean;
    sector?: string | null;
}

beforeEach(async () => {
    await query('TRUNCATE stocks CASCADE');
});

async function addStock(symbol: string, flags: StockFlags = {}) {
    await query(
        `INSERT INTO stocks (symbol, name, sector, exchange, type, is_sp500, is_dow, is_nasdaq)
         VALUES ($1, $1, $2, 'NYSE', 'stock', $3, $4, $5)`,
        [symbol, flags.sector ?? null, flags.isSp500 ?? false, flags.isDow ?? false, flags.isNasdaq ?? false]
    );
}

async function addPrice(symbol: string, date: string, close: number, volume = 100) {
    await query(
        `INSERT INTO prices (symbol, date, open, high, low, close, volume)
         VALUES ($1, $2, $3, $3, $3, $3, $4)`,
        [symbol, date, close, volume]
    );
}

async function addStockWithChange(
    symbol: string,
    changePercent: number,
    { flags, volume = 100 }: { flags?: StockFlags; volume?: number } = {}
) {
    await addStock(symbol, flags);
    await addPrice(symbol, PREVIOUS_CLOSE_DATE, 100, volume);
    await addPrice(symbol, LATEST_CLOSE_DATE, 100 + changePercent, volume);
}

describe('GET /api/market', () => {
    it('reports the latest close, equal-weighted index returns, member movements, and sector averages', async () => {
        await addStockWithChange('SP_UP_10', 10, {
            flags: { isSp500: true, isDow: true, isNasdaq: true, sector: 'Technology' },
        });
        await addStockWithChange('SP_UP_5', 5, {
            flags: { isSp500: true, isDow: true, isNasdaq: true, sector: 'Technology' },
        });
        await addStockWithChange('SP_DOWN_10', -10, {
            flags: { isSp500: true, isDow: true, sector: 'Utilities' },
        });
        await addStockWithChange('SP_FLAT', 0, {
            flags: { isSp500: true, isDow: true, sector: 'Utilities' },
        });
        await addStock('SP_NO_LATEST_CLOSE', { isSp500: true });
        await addPrice('SP_NO_LATEST_CLOSE', PREVIOUS_CLOSE_DATE, 100);
        await addStockWithChange('NASDAQ_UP_20', 20, { flags: { isNasdaq: true } });
        await addStockWithChange('NASDAQ_DOWN_20', -20, { flags: { isNasdaq: true } });

        const response = await request(app).get('/api/market').expect(200);

        expect(response.body.latestCloseDate).toBe(LATEST_CLOSE_DATE);
        expect(response.body.sp500).toEqual({
            dayChangePercent: 1.25,
            memberCount: 4,
            upCount: 2,
            downCount: 1,
        });
        expect(response.body.dow).toEqual({
            dayChangePercent: 1.25,
            memberCount: 4,
            upCount: 2,
            downCount: 1,
        });
        expect(response.body.nasdaq).toEqual({
            dayChangePercent: 3.75,
            memberCount: 4,
            upCount: 3,
            downCount: 1,
        });
        expect(response.body.sectors).toEqual([
            { name: 'Technology', sp500Count: 2, dayChangePercent: 7.5 },
            { name: 'Utilities', sp500Count: 2, dayChangePercent: -5 },
        ]);
    });

    it('limits the top gainers and losers to the five strongest S&P 500 movers', async () => {
        for (let index = 0; index < 6; index++) {
            await addStockWithChange(`UP_${index + 1}`, 10 - index, { flags: { isSp500: true } });
            await addStockWithChange(`DOWN_${index + 1}`, -10 + index, { flags: { isSp500: true } });
        }
        await addStockWithChange('NON_SP500_OUTLIER', 50, { flags: { isNasdaq: true }, volume: 100000 });

        const response = await request(app).get('/api/market').expect(200);

        expect(response.body.topGainers.map((stock: { symbol: string }) => stock.symbol))
            .toEqual(['UP_1', 'UP_2', 'UP_3', 'UP_4', 'UP_5']);
        expect(response.body.topGainers.map((stock: { dayChangePercent: number }) => stock.dayChangePercent))
            .toEqual([10, 9, 8, 7, 6]);
        expect(response.body.topLosers.map((stock: { symbol: string }) => stock.symbol))
            .toEqual(['DOWN_1', 'DOWN_2', 'DOWN_3', 'DOWN_4', 'DOWN_5']);
        expect(response.body.topLosers.map((stock: { dayChangePercent: number }) => stock.dayChangePercent))
            .toEqual([-10, -9, -8, -7, -6]);
        expect(response.body.topGainers).toHaveLength(5);
        expect(response.body.topLosers).toHaveLength(5);
        expect(response.body.topGainers.some((stock: { symbol: string }) => stock.symbol === 'NON_SP500_OUTLIER'))
            .toBe(false);
        expect(response.body.topLosers.some((stock: { symbol: string }) => stock.symbol === 'NON_SP500_OUTLIER'))
            .toBe(false);
    });

    it('ranks the five most active stocks from latest-day prices, even without a prior close', async () => {
        for (let index = 1; index <= 6; index++) {
            await addStock(`ACTIVE_${index}`);
            await addPrice(`ACTIVE_${index}`, PREVIOUS_CLOSE_DATE, 100, index * 100);
            await addPrice(`ACTIVE_${index}`, LATEST_CLOSE_DATE, 100 + index, index * 100);
        }
        await addStock('NEW_LISTING');
        await addPrice('NEW_LISTING', LATEST_CLOSE_DATE, 25, 1000);

        const response = await request(app).get('/api/market').expect(200);

        expect(response.body.mostActive.map((stock: { symbol: string }) => stock.symbol)).toEqual([
            'NEW_LISTING', 'ACTIVE_6', 'ACTIVE_5', 'ACTIVE_4', 'ACTIVE_3',
        ]);
        expect(response.body.mostActive[0]).toMatchObject({
            symbol: 'NEW_LISTING', price: 25, dayChangePercent: null,
        });
    });

    it('returns a setup error when there are no closing prices or no prior close date', async () => {
        const noPrices = await request(app).get('/api/market').expect(503);
        expect(noPrices.body.error).toContain('No closing-price data');

        await addStock('ONE_DAY_ONLY');
        await addPrice('ONE_DAY_ONLY', LATEST_CLOSE_DATE, 100);

        const oneDate = await request(app).get('/api/market').expect(503);
        expect(oneDate.body.error).toContain('previous closing date');
    });
});
