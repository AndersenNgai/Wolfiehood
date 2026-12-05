import type { TradeTransactionDTO, TradesDTO } from '@wolfiehood/shared';

type SqlNumber = number | string;

export interface TradeTransactionRow {
    id: string;
    trade_date: string;
    action: 'BUY' | 'SELL';
    symbol: string;
    shares: SqlNumber;
    price: SqlNumber | null;
    total: SqlNumber | null;
}

export interface TradesData {
    trades: TradeTransactionRow[];
    totalCount: SqlNumber;
    page: number;
    totalPages: number;
}

export function toTradesDTO(data: TradesData): TradesDTO {
    return {
        trades: data.trades.map(toTradeTransactionDTO),
        totalCount: toNumber(data.totalCount),
        page: data.page,
        totalPages: data.totalPages,
    };
}

export function toTradeTransactionDTO(row: TradeTransactionRow): TradeTransactionDTO {
    return {
        id: row.id,
        date: row.trade_date,
        action: row.action,
        symbol: row.symbol,
        shares: toNumber(row.shares),
        price: nullableNumber(row.price),
        total: nullableNumber(row.total),
    };
}

function nullableNumber(value: SqlNumber | null): number | null {
    return value === null ? null : toNumber(value);
}

function toNumber(value: SqlNumber): number {
    const number = Number(value);
    if (!Number.isFinite(number)) {
        throw new Error(`Expected a finite database number; received ${String(value)}.`);
    }
    return number;
}