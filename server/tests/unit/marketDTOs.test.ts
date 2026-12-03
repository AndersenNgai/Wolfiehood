import { describe, expect, it } from 'vitest';
import { toMarketOverviewDTO, type MarketOverviewData } from '../../src/mappers/marketMapper';

describe('toMarketOverviewDTO', () => {
    it('maps database rows into all MarketOverviewDTO sections', () => {
        const data: MarketOverviewData = {
            latestCloseDate: '2026-06-02',
            sp500: {
                day_change_percent: '1.234',
                member_count: '503',
                up_count: '310',
                down_count: '185',
            },
            dow: {
                day_change_percent: -0.456,
                member_count: 30,
                up_count: '17',
                down_count: '12',
            },
            nasdaq: {
                day_change_percent: '0.126',
                member_count: '100',
                up_count: '61',
                down_count: '35',
            },
            sectors: [
                { name: 'Technology', sp500_count: '80', day_change_percent: '2.345' },
                { name: 'Utilities', sp500_count: 30, day_change_percent: '-0.876' },
            ],
            topGainers: [
                { symbol: 'AAA', price: '125.5', day_change_percent: '8.126' },
            ],
            topLosers: [
                { symbol: 'ZZZ', price: 42.25, day_change_percent: '-7.654' },
            ],
            mostActive: [
                { symbol: 'ACTV', price: '70.125', day_change_percent: '0.555' },
            ],
        };

        expect(toMarketOverviewDTO(data)).toEqual({
            latestCloseDate: '2026-06-02',
            sp500: { dayChangePercent: 1.23, memberCount: 503, upCount: 310, downCount: 185 },
            dow: { dayChangePercent: -0.46, memberCount: 30, upCount: 17, downCount: 12 },
            nasdaq: { dayChangePercent: 0.13, memberCount: 100, upCount: 61, downCount: 35 },
            sectors: [
                { name: 'Technology', sp500Count: 80, dayChangePercent: 2.35 },
                { name: 'Utilities', sp500Count: 30, dayChangePercent: -0.88 },
            ],
            topGainers: [{ symbol: 'AAA', price: 125.5, dayChangePercent: 8.13 }],
            topLosers: [{ symbol: 'ZZZ', price: 42.25, dayChangePercent: -7.65 }],
            mostActive: [{ symbol: 'ACTV', price: 70.125, dayChangePercent: 0.56 }],
        });
    });

    it('preserves a missing daily change as null for a stock without a prior close', () => {
        const data: MarketOverviewData = {
            latestCloseDate: '2026-06-02',
            sp500: { day_change_percent: 0, member_count: 0, up_count: 0, down_count: 0 },
            dow: { day_change_percent: 0, member_count: 0, up_count: 0, down_count: 0 },
            nasdaq: { day_change_percent: 0, member_count: 0, up_count: 0, down_count: 0 },
            sectors: [],
            topGainers: [],
            topLosers: [],
            mostActive: [{ symbol: 'NEW', price: '25.75', day_change_percent: null }],
        };

        expect(toMarketOverviewDTO(data).mostActive).toEqual([
            { symbol: 'NEW', price: 25.75, dayChangePercent: null },
        ]);
    });

    it('rejects non-finite database numeric values', () => {
        const data: MarketOverviewData = {
            latestCloseDate: '2026-06-02',
            sp500: { day_change_percent: 'NaN', member_count: 0, up_count: 0, down_count: 0 },
            dow: { day_change_percent: 0, member_count: 0, up_count: 0, down_count: 0 },
            nasdaq: { day_change_percent: 0, member_count: 0, up_count: 0, down_count: 0 },
            sectors: [],
            topGainers: [],
            topLosers: [],
            mostActive: [],
        };

        expect(() => toMarketOverviewDTO(data)).toThrow('Expected a finite database number');
    });
});
