import { describe, expect, it } from 'vitest';
import { withTransaction } from '../../src/dataHandler';
import { useTestDatabase } from '../helpers/database';

const { query } = useTestDatabase();

describe('database schema and transaction helper', () => {
    it('applies the migrations and starts with the application tables empty', async () => {
        const tables = await query<{ table_name: string }>(
            `SELECT table_name FROM information_schema.tables
             WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`
        );
        const names = new Set(tables.map((table) => table.table_name));
        for (const name of [
            'stocks', 'prices', 'successful_price_imports', 'fundamentals',
            'users', 'holdings', 'trades', 'lists', 'list_items', 'comments',
            'list_likes', 'comment_likes',
        ]) {
            expect(names.has(name), `${name} table should exist`).toBe(true);
            const [{ count }] = await query<{ count: string }>(`SELECT count(*) FROM ${name}`);
            expect(count, `${name} should start empty`).toBe('0');
        }
    });

    it('parameterizes values and commits transaction work', async () => {
        const email = "it's-safe@example.com";
        await withTransaction(async (client) => {
            await client.query(
                'INSERT INTO users (email, username, password_hash) VALUES ($1, $2, $3)',
                [email, 'Safe', 'test-hash']
            );
        });

        const [row] = await query<{ email: string }>('SELECT email FROM users WHERE email = $1', [email]);
        expect(row.email).toBe(email);
    });

    it('rolls back all transaction work when the callback fails', async () => {
        await expect(withTransaction(async (client) => {
            await client.query(
                'INSERT INTO users (email, username, password_hash) VALUES ($1, $2, $3)',
                ['rollback@example.com', 'Rollback', 'test-hash']
            );
            throw new Error('force rollback');
        })).rejects.toThrow('force rollback');

        const [row] = await query<{ count: string }>(
            'SELECT count(*) FROM users WHERE email = $1', ['rollback@example.com']
        );
        expect(row.count).toBe('0');
    });
});
