import type { Request, Response } from 'express';
import type { LikeResponseDTO, ListDetailsDTO, ListItemDTO, ListsDTO, StockRating } from '@wolfiehood/shared';
import type { PoolClient } from 'pg';
import { withTransaction } from '../dataHandler';
import { toListDetailsDTO, toListsDTO, type ListDetailsRow, type ListItemRow, type ListSummaryRow } from '../mappers/listMapper';
import { currentUserId } from '../middleware/checkLogin';
import { HttpError } from '../middleware/errorHandlers';

const PAGE_SIZE = 25;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RATING_TO_SCORE: Record<StockRating, number> = {
    STRONGBUY: 2,
    BUY: 1,
    HOLD: 0,
    SELL: -1,
    STRONGSELL: -2,
};

interface ListQueryFilters {
    ownerUsername?: string;
    symbol?: string;
}

interface ListAccessRow {
    id: string;
    user_id: string;
    description: string | null;
    published_at: Date | string | null;
}

interface OwnerRow {
    user_id: string;
}

interface CountRow {
    total_count: string;
}

interface LikeCountRow {
    likes_count: string;
}

interface UpdateRequest {
    description?: unknown;
    published?: unknown;
    items?: unknown;
}

interface EditableItem {
    symbol: string;
    rating: StockRating;
    targetPrice: number | null;
    note: string | null;
}

const LIST_SORTS: Record<string, string> = {
    datenewold: 'l.updated_at DESC',
    dateoldnew: 'l.updated_at ASC',
    likeshilo: 'likes_count DESC',
    likeslohi: 'likes_count ASC',
    commentshilo: 'comments_count DESC',
    commentslohi: 'comments_count ASC',
    owneraz: 'LOWER(owner.username) ASC',
    ownerza: 'LOWER(owner.username) DESC',
    stockshilo: 'stocks_count DESC',
    stockslohi: 'stocks_count ASC',
    stockcounthilo: 'stocks_count DESC',
    stockcountlohi: 'stocks_count ASC',
    numberofstockshilo: 'stocks_count DESC',
    numberofstockslohi: 'stocks_count ASC',
    ownerusernameaz: 'LOWER(owner.username) ASC',
    ownerusernameza: 'LOWER(owner.username) DESC',
};

/** GET /api/lists */
export async function findLists(req: Request, res: Response<ListsDTO>) {
    const filters = readListFilters(req);
    const page = readPage(req.query.page);
    const orderBy = readListSort(req.query.sort);
    const viewerId = req.userId ?? null;
    const offset = (page - 1) * PAGE_SIZE;

    const data = await withTransaction(async (client) => {
        await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
        const values: unknown[] = [];
        const where = buildListWhere(filters, viewerId, values);
        const [count] = (await client.query<CountRow>(`
            SELECT COUNT(*)::text AS total_count
            FROM lists AS l
            JOIN users AS owner ON owner.id = l.user_id
            ${where}
        `, values)).rows;
        const totalCount = Number(count.total_count);
        const totalPages = Math.ceil(totalCount / PAGE_SIZE);
        const rows = (await client.query<ListSummaryRow>(`
            SELECT
                l.id::text AS id,
                l.title,
                l.user_id::text AS owner_id,
                owner.username AS owner_username,
                l.description,
                (l.published_at IS NOT NULL) AS published,
                ARRAY(
                    SELECT preview.symbol
                    FROM list_items AS preview
                    WHERE preview.list_id = l.id
                    ORDER BY preview.position, preview.symbol
                    LIMIT 3
                ) AS preview_symbols,
                (SELECT COUNT(*) FROM list_items AS item WHERE item.list_id = l.id) AS stocks_count,
                (SELECT COUNT(*) FROM list_likes AS liked WHERE liked.list_id = l.id) AS likes_count,
                (SELECT COUNT(*) FROM comments AS comment WHERE comment.list_id = l.id) AS comments_count,
                TO_CHAR(l.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS updated_at
            FROM lists AS l
            JOIN users AS owner ON owner.id = l.user_id
            ${where}
            ORDER BY ${orderBy}, l.id ASC
            LIMIT $${values.length + 1} OFFSET $${values.length + 2}
        `, [...values, PAGE_SIZE, offset])).rows;

        return { lists: rows, totalCount, page, totalPages };
    });

    res.status(200).json(toListsDTO(data));
}

/** GET /api/lists/:id */
export async function getList(req: Request, res: Response<ListDetailsDTO>) {
    const id = parseListId(req.params.id);
    const viewerId = req.userId ?? null;
    const details = await withTransaction(async (client) => {
        await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
        return readListDetails(client, id, viewerId);
    });
    if (!details) throw new HttpError(404, 'List not found.');
    res.status(200).json(details);
}

/** POST /api/lists */
export async function createList(req: Request, res: Response<ListDetailsDTO>) {
    const userId = currentUserId(req);
    const details = await withTransaction(async (client) => {
        const [created] = (await client.query<{ id: string }>(`
            INSERT INTO lists (user_id, title)
            VALUES ($1, 'Draft')
            RETURNING id::text AS id
        `, [userId])).rows;
        const result = await readListDetails(client, created.id, userId);
        if (!result) throw new Error('Created list could not be read.');
        return result;
    });
    res.status(201).json(details);
}

/** PUT /api/lists/:id */
export async function updateList(req: Request, res: Response<ListDetailsDTO>) {
    const userId = currentUserId(req);
    const id = parseListId(req.params.id);
    const update = readUpdateRequest(req.body);

    const details = await withTransaction(async (client) => {
        const [list] = (await client.query<ListAccessRow>(`
            SELECT id::text AS id, user_id::text AS user_id, description, published_at
            FROM lists WHERE id = $1::uuid FOR UPDATE
        `, [id])).rows;
        if (!list) throw new HttpError(404, 'List not found.');
        assertOwner(list, userId);
        if (list.published_at !== null) throw new HttpError(400, 'Published lists cannot be edited.');

        if (update.items !== undefined) await assertItemsExist(client, update.items);
        if (update.published === true) {
            const itemCount = update.items?.length ?? Number((await client.query<{ count: string }>(
                'SELECT COUNT(*)::text AS count FROM list_items WHERE list_id = $1::uuid', [id]
            )).rows[0].count);
            if (itemCount === 0) throw new HttpError(400, 'A list must have at least one stock before publishing.');
        }

        if (update.items !== undefined) {
            await client.query('DELETE FROM list_items WHERE list_id = $1::uuid', [id]);
            for (const [position, item] of update.items.entries()) {
                await client.query(`
                    INSERT INTO list_items (list_id, symbol, rating, target_price, note, position)
                    VALUES ($1::uuid, $2, $3, $4, $5, $6)
                `, [id, item.symbol, RATING_TO_SCORE[item.rating], item.targetPrice, item.note, position]);
            }
        }

        const hasListChanges = update.description !== undefined
            || update.published === true
            || update.items !== undefined;
        if (hasListChanges) {
            await client.query(`
                UPDATE lists
                SET description = CASE WHEN $2::boolean THEN $3::text ELSE description END,
                    published_at = CASE WHEN $4::boolean THEN NOW() ELSE published_at END,
                    title = CASE WHEN $4::boolean
                        THEN TO_CHAR(NOW(), 'Mon FMDD, YYYY, FMHH12:MI AM')
                        ELSE title
                    END,
                    updated_at = NOW()
                WHERE id = $1::uuid
            `, [id, update.description !== undefined, update.description ?? null, update.published === true]);
        }

        const result = await readListDetails(client, id, userId);
        if (!result) throw new Error('Updated list could not be read.');
        return result;
    });

    res.status(200).json(details);
}

/** DELETE /api/lists/:id */
export async function deleteList(req: Request, res: Response) {
    const userId = currentUserId(req);
    const id = parseListId(req.params.id);

    await withTransaction(async (client) => {
        const [list] = (await client.query<OwnerRow>(
            'SELECT user_id::text AS user_id FROM lists WHERE id = $1::uuid FOR UPDATE', [id]
        )).rows;
        if (!list) throw new HttpError(404, 'List not found.');
        if (list.user_id !== userId) throw new HttpError(403, 'You do not own this list.');
        await client.query('DELETE FROM lists WHERE id = $1::uuid', [id]);
    });

    res.status(204).end();
}

/** POST /api/lists/:id/duplicate */
export async function duplicateList(req: Request, res: Response<ListDetailsDTO>) {
    const userId = currentUserId(req);
    const sourceId = parseListId(req.params.id);

    const details = await withTransaction(async (client) => {
        const [source] = (await client.query<ListAccessRow>(`
            SELECT id::text AS id, user_id::text AS user_id, description, published_at
            FROM lists
            WHERE id = $1::uuid AND (published_at IS NOT NULL OR user_id = $2::uuid)
            FOR SHARE
        `, [sourceId, userId])).rows;
        if (!source) throw new HttpError(404, 'List not found.');

        const [copy] = (await client.query<{ id: string }>(`
            INSERT INTO lists (user_id, title, description)
            VALUES ($1, 'Draft', $2)
            RETURNING id::text AS id
        `, [userId, source.description])).rows;
        await client.query(`
            INSERT INTO list_items (list_id, symbol, rating, target_price, note, position)
            SELECT $1::uuid, symbol, rating, target_price, note, position
            FROM list_items
            WHERE list_id = $2::uuid
        `, [copy.id, sourceId]);

        const result = await readListDetails(client, copy.id, userId);
        if (!result) throw new Error('Copied list could not be read.');
        return result;
    });

    res.status(201).json(details);
}

/** PUT /api/lists/:id/like */
export async function toggleListLike(req: Request, res: Response<LikeResponseDTO>) {
    const userId = currentUserId(req);
    const id = parseListId(req.params.id);

    const result = await withTransaction(async (client) => {
        const [list] = (await client.query<{ id: string }>(`
            SELECT id::text AS id
            FROM lists
            WHERE id = $1::uuid AND (published_at IS NOT NULL OR user_id = $2::uuid)
            FOR UPDATE
        `, [id, userId])).rows;
        if (!list) throw new HttpError(404, 'List not found.');

        const [removed] = (await client.query<{ user_id: string }>(`
            DELETE FROM list_likes
            WHERE list_id = $1::uuid AND user_id = $2::uuid
            RETURNING user_id::text AS user_id
        `, [id, userId])).rows;
        const liked = !removed;
        if (liked) {
            await client.query('INSERT INTO list_likes (user_id, list_id) VALUES ($1::uuid, $2::uuid)', [userId, id]);
        }
        const [count] = (await client.query<LikeCountRow>(
            'SELECT COUNT(*)::text AS likes_count FROM list_likes WHERE list_id = $1::uuid', [id]
        )).rows;
        return { liked, likesCount: Number(count.likes_count) };
    });

    res.status(200).json(result);
}

async function readListDetails(
    client: PoolClient,
    id: string,
    viewerId: string | null,
): Promise<ListDetailsDTO | null> {
    const [list] = (await client.query<ListDetailsRow>(`
        SELECT
            l.id::text AS id,
            l.title,
            l.user_id::text AS owner_id,
            owner.username AS owner_username,
            l.description,
            (l.published_at IS NOT NULL) AS published,
            (SELECT COUNT(*)::text FROM list_likes WHERE list_id = l.id) AS likes_count,
            CASE WHEN $2::uuid IS NULL THEN FALSE ELSE EXISTS (
                SELECT 1 FROM list_likes WHERE list_id = l.id AND user_id = $2::uuid
            ) END AS liked
        FROM lists AS l
        JOIN users AS owner ON owner.id = l.user_id
        WHERE l.id = $1::uuid
            AND (l.published_at IS NOT NULL OR l.user_id = $2::uuid)
    `, [id, viewerId])).rows;
    if (!list) return null;

    const items = (await client.query<ListItemRow>(`
        SELECT item.symbol, stock.name, item.rating AS rating_score, item.target_price, item.note
        FROM list_items AS item
        JOIN stocks AS stock ON stock.symbol = item.symbol
        WHERE item.list_id = $1::uuid
        ORDER BY item.position, item.symbol
    `, [id])).rows;
    return toListDetailsDTO(list, items);
}

function buildListWhere(filters: ListQueryFilters, viewerId: string | null, values: unknown[]): string {
    const conditions: string[] = [];
    const bind = (value: unknown) => {
        values.push(value);
        return `$${values.length}`;
    };
    const hasCriteria = filters.ownerUsername !== undefined || filters.symbol !== undefined;

    if (!hasCriteria && viewerId !== null) {
        conditions.push(`l.user_id = ${bind(viewerId)}::uuid`);
    } else if (viewerId !== null) {
        conditions.push(`(l.published_at IS NOT NULL OR l.user_id = ${bind(viewerId)}::uuid)`);
    } else {
        conditions.push('l.published_at IS NOT NULL');
    }

    if (filters.ownerUsername !== undefined) {
        conditions.push(`EXISTS (
            SELECT 1 FROM users AS matching_owner
            WHERE matching_owner.id = l.user_id AND matching_owner.username ILIKE ${bind(`%${filters.ownerUsername}%`)}
        )`);
    }
    if (filters.symbol !== undefined) {
        conditions.push(`EXISTS (
            SELECT 1 FROM list_items AS matching_item
            WHERE matching_item.list_id = l.id AND matching_item.symbol = ${bind(filters.symbol)}
        )`);
    }
    return `WHERE ${conditions.join(' AND ')}`;
}

function readListFilters(req: Request): ListQueryFilters {
    const ownerUsername = optionalText(req.query.ownerUsername, 'ownerUsername');
    const rawSymbol = optionalText(req.query.symbol, 'symbol');
    return { ownerUsername, symbol: rawSymbol?.toUpperCase() };
}

function readPage(value: unknown): number {
    if (value === undefined) return 1;
    if (typeof value !== 'string' || !/^\d+$/.test(value)
        || !Number.isSafeInteger(Number(value)) || Number(value) < 1
        || Number(value) > Math.floor(Number.MAX_SAFE_INTEGER / PAGE_SIZE)) {
        throw new HttpError(400, 'page must be a positive integer.');
    }
    return Number(value);
}

function readListSort(value: unknown): string {
    if (value === undefined || value === '') return LIST_SORTS.datenewold;
    if (typeof value !== 'string') throw new HttpError(400, 'sort must be a single value.');
    const normalized = value.toLowerCase().replace(/[^a-z]/g, '');
    const sort = LIST_SORTS[normalized];
    if (!sort) throw new HttpError(400, 'Unsupported list sort option.');
    return sort;
}

function optionalText(value: unknown, name: string): string | undefined {
    if (value === undefined) return undefined;
    if (typeof value !== 'string') throw new HttpError(400, `${name} must be a single text value.`);
    const text = value.trim();
    return text === '' ? undefined : text;
}

function readUpdateRequest(body: unknown): {
    description?: string | null;
    published?: boolean;
    items?: EditableItem[];
} {
    if (body === undefined) body = {};
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'The list update body must be an object.');
    }
    const request = body as UpdateRequest;
    const update: { description?: string | null; published?: boolean; items?: EditableItem[] } = {};

    if (request.description !== undefined) {
        if (request.description !== null && typeof request.description !== 'string') {
            throw new HttpError(400, 'description must be text or null.');
        }
        update.description = request.description;
    }
    if (request.published !== undefined) {
        if (typeof request.published !== 'boolean') throw new HttpError(400, 'published must be a boolean.');
        update.published = request.published;
    }
    if (request.items !== undefined) {
        if (!Array.isArray(request.items)) throw new HttpError(400, 'items must be an array.');
        update.items = request.items.map(readEditableItem);
        const symbols = update.items.map((item) => item.symbol);
        if (new Set(symbols).size !== symbols.length) throw new HttpError(400, 'A stock cannot appear more than once in a list.');
    }
    return update;
}

function readEditableItem(value: unknown): EditableItem {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        throw new HttpError(400, 'Each list item must be an object.');
    }
    const item = value as Partial<ListItemDTO>;
    if (typeof item.symbol !== 'string' || item.symbol.trim() === '') {
        throw new HttpError(400, 'Each list item needs a symbol.');
    }
    if (!isStockRating(item.rating)) {
        throw new HttpError(400, 'Each list item needs a valid rating.');
    }
    if (item.targetPrice !== undefined && item.targetPrice !== null
        && (typeof item.targetPrice !== 'number' || !Number.isFinite(item.targetPrice) || item.targetPrice <= 0)) {
        throw new HttpError(400, 'targetPrice must be a positive number or null.');
    }
    if (item.note !== undefined && item.note !== null && typeof item.note !== 'string') {
        throw new HttpError(400, 'note must be text or null.');
    }
    return {
        symbol: item.symbol.trim().toUpperCase(),
        rating: item.rating,
        targetPrice: item.targetPrice ?? null,
        note: item.note ?? null,
    };
}

function isStockRating(value: unknown): value is StockRating {
    return typeof value === 'string' && Object.hasOwn(RATING_TO_SCORE, value);
}

async function assertItemsExist(
    client: PoolClient,
    items: EditableItem[],
) {
    if (items.length === 0) return;
    const rows = await client.query<{ symbol: string }>(
        'SELECT symbol FROM stocks WHERE symbol = ANY($1::text[])',
        [items.map((item) => item.symbol)]
    );
    const found = new Set(rows.rows.map((row) => row.symbol));
    const missing = items.find((item) => !found.has(item.symbol));
    if (missing) throw new HttpError(400, `Stock ${missing.symbol} does not exist.`);
}

function assertOwner(list: { user_id: string }, userId: string) {
    if (list.user_id !== userId) throw new HttpError(403, 'You do not own this list.');
}

function parseListId(value: unknown): string {
    if (typeof value !== 'string' || !UUID.test(value)) throw new HttpError(404, 'List not found.');
    return value;
}