import EmbeddedPostgres from 'embedded-postgres';
import type { TestProject } from 'vitest/node';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

declare module 'vitest' {
    export interface ProvidedContext {
        databaseUrl: string;
    }
}

const PORT = 54200;
const USER = 'postgres';
const PASSWORD = 'test-password';

export default async function setup({ provide }: TestProject) {
    const databaseDir = await mkdtemp(join(tmpdir(), 'wolfiehood-vitest-'));
    const postgres = new EmbeddedPostgres({
        databaseDir,
        user: USER,
        password: PASSWORD,
        port: PORT,
        persistent: false,
        onLog: () => undefined,
        onError: (error) => console.error('Embedded PostgreSQL:', error),
    });

    try {
        await postgres.initialise();
        await postgres.start();
    } catch (error) {
        await rm(databaseDir, { recursive: true, force: true });
        throw error;
    }

    provide('databaseUrl', `postgres://${USER}:${PASSWORD}@127.0.0.1:${PORT}/postgres`);

    return async () => {
        await postgres.stop();
        await rm(databaseDir, { recursive: true, force: true });
    };
}
