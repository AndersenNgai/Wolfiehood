import { describe, expect, it } from 'vitest';
import { toFindStocksDTO, type FindStocksData } from '../../src/mappers/findStocksMapper';

describe('toFindStocksDTO', () => {
    it('maps database numeric strings to the paginated DTO', () => {
        const data: FindStocksData = {
            stocks: [{
                symbol: 'AAA',
                name: 'Example Inc.',
                sector: 'Technology',
                price: '125.5000',
                day_change_percent: '-1.25',
                volume: '1000000.25',
            }],
            stockCount: '26',
            page: 2,
            totalPages: 2,
        };

        expect(toFindStocksDTO(data)).toEqual({
            stocks: [{
                symbol: 'AAA',
                name: 'Example Inc.',
                sector: 'Technology',
                price: 125.5,
                dayChangePercent: -1.25,
                volume: 1000000.25,
            }],
            stockCount: 26,
            page: 2,
            totalPages: 2,
        });
    });

    it('preserves null sector and price data', () => {
        const data: FindStocksData = {
            stocks: [{
                symbol: 'NEW',
                name: 'New Listing',
                sector: null,
                price: null,
                day_change_percent: null,
                volume: null,
            }],
            stockCount: 1,
            page: 1,
            totalPages: 1,
        };

        expect(toFindStocksDTO(data).stocks[0]).toEqual({
            symbol: 'NEW',
            name: 'New Listing',
            sector: null,
            price: null,
            dayChangePercent: null,
            volume: null,
        });
    });

    it('rejects non-finite database numbers', () => {
        const data: FindStocksData = {
            stocks: [{
                symbol: 'BAD', name: 'Bad number', sector: null,
                price: 'NaN', day_change_percent: null, volume: null,
            }],
            stockCount: 1,
            page: 1,
            totalPages: 1,
        };

        expect(() => toFindStocksDTO(data)).toThrow('Expected finite number but got NaN');
    });
});
