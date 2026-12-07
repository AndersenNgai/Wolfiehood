import { describe, expect, it } from 'vitest';
import { toTradeTransactionDTO, toTradesDTO, type TradeTransactionRow } from '../../src/mappers/tradesMapper';

describe('toTradeTransactionDTO', () => {
    it('maps a database trade row into the TradeTransactionDTO', () => {
        const row: TradeTransactionRow = {
            id: 'b3849ad0-0000-4000-8000-123456789abc',
            trade_date: '2026-06-02',
            action: 'BUY',
            symbol: 'AAA',
            shares: '3',
            price: '25.5000',
            total: '76.5000',
        };

        expect(toTradeTransactionDTO(row)).toEqual({
            id: 'b3849ad0-0000-4000-8000-123456789abc',
            date: '2026-06-02',
            action: 'BUY',
            symbol: 'AAA',
            shares: 3,
            price: 25.5,
            total: 76.5,
        });
    });

    it('keeps nullable price fields null for legacy trade rows', () => {
        const row: TradeTransactionRow = {
            id: 'b3849ad0-0000-4000-8000-123456789abc',
            trade_date: '2026-06-02',
            action: 'SELL',
            symbol: 'AAA',
            shares: 1,
            price: null,
            total: null,
        };

        expect(toTradeTransactionDTO(row)).toMatchObject({ price: null, total: null, shares: 1 });
    });

    it('rejects non-finite numeric database values', () => {
        const row: TradeTransactionRow = {
            id: 'b3849ad0-0000-4000-8000-123456789abc',
            trade_date: '2026-06-02',
            action: 'BUY',
            symbol: 'AAA',
            shares: 'NaN',
            price: 1,
            total: 1,
        };

        expect(() => toTradeTransactionDTO(row)).toThrow('Expected a finite database number');
    });

    it('maps a page of history and its count metadata into TradesDTO', () => {
        const row: TradeTransactionRow = {
            id: 'b3849ad0-0000-4000-8000-123456789abc',
            trade_date: '2026-06-02',
            action: 'SELL',
            symbol: 'AAA',
            shares: '2',
            price: '25.5',
            total: '51',
        };

        expect(toTradesDTO({ trades: [row], totalCount: '26', page: 2, totalPages: 2 })).toEqual({
            trades: [{
                id: row.id, date: '2026-06-02', action: 'SELL', symbol: 'AAA',
                shares: 2, price: 25.5, total: 51,
            }],
            totalCount: 26,
            page: 2,
            totalPages: 2,
        });
    });
});
