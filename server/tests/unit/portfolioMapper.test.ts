import { describe, expect, it } from 'vitest';
import { toPortfolioDTO, type PortfolioData } from '../../src/mappers/portfolioMapper';

describe('toPortfolioDTO', () => {
    it('maps and sorts as supplied holdings while calculating equity and total return', () => {
        const data: PortfolioData = {
            asOfDate: '2026-06-02',
            cash: '99900.0000',
            holdings: [
                {
                    symbol: 'AAA', shares: '5.0000', average_cost: '20.0000', price: '30.0000',
                    day_change_percent: '20', value: '150', gain_percent: '50',
                },
                {
                    symbol: 'BBB', shares: '2', average_cost: '30', price: '20',
                    day_change_percent: '-9.090909', value: '40', gain_percent: '-33.333333',
                },
            ],
        };

        expect(toPortfolioDTO(data)).toEqual({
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

    it('keeps an unpriced holding value and gains null and returns a cash-only portfolio', () => {
        const data: PortfolioData = {
            asOfDate: null,
            cash: 100000,
            holdings: [{
                symbol: 'NO_PRICE', shares: 3, average_cost: 10,
                price: null, day_change_percent: null, value: null, gain_percent: null,
            }],
        };

        expect(toPortfolioDTO(data)).toEqual({
            asOfDate: null,
            equity: 100000,
            totalReturnPercent: 0,
            cash: 100000,
            holdingsValue: 0,
            holdings: [{
                symbol: 'NO_PRICE', shares: 3, avgCost: 10,
                price: null, dayChangePercent: null, value: null, gainPercent: null,
            }],
        });
    });

    it('rejects a non-finite database numeric value', () => {
        const data: PortfolioData = {
            asOfDate: null,
            cash: 'NaN',
            holdings: [],
        };
        expect(() => toPortfolioDTO(data)).toThrow('Expected a finite database number');
    });
});
