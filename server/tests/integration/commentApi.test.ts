import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { useTestDatabase } from '../helpers/database';

const { query } = useTestDatabase();
const app = createApp({ logRequests: false });

beforeEach(async () => {
    await query('TRUNCATE stocks CASCADE');
    await query('TRUNCATE users CASCADE');
    await query("INSERT INTO stocks (symbol, name, exchange, type) VALUES ('AAA', 'Alpha', 'NYSE', 'stock')");
});

async function loggedIn(email: string, username: string) {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({ email, username, password: 'password-123' }).expect(201);
    await agent.post('/api/auth/login').send({ email, password: 'password-123' }).expect(200);
    return agent;
}

describe('comment endpoints', () => {
    it('posts comments and one-level replies, returns them newest first, and prevents deeper replies', async () => {
        const author = await loggedIn('author@example.com', 'Author');
        const guest = await loggedIn('guest@example.com', 'Guest');
        const parent = await author.post('/api/comments').send({ targetType: 'STOCK', targetId: 'AAA', text: 'First' }).expect(201);
        const reply = await guest.post('/api/comments').send({
            targetType: 'STOCK', targetId: 'AAA', parentId: parent.body.id, text: 'Reply',
        }).expect(201);
        expect(reply.body).toMatchObject({ parentId: parent.body.id, text: 'Reply', replies: [] });
        await author.post('/api/comments').send({
            targetType: 'STOCK', targetId: 'AAA', parentId: reply.body.id, text: 'Too deep',
        }).expect(404);

        const comments = await request(app).get('/api/comments?targetType=STOCK&targetId=AAA').expect(200);
        expect(comments.body).toMatchObject({ count: 2, comments: [{ id: parent.body.id, replies: [{ id: reply.body.id }] }] });
        await author.delete(`/api/comments/${parent.body.id}`).expect(204);
        const empty = await request(app).get('/api/comments?targetType=STOCK&targetId=AAA').expect(200);
        expect(empty.body.count).toBe(0);
    });

    it('validates text, restricts edit/delete to the author, and marks edits', async () => {
        const owner = await loggedIn('owner@example.com', 'Owner');
        const stranger = await loggedIn('stranger@example.com', 'Stranger');
        await owner.post('/api/comments').send({ targetType: 'STOCK', targetId: 'AAA', text: '   ' }).expect(400);
        await owner.post('/api/comments').send({ targetType: 'STOCK', targetId: 'AAA', text: 'x'.repeat(1001) }).expect(400);
        const created = await owner.post('/api/comments').send({ targetType: 'STOCK', targetId: 'AAA', text: 'Original' }).expect(201);

        await stranger.put(`/api/comments/${created.body.id}`).send({ text: 'Changed' }).expect(403);
        const edited = await owner.put(`/api/comments/${created.body.id}`).send({ text: 'Changed' }).expect(200);
        expect(edited.body).toMatchObject({ text: 'Changed', edited: true });
        await stranger.delete(`/api/comments/${created.body.id}`).expect(403);
        await owner.delete(`/api/comments/${created.body.id}`).expect(204);
        await request(app).get('/api/comments?targetType=STOCK&targetId=AAA').expect(200).then((res) => expect(res.body.count).toBe(0));
    });

    it('toggles a like once per user and sorts comments by likes', async () => {
        const author = await loggedIn('author@example.com', 'Author');
        const liker = await loggedIn('liker@example.com', 'Liker');
        const comment = await author.post('/api/comments').send({ targetType: 'STOCK', targetId: 'AAA', text: 'Popular opinion' }).expect(201);
        await author.post('/api/comments').send({ targetType: 'STOCK', targetId: 'AAA', text: 'Newer, not liked' }).expect(201);
        await liker.put(`/api/comments/${comment.body.id}/like`).expect(200).expect(({ body }) => expect(body).toEqual({ likesCount: 1, liked: true }));
        const popular = await request(app).get('/api/comments?targetType=STOCK&targetId=AAA&sort=mostLiked').expect(200);
        expect(popular.body.comments[0].id).toBe(comment.body.id);
        await liker.put(`/api/comments/${comment.body.id}/like`).expect(200).expect(({ body }) => expect(body).toEqual({ likesCount: 0, liked: false }));
    });

    it('sorts parents by popularity but keeps replies chronological', async () => {
        const author = await loggedIn('author@example.com', 'Author');
        const firstLiker = await loggedIn('first@example.com', 'First');
        const secondLiker = await loggedIn('second@example.com', 'Second');
        const parentA = await author.post('/api/comments').send({ targetType: 'STOCK', targetId: 'AAA', text: 'Parent A' }).expect(201);
        const parentB = await author.post('/api/comments').send({ targetType: 'STOCK', targetId: 'AAA', text: 'Parent B' }).expect(201);
        const olderReply = await author.post('/api/comments').send({
            targetType: 'STOCK', targetId: 'AAA', parentId: parentA.body.id, text: 'Older reply',
        }).expect(201);
        const newerReply = await author.post('/api/comments').send({
            targetType: 'STOCK', targetId: 'AAA', parentId: parentA.body.id, text: 'Newer reply',
        }).expect(201);

        await query("UPDATE comments SET created_at = CASE id WHEN $1::uuid THEN NOW() - INTERVAL '4 days' WHEN $2::uuid THEN NOW() - INTERVAL '3 days' WHEN $3::uuid THEN NOW() - INTERVAL '2 days' ELSE NOW() - INTERVAL '1 day' END WHERE id = ANY($4::uuid[])", [
            parentA.body.id, parentB.body.id, olderReply.body.id,
            [parentA.body.id, parentB.body.id, olderReply.body.id, newerReply.body.id],
        ]);
        await firstLiker.put(`/api/comments/${parentA.body.id}/like`).expect(200);
        await firstLiker.put(`/api/comments/${parentB.body.id}/like`).expect(200);
        await secondLiker.put(`/api/comments/${parentB.body.id}/like`).expect(200);
        await firstLiker.put(`/api/comments/${newerReply.body.id}/like`).expect(200);

        const response = await request(app).get('/api/comments?targetType=STOCK&targetId=AAA&sort=mostLiked').expect(200);
        expect(response.body.comments.map((comment: { id: string }) => comment.id)).toEqual([parentB.body.id, parentA.body.id]);
        expect(response.body.comments[1].replies.map((reply: { id: string }) => reply.id))
            .toEqual([olderReply.body.id, newerReply.body.id]);
    });

    it('allows comments on published lists but rejects private drafts', async () => {
        const author = await loggedIn('author@example.com', 'Author');
        const [user] = await query<{ id: string }>('SELECT id::text AS id FROM users WHERE email = $1', ['author@example.com']);
        const [draft] = await query<{ id: string }>(
            "INSERT INTO lists (user_id, title) VALUES ($1::uuid, 'Draft') RETURNING id::text AS id", [user.id]
        );
        const [published] = await query<{ id: string }>(`
            INSERT INTO lists (user_id, title, published_at) VALUES ($1::uuid, 'Published', NOW()) RETURNING id::text AS id
        `, [user.id]);

        await author.post('/api/comments').send({ targetType: 'LIST', targetId: draft.id, text: 'Private list comment' }).expect(404);
        await author.get(`/api/comments?targetType=LIST&targetId=${draft.id}`).expect(404);
        await author.post('/api/comments').send({ targetType: 'LIST', targetId: published.id, text: 'Public list comment' }).expect(201);
    });
});
