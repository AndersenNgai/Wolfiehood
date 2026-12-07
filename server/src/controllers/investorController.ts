import type { Request, Response } from 'express';
import type { InvestorProfileDTO, InvestorsDTO } from '@wolfiehood/shared';
import { withTransaction } from '../dataHandler';
import {
    toInvestorProfileDTO, toInvestorsDTO,
    type InvestorHoldingRow, type InvestorListRow, type InvestorProfileRow, type InvestorSummaryRow,
} from '../mappers/investorMapper';
import { HttpError } from '../middleware/errorHandlers';

const PAGE_SIZE = 25;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SORTS: Record<string, string> = {
    totalreturnhilo: 'total_return_percent DESC NULLS LAST, LOWER(username) ASC, id ASC',
    totalreturnlohi: 'total_return_percent ASC NULLS LAST, LOWER(username) ASC, id ASC',
    publishedlistshilo: 'published_lists_count DESC, LOWER(username) ASC, id ASC',
    publishedlistslohi: 'published_lists_count ASC, LOWER(username) ASC, id ASC',
    usernameaz: 'LOWER(username) ASC, id ASC',
    usernameza: 'LOWER(username) DESC, id ASC',
};

interface CountRow { total_count: string; }

/** GET /api/investors: find investors or show the return leaderboard. */
export async function findInvestors(req: Request, res: Response<InvestorsDTO>) {
    const username = readOptionalText(req.query.username, 'username');
    const page = readPage(req.query.page);
    const sort = readSort(req.query.sort);
    const offset = (page - 1) * PAGE_SIZE;
    const values: unknown[] = [];
    const filter = username === undefined ? '' : `WHERE u.username ILIKE $1`;
    if (username !== undefined) values.push(`%${username}%`);

    const data = await withTransaction(async (client) => {
        await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
        const [count] = (await client.query<CountRow>(`
            SELECT COUNT(*)::text AS total_count FROM users AS u ${filter}
        `, values)).rows;
        const totalCount = Number(count.total_count);
        const rows = (await client.query<InvestorSummaryRow>(`
            WITH latest_date AS (SELECT MAX(date) AS date FROM prices),
            portfolio_values AS (
                SELECT u.id,
                    CASE WHEN u.share_portfolio THEN
                        ((u.cash + COALESCE(SUM(h.shares * p.close), 0) - 100000) / 100000) * 100
                    END AS total_return_percent
                FROM users AS u
                LEFT JOIN holdings AS h ON h.user_id = u.id
                LEFT JOIN latest_date ON TRUE
                LEFT JOIN LATERAL (
                    SELECT price.close FROM prices AS price
                    WHERE price.symbol = h.symbol AND price.date <= latest_date.date
                    ORDER BY price.date DESC LIMIT 1
                ) AS p ON TRUE
                GROUP BY u.id
            ), investor_rows AS (
                SELECT u.id::text AS id, u.username, u.avatar_updated_at,
                    portfolio_values.total_return_percent,
                    (SELECT COUNT(*) FROM lists AS l WHERE l.user_id = u.id AND l.published_at IS NOT NULL)::text AS published_lists_count
                FROM users AS u
                JOIN portfolio_values ON portfolio_values.id = u.id
                ${filter}
            )
            SELECT * FROM investor_rows
            ORDER BY ${sort}
            LIMIT $${values.length + 1} OFFSET $${values.length + 2}
        `, [...values, PAGE_SIZE, offset])).rows;
        return { investors: rows, totalCount, page, totalPages: Math.ceil(totalCount / PAGE_SIZE) };
    });
    res.status(200).json(toInvestorsDTO(data));
}

/** GET /api/investors/:id */
export async function getInvestorProfile(req: Request, res: Response<InvestorProfileDTO>) {
    const id = parseId(req.params.id);
    const profile = await withTransaction(async (client) => {
        await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
        const [row] = (await client.query<InvestorProfileRow>(`
            WITH latest_date AS (SELECT MAX(date) AS date FROM prices), portfolio_value AS (
                SELECT u.id,
                    CASE WHEN u.share_portfolio THEN
                        ((u.cash + COALESCE(SUM(h.shares * p.close), 0) - 100000) / 100000) * 100
                    END AS total_return_percent
                FROM users AS u
                LEFT JOIN holdings AS h ON h.user_id = u.id
                LEFT JOIN latest_date ON TRUE
                LEFT JOIN LATERAL (
                    SELECT price.close FROM prices AS price
                    WHERE price.symbol = h.symbol AND price.date <= latest_date.date
                    ORDER BY price.date DESC LIMIT 1
                ) AS p ON TRUE
                WHERE u.id = $1::uuid
                GROUP BY u.id
            )
            SELECT u.id::text AS id, u.username, u.avatar_updated_at, u.share_portfolio,
                portfolio_value.total_return_percent
            FROM users AS u JOIN portfolio_value ON portfolio_value.id = u.id
            WHERE u.id = $1::uuid
        `, [id])).rows;
        if (!row) return null;

        let holdings: InvestorHoldingRow[] = [];
        if (row.share_portfolio) {
            holdings = (await client.query<InvestorHoldingRow>(`
                WITH latest_date AS (SELECT MAX(date) AS date FROM prices)
                SELECT h.symbol, h.shares, h.average_cost,
                    latest.close AS price,
                    CASE WHEN prior.close IS NULL OR prior.close = 0 THEN NULL
                        ELSE ((latest.close - prior.close) / prior.close) * 100 END AS day_change_percent,
                    h.shares * latest.close AS value,
                    CASE WHEN h.average_cost = 0 THEN NULL
                        ELSE ((latest.close - h.average_cost) / h.average_cost) * 100 END AS gain_percent
                FROM holdings AS h
                LEFT JOIN latest_date ON TRUE
                LEFT JOIN LATERAL (
                    SELECT price.close, price.date FROM prices AS price
                    WHERE price.symbol = h.symbol AND price.date <= latest_date.date
                    ORDER BY price.date DESC LIMIT 1
                ) AS latest ON TRUE
                LEFT JOIN LATERAL (
                    SELECT price.close FROM prices AS price
                    WHERE price.symbol = h.symbol AND price.date < latest.date
                    ORDER BY price.date DESC LIMIT 1
                ) AS prior ON TRUE
                WHERE h.user_id = $1::uuid
                ORDER BY h.symbol ASC
            `, [id])).rows;
        }
        const lists = (await client.query<InvestorListRow>(`
            SELECT l.id::text AS id, l.title, l.user_id::text AS owner_id,
                u.username AS owner_username, l.description, TRUE AS published,
                ARRAY(SELECT item.symbol FROM list_items AS item WHERE item.list_id = l.id
                    ORDER BY item.position, item.symbol LIMIT 3) AS preview_symbols,
                (SELECT COUNT(*) FROM list_items AS item WHERE item.list_id = l.id)::text AS stocks_count,
                (SELECT COUNT(*) FROM list_likes AS liked WHERE liked.list_id = l.id)::text AS likes_count,
                (SELECT COUNT(*) FROM comments AS comment WHERE comment.list_id = l.id)::text AS comments_count,
                TO_CHAR(l.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS updated_at
            FROM lists AS l JOIN users AS u ON u.id = l.user_id
            WHERE l.user_id = $1::uuid AND l.published_at IS NOT NULL
            ORDER BY l.published_at DESC, l.id ASC
        `, [id])).rows;
        return { row, holdings, lists };
    });
    if (!profile) throw new HttpError(404, 'Investor not found.');
    res.status(200).json(toInvestorProfileDTO(profile.row, profile.holdings, profile.lists));
}

function readOptionalText(value: unknown, name: string): string | undefined {
    if (value === undefined) return undefined;
    if (typeof value !== 'string') throw new HttpError(400, `${name} must be a single text value.`);
    const text = value.trim();
    return text === '' ? undefined : text;
}

function readPage(value: unknown): number {
    if (value === undefined) return 1;
    if (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))
        || Number(value) < 1 || Number(value) > Math.floor(Number.MAX_SAFE_INTEGER / PAGE_SIZE)) {
        throw new HttpError(400, 'page must be a positive integer.');
    }
    return Number(value);
}

function readSort(value: unknown): string {
    if (value === undefined || value === '') return SORTS.totalreturnhilo;
    if (typeof value !== 'string') throw new HttpError(400, 'sort must be a single value.');
    const normalized = value.toLowerCase().replace(/[^a-z]/g, '');
    const sort = SORTS[normalized];
    if (!sort) throw new HttpError(400, 'Unsupported investor sort option.');
    return sort;
}

function parseId(value: unknown): string {
    if (typeof value !== 'string' || !UUID.test(value)) throw new HttpError(404, 'Investor not found.');
    return value;
}