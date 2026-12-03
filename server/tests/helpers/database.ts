import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { Client } from 'pg';
import { afterAll, beforeAll, inject } from 'vitest';
import { closeDatabase, connectDatabase, query } from '../../src/dataHandler';

async function runMigrations(): Promise<void> {
    const migrationsDirectory = new URL('../../migrations/', import.meta.url);
    const files = (await readdir(migrationsDirectory))
        .filter((file) => /^\d+_.*\.sql$/.test(file))
        .sort();

    for (const file of files) {
        const sql = await readFile(new URL(file, migrationsDirectory), 'utf8');
        await query(sql);
    }
}

/** Creates an isolated database for this test file and drops it when finished. */
export function useTestDatabase({ migrate = true }: { migrate?: boolean } = {}) {
    let admin: Client;
    let databaseName: string;

    beforeAll(async () => {
        const baseUrl = inject('databaseUrl');
        admin = new Client({ connectionString: baseUrl });
        await admin.connect();
        databaseName = `wolfiehood_test_${randomUUID().replaceAll('-', '')}`;
        await admin.query(`CREATE DATABASE "${databaseName}"`);

        const databaseUrl = new URL(baseUrl);
        databaseUrl.pathname = `/${databaseName}`;
        connectDatabase(databaseUrl.toString());
        if (migrate) await runMigrations();
    });

    afterAll(async () => {
        await closeDatabase();
        if (admin) {
            await admin.query(`DROP DATABASE IF EXISTS "${databaseName}"`);
            await admin.end();
        }
    });

    return { query };
}
