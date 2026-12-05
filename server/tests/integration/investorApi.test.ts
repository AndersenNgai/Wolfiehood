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

async function addUser(email: string, username: string, share = true) {
    const [user] = await query<{ id: string }>(`
        INSERT INTO users (email, username, password_hash, share_portfolio, cash)
        VALUES ($1, $2, 'hash', $3, 100000) RETURNING id::text AS id
    `, [email, username, share]);
    return user.id;
}

describe('investor endpoints', () => {
    it('searches, sorts, and paginates investors while placing private portfolios after shared ones', async () => {
        const shared = await addUser('shared@example.com', 'Shared');
        await addUser('private@example.com', 'Private', false);
        await query("UPDATE users SET cash = 110000 WHERE id = $1::uuid", [shared]);
        await query("INSERT INTO lists (user_id, title, published_at) VALUES ($1::uuid, 'Published', NOW())", [shared]);

        const response = await request(app).get('/api/investors?page=1').expect(200);
        expect(response.body.investors[0]).toMatchObject({ id: shared, username: 'Shared', totalReturnPercent: 10, publishedListsCount: 1 });
        expect(response.body.investors[1]).toMatchObject({ username: 'Private', totalReturnPercent: null });

        const searched = await request(app).get('/api/investors?username=priv&sort=usernameaz').expect(200);
        expect(searched.body).toMatchObject({ totalCount: 1, investors: [expect.objectContaining({ username: 'Private' })] });
    });

    it('returns a public profile with sorted holdings and published lists, but hides private holdings', async () => {
        const investor = await addUser('investor@example.com', 'Investor');
        const privateInvestor = await addUser('private@example.com', 'Private', false);
        await query("INSERT INTO prices (symbol, date, open, high, low, close, volume) VALUES ('AAA', '2026-12-04', 9, 12, 9, 12, 100)");
        await query("INSERT INTO holdings (user_id, symbol, shares, average_cost) VALUES ($1::uuid, 'AAA', 2, 10), ($2::uuid, 'AAA', 8, 8)", [investor, privateInvestor]);
        await query("INSERT INTO lists (user_id, title, published_at) VALUES ($1::uuid, 'Visible', NOW()), ($1::uuid, 'Draft', NULL)", [investor]);

        const profile = await request(app).get(`/api/investors/${investor}`).expect(200);
        expect(profile.body).toMatchObject({ id: investor, isSharingPortfolio: true, holdings: [{ symbol: 'AAA', shares: 2, price: 12 }], publishedLists: [{ title: 'Visible' }] });
        expect(profile.body.publishedLists).toHaveLength(1);
        const hidden = await request(app).get(`/api/investors/${privateInvestor}`).expect(200);
        expect(hidden.body).toMatchObject({ isSharingPortfolio: false, totalReturnPercent: null, holdings: null });
    });

    it('returns 404 for an unknown investor', async () => {
        await request(app).get('/api/investors/20000000-0000-4000-8000-000000000099').expect(404);
    });
});
