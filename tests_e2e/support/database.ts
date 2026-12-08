import { Client } from 'pg';

export async function withE2EDatabase<T>(run: (database: Client) => Promise<T>): Promise<T> {
  const database = new Client({
    connectionString: process.env.E2E_DATABASE_URL
      ?? 'postgres://postgres:test-password@127.0.0.1:54100/postgres',
  });
  await database.connect();
  try {
    return await run(database);
  } finally {
    await database.end();
  }
}
