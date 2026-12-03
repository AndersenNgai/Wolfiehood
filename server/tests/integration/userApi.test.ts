import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { useTestDatabase } from '../helpers/database';

const { query } = useTestDatabase();
const app = createApp({ logRequests: false });

beforeEach(async () => {
    await query('TRUNCATE users CASCADE');
});

async function createLoggedInAgent() {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
        email: 'account@example.com', username: 'Before', password: 'password-123',
    }).expect(201);
    await agent.post('/api/auth/login').send({
        email: 'account@example.com', password: 'password-123',
    }).expect(200);
    return agent;
}

describe('PUT /api/users/me', () => {
    it('updates only supplied username and sharing fields', async () => {
        const agent = await createLoggedInAgent();

        const response = await agent.put('/api/users/me').send({
            username: '  Updated Name  ', isSharingPortfolio: false,
        }).expect(200);

        expect(response.body).toMatchObject({
            email: 'account@example.com',
            username: 'Updated Name',
            avatarUrl: null,
            isSharingPortfolio: false,
        });

        const [saved] = await query<{ username: string; share_portfolio: boolean }>(
            'SELECT username, share_portfolio FROM users WHERE email = $1', ['account@example.com']
        );
        expect(saved).toEqual({ username: 'Updated Name', share_portfolio: false });

        const sharingEnabled = await agent.put('/api/users/me').send({ isSharingPortfolio: true }).expect(200);
        expect(sharingEnabled.body.isSharingPortfolio).toBe(true);
    });

    it('treats omitted fields as unchanged and rejects a whitespace username', async () => {
        const agent = await createLoggedInAgent();
        const unchanged = await agent.put('/api/users/me').send({}).expect(200);
        expect(unchanged.body.username).toBe('Before');
        expect(unchanged.body.isSharingPortfolio).toBe(true);

        const invalid = await agent.put('/api/users/me').send({ username: ' \t  ' });
        expect(invalid.status).toBe(400);
        expect((await agent.get('/api/users/me')).body.username).toBe('Before');
    });

    it('accepts a multipart avatar replacement and returns an updated avatar URL', async () => {
        const agent = await createLoggedInAgent();
        const avatar = Buffer.concat([
            Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP'),
            Buffer.from('replacement image bytes'),
        ]);

        const response = await agent
            .put('/api/users/me')
            .field('username', 'With Avatar')
            .field('isSharingPortfolio', 'false')
            .attach('avatar', avatar, { filename: 'avatar.webp', contentType: 'image/webp' })
            .expect(200);

        expect(response.body.username).toBe('With Avatar');
        expect(response.body.isSharingPortfolio).toBe(false);
        expect(response.body.avatarUrl).toMatch(/^\/api\/users\/me\/avatar\?v=/);

        const avatarResponse = await agent.get('/api/users/me/avatar').expect(200);
        expect(avatarResponse.headers['content-type']).toMatch(/^image\/webp/);
        expect(Number(avatarResponse.headers['content-length'])).toBe(avatar.length);
        const [saved] = await query<{ avatar: Buffer; avatar_type: string }>(
            'SELECT avatar, avatar_type FROM users WHERE email = $1', ['account@example.com']
        );
        expect(saved.avatar).toEqual(avatar);
        expect(saved.avatar_type).toBe('image/webp');
    });

    it('rejects invalid avatar uploads without changing account fields', async () => {
        const agent = await createLoggedInAgent();
        const response = await agent
            .put('/api/users/me')
            .field('username', 'Should Not Save')
            .attach('avatar', Buffer.from('not an image'), { filename: 'avatar.gif', contentType: 'image/gif' });

        expect(response.status).toBe(400);
        expect((await agent.get('/api/users/me')).body.username).toBe('Before');

        const spoofedType = await agent
            .put('/api/users/me')
            .field('username', 'Also Should Not Save')
            .attach('avatar', Buffer.from('not a png'), { filename: 'avatar.png', contentType: 'image/png' });
        expect(spoofedType.status).toBe(400);
        expect(spoofedType.body.error).toContain('contents do not match');
        expect((await agent.get('/api/users/me')).body.username).toBe('Before');
    });

    it('requires the current password, enforces its length, and changes the hash', async () => {
        const agent = await createLoggedInAgent();

        await agent.put('/api/users/me').send({ newPassword: 'new-password-123' }).expect(400);
        await agent.put('/api/users/me').send({
            username: 'Must Not Partially Save',
            currentPassword: 'wrong-password', newPassword: 'new-password-123',
        }).expect(400);
        expect((await agent.get('/api/users/me')).body.username).toBe('Before');
        await agent.put('/api/users/me').send({
            currentPassword: 'password-123', newPassword: 'short',
        }).expect(400);
        const changed = await agent.put('/api/users/me').send({
            currentPassword: 'password-123',
            newPassword: 'new-password-123',
        }).expect(200);
        expect(changed.body.username).toBe('Before');

        await request(app).post('/api/auth/login').send({
            email: 'account@example.com', password: 'password-123',
        }).expect(401);
        await request(app).post('/api/auth/login').send({
            email: 'account@example.com', password: 'new-password-123',
        }).expect(200);
    });

    it('requires authentication', async () => {
        await request(app).put('/api/users/me').send({ username: 'No Session' }).expect(401);
    });
});
