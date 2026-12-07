import type { CommentDTO, CommentTargetType, CommentsDTO } from '@wolfiehood/shared';

export interface CommentRow {
    id: string;
    target_type: CommentTargetType;
    target_id: string;
    parent_id: string | null;
    author_id: string;
    author_username: string;
    avatar_updated_at: Date | string | null;
    text: string;
    created_at: Date | string;
    edited: boolean;
    likes_count: number | string;
    liked: boolean;
}

export function toCommentsDTO(rows: CommentRow[]): CommentsDTO {
    const comments = new Map<string, CommentDTO>();
    for (const row of rows) {
        if (row.parent_id === null) comments.set(row.id, toCommentDTO(row));
    }
    for (const row of rows) {
        if (row.parent_id === null) continue;
        const parent = comments.get(row.parent_id);
        if (parent) parent.replies.push(toCommentDTO(row));
    }
    return { count: rows.length, comments: [...comments.values()] };
}

export function toCommentDTO(row: CommentRow): CommentDTO {
    const createdAt = row.created_at instanceof Date ? row.created_at.toISOString() : new Date(row.created_at).toISOString();
    const avatarTimestamp = row.avatar_updated_at === null ? null : row.avatar_updated_at instanceof Date
        ? row.avatar_updated_at.getTime()
        : new Date(row.avatar_updated_at).getTime();
    if (!Number.isFinite(Date.parse(createdAt)) || (avatarTimestamp !== null && !Number.isFinite(avatarTimestamp))) {
        throw new Error('Expected valid comment timestamps.');
    }
    const likesCount = Number(row.likes_count);
    if (!Number.isSafeInteger(likesCount) || likesCount < 0) throw new Error('Expected a non-negative comment likes count.');
    return {
        id: row.id,
        targetType: row.target_type,
        targetId: row.target_id,
        parentId: row.parent_id,
        authorId: row.author_id,
        authorUsername: row.author_username,
        authorAvatarUrl: avatarTimestamp === null ? null : `/api/users/${row.author_id}/avatar?v=${avatarTimestamp}`,
        text: row.text,
        createdAt,
        edited: row.edited,
        likesCount,
        liked: row.liked,
        replies: [],
    };
}