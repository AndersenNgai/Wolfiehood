import type { TrendingStockItemDTO, TrendingStocksDTO } from '@wolfiehood/shared';

type SqlNumber = number | string;

export interface TrendingStockRow {
    symbol: string;
    score: SqlNumber;
    opinions_count: SqlNumber;
    bullish_count: SqlNumber;
    bearish_count: SqlNumber;
    price: SqlNumber | null;
    day_change_percent: SqlNumber | null;
}

export function toTrendingStocksDTO(rows: TrendingStockRow[]): TrendingStocksDTO {
    return { stocks: rows.map((row, index) => toTrendingStockDTO(row, index + 1)) };
}

export function toTrendingStockDTO(row: TrendingStockRow, rank: number): TrendingStockItemDTO {
    return {
        rank,
        symbol: row.symbol,
        score: toNumber(row.score),
        opinionsCount: toNumber(row.opinions_count),
        bullishCount: toNumber(row.bullish_count),
        bearishCount: toNumber(row.bearish_count),
        price: nullableNumber(row.price),
        dayChangePercent: nullableNumber(row.day_change_percent),
    };
}

function nullableNumber(value: SqlNumber | null): number | null {
    return value === null ? null : toNumber(value);
}

function toNumber(value: SqlNumber): number {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new Error(`Expected a finite database number; received ${String(value)}.`);
    return number;
}