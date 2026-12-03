import type { Request, Response } from 'express';
import type { MarketOverviewDTO } from '@wolfiehood/shared';
import { withTransaction } from '../dataHandler';
import { toMarketOverviewDTO, type MarketIndexRow, type MarketOverviewData, type MarketSectorRow, type MarketStockRow } from '../mappers/marketMapper';
import { HttpError } from '../middleware/errorHandlers';

const DAILY_CHANGES_CTE = `
    WITH daily_changes AS (
        SELECT
            s.symbol,
            s.sector,
            s.is_sp500,
            s.is_dow,
            s.is_nasdaq,
            current_price.close AS price,
            current_price.volume AS volume,
            CASE
                WHEN previous_price.close IS NULL OR previous_price.close = 0 THEN NULL
                ELSE ((current_price.close - previous_price.close) / previous_price.close) * 100
            END AS day_change_percent
        FROM prices AS current_price
        JOIN stocks AS s ON s.symbol = current_price.symbol
        LEFT JOIN prices AS previous_price
            ON previous_price.symbol = current_price.symbol
            AND previous_price.date = $2::date
        WHERE current_price.date = $1::date
    )
`;

interface CloseDatesRow {
    latest_close_date: string | null;
    previous_close_date: string | null;
}

interface IndexSummaryResult {
    sp500_change: string | number;
    sp500_members: string | number;
    sp500_up: string | number;
    sp500_down: string | number;
    dow_change: string | number;
    dow_members: string | number;
    dow_up: string | number;
    dow_down: string | number;
    nasdaq_change: string | number;
    nasdaq_members: string | number;
    nasdaq_up: string | number;
    nasdaq_down: string | number;
}

// GET /api/marketoverview 
export async function getMarketOverview(_req: Request, res: Response<MarketOverviewDTO>) {
    const overview = await withTransaction(async (client): Promise<MarketOverviewData> => {
        // Keep the date lookup and all summary queries on the same database snapshot.
        await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');

        const datesResult = await client.query<CloseDatesRow>(`
            SELECT
                MAX(date)::text AS latest_close_date,
                (SELECT MAX(date)::text FROM prices WHERE date < (SELECT MAX(date) FROM prices))
                    AS previous_close_date
            FROM prices
        `);
        const dates = datesResult.rows[0];
        if (!dates?.latest_close_date) {
            throw new HttpError(503, 'No closing-price data is available yet.');
        }
        if (!dates.previous_close_date) {
            throw new HttpError(503, 'A previous closing date is needed to calculate daily changes.');
        }

        const queryDates = [dates.latest_close_date, dates.previous_close_date];

        // The database has no index weights, so these index returns are the
        // equal-weighted average return of their available constituent prices.
        const indexResult = await client.query<IndexSummaryResult>(`
            ${DAILY_CHANGES_CTE}
            SELECT
                -- Member counts include only constituents with a calculable return.
                COALESCE(AVG(d.day_change_percent) FILTER (WHERE s.is_sp500), 0) AS sp500_change,
                COUNT(*) FILTER (WHERE s.is_sp500 AND d.day_change_percent IS NOT NULL) AS sp500_members,
                COUNT(*) FILTER (WHERE s.is_sp500 AND d.day_change_percent > 0) AS sp500_up,
                COUNT(*) FILTER (WHERE s.is_sp500 AND d.day_change_percent < 0) AS sp500_down,
                COALESCE(AVG(d.day_change_percent) FILTER (WHERE s.is_dow), 0) AS dow_change,
                COUNT(*) FILTER (WHERE s.is_dow AND d.day_change_percent IS NOT NULL) AS dow_members,
                COUNT(*) FILTER (WHERE s.is_dow AND d.day_change_percent > 0) AS dow_up,
                COUNT(*) FILTER (WHERE s.is_dow AND d.day_change_percent < 0) AS dow_down,
                COALESCE(AVG(d.day_change_percent) FILTER (WHERE s.is_nasdaq), 0) AS nasdaq_change,
                COUNT(*) FILTER (WHERE s.is_nasdaq AND d.day_change_percent IS NOT NULL) AS nasdaq_members,
                COUNT(*) FILTER (WHERE s.is_nasdaq AND d.day_change_percent > 0) AS nasdaq_up,
                COUNT(*) FILTER (WHERE s.is_nasdaq AND d.day_change_percent < 0) AS nasdaq_down
            FROM stocks AS s
            LEFT JOIN daily_changes AS d ON d.symbol = s.symbol
        `, queryDates);
        const index = indexResult.rows[0];

        const sectorsResult = await client.query<MarketSectorRow>(`
            ${DAILY_CHANGES_CTE}
            SELECT
                s.sector AS name,
                COUNT(*) AS sp500_count,
                COALESCE(AVG(d.day_change_percent), 0) AS day_change_percent
            FROM stocks AS s
            LEFT JOIN daily_changes AS d ON d.symbol = s.symbol
            WHERE s.is_sp500 AND s.sector IS NOT NULL
            GROUP BY s.sector
            ORDER BY s.sector
        `, queryDates);

        const topGainersResult = await client.query<MarketStockRow>(`
            ${DAILY_CHANGES_CTE}
            SELECT symbol, price, day_change_percent
            FROM daily_changes
            WHERE is_sp500 AND day_change_percent > 0
            ORDER BY day_change_percent DESC, symbol ASC
            LIMIT 5
        `, queryDates);

        const topLosersResult = await client.query<MarketStockRow>(`
            ${DAILY_CHANGES_CTE}
            SELECT symbol, price, day_change_percent
            FROM daily_changes
            WHERE is_sp500 AND day_change_percent < 0
            ORDER BY day_change_percent ASC, symbol ASC
            LIMIT 5
        `, queryDates);

        const mostActiveResult = await client.query<MarketStockRow>(`
            ${DAILY_CHANGES_CTE}
            SELECT symbol, price, day_change_percent
            FROM daily_changes
            WHERE price IS NOT NULL AND volume IS NOT NULL
            ORDER BY volume DESC, symbol ASC
            LIMIT 5
        `, queryDates);

        const toIndexRow = (
            change: string | number,
            members: string | number,
            up: string | number,
            down: string | number
        ): MarketIndexRow => ({
            day_change_percent: change,
            member_count: members,
            up_count: up,
            down_count: down,
        });

        return {
            latestCloseDate: dates.latest_close_date,
            sp500: toIndexRow(index.sp500_change, index.sp500_members, index.sp500_up, index.sp500_down),
            dow: toIndexRow(index.dow_change, index.dow_members, index.dow_up, index.dow_down),
            nasdaq: toIndexRow(index.nasdaq_change, index.nasdaq_members, index.nasdaq_up, index.nasdaq_down),
            sectors: sectorsResult.rows,
            topGainers: topGainersResult.rows,
            topLosers: topLosersResult.rows,
            mostActive: mostActiveResult.rows,
        };
    });

    res.status(200).json(toMarketOverviewDTO(overview));
}