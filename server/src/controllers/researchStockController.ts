import type { Request, Response } from 'express';
import type { ResearchStockDTO } from '@wolfiehood/shared';
import { query } from '../dataHandler';
import { toResearchStockDTO, type ResearchStockRow } from '../mappers/researchStockMapper';
import { HttpError } from '../middleware/errorHandlers';

interface SymbolParams {
    symbol: string;
}

/** GET /api/stocks/:symbol */
export async function getResearchStock(
    req: Request<SymbolParams>,
    res: Response<ResearchStockDTO>
) {
    const symbol = req.params.symbol.trim().toUpperCase();
    if (!symbol) throw new HttpError(400, 'A stock symbol is required.');

    const rows = await query<ResearchStockRow>(`
        WITH selected_stock AS (
            SELECT symbol, name, exchange, sector, is_sp500, is_dow, is_nasdaq
            FROM stocks
            WHERE symbol = $1
        ), latest_price AS (
            SELECT
                current_price.*,
                previous.close AS previous_close
            FROM prices AS current_price
            LEFT JOIN LATERAL (
                SELECT close
                FROM prices
                WHERE symbol = current_price.symbol AND date < current_price.date
                ORDER BY date DESC
                LIMIT 1
            ) AS previous ON TRUE
            WHERE current_price.symbol = $1
            ORDER BY current_price.date DESC
            LIMIT 1
        ), price_stats AS (
            SELECT
                MAX(history.high) AS week52high,
                MIN(history.low) AS week52low,
                AVG(history.volume) AS average_volume
            FROM latest_price AS latest
            JOIN prices AS history
                ON history.symbol = latest.symbol
                AND history.date <= latest.date
                AND history.date >= latest.date - INTERVAL '52 weeks'
        ), return_bases AS (
            SELECT
                latest.symbol,
                latest.date AS latest_date,
                latest.close AS latest_close,
                week.close AS close_1w,
                month.close AS close_1m,
                quarter.close AS close_3m,
                half_year.close AS close_6m,
                year.close AS close_1y
            FROM (SELECT 1) AS one_row
            LEFT JOIN latest_price AS latest ON TRUE
            LEFT JOIN LATERAL (
                SELECT close FROM prices WHERE symbol = latest.symbol AND date <= latest.date - INTERVAL '1 week'
                ORDER BY date DESC LIMIT 1
            ) AS week ON TRUE
            LEFT JOIN LATERAL (
                SELECT close FROM prices WHERE symbol = latest.symbol AND date <= latest.date - INTERVAL '1 month'
                ORDER BY date DESC LIMIT 1
            ) AS month ON TRUE
            LEFT JOIN LATERAL (
                SELECT close FROM prices WHERE symbol = latest.symbol AND date <= latest.date - INTERVAL '3 months'
                ORDER BY date DESC LIMIT 1
            ) AS quarter ON TRUE
            LEFT JOIN LATERAL (
                SELECT close FROM prices WHERE symbol = latest.symbol AND date <= latest.date - INTERVAL '6 months'
                ORDER BY date DESC LIMIT 1
            ) AS half_year ON TRUE
            LEFT JOIN LATERAL (
                SELECT close FROM prices WHERE symbol = latest.symbol AND date <= latest.date - INTERVAL '1 year'
                ORDER BY date DESC LIMIT 1
            ) AS year ON TRUE
        ), list_ratings AS (
            SELECT
                COUNT(item.symbol) AS ratings_count,
                COUNT(*) FILTER (WHERE item.rating = 2) AS strong_buy_count,
                COUNT(*) FILTER (WHERE item.rating = 1) AS buy_count,
                COUNT(*) FILTER (WHERE item.rating = 0) AS hold_count,
                COUNT(*) FILTER (WHERE item.rating = -1) AS sell_count,
                COUNT(*) FILTER (WHERE item.rating = -2) AS strong_sell_count,
                AVG(item.target_price) AS average_target_price
            FROM list_items AS item
            JOIN lists AS recommendation_list ON recommendation_list.id = item.list_id
            WHERE item.symbol = $1 AND recommendation_list.published_at IS NOT NULL
        )
        SELECT
            stock.symbol,
            stock.name,
            stock.exchange,
            stock.sector,
            stock.is_sp500,
            stock.is_dow,
            stock.is_nasdaq,
            latest.close AS price,
            CASE
                WHEN latest.previous_close IS NULL OR latest.previous_close = 0 THEN NULL
                ELSE ((latest.close - latest.previous_close) / latest.previous_close) * 100
            END AS day_change_percent,
            latest.open AS open_price,
            latest.high AS day_high_price,
            latest.low AS day_low_price,
            latest.volume,
            stats.week52high,
            stats.week52low,
            stats.average_volume,
            NULL::numeric AS market_cap,
            NULL::numeric AS pe_ratio,
            latest.date::text AS price_date,
            fundamentals.revenue,
            fundamentals.net_income,
            fundamentals.eps,
            fundamentals.assets AS total_assets,
            fundamentals.liabilities,
            fundamentals.equity,
            CASE WHEN bases.close_1w IS NULL OR bases.close_1w = 0 THEN NULL
                ELSE ((bases.latest_close - bases.close_1w) / bases.close_1w) * 100 END AS return_1w,
            CASE WHEN bases.close_1m IS NULL OR bases.close_1m = 0 THEN NULL
                ELSE ((bases.latest_close - bases.close_1m) / bases.close_1m) * 100 END AS return_1m,
            CASE WHEN bases.close_3m IS NULL OR bases.close_3m = 0 THEN NULL
                ELSE ((bases.latest_close - bases.close_3m) / bases.close_3m) * 100 END AS return_3m,
            CASE WHEN bases.close_6m IS NULL OR bases.close_6m = 0 THEN NULL
                ELSE ((bases.latest_close - bases.close_6m) / bases.close_6m) * 100 END AS return_6m,
            CASE WHEN bases.close_1y IS NULL OR bases.close_1y = 0 THEN NULL
                ELSE ((bases.latest_close - bases.close_1y) / bases.close_1y) * 100 END AS return_1y,
            ratings.ratings_count,
            ratings.strong_buy_count,
            ratings.buy_count,
            ratings.hold_count,
            ratings.sell_count,
            ratings.strong_sell_count,
            ratings.average_target_price
        FROM selected_stock AS stock
        LEFT JOIN latest_price AS latest ON TRUE
        CROSS JOIN price_stats AS stats
        CROSS JOIN return_bases AS bases
        CROSS JOIN list_ratings AS ratings
        LEFT JOIN fundamentals ON fundamentals.symbol = stock.symbol
    `, [symbol]);

    if (!rows[0]) throw new HttpError(404, `Stock ${symbol} was not found.`);
    res.status(200).json(toResearchStockDTO(rows[0]));
}