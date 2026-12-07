import { describe, expect, it } from 'vitest';
import { toCommentDTO, toCommentsDTO, type CommentRow } from '../../src/mappers/commentMapper';

const comment = (overrides: Partial<CommentRow> = {}): CommentRow => ({
    id: '10000000-0000-4000-8000-000000000001', target_type: 'STOCK', target_id: 'AAA', parent_id: null,
    author_id: '20000000-0000-4000-8000-000000000001', author_username: 'Investor',
    avatar_updated_at: new Date('2026-12-01T00:00:00Z'), text: 'A plain text comment',
    created_at: new Date('2026-12-02T03:04:05Z'), edited: false, likes_count: '2', liked: true,
    ...overrides,
});

describe('commentMapper', () => {
    it('maps comment data and avatar cache URL', () => {
        expect(toCommentDTO(comment())).toMatchObject({
            id: comment().id, parentId: null, authorId: comment().author_id,
            authorAvatarUrl: `/api/users/${comment().author_id}/avatar?v=${new Date('2026-12-01T00:00:00Z').getTime()}`,
            text: 'A plain text comment', createdAt: '2026-12-02T03:04:05.000Z', likesCount: 2, liked: true, replies: [],
        });
    });

    it('puts replies beneath their parent and counts all comments', () => {
        const parent = comment();
        const reply = comment({ id: '10000000-0000-4000-8000-000000000002', parent_id: parent.id, text: 'Reply' });
        expect(toCommentsDTO([reply, parent])).toEqual({ count: 2, comments: [{ ...toCommentDTO(parent), replies: [toCommentDTO(reply)] }] });
    });

    it('leaves absent avatars null and validates count values', () => {
        expect(toCommentDTO(comment({ avatar_updated_at: null })).authorAvatarUrl).toBeNull();
        expect(() => toCommentDTO(comment({ likes_count: 'bad' }))).toThrow('non-negative comment likes count');
    });
});
