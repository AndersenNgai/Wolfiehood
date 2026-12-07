import type { Request, Response } from 'express';
import type { FindStocksDTO } from '@wolfiehood/shared';
import { withTransaction } from '../dataHandler';
import { toFindStocksDTO, type FindStockRow } from '../mappers/findStocksMapper';
import { HttpError } from '../middleware/errorHandlers';

const PAGE_SIZE = 25;

type SortKey = 'symbol' | 'name' | 'price' | 'dayChange' | 'volume';
type SortDirection = 'ASC' | 'DESC';

interface Filters {
    search?: string;
    indexColumn?: 'is_sp500' | 'is_dow' | 'is_nasdaq';
    sector?: string;
    type?: 'stock' | 'ETF';
    minPrice?: number;
    maxPrice?: number;
}

interface CountRow {
    stock_count: string | number;
}

/** GET /api/stocks */
export async function findStocks(req: Request, res: Response<FindStocksDTO>) {
    const filters = readFilters(req);
    const page = readPage(req.query.page);
    const { key: sortKey, direction } = readSort(req.query.sort);
    const offset = (page - 1) * PAGE_SIZE;

    const result = await withTransaction(async (client) => {
        // In case prices get imported during the transaction
        await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');

        const values: unknown[] = [];
        const where = buildWhere(filters, values);
        const countResult = await client.query<CountRow>(`
            ${STOCK_DATA_CTE}
            SELECT COUNT(*) AS stock_count
            FROM stock_data
            ${where}
        `, values);
        const stockCount = Number(countResult.rows[0]?.stock_count ?? 0);
        const totalPages = Math.ceil(stockCount / PAGE_SIZE);

        const sortExpressions: Record<SortKey, string> = {
            symbol: 'symbol',
            name: 'name',
            price: 'price',
            dayChange: 'day_change_percent',
            volume: 'volume',
        };
        const rowsValues = [...values, PAGE_SIZE, offset];
        const rowsResult = await client.query<FindStockRow>(`
            ${STOCK_DATA_CTE}
            SELECT symbol, name, sector, price, day_change_percent, volume
            FROM stock_data
            ${where}
            ORDER BY (price IS NULL) ASC,
                     ${sortExpressions[sortKey]} ${direction} NULLS LAST,
                     symbol ASC
            LIMIT $${values.length + 1} OFFSET $${values.length + 2}
        `, rowsValues);

        return { stocks: rowsResult.rows, stockCount, page, totalPages };
    });

    res.status(200).json(toFindStocksDTO(result));
}

const STOCK_DATA_CTE = `
    WITH close_dates AS (
        SELECT
            MAX(date) AS latest_date,
            (SELECT MAX(date) FROM prices WHERE date < (SELECT MAX(date) FROM prices)) AS previous_date
        FROM prices
    ), stock_data AS (
        SELECT
            s.symbol,
            s.name,
            s.sector,
            s.type,
            s.is_sp500,
            s.is_dow,
            s.is_nasdaq,
            current_price.close AS price,
            CASE
                WHEN previous_price.close IS NULL OR previous_price.close = 0 OR current_price.close IS NULL THEN NULL
                ELSE ((current_price.close - previous_price.close) / previous_price.close) * 100
            END AS day_change_percent,
            current_price.volume AS volume
        FROM stocks AS s
        CROSS JOIN close_dates AS dates
        LEFT JOIN prices AS current_price
            ON current_price.symbol = s.symbol AND current_price.date = dates.latest_date
        LEFT JOIN prices AS previous_price
            ON previous_price.symbol = s.symbol AND previous_price.date = dates.previous_date
    )
`;

function buildWhere(filters: Filters, values: unknown[]): string {
    const conditions: string[] = [];
    const bind = (value: unknown) => {
        values.push(value);
        return `$${values.length}`;
    };

    if (filters.search !== undefined) {
        const parameter = bind(`%${filters.search}%`);
        conditions.push(`(symbol ILIKE ${parameter} OR name ILIKE ${parameter})`);
    }
    if (filters.indexColumn) conditions.push(`${filters.indexColumn} = TRUE`);
    if (filters.sector !== undefined) conditions.push(`sector ILIKE ${bind(filters.sector)}`);
    if (filters.type !== undefined) conditions.push(`type = ${bind(filters.type)}`);
    if (filters.minPrice !== undefined) conditions.push(`price >= ${bind(filters.minPrice)}::numeric`);
    if (filters.maxPrice !== undefined) conditions.push(`price <= ${bind(filters.maxPrice)}::numeric`);

    return conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
}

function readFilters(req: Request): Filters {
    const search = optionalText(req.query.search, 'search');
    const sector = optionalText(req.query.sector, 'sector');
    const rawIndex = optionalText(req.query.index, 'index');
    const rawType = optionalText(req.query.type, 'type');
    const minPrice = optionalNumber(req.query.minPrice, 'minPrice');
    const maxPrice = optionalNumber(req.query.maxPrice, 'maxPrice');

    let indexColumn: Filters['indexColumn'];
    if (rawIndex !== undefined) {
        const normalized = rawIndex.toLowerCase().replace(/[^a-z0-9]/g, '');
        const indexColumns: Record<string, NonNullable<Filters['indexColumn']>> = {
            sp500: 'is_sp500',
            dow: 'is_dow',
            dow30: 'is_dow',
            nasdaq: 'is_nasdaq',
        };
        indexColumn = indexColumns[normalized];
        if (!indexColumn) throw new HttpError(400, 'Index must be S&P 500, Dow 30, or NASDAQ.');
    }

    let type: Filters['type'];
    if (rawType !== undefined) {
        const normalized = rawType.toLowerCase();
        if (normalized === 'stock') type = 'stock';
        else if (normalized === 'etf') type = 'ETF';
        else throw new HttpError(400, 'Type must be stock or ETF.');
    }

    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
        throw new HttpError(400, 'minPrice must not be greater than maxPrice.');
    }

    return { search, indexColumn, sector, type, minPrice, maxPrice };
}

function readPage(value: unknown): number {
    const text = optionalText(value, 'page');
    if (text === undefined) return 1;
    if (!/^\d+$/.test(text) || Number(text) < 1 || !Number.isSafeInteger(Number(text))
        || Number(text) > Math.floor(Number.MAX_SAFE_INTEGER / PAGE_SIZE)) {
        throw new HttpError(400, 'Page must be a positive integer.');
    }
    return Number(text);
}

function readSort(value: unknown): { key: SortKey; direction: SortDirection } {
    const text = optionalText(value, 'sort');
    if (text === undefined) return { key: 'symbol', direction: 'ASC' };

    const normalized = text.toLowerCase().replace(/[^a-z]/g, '');
    const sorts: Record<string, { key: SortKey; direction: SortDirection }> = {
        symbolaz: { key: 'symbol', direction: 'ASC' },
        symbolza: { key: 'symbol', direction: 'DESC' },
        symbolasc: { key: 'symbol', direction: 'ASC' },
        symboldesc: { key: 'symbol', direction: 'DESC' },
        nameaz: { key: 'name', direction: 'ASC' },
        nameza: { key: 'name', direction: 'DESC' },
        nameasc: { key: 'name', direction: 'ASC' },
        namedesc: { key: 'name', direction: 'DESC' },
        pricehilo: { key: 'price', direction: 'DESC' },
        pricelohi: { key: 'price', direction: 'ASC' },
        pricehighlow: { key: 'price', direction: 'DESC' },
        pricelowhigh: { key: 'price', direction: 'ASC' },
        priceasc: { key: 'price', direction: 'ASC' },
        pricedesc: { key: 'price', direction: 'DESC' },
        daychangehilo: { key: 'dayChange', direction: 'DESC' },
        daychangelohi: { key: 'dayChange', direction: 'ASC' },
        daychangehighlow: { key: 'dayChange', direction: 'DESC' },
        daychangelowhigh: { key: 'dayChange', direction: 'ASC' },
        daychangeasc: { key: 'dayChange', direction: 'ASC' },
        daychangedesc: { key: 'dayChange', direction: 'DESC' },
        volumehilo: { key: 'volume', direction: 'DESC' },
        volumelohi: { key: 'volume', direction: 'ASC' },
        volumehighlow: { key: 'volume', direction: 'DESC' },
        volumelowhigh: { key: 'volume', direction: 'ASC' },
        volumeasc: { key: 'volume', direction: 'ASC' },
        volumedesc: { key: 'volume', direction: 'DESC' },
    };
    const sort = sorts[normalized];
    if (!sort) {
        throw new HttpError(400, 'Sort must have field (symbol, name, price, day change, volume) and be ascending or descending.');
    }
    return sort;
}

function optionalText(value: unknown, name: string): string | undefined {
    if (value === undefined) return undefined;
    if (typeof value !== 'string') throw new HttpError(400, `${name} must be a single string value.`);
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
}

function optionalNumber(value: unknown, name: string): number | undefined {
    const text = optionalText(value, name);
    if (text === undefined) return undefined;
    const number = Number(text);
    if (!Number.isFinite(number) || number < 0) {
        throw new HttpError(400, `${name} must be a non-negative number.`);
    }
    return number;
}