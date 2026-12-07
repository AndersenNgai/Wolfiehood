import type { FindStocksDTO, FindStockSummaryDTO } from '@wolfiehood/shared';

type SqlNumber = number | string;

export interface FindStockRow {
    symbol: string;
    name: string;
    sector: string | null;
    price: SqlNumber | null;
    day_change_percent: SqlNumber | null;
    volume: SqlNumber | null;
}

export interface FindStocksData {
    stocks: FindStockRow[];
    stockCount: SqlNumber;
    page: number;
    totalPages: number;
}

export function toFindStocksDTO(data: FindStocksData): FindStocksDTO {
    return {
        stocks: data.stocks.map(toFindStockSummaryDTO),
        stockCount: toNumber(data.stockCount),
        page: data.page,
        totalPages: data.totalPages,
    };
}

export function toFindStockSummaryDTO(row: FindStockRow): FindStockSummaryDTO {
    return {
        symbol: row.symbol,
        name: row.name,
        sector: row.sector,
        price: row.price === null ? null : toNumber(row.price),
        dayChangePercent: row.day_change_percent === null ? null : toNumber(row.day_change_percent),
        volume: row.volume === null ? null : toNumber(row.volume),
    };
}

function toNumber(value: SqlNumber): number {
    const number = Number(value);
    if (!Number.isFinite(number))
        throw new Error(`Expected finite number but got ${String(value)}.`);
    return number;
}