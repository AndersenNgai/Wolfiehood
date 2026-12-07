import type { Request, Response } from 'express';
import type { TrendingStocksDTO } from '@wolfiehood/shared';
import { query } from '../dataHandler';
import { toTrendingStocksDTO, type TrendingStockRow } from '../mappers/trendingMapper';

// GET /api/trending
// Note: Each user's current opinion is from their newest published list.
export async function getTrendingStocks(_req: Request, res: Response<TrendingStocksDTO>) {
    const rows = await query<TrendingStockRow>(`
        WITH current_opinions AS (
            SELECT DISTINCT ON (published_list.user_id, item.symbol)
                published_list.user_id, item.symbol, item.rating
            FROM lists AS published_list
            JOIN list_items AS item ON item.list_id = published_list.id
            WHERE published_list.published_at IS NOT NULL
            ORDER BY published_list.user_id, item.symbol, published_list.published_at DESC, published_list.id DESC
        ), scores AS (
            SELECT symbol,
                SUM(rating)::integer AS score,
                COUNT(*)::integer AS opinions_count,
                COUNT(*) FILTER (WHERE rating > 0)::integer AS bullish_count,
                COUNT(*) FILTER (WHERE rating < 0)::integer AS bearish_count
            FROM current_opinions
            GROUP BY symbol
        ), close_dates AS (
            SELECT
                MAX(date) AS latest_date,
                (SELECT MAX(date) FROM prices WHERE date < (SELECT MAX(date) FROM prices)) AS previous_date
            FROM prices
        )
        SELECT scores.symbol, scores.score, scores.opinions_count,
            scores.bullish_count, scores.bearish_count,
            current_price.close AS price,
            CASE WHEN previous_price.close IS NULL OR previous_price.close = 0 THEN NULL
                ELSE ((current_price.close - previous_price.close) / previous_price.close) * 100
            END AS day_change_percent
        FROM scores
        CROSS JOIN close_dates
        LEFT JOIN prices AS current_price
            ON current_price.symbol = scores.symbol AND current_price.date = close_dates.latest_date
        LEFT JOIN prices AS previous_price
            ON previous_price.symbol = scores.symbol AND previous_price.date = close_dates.previous_date
        ORDER BY scores.score DESC, scores.symbol ASC
        LIMIT 25
    `);
    res.status(200).json(toTrendingStocksDTO(rows));
}