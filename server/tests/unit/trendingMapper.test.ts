import { describe, expect, it } from 'vitest';
import { toTrendingStocksDTO, toTrendingStockDTO, type TrendingStockRow } from '../../src/mappers/trendingMapper';

describe('trendingMapper', () => {
    it('maps ranked values and nullable price data', () => {
        const rows: TrendingStockRow[] = [
            { symbol: 'AAA', score: '4', opinions_count: '3', bullish_count: '2', bearish_count: 1, price: '12.5', day_change_percent: '2.25' },
            { symbol: 'BBB', score: -1, opinions_count: 1, bullish_count: 0, bearish_count: 1, price: null, day_change_percent: null },
        ];
        expect(toTrendingStocksDTO(rows)).toEqual({ stocks: [
            { rank: 1, symbol: 'AAA', score: 4, opinionsCount: 3, bullishCount: 2, bearishCount: 1, price: 12.5, dayChangePercent: 2.25 },
            { rank: 2, symbol: 'BBB', score: -1, opinionsCount: 1, bullishCount: 0, bearishCount: 1, price: null, dayChangePercent: null },
        ] });
    });

    it('rejects invalid database numbers', () => {
        expect(() => toTrendingStockDTO({
            symbol: 'AAA', score: 'NaN', opinions_count: 1, bullish_count: 1, bearish_count: 0,
            price: null, day_change_percent: null,
        }, 1)).toThrow('Expected a finite database number');
    });
});
