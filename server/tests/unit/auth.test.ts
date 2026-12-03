import { describe, expect, it } from 'vitest';
import { hashPassword, passwordMatches } from '../../src/authentication/passwords';
import { signToken, verifyToken } from '../../src/authentication/tokens';

describe('password helpers', () => {
    it('stores a bcrypt hash and verifies only the matching password', async () => {
        const hash = await hashPassword('correct horse battery staple');

        expect(hash).not.toBe('correct horse battery staple');
        expect(await passwordMatches('correct horse battery staple', hash)).toBe(true);
        expect(await passwordMatches('wrong password', hash)).toBe(false);
    });
});

describe('authentication tokens', () => {
    it('round trips a user id', () => {
        const token = signToken('user-id-123');
        expect(verifyToken(token)).toBe('user-id-123');
    });

    it('rejects damaged and empty tokens', () => {
        const validToken = signToken('user-id-123');
        const alteredToken = `${validToken.slice(0, -1)}${validToken.endsWith('a') ? 'b' : 'a'}`;

        expect(verifyToken('not.a.valid.token')).toBeNull();
        expect(verifyToken('')).toBeNull();
        expect(verifyToken(alteredToken)).toBeNull();
    });
});
