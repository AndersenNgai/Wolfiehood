import { describe, expect, it } from 'vitest';
import { toUserDTO, type UserRow } from '../../src/mappers/userMapper';

const user: UserRow = {
    id: 'user-1',
    email: 'person@example.com',
    username: 'person',
    avatar_updated_at: null,
    share_portfolio: true,
};

describe('toUserDTO', () => {
    it('maps public account fields and omits avatar URL when there is no avatar', () => {
        expect(toUserDTO(user)).toEqual({
            id: 'user-1',
            email: 'person@example.com',
            username: 'person',
            avatarUrl: null,
            isSharingPortfolio: true,
        });
    });

    it('uses the avatar update timestamp as a cache buster', () => {
        const updatedAt = new Date('2026-06-01T12:30:00.000Z');
        expect(toUserDTO({ ...user, avatar_updated_at: updatedAt }).avatarUrl)
            .toBe(`/api/users/me/avatar?v=${updatedAt.getTime()}`);
    });

    it('preserves a disabled portfolio sharing setting', () => {
        expect(toUserDTO({ ...user, share_portfolio: false }).isSharingPortfolio).toBe(false);
    });
});
