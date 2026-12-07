import { DEFAULT_CASH, type HoldingDTO, type PortfolioDTO } from '@wolfiehood/shared';

type SqlNumber = number | string;

export interface PortfolioHoldingRow {
    symbol: string;
    shares: SqlNumber;
    average_cost: SqlNumber;
    price: SqlNumber | null;
    day_change_percent: SqlNumber | null;
    value: SqlNumber | null;
    gain_percent: SqlNumber | null;
}

export interface PortfolioData {
    asOfDate: string | null;
    cash: SqlNumber;
    holdings: PortfolioHoldingRow[];
}

export function toPortfolioDTO(data: PortfolioData): PortfolioDTO {
    const cash = toNumber(data.cash);
    const holdings = data.holdings.map(toHoldingDTO);
    const holdingsValue = holdings.reduce((total, holding) => total + (holding.value ?? 0), 0);
    const equity = cash + holdingsValue;

    return {
        asOfDate: data.asOfDate,
        equity,
        totalReturnPercent: roundPercent(((equity - DEFAULT_CASH) / DEFAULT_CASH) * 100),
        cash,
        holdingsValue,
        holdings,
    };
}

function toHoldingDTO(row: PortfolioHoldingRow): HoldingDTO {
    return {
        symbol: row.symbol,
        shares: toNumber(row.shares),
        avgCost: toNumber(row.average_cost),
        price: nullableNumber(row.price),
        dayChangePercent: nullablePercent(row.day_change_percent),
        value: nullableNumber(row.value),
        gainPercent: nullablePercent(row.gain_percent),
    };
}

function nullableNumber(value: SqlNumber | null): number | null {
    return value === null ? null : toNumber(value);
}

function nullablePercent(value: SqlNumber | null): number | null {
    return value === null ? null : roundPercent(toNumber(value));
}

function roundPercent(value: number): number {
    return Math.round(value * 100) / 100;
}

function toNumber(value: SqlNumber): number {
    const number = Number(value);
    if (!Number.isFinite(number)) {
        throw new Error(`Expected a finite database number; received ${String(value)}.`);
    }
    return number;
}