import EmbeddedPostgres from 'embedded-postgres';
import { Client } from 'pg';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { access, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SERVER_DIR = join(ROOT, 'server');
const CLIENT_DIR = join(ROOT, 'client');
const DATABASE_PORT = 54100;
const SERVER_PORT = 54101;
const CLIENT_PORT = 54102;
const DATABASE_USER = 'postgres';
const DATABASE_PASSWORD = 'test-password';
const DATABASE_URL = `postgres://${DATABASE_USER}:${DATABASE_PASSWORD}@127.0.0.1:${DATABASE_PORT}/postgres`;
const BASE_URL = `http://127.0.0.1:${CLIENT_PORT}`;

async function applyMigrations(database: Client) {
  const directory = join(SERVER_DIR, 'migrations');
  const files = (await readdir(directory)).filter(file => /^\d+_.*\.sql$/.test(file)).sort();
  for (const file of files) {
    await database.query(await readFile(join(directory, file), 'utf8'));
  }
}

async function seedMarketData(database: Client) {
  const stocks = [
    { symbol: 'AAPL', name: 'Apple Inc.', sector: 'Information Technology', type: 'stock', sp: true, dow: true, nasdaq: true, closes: [100, 120, 150] },
    { symbol: 'MSFT', name: 'Microsoft Corporation', sector: 'Information Technology', type: 'stock', sp: true, dow: true, nasdaq: true, closes: [200, 220, 240] },
    { symbol: 'TSLA', name: 'Tesla, Inc.', sector: 'Consumer Discretionary', type: 'stock', sp: true, dow: false, nasdaq: true, closes: [300, 240, 180] },
    { symbol: 'NVDA', name: 'NVIDIA Corporation', sector: 'Information Technology', type: 'stock', sp: true, dow: false, nasdaq: true, closes: [80, 120, 160] },
    { symbol: 'SPY', name: 'SPDR S&P 500 ETF Trust', sector: null, type: 'ETF', sp: false, dow: false, nasdaq: true, closes: [400, 440, 480] },
    { symbol: 'QQQ', name: 'Invesco QQQ Trust', sector: null, type: 'ETF', sp: false, dow: false, nasdaq: true, closes: [350, 390, 430] },
  ];
  const dates = ['2024-06-03', '2025-06-02', '2026-06-01'];

  for (const stock of stocks) {
    await database.query(
      `INSERT INTO stocks (symbol, name, sector, exchange, type, is_sp500, is_dow, is_nasdaq)
       VALUES ($1, $2, $3, 'NASDAQ', $4, $5, $6, $7)`,
      [stock.symbol, stock.name, stock.sector, stock.type, stock.sp, stock.dow, stock.nasdaq],
    );
    for (let index = 0; index < dates.length; index += 1) {
      const close = stock.closes[index];
      await database.query(
        `INSERT INTO prices (symbol, date, open, high, low, close, volume)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [stock.symbol, dates[index], close - 1, close + 2, close - 2, close, 1000000 + index * 1000],
      );
    }
  }

  await database.query(
    `INSERT INTO fundamentals (symbol, revenue, net_income, eps, assets, liabilities, equity)
     VALUES ('AAPL', 400000000000, 100000000000, 6.42, 350000000000, 250000000000, 100000000000)`,
  );
  const sampleOwner = randomUUID();
  await database.query(
    `INSERT INTO users (id, email, username, password_hash, share_portfolio, cash)
     VALUES ($1, 'sample-investor@example.test', 'Sample Investor', 'not-a-login-hash', true, 100000)`,
    [sampleOwner],
  );
  const sampleList = randomUUID();
  await database.query(
    `INSERT INTO lists (id, user_id, title, description, published_at)
     VALUES ($1, $2, 'Sample technology picks', 'Public E2E sample list', NOW())`,
    [sampleList, sampleOwner],
  );
  await database.query(
    `INSERT INTO list_items (list_id, symbol, rating, target_price, note, position)
     VALUES ($1, 'AAPL', 2, 200, 'Long-term pick', 0)`,
    [sampleList],
  );
}

async function waitFor(url: string, process: ChildProcess, label: string) {
  const deadline = Date.now() + 90000;
  let lastError: unknown;
  while (Date.now() < deadline) {
    if (process.exitCode !== null) {
      throw new Error(`${label} exited with code ${process.exitCode}.`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return;
      lastError = new Error(`${label} returned HTTP ${response.status}.`);
    } catch (error) {
      lastError = error;
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`${label} did not become ready: ${String(lastError)}`);
}

function startNode(args: string[], cwd: string, env: NodeJS.ProcessEnv) {
  const child = spawn(process.execPath, args, { cwd, env, stdio: 'ignore' });
  child.on('error', error => console.error('E2E child process error:', error));
  return child;
}

async function stopChildren(children: ChildProcess[]) {
  const running = children.filter(child => child.exitCode === null);
  const exits = running.map(child => new Promise<void>(resolve => {
    child.once('close', () => resolve());
  }));
  for (const child of running) child.kill();
  await Promise.all(exits);
}

export default async function globalSetup() {
  const databaseDir = await mkdtemp(join(tmpdir(), 'wolfiehood-playwright-'));
  const postgres = new EmbeddedPostgres({
    databaseDir,
    user: DATABASE_USER,
    password: DATABASE_PASSWORD,
    port: DATABASE_PORT,
    persistent: false,
    onLog: () => undefined,
    onError: error => console.error('E2E PostgreSQL:', error),
  });
  const children: ChildProcess[] = [];
  let postgresStarted = false;

  try {
    await postgres.initialise();
    await postgres.start();
    postgresStarted = true;
    const database = new Client({ connectionString: DATABASE_URL });
    await database.connect();
    try {
      await applyMigrations(database);
      await seedMarketData(database);
    } finally {
      await database.end();
    }

    const nodeModules = join(ROOT, 'node_modules');
    const tsxCli = join(nodeModules, 'tsx', 'dist', 'cli.mjs');
    const viteCli = join(nodeModules, 'vite', 'bin', 'vite.js');
    await Promise.all([access(tsxCli), access(viteCli)]);
    const env = {
      ...process.env,
      DATABASE_URL,
      PORT: String(SERVER_PORT),
      API_URL: `http://127.0.0.1:${SERVER_PORT}`,
      JWT_SECRET: 'playwright-only-secret',
      BCRYPT_ROUNDS: '4',
    };
    const server = startNode([tsxCli, 'src/server.ts'], SERVER_DIR, env);
    children.push(server);
    const client = startNode([viteCli, '--host', '127.0.0.1', '--port', String(CLIENT_PORT), '--strictPort'], CLIENT_DIR, env);
    children.push(client);
    await Promise.all([
      waitFor(`${env.API_URL}/api/market`, server, 'E2E API'),
      waitFor(BASE_URL, client, 'E2E client'),
    ]);

    process.env.E2E_DATABASE_URL = DATABASE_URL;
    process.env.E2E_BASE_URL = BASE_URL;
    return async () => {
      await stopChildren(children);
      await postgres.stop();
      await rm(databaseDir, { recursive: true, force: true });
    };
  } catch (error) {
    await stopChildren(children);
    if (postgresStarted) await postgres.stop();
    await rm(databaseDir, { recursive: true, force: true });
    throw error;
  }
}
