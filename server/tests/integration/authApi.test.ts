import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CASH } from '@wolfiehood/shared';
import { createApp } from '../../src/app';
import { useTestDatabase } from '../helpers/database';

const { query } = useTestDatabase();
const app = createApp({ logRequests: false });

beforeEach(async () => {
    await query('TRUNCATE users CASCADE');
});

describe('authentication and account endpoints', () => {
    it('registers an account with an avatar but does not log it in', async () => {
        const agent = request.agent(app);
        const avatar = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

        const response = await agent
            .post('/api/auth/register')
            .field('email', '  PERSON@example.com  ')
            .field('username', '  Person One  ')
            .field('password', 'password-123')
            .attach('avatar', avatar, { filename: 'avatar.png', contentType: 'image/png' });

        expect(response.status).toBe(201);
        expect(response.body).toMatchObject({
            email: 'person@example.com',
            username: 'Person One',
            isSharingPortfolio: true,
        });
        expect(response.body.avatarUrl).toMatch(/^\/api\/users\/me\/avatar\?v=/);
        expect(response.headers['set-cookie']).toBeUndefined();

        const [saved] = await query<{
            email: string;
            password_hash: string;
            avatar: Buffer;
            avatar_type: string;
            cash: string;
        }>('SELECT email, password_hash, avatar, avatar_type, cash FROM users');
        expect(saved.email).toBe('person@example.com');
        expect(saved.password_hash).not.toBe('password-123');
        expect(saved.avatar).toEqual(avatar);
        expect(saved.avatar_type).toBe('image/png');
        expect(Number(saved.cash)).toBe(DEFAULT_CASH);
        expect((await agent.get('/api/users/me')).status).toBe(401);

        await agent.post('/api/auth/login').send({
            email: 'person@example.com', password: 'password-123',
        }).expect(200);
        const avatarResponse = await agent.get('/api/users/me/avatar').expect(200);
        expect(avatarResponse.headers['content-type']).toMatch(/^image\/png/);
        expect(avatarResponse.headers['cache-control']).toBe('private, max-age=86400');
        expect(avatarResponse.headers['x-content-type-options']).toBe('nosniff');
        expect(Number(avatarResponse.headers['content-length'])).toBe(avatar.length);
    });

    it('rejects invalid credentials and duplicate email without inserting a row', async () => {
        const invalid = await request(app).post('/api/auth/register').send({
            email: 'not-an-email', username: 'Person', password: 'password-123',
        });
        expect(invalid.status).toBe(400);

        const missingUsername = await request(app).post('/api/auth/register').send({
            email: 'person@example.com', password: 'password-123',
        });
        expect(missingUsername.status).toBe(400);

        const shortPassword = await request(app).post('/api/auth/register').send({
            email: 'person@example.com', username: 'Person', password: 'short',
        });
        expect(shortPassword.status).toBe(400);

        expect(await query<{ count: string }>('SELECT count(*) FROM users').then(([row]) => row.count)).toBe('0');

        const registered = await request(app).post('/api/auth/register').send({
            email: 'person@example.com', username: 'Person', password: 'password-123',
        });
        expect(registered.status).toBe(201);

        const duplicate = await request(app).post('/api/auth/register').send({
            email: 'PERSON@example.com', username: 'Another', password: 'password-123',
        });
        expect(duplicate.status).toBe(409);
        expect(await query<{ count: string }>('SELECT count(*) FROM users').then(([row]) => row.count)).toBe('1');
    });

    it('logs in, serves the current account and avatar, then logs out', async () => {
        const agent = request.agent(app);
        await agent.post('/api/auth/register').send({
            email: 'person@example.com', username: 'Person', password: 'password-123',
        }).expect(201);

        const login = await agent.post('/api/auth/login').send({
            email: ' PERSON@example.com ', password: 'password-123',
        });
        expect(login.status).toBe(200);
        expect(login.headers['set-cookie']).toBeDefined();
        expect(login.body.email).toBe('person@example.com');

        expect((await agent.get('/api/users/me')).body.username).toBe('Person');
        await agent.get('/api/users/me/avatar').expect(404);

        const wrongPassword = await request(app).post('/api/auth/login').send({
            email: 'person@example.com', password: 'incorrect',
        });
        expect(wrongPassword.status).toBe(401);

        await agent.post('/api/auth/logout').expect(204);
        await agent.get('/api/users/me').expect(401);
    });

    it('rejects disallowed avatar types and oversized avatar uploads', async () => {
        const badType = await request(app)
            .post('/api/auth/register')
            .field('email', 'badtype@example.com')
            .field('username', 'Bad Type')
            .field('password', 'password-123')
            .attach('avatar', Buffer.from('plain text'), { filename: 'avatar.txt', contentType: 'text/plain' });
        expect(badType.status).toBe(400);

        const tooLarge = await request(app)
            .post('/api/auth/register')
            .field('email', 'large@example.com')
            .field('username', 'Large')
            .field('password', 'password-123')
            .attach('avatar', Buffer.alloc(1024 * 1024 + 1), { filename: 'large.png', contentType: 'image/png' });
        expect(tooLarge.status).toBe(400);
        expect(await query<{ count: string }>('SELECT count(*) FROM users').then(([row]) => row.count)).toBe('0');
    });
});
