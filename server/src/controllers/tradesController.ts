import type { Request, Response } from 'express';
import type { TradeAction, TradeTransactionDTO } from '@wolfiehood/shared';
import { withTransaction } from '../dataHandler';
import { toTradeTransactionDTO, type TradeTransactionRow } from '../mappers/tradesMapper';
import { currentUserId } from '../middleware/checkLogin';
import { HttpError } from '../middleware/errorHandlers';

interface TradeRequestBody {
    symbol?: unknown;
    action?: unknown;
    shares?: unknown;
}

interface LatestPriceRow {
    symbol: string;
    price: string | null;
}

interface TotalRow {
    total: string;
}

interface UpdatedRow {
    updated: boolean;
}

/** POST /api/trades */
export async function executeTrade(req: Request, res: Response<TradeTransactionDTO>) {
    const userId = currentUserId(req);
    const { symbol, action, shares } = readTradeRequest(req.body);

    const trade = await withTransaction(async (client) => {
        const [user] = (await client.query<{ id: string }>('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId])).rows;
        if (!user) throw new HttpError(401, 'Your login has expired. Please log in again.');

        const [stock] = (await client.query<LatestPriceRow>(`
            SELECT s.symbol, latest.close::text AS price
            FROM stocks AS s
            LEFT JOIN LATERAL (
                SELECT close
                FROM prices
                WHERE symbol = s.symbol
                ORDER BY date DESC
                LIMIT 1
            ) AS latest ON TRUE
            WHERE s.symbol = $1
        `, [symbol])).rows;
        if (!stock) throw new HttpError(404, `Stock ${symbol} was not found.`);
        if (stock.price === null || !Number.isFinite(Number(stock.price)) || Number(stock.price) <= 0) {
            throw new HttpError(400, `There is no valid latest closing price for ${symbol}.`);
        }

        const [totalRow] = (await client.query<TotalRow>(
            'SELECT ($1::numeric * $2::numeric)::text AS total', [shares, stock.price]
        )).rows;
        const total = totalRow.total;

        if (action === 'BUY') {
            const [cashUpdate] = (await client.query<UpdatedRow>(`
                UPDATE users
                SET cash = cash - $1::numeric
                WHERE id = $2 AND cash >= $1::numeric
                RETURNING TRUE AS updated
            `, [total, userId])).rows;
            if (!cashUpdate) throw new HttpError(400, 'Not enough cash to complete this purchase.');

            await client.query(`
                INSERT INTO holdings (user_id, symbol, shares, average_cost)
                VALUES ($1, $2, $3::numeric, $4::numeric)
                ON CONFLICT (user_id, symbol) DO UPDATE SET
                    average_cost = (
                        holdings.shares * holdings.average_cost
                        + EXCLUDED.shares * EXCLUDED.average_cost
                    ) / (holdings.shares + EXCLUDED.shares),
                    shares = holdings.shares + EXCLUDED.shares
            `, [userId, symbol, shares, stock.price]);
        } else {
            const [deleteResult] = (await client.query<{ symbol: string }>(`
                DELETE FROM holdings
                WHERE user_id = $1 AND symbol = $2 AND shares = $3::numeric
                RETURNING symbol
            `, [userId, symbol, shares])).rows;

            if (!deleteResult) {
                const [holdingUpdate] = (await client.query<{ symbol: string }>(`
                    UPDATE holdings
                    SET shares = shares - $3::numeric
                    WHERE user_id = $1 AND symbol = $2 AND shares > $3::numeric
                    RETURNING symbol
                `, [userId, symbol, shares])).rows;
                if (!holdingUpdate) {
                    throw new HttpError(400, `Not enough shares of ${symbol} to complete this sale.`);
                }
            }

            await client.query('UPDATE users SET cash = cash + $1::numeric WHERE id = $2', [total, userId]);
        }

        const [savedTrade] = (await client.query<TradeTransactionRow>(`
            INSERT INTO trades (user_id, symbol, type, shares, price)
            VALUES ($1, $2, $3, $4::numeric, $5::numeric)
            RETURNING
                id::text AS id,
                executed_at::date::text AS trade_date,
                type AS action,
                symbol,
                shares,
                price,
                shares * price AS total
        `, [userId, symbol, action, shares, stock.price])).rows;
        return savedTrade;
    });

    res.status(201).json(toTradeTransactionDTO(trade));
}

function readTradeRequest(body: unknown): { symbol: string; action: TradeAction; shares: number } {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'Request body must contain symbol, action, and shares.');
    }
    const request = body as TradeRequestBody;
    if (typeof request.symbol !== 'string' || request.symbol.trim() === '') {
        throw new HttpError(400, 'A stock symbol is required.');
    }
    if (request.action !== 'BUY' && request.action !== 'SELL') {
        throw new HttpError(400, 'Action must be BUY or SELL.');
    }
    if (typeof request.shares !== 'number' || !Number.isSafeInteger(request.shares) || request.shares <= 0) {
        throw new HttpError(400, 'Shares must be a positive whole number.');
    }
    return { symbol: request.symbol.trim().toUpperCase(), action: request.action, shares: request.shares };
}