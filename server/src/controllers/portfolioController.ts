import type { Request, Response } from 'express';
import { DEFAULT_CASH, type PortfolioDTO } from '@wolfiehood/shared';
import { withTransaction } from '../dataHandler';
import { toPortfolioDTO, type PortfolioHoldingRow } from '../mappers/portfolioMapper';
import { currentUserId } from '../middleware/checkLogin';
import { HttpError } from '../middleware/errorHandlers';

interface CashRow {
    cash: string;
}

interface CloseDateRow {
    as_of_date: string | null;
}

// GET /api/portfolio.
// This does NOT return trades. For that, do GET /api/trades
export async function getPortfolio(req: Request, res: Response<PortfolioDTO>) {
    const userId = currentUserId(req);

    const portfolio = await withTransaction(async (client) => {
        await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');

        const [account] = (await client.query<CashRow>(
            'SELECT cash::text AS cash FROM users WHERE id = $1', [userId]
        )).rows;
        if (!account) throw new HttpError(401, 'Your login has expired. Please log in again.');

        const [dateRow] = (await client.query<CloseDateRow>(
            'SELECT MAX(date)::text AS as_of_date FROM prices'
        )).rows;

        const holdings = (await client.query<PortfolioHoldingRow>(`
            WITH latest_market AS (
                SELECT MAX(date) AS latest_date FROM prices
            )
            SELECT
                holding.symbol,
                holding.shares,
                holding.average_cost,
                latest.close AS price,
                CASE
                    WHEN latest.previous_close IS NULL OR latest.previous_close = 0 THEN NULL
                    ELSE ((latest.close - latest.previous_close) / latest.previous_close) * 100
                END AS day_change_percent,
                holding.shares * latest.close AS value,
                CASE
                    WHEN latest.close IS NULL OR holding.average_cost = 0 THEN NULL
                    ELSE ((latest.close - holding.average_cost) / holding.average_cost) * 100
                END AS gain_percent
            FROM holdings AS holding
            CROSS JOIN latest_market AS market
            LEFT JOIN LATERAL (
                SELECT
                    current_price.close,
                    (
                        SELECT previous_price.close
                        FROM prices AS previous_price
                        WHERE previous_price.symbol = current_price.symbol
                            AND previous_price.date < current_price.date
                        ORDER BY previous_price.date DESC
                        LIMIT 1
                    ) AS previous_close
                FROM prices AS current_price
                WHERE current_price.symbol = holding.symbol
                    AND current_price.date <= market.latest_date
                ORDER BY current_price.date DESC
                LIMIT 1
            ) AS latest ON TRUE
            WHERE holding.user_id = $1
            ORDER BY holding.symbol ASC
        `, [userId])).rows;

        return { asOfDate: dateRow.as_of_date, cash: account.cash, holdings };
    });

    res.status(200).json(toPortfolioDTO(portfolio));
}

// POST /api/portfolio/reset
export async function resetPortfolio(req: Request, res: Response<PortfolioDTO>) {
    const userId = currentUserId(req);

    const portfolio = await withTransaction(async (client) => {
        const [account] = (await client.query<{ id: string }>(
            'SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId])).rows;
        if (!account) throw new HttpError(401, 'Your login has expired. Please log in again.');

        await client.query('UPDATE users SET cash = $1 WHERE id = $2', [DEFAULT_CASH, userId]);
        await client.query('DELETE FROM holdings WHERE user_id = $1', [userId]);
        await client.query('DELETE FROM trades WHERE user_id = $1', [userId]);

        const [dateRow] = (await client.query<CloseDateRow>(
            'SELECT MAX(date)::text AS as_of_date FROM prices')).rows;

        return { asOfDate: dateRow.as_of_date, cash: DEFAULT_CASH, holdings: [] };
    });
    res.status(200).json(toPortfolioDTO(portfolio));
}