// "Database data to MarketOverviewDto"

import type {
    MarketIndexSummaryDTO,
    MarketOverviewDTO,
    MarketSectorSummaryDTO,
    MarketStockSummaryDTO,
} from '@wolfiehood/shared';

type SqlNumber = number | string;

export interface MarketIndexRow {
    day_change_percent: SqlNumber;
    member_count: SqlNumber;
    up_count: SqlNumber;
    down_count: SqlNumber;
}

export interface MarketSectorRow {
    name: string;
    sp500_count: SqlNumber;
    day_change_percent: SqlNumber;
}

export interface MarketStockRow {
    symbol: string;
    price: SqlNumber;
    day_change_percent: SqlNumber | null;
}

export interface MarketOverviewData {
    latestCloseDate: string | null;
    sp500: MarketIndexRow;
    dow: MarketIndexRow;
    nasdaq: MarketIndexRow;
    sectors: MarketSectorRow[];
    topGainers: MarketStockRow[];
    topLosers: MarketStockRow[];
    mostActive: MarketStockRow[];
}

/** Convert PostgreSQL numeric/count values into the JSON DTO's JavaScript numbers. */
export function toMarketOverviewDTO(data: MarketOverviewData): MarketOverviewDTO {
    return {
        latestCloseDate: data.latestCloseDate,
        sp500: toIndexSummary(data.sp500),
        dow: toIndexSummary(data.dow),
        nasdaq: toIndexSummary(data.nasdaq),
        sectors: data.sectors.map(toSectorSummary),
        topGainers: data.topGainers.map(toStockSummary),
        topLosers: data.topLosers.map(toStockSummary),
        mostActive: data.mostActive.map(toStockSummary),
    };
}

function toIndexSummary(row: MarketIndexRow): MarketIndexSummaryDTO {
    return {
        dayChangePercent: toPercent(row.day_change_percent),
        memberCount: toNumber(row.member_count),
        upCount: toNumber(row.up_count),
        downCount: toNumber(row.down_count),
    };
}

function toSectorSummary(row: MarketSectorRow): MarketSectorSummaryDTO {
    return {
        name: row.name,
        sp500Count: toNumber(row.sp500_count),
        dayChangePercent: toPercent(row.day_change_percent),
    };
}

function toStockSummary(row: MarketStockRow): MarketStockSummaryDTO {
    return {
        symbol: row.symbol,
        price: toNumber(row.price),
        dayChangePercent: row.day_change_percent === null ? null : toPercent(row.day_change_percent),
    };
}

function toPercent(value: SqlNumber): number {
    return Math.round(toNumber(value) * 100) / 100;
}

function toNumber(value: SqlNumber): number {
    const number = Number(value);
    if (!Number.isFinite(number)) {
        throw new Error(`Expected a finite database number; received ${String(value)}.`);
    }
    return number;
}