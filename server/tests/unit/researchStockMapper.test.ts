import { describe, expect, it } from 'vitest';
import { toResearchStockDTO, type ResearchStockRow } from '../../src/mappers/researchStockMapper';

const row: ResearchStockRow = {
    symbol: 'AAA',
    name: 'Example Corp',
    exchange: 'NYSE',
    sector: 'Technology',
    is_sp500: true,
    is_dow: false,
    is_nasdaq: false,
    price: '120.0000',
    day_change_percent: '9.0909',
    open_price: '119.5',
    day_high_price: '121',
    day_low_price: '118',
    volume: '1000.25',
    week52high: '150',
    week52low: '80',
    average_volume: '5000.5',
    market_cap: null,
    pe_ratio: null,
    price_date: '2026-06-02',
    revenue: '5000000',
    net_income: '1000000',
    eps: '2.5',
    total_assets: '9000000',
    liabilities: '3000000',
    equity: '6000000',
    return_1w: '1.1',
    return_1m: '2.2',
    return_3m: '3.3',
    return_6m: '4.4',
    return_1y: '5.5',
    ratings_count: '5',
    strong_buy_count: '1',
    buy_count: '1',
    hold_count: '1',
    sell_count: '1',
    strong_sell_count: '1',
    average_target_price: '200.25',
};

describe('toResearchStockDTO', () => {
    it('maps numeric strings and database column names to the API DTO', () => {
        expect(toResearchStockDTO(row)).toEqual({
            symbol: 'AAA',
            name: 'Example Corp',
            exchange: 'NYSE',
            sector: 'Technology',
            isSP500: true,
            isDow: false,
            isNasdaq: false,
            price: 120,
            dayChangePercent: 9.09,
            openPrice: 119.5,
            dayHighPrice: 121,
            dayLowPrice: 118,
            volume: 1000.25,
            week52high: 150,
            week52low: 80,
            averageVolume: 5000.5,
            marketCap: null,
            PERatio: null,
            date: '2026-06-02',
            revenue: 5000000,
            netIncome: 1000000,
            eps: 2.5,
            totalAssets: 9000000,
            liabilities: 3000000,
            equity: 6000000,
            '1W': 1.1,
            '1M': 2.2,
            '3M': 3.3,
            '6M': 4.4,
            '1Y': 5.5,
            ratingsCount: 5,
            strongBuyCount: 1,
            buyCount: 1,
            holdCount: 1,
            sellCount: 1,
            strongSellCount: 1,
            averageTargetPrice: 200.25,
        });
    });

    it('preserves unavailable prices, returns, fundamentals, and target prices as null', () => {
        const missing: ResearchStockRow = {
            ...row,
            sector: null,
            price: null,
            day_change_percent: null,
            open_price: null,
            day_high_price: null,
            day_low_price: null,
            volume: null,
            week52high: null,
            week52low: null,
            average_volume: null,
            price_date: null,
            revenue: null,
            net_income: null,
            eps: null,
            total_assets: null,
            liabilities: null,
            equity: null,
            return_1w: null,
            return_1m: null,
            return_3m: null,
            return_6m: null,
            return_1y: null,
            average_target_price: null,
        };

        const dto = toResearchStockDTO(missing);
        expect(dto.sector).toBeNull();
        expect(dto.price).toBeNull();
        expect(dto['1Y']).toBeNull();
        expect(dto.revenue).toBeNull();
        expect(dto.averageTargetPrice).toBeNull();
        expect(dto.ratingsCount).toBe(5);
    });

    it('rejects non-finite database numbers', () => {
        expect(() => toResearchStockDTO({ ...row, revenue: 'NaN' }))
            .toThrow('Expected a finite number');
    });
});
