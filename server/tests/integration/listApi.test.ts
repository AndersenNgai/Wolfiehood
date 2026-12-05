import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { useTestDatabase } from '../helpers/database';

const { query } = useTestDatabase();
const app = createApp({ logRequests: false });

beforeEach(async () => {
    await query('TRUNCATE stocks CASCADE');
    await query('TRUNCATE users CASCADE');
});

async function createLoggedInAgent(email = 'owner@example.com', username = 'Owner') {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({ email, username, password: 'password-123' }).expect(201);
    await agent.post('/api/auth/login').send({ email, password: 'password-123' }).expect(200);
    return agent;
}

async function userId(email: string): Promise<string> {
    const [user] = await query<{ id: string }>('SELECT id::text AS id FROM users WHERE email = $1', [email]);
    return user.id;
}

async function addStock(symbol: string, name = symbol) {
    await query(
        `INSERT INTO stocks (symbol, name, exchange, type) VALUES ($1, $2, 'NYSE', 'stock')`,
        [symbol, name]
    );
}

async function addList(ownerId: string, title: string, published: boolean, description: string | null = null) {
    const [list] = await query<{ id: string }>(`
        INSERT INTO lists (user_id, title, description, published_at)
        VALUES ($1, $2, $3, CASE WHEN $4 THEN NOW() ELSE NULL END)
        RETURNING id::text AS id
    `, [ownerId, title, description, published]);
    return list.id;
}

async function addListItem(listId: string, symbol: string, position = 0, rating = 0) {
    await query(`
        INSERT INTO list_items (list_id, symbol, rating, position)
        VALUES ($1::uuid, $2, $3, $4)
    `, [listId, symbol, rating, position]);
}

describe('list endpoints', () => {
    it('creates an owned empty Draft and requires login', async () => {
        await request(app).post('/api/lists').expect(401);

        const agent = await createLoggedInAgent();
        const response = await agent.post('/api/lists').expect(201);
        expect(response.body).toMatchObject({
            title: 'Draft',
            ownerId: await userId('owner@example.com'),
            ownerUsername: 'Owner',
            description: null,
            published: false,
            likesCount: 0,
            liked: false,
            items: [],
        });
        expect(response.body.id).toMatch(/^[0-9a-f-]{36}$/i);
    });

    it('updates a draft, orders items, maps ratings, and publishes with a date title', async () => {
        const agent = await createLoggedInAgent();
        await addStock('AAA', 'Alpha');
        await addStock('BBB', 'Beta');
        const created = await agent.post('/api/lists').expect(201);

        const unchanged = await agent.put(`/api/lists/${created.body.id}`).send({}).expect(200);
        expect(unchanged.body).toMatchObject({ title: 'Draft', published: false, items: [] });

        const updated = await agent.put(`/api/lists/${created.body.id}`).send({
            description: 'Quality companies',
            items: [
                { symbol: 'BBB', name: 'untrusted name', rating: 'BUY', targetPrice: 42.5, note: 'Second' },
                { symbol: 'AAA', name: 'ignored', rating: 'STRONGBUY', targetPrice: null, note: null },
            ],
            published: true,
        }).expect(200);

        expect(updated.body).toMatchObject({
            description: 'Quality companies',
            published: true,
            items: [
                { symbol: 'BBB', name: 'Beta', rating: 'BUY', targetPrice: 42.5, note: 'Second' },
                { symbol: 'AAA', name: 'Alpha', rating: 'STRONGBUY', targetPrice: null, note: null },
            ],
        });
        expect(updated.body.title).toMatch(/^[A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} [AP]M$/);

        await agent.put(`/api/lists/${created.body.id}`).send({ description: 'After publish' }).expect(400);
    });

    it('rejects publishing an empty draft and duplicate or unknown symbols', async () => {
        const agent = await createLoggedInAgent();
        const stranger = await createLoggedInAgent('stranger@example.com', 'Stranger');
        const created = await agent.post('/api/lists').expect(201);
        await stranger.put(`/api/lists/${created.body.id}`).send({ description: 'Not mine' }).expect(403);
        await agent.put(`/api/lists/${created.body.id}`).send({ published: true }).expect(400);

        await addStock('AAA');
        const duplicates = await agent.put(`/api/lists/${created.body.id}`).send({
            items: [
                { symbol: 'AAA', rating: 'BUY' },
                { symbol: 'aaa', rating: 'SELL' },
            ],
        }).expect(400);
        expect(duplicates.body.error).toContain('more than once');

        await agent.put(`/api/lists/${created.body.id}`).send({
            items: [{ symbol: 'MISSING', rating: 'BUY' }],
        }).expect(400);
    });

    it('finds visible lists with combined filters and pages sorted results', async () => {
        const ownerAgent = await createLoggedInAgent('owner@example.com', 'Owner One');
        const owner = await userId('owner@example.com');
        const otherAgent = await createLoggedInAgent('other@example.com', 'Other Two');
        const other = await userId('other@example.com');
        await addStock('AAA', 'Alpha');
        await addStock('BBB', 'Beta');

        const publishedOne = await addList(owner, 'Published One', true, 'First');
        const publishedTwo = await addList(other, 'Published Two', true, 'Second');
        const ownDraft = await addList(owner, 'Draft', false, 'Private');
        const otherDraft = await addList(other, 'Draft', false, 'Hidden');
        await addListItem(publishedOne, 'AAA');
        await addListItem(publishedTwo, 'AAA');
        await addListItem(publishedTwo, 'BBB', 1);
        await addListItem(ownDraft, 'AAA');
        await addListItem(otherDraft, 'AAA');

        const guest = await request(app).get('/api/lists').expect(200);
        expect(guest.body.totalCount).toBe(2);
        expect(guest.body.lists.map((list: { id: string }) => list.id)).not.toContain(otherDraft);

        const ownLists = await ownerAgent.get('/api/lists').expect(200);
        expect(ownLists.body.totalCount).toBe(2);
        expect(ownLists.body.lists.map((list: { id: string }) => list.id)).toContain(ownDraft);

        const combined = await request(app).get('/api/lists')
            .query({ ownerUsername: 'other', symbol: 'aaa', sort: 'stocks-hi-lo', page: 1 }).expect(200);
        expect(combined.body.totalCount).toBe(1);
        expect(combined.body.lists[0]).toMatchObject({ id: publishedTwo, stocksCount: 2, previewSymbols: ['AAA', 'BBB'] });

        const ownerDraftSearch = await ownerAgent.get('/api/lists').query({ symbol: 'AAA' }).expect(200);
        expect(ownerDraftSearch.body.lists.map((list: { id: string }) => list.id).sort())
            .toEqual([publishedOne, publishedTwo, ownDraft].sort());

        for (let index = 0; index < 26; index++) await addList(owner, `Page ${index}`, true);
        const pageTwo = await ownerAgent.get('/api/lists').query({ page: 2 }).expect(200);
        expect(pageTwo.body.totalCount).toBe(28);
        expect(pageTwo.body.totalPages).toBe(2);
        expect(pageTwo.body.lists).toHaveLength(3);
    });

    it('supports each documented list sort direction', async () => {
        await createLoggedInAgent('zulu@example.com', 'Zulu');
        await createLoggedInAgent('alpha@example.com', 'Alpha');
        await createLoggedInAgent('middle@example.com', 'Middle');
        const zulu = await userId('zulu@example.com');
        const alpha = await userId('alpha@example.com');
        const middle = await userId('middle@example.com');
        await addStock('AAA');
        await addStock('BBB');
        await addStock('CCC');

        const a = await addList(zulu, 'A', true);
        const b = await addList(alpha, 'B', true);
        const c = await addList(middle, 'C', true);
        await query('UPDATE lists SET updated_at = $2::timestamptz WHERE id = $1', [a, '2026-01-01T00:00:00Z']);
        await query('UPDATE lists SET updated_at = $2::timestamptz WHERE id = $1', [b, '2026-02-01T00:00:00Z']);
        await query('UPDATE lists SET updated_at = $2::timestamptz WHERE id = $1', [c, '2026-03-01T00:00:00Z']);
        await addListItem(a, 'AAA');
        await addListItem(b, 'AAA', 0);
        await addListItem(b, 'BBB', 1);
        await addListItem(c, 'AAA', 0);
        await addListItem(c, 'BBB', 1);
        await addListItem(c, 'CCC', 2);

        await query('INSERT INTO list_likes (user_id, list_id) VALUES ($1, $2), ($3, $2)', [alpha, a, middle]);
        await query('INSERT INTO list_likes (user_id, list_id) VALUES ($1, $2)', [zulu, b]);
        await query('INSERT INTO comments (user_id, list_id, content) VALUES ($1, $2, $3)', [alpha, a, 'A comment']);
        await query('INSERT INTO comments (user_id, list_id, content) VALUES ($1, $2, $3), ($4, $2, $5)',
            [zulu, b, 'B comment one', middle, 'B comment two']);

        async function sortedSymbols(sort: string) {
            const response = await request(app).get('/api/lists').query({ sort }).expect(200);
            return response.body.lists.map((list: { id: string }) => list.id);
        }

        expect(await sortedSymbols('date-new-old')).toEqual([c, b, a]);
        expect(await sortedSymbols('date-old-new')).toEqual([a, b, c]);
        expect(await sortedSymbols('likes-hi-lo')).toEqual([a, b, c]);
        expect(await sortedSymbols('likes-lo-hi')).toEqual([c, b, a]);
        expect(await sortedSymbols('comments-hi-lo')).toEqual([b, a, c]);
        expect(await sortedSymbols('comments-lo-hi')).toEqual([c, a, b]);
        expect(await sortedSymbols('owner-a-z')).toEqual([b, c, a]);
        expect(await sortedSymbols('owner-z-a')).toEqual([a, c, b]);
        expect(await sortedSymbols('stocks-hi-lo')).toEqual([c, b, a]);
        expect(await sortedSymbols('stocks-lo-hi')).toEqual([a, b, c]);
    });

    it('returns published details to guests and hides another user’s draft', async () => {
        const ownerAgent = await createLoggedInAgent();
        const owner = await userId('owner@example.com');
        const published = await addList(owner, 'Public', true, 'Visible');
        const draft = await addList(owner, 'Draft', false, 'Private');
        await addStock('AAA', 'Alpha');
        await addListItem(published, 'AAA', 0, 1);
        await addListItem(draft, 'AAA');

        const publicDetails = await request(app).get(`/api/lists/${published}`).expect(200);
        expect(publicDetails.body).toMatchObject({
            id: published, title: 'Public', published: true, liked: false,
            items: [{ symbol: 'AAA', name: 'Alpha', rating: 'BUY' }],
        });
        await request(app).get(`/api/lists/${draft}`).expect(404);
        expect((await ownerAgent.get(`/api/lists/${draft}`).expect(200)).body.id).toBe(draft);
    });

    it('deep copies an accessible list into a new owned Draft', async () => {
        const ownerAgent = await createLoggedInAgent();
        const owner = await userId('owner@example.com');
        const otherAgent = await createLoggedInAgent('other@example.com', 'Other');
        const other = await userId('other@example.com');
        await addStock('AAA', 'Alpha');
        const publicList = await addList(owner, 'Public', true, 'Copy this description');
        const privateDraft = await addList(other, 'Draft', false, 'Private description');
        await addListItem(publicList, 'AAA', 4, -1);

        const copy = await otherAgent.post(`/api/lists/${publicList}/duplicate`).expect(201);
        expect(copy.body).toMatchObject({
            title: 'Draft', ownerId: other, description: 'Copy this description', published: false,
            items: [{ symbol: 'AAA', rating: 'SELL' }],
        });
        expect(copy.body.id).not.toBe(publicList);

        await ownerAgent.post(`/api/lists/${privateDraft}/duplicate`).expect(404);
    });

    it('toggles likes and deletes an owned list with its dependent comments and likes', async () => {
        const ownerAgent = await createLoggedInAgent();
        const owner = await userId('owner@example.com');
        const otherAgent = await createLoggedInAgent('other@example.com', 'Other');
        const other = await userId('other@example.com');
        const listId = await addList(owner, 'Public', true);
        await addStock('AAA');
        await addListItem(listId, 'AAA');
        const [comment] = await query<{ id: string }>(`
            INSERT INTO comments (user_id, list_id, content)
            VALUES ($1, $2, 'A comment') RETURNING id::text AS id
        `, [owner, listId]);

        expect(await otherAgent.put(`/api/lists/${listId}/like`).expect(200).then((r) => r.body))
            .toEqual({ likesCount: 1, liked: true });
        expect(await otherAgent.put(`/api/lists/${listId}/like`).expect(200).then((r) => r.body))
            .toEqual({ likesCount: 0, liked: false });
        await query('INSERT INTO list_likes (user_id, list_id) VALUES ($1, $2)', [other, listId]);
        await query('INSERT INTO comment_likes (user_id, comment_id) VALUES ($1, $2)', [other, comment.id]);

        const summary = await request(app).get('/api/lists').query({ symbol: 'AAA' }).expect(200);
        expect(summary.body.lists).toContainEqual(expect.objectContaining({
            id: listId, stocksCount: 1, likesCount: 1, commentsCount: 1, previewSymbols: ['AAA'],
        }));

        await otherAgent.delete(`/api/lists/${listId}`).expect(403);
        await ownerAgent.delete(`/api/lists/${listId}`).expect(204);
        expect(await query('SELECT 1 FROM lists WHERE id = $1', [listId])).toHaveLength(0);
        expect(await query('SELECT 1 FROM list_items WHERE list_id = $1', [listId])).toHaveLength(0);
        expect(await query('SELECT 1 FROM comments WHERE id = $1', [comment.id])).toHaveLength(0);
        expect(await query('SELECT 1 FROM list_likes WHERE list_id = $1', [listId])).toHaveLength(0);
        expect(await query('SELECT 1 FROM comment_likes WHERE comment_id = $1', [comment.id])).toHaveLength(0);
        await ownerAgent.delete(`/api/lists/${listId}`).expect(404);
    });
});
