import type { ResearchStockDTO } from '@wolfiehood/shared';

type SqlNumber = number | string;

export interface ResearchStockRow {
    symbol: string;
    name: string;
    exchange: string;
    sector: string | null;
    is_sp500: boolean;
    is_dow: boolean;
    is_nasdaq: boolean;
    price: SqlNumber | null;
    day_change_percent: SqlNumber | null;
    open_price: SqlNumber | null;
    day_high_price: SqlNumber | null;
    day_low_price: SqlNumber | null;
    volume: SqlNumber | null;
    week52high: SqlNumber | null;
    week52low: SqlNumber | null;
    average_volume: SqlNumber | null;
    market_cap: SqlNumber | null;
    pe_ratio: SqlNumber | null;
    price_date: string | null;
    revenue: SqlNumber | null;
    net_income: SqlNumber | null;
    eps: SqlNumber | null;
    total_assets: SqlNumber | null;
    liabilities: SqlNumber | null;
    equity: SqlNumber | null;
    return_1w: SqlNumber | null;
    return_1m: SqlNumber | null;
    return_3m: SqlNumber | null;
    return_6m: SqlNumber | null;
    return_1y: SqlNumber | null;
    ratings_count: SqlNumber;
    strong_buy_count: SqlNumber;
    buy_count: SqlNumber;
    hold_count: SqlNumber;
    sell_count: SqlNumber;
    strong_sell_count: SqlNumber;
    average_target_price: SqlNumber | null;
}

/** Map a database row to the public stock research response. */
export function toResearchStockDTO(row: ResearchStockRow): ResearchStockDTO {
    return {
        symbol: row.symbol,
        name: row.name,
        exchange: row.exchange,
        sector: row.sector,
        isSP500: row.is_sp500,
        isDow: row.is_dow,
        isNasdaq: row.is_nasdaq,
        price: nullableNumber(row.price),
        dayChangePercent: nullablePercent(row.day_change_percent),
        openPrice: nullableNumber(row.open_price),
        dayHighPrice: nullableNumber(row.day_high_price),
        dayLowPrice: nullableNumber(row.day_low_price),
        volume: nullableNumber(row.volume),
        week52high: nullableNumber(row.week52high),
        week52low: nullableNumber(row.week52low),
        averageVolume: nullableNumber(row.average_volume),
        marketCap: nullableNumber(row.market_cap),
        PERatio: nullableNumber(row.pe_ratio),
        date: row.price_date,
        revenue: nullableNumber(row.revenue),
        netIncome: nullableNumber(row.net_income),
        eps: nullableNumber(row.eps),
        totalAssets: nullableNumber(row.total_assets),
        liabilities: nullableNumber(row.liabilities),
        equity: nullableNumber(row.equity),
        '1W': nullablePercent(row.return_1w),
        '1M': nullablePercent(row.return_1m),
        '3M': nullablePercent(row.return_3m),
        '6M': nullablePercent(row.return_6m),
        '1Y': nullablePercent(row.return_1y),
        ratingsCount: toNumber(row.ratings_count),
        strongBuyCount: toNumber(row.strong_buy_count),
        buyCount: toNumber(row.buy_count),
        holdCount: toNumber(row.hold_count),
        sellCount: toNumber(row.sell_count),
        strongSellCount: toNumber(row.strong_sell_count),
        averageTargetPrice: nullableNumber(row.average_target_price),
    };
}

function nullableNumber(value: SqlNumber | null): number | null {
    return value === null ? null : toNumber(value);
}

function nullablePercent(value: SqlNumber | null): number | null {
    return value === null ? null : Math.round(toNumber(value) * 100) / 100;
}

function toNumber(value: SqlNumber): number {
    const number = Number(value);
    if (!Number.isFinite(number)) {
        throw new Error(`Expected a finite number but got ${String(value)}.`);
    }
    return number;
}