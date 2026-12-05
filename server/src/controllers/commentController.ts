import type { Request, Response } from 'express';
import type { CommentDTO, CommentTargetType, CommentsDTO, LikeResponseDTO } from '@wolfiehood/shared';
import { withTransaction } from '../dataHandler';
import { toCommentDTO, toCommentsDTO, type CommentRow } from '../mappers/commentMapper';
import { currentUserId } from '../middleware/checkLogin';
import { HttpError } from '../middleware/errorHandlers';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_COMMENT_LENGTH = 1000;

interface CommentRequest { targetType?: unknown; targetId?: unknown; text?: unknown; parentId?: unknown; }
interface CommentAccessRow { id: string; user_id: string; parent_id: string | null; list_id: string | null; symbol: string | null; }
interface LikeCountRow { likes_count: string; }

/** GET /api/comments?targetType=STOCK|LIST&targetId=... */
export async function getComments(req: Request, res: Response<CommentsDTO>) {
    const target = readTarget(req.query.targetType, req.query.targetId);
    const sort = readSort(req.query.sort);
    const comments = await withTransaction(async (client) => {
        await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
        await assertTargetExists(client, target);
        const rows = (await client.query<CommentRow>(`
            WITH selected AS (
                SELECT c.id, c.parent_id, c.user_id, c.content AS text, c.is_edited AS edited, c.created_at,
                    u.username AS author_username, u.avatar_updated_at,
                    COUNT(cl.user_id)::integer AS likes_count,
                    CASE WHEN $3::uuid IS NULL THEN FALSE ELSE COALESCE(BOOL_OR(cl.user_id = $3::uuid), FALSE) END AS liked
                FROM comments AS c
                JOIN users AS u ON u.id = c.user_id
                LEFT JOIN comment_likes AS cl ON cl.comment_id = c.id
                WHERE ${target.list ? 'c.list_id = $1::uuid' : 'c.symbol = $1'}
                GROUP BY c.id, u.id
            )
            SELECT selected.id::text AS id,
                $2::text AS target_type,
                $1::text AS target_id,
                selected.parent_id::text AS parent_id,
                selected.user_id::text AS author_id,
                selected.author_username, selected.avatar_updated_at,
                selected.text, selected.created_at, selected.edited,
                selected.likes_count, selected.liked
            FROM selected
            ORDER BY
                CASE WHEN selected.parent_id IS NULL THEN 0 ELSE 1 END,
                ${sort === 'popular'
                    ? `CASE WHEN selected.parent_id IS NULL THEN selected.likes_count END DESC NULLS LAST,
                       CASE WHEN selected.parent_id IS NULL THEN selected.created_at END DESC NULLS LAST`
                    : 'CASE WHEN selected.parent_id IS NULL THEN selected.created_at END DESC NULLS LAST'},
                CASE WHEN selected.parent_id IS NOT NULL THEN selected.created_at END ASC NULLS LAST,
                selected.id ASC
        `, [target.id, target.type, req.userId ?? null])).rows;
        return toCommentsDTO(rows);
    });
    res.status(200).json(comments);
}

/** POST /api/comments */
export async function createComment(req: Request, res: Response<CommentDTO>) {
    const userId = currentUserId(req);
    const body = readCommentRequest(req.body);
    const comment = await withTransaction(async (client) => {
        await assertTargetExists(client, body.target);
        if (body.parentId !== null) {
            const [parent] = (await client.query<CommentAccessRow>(`
                SELECT id::text AS id, user_id::text AS user_id, parent_id::text AS parent_id,
                    list_id::text AS list_id, symbol
                FROM comments WHERE id = $1::uuid FOR SHARE
            `, [body.parentId])).rows;
            if (!parent || parent.parent_id !== null || !targetMatchesComment(parent, body.target)) {
                throw new HttpError(404, 'Parent comment not found for this target.');
            }
        }
        const [created] = (await client.query<{ id: string }>(`
            INSERT INTO comments (user_id, parent_id, list_id, symbol, content)
            VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5)
            RETURNING id::text AS id
        `, [userId, body.parentId, body.target.list ? body.target.id : null,
            body.target.list ? null : body.target.id, body.text])).rows;
        const row = await readComment(client, created.id, userId);
        if (!row) throw new Error('Created comment could not be read.');
        return toCommentDTO(row);
    });
    res.status(201).json(comment);
}

/** PUT /api/comments/:id */
export async function editComment(req: Request, res: Response<CommentDTO>) {
    const userId = currentUserId(req);
    const id = parseCommentId(req.params.id);
    const text = readText((req.body as CommentRequest | null)?.text);
    const comment = await withTransaction(async (client) => {
        const [existing] = (await client.query<{ user_id: string }>(
            'SELECT user_id::text AS user_id FROM comments WHERE id = $1::uuid FOR UPDATE', [id]
        )).rows;
        if (!existing) throw new HttpError(404, 'Comment not found.');
        if (existing.user_id !== userId) throw new HttpError(403, 'You do not own this comment.');
        await client.query('UPDATE comments SET content = $2, is_edited = TRUE WHERE id = $1::uuid', [id, text]);
        const row = await readComment(client, id, userId);
        if (!row) throw new Error('Updated comment could not be read.');
        return toCommentDTO(row);
    });
    res.status(200).json(comment);
}

/** DELETE /api/comments/:id
 * Database has ON DELETE CASCADE
 */
export async function deleteComment(req: Request, res: Response) {
    const userId = currentUserId(req);
    const id = parseCommentId(req.params.id);
    await withTransaction(async (client) => {
        const [existing] = (await client.query<{ user_id: string }>(
            'SELECT user_id::text AS user_id FROM comments WHERE id = $1::uuid FOR UPDATE', [id]
        )).rows;
        if (!existing) throw new HttpError(404, 'Comment not found.');
        if (existing.user_id !== userId) throw new HttpError(403, 'You do not own this comment.');
        await client.query('DELETE FROM comments WHERE id = $1::uuid', [id]);
    });
    res.status(204).end();
}

/** PUT /api/comments/:id/like */
export async function toggleCommentLike(req: Request, res: Response<LikeResponseDTO>) {
    const userId = currentUserId(req);
    const id = parseCommentId(req.params.id);
    const result = await withTransaction(async (client) => {
        const [comment] = (await client.query<{ id: string }>(
            'SELECT id::text AS id FROM comments WHERE id = $1::uuid FOR UPDATE', [id]
        )).rows;
        if (!comment) throw new HttpError(404, 'Comment not found.');
        const [removed] = (await client.query<{ user_id: string }>(`
            DELETE FROM comment_likes WHERE comment_id = $1::uuid AND user_id = $2::uuid
            RETURNING user_id::text AS user_id
        `, [id, userId])).rows;
        const liked = !removed;
        if (liked) await client.query('INSERT INTO comment_likes (user_id, comment_id) VALUES ($1::uuid, $2::uuid)', [userId, id]);
        const [count] = (await client.query<LikeCountRow>(
            'SELECT COUNT(*)::text AS likes_count FROM comment_likes WHERE comment_id = $1::uuid', [id]
        )).rows;
        return { liked, likesCount: Number(count.likes_count) };
    });
    res.status(200).json(result);
}

async function assertTargetExists(client: import('pg').PoolClient, target: { type: CommentTargetType; id: string; list: boolean }) {
    const [row] = target.list
        ? (await client.query<{ exists: boolean }>(`
            SELECT EXISTS(SELECT 1 FROM lists WHERE id = $1::uuid AND published_at IS NOT NULL) AS exists
        `, [target.id])).rows
        : (await client.query<{ exists: boolean }>('SELECT EXISTS(SELECT 1 FROM stocks WHERE symbol = $1) AS exists', [target.id])).rows;
    if (!row?.exists) throw new HttpError(404, 'Comment target not found.');
}

async function readComment(client: import('pg').PoolClient, id: string, viewerId: string): Promise<CommentRow | null> {
    const [row] = (await client.query<CommentRow>(`
        SELECT c.id::text AS id, CASE WHEN c.list_id IS NULL THEN 'STOCK' ELSE 'LIST' END AS target_type,
            COALESCE(c.list_id::text, c.symbol) AS target_id, c.parent_id::text AS parent_id,
            u.id::text AS author_id, u.username AS author_username, u.avatar_updated_at,
            c.content AS text, c.created_at, c.is_edited AS edited,
            (SELECT COUNT(*)::text FROM comment_likes WHERE comment_id = c.id) AS likes_count,
            EXISTS(SELECT 1 FROM comment_likes WHERE comment_id = c.id AND user_id = $2::uuid) AS liked
        FROM comments AS c JOIN users AS u ON u.id = c.user_id WHERE c.id = $1::uuid
    `, [id, viewerId])).rows;
    return row ?? null;
}

function readTarget(type: unknown, id: unknown): { type: CommentTargetType; id: string; list: boolean } {
    if (type !== 'STOCK' && type !== 'LIST') throw new HttpError(400, 'targetType must be STOCK or LIST.');
    if (typeof id !== 'string' || id.trim() === '') throw new HttpError(400, 'targetId is required.');
    const targetId = type === 'STOCK' ? id.trim().toUpperCase() : parseCommentId(id);
    return { type, id: targetId, list: type === 'LIST' };
}

function readCommentRequest(body: unknown): { target: { type: CommentTargetType; id: string; list: boolean }; parentId: string | null; text: string } {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Request body must be an object.');
    const request = body as CommentRequest;
    const target = readTarget(request.targetType, request.targetId);
    const parentId = request.parentId === undefined || request.parentId === null ? null : parseCommentId(request.parentId);
    return { target, parentId, text: readText(request.text) };
}

function readText(value: unknown): string {
    if (typeof value !== 'string' || value.trim() === '' || [...value].length > MAX_COMMENT_LENGTH) {
        throw new HttpError(400, 'Comment text must be non-blank and at most 1,000 characters.');
    }
    return value;
}

function targetMatchesComment(row: CommentAccessRow, target: { type: CommentTargetType; id: string; list: boolean }): boolean {
    return target.list ? row.list_id === target.id && row.symbol === null : row.symbol === target.id && row.list_id === null;
}

function readSort(value: unknown): 'newest' | 'popular' {
    if (value === undefined || value === '') return 'newest';
    if (typeof value !== 'string') throw new HttpError(400, 'sort must be a single value.');
    const sort = value.toLowerCase().replace(/[^a-z]/g, '');
    if (['newest', 'newestfirst', 'datenewold'].includes(sort)) return 'newest';
    if (['mostliked', 'mostlikes', 'likeshilo'].includes(sort)) return 'popular';
    throw new HttpError(400, 'Unsupported comment sort option.');
}

function parseCommentId(value: unknown): string {
    if (typeof value !== 'string' || !UUID.test(value)) throw new HttpError(404, 'Comment not found.');
    return value;
}