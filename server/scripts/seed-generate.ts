import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATABASE_URL } from '../src/config';
import { closeDatabase, connectDatabase, query, withTransaction } from '../src/dataHandler';
import { seedReset } from './seed-reset';

const REQUIRED_MARKET_TABLES = ['stocks', 'prices', 'fundamentals'] as const;
const OTHER_ALLOWED_MARKET_TABLES = ['successful_price_imports'] as const;
const SEED_TABLES = ['users', 'holdings', 'trades', 'lists', 'list_items', 'comments', 'list_likes', 'comment_likes'] as const;
const CREATE_SEED_TABLES_SQL = new URL('../migrations/004_create_seed_tables.sql', import.meta.url);

interface TableRow {
    table_name: string;
    relkind: string;
}

async function main() {
    const seed = readSeed(process.argv.slice(2));
    connectDatabase(DATABASE_URL);
    try {
        await assertGeneratePreconditions();
        const sql = await readFile(CREATE_SEED_TABLES_SQL, 'utf8');
        await withTransaction(async (client) => {
            await client.query(sql);
        });
        await seedReset(seed);
        console.log(`Generated sample data with seed: ${seed}.`);
    } finally {
        await closeDatabase();
    }
}

async function assertGeneratePreconditions(): Promise<void> {
    const tables = await query<TableRow>(`
        SELECT relation.relname AS table_name, relation.relkind
        FROM pg_class AS relation
        JOIN pg_namespace AS schema ON schema.oid = relation.relnamespace
        WHERE schema.nspname = 'public' AND relation.relkind IN ('r', 'p')
    `);
    const ordinaryTables = new Map(tables.map((table) => [table.table_name, table.relkind]));
    const missing = REQUIRED_MARKET_TABLES.filter((name) => ordinaryTables.get(name) !== 'r');
    if (missing.length > 0) {
        throw new Error(`Cannot generate sample data. Table(s) missing: ${missing.join(', ')}.`);
    }

    const allowed = new Set<string>([
        ...REQUIRED_MARKET_TABLES,
        ...OTHER_ALLOWED_MARKET_TABLES,
    ]);
    const alreadyCreated = [...ordinaryTables.keys()].filter((name) => !allowed.has(name));
    const unexpectedKinds = [...ordinaryTables.entries()]
        .filter(([name, kind]) => allowed.has(name) && kind !== 'r')
        .map(([name]) => name);
    const presentSeedTables = SEED_TABLES.filter((name) => ordinaryTables.has(name));
    const problems = [...alreadyCreated, ...unexpectedKinds, ...presentSeedTables];
    if (problems.length > 0) {
        throw new Error(`Cannot generate sample data. Tables already exist or an unexpected table was found: ${[...new Set(problems)].join(', ')}.`);
    }
}

function readSeed(args: string[]): number {
    const flagIndex = args.findIndex((arg) => arg === '--seed');
    const inline = args.find((arg) => arg.startsWith('--seed='));
    const positional = args.find((arg) => /^-?\d+$/.test(arg));
    if (flagIndex < 0 && inline === undefined && process.env.npm_config_seed === undefined && positional === undefined) {
        return 1;
    }
    const raw = flagIndex >= 0
        ? args[flagIndex + 1]
        : inline?.slice('--seed='.length) ?? process.env.npm_config_seed ?? positional;
    if (raw === undefined || raw.trim() === '') {
        throw new Error('Seed must be an integer.');
    }
    const seed = Number(raw);
    if (!Number.isSafeInteger(seed)) throw new Error('Seed must be an integer.');
    return seed;
}

function isMainModule(): boolean {
    return process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
    main().catch((error: unknown) => {
        console.error(`Failed to generate sample data: ${error instanceof Error ? error.message : error}`);
        process.exitCode = 1;
    });
}