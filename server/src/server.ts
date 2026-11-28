// server.ts
// This is the entry point to the entire server

import { createApp } from './app';
import { DATABASE_URL, PORT } from './config';
import { connectDatabase, query } from './dataHandler';

connectDatabase(DATABASE_URL);
try {
    await query('SELECT 1'); // See if the database even exists
    console.log('Connected to PostgreSQL');
} catch (error) {
    console.error('Could not connect to PostgreSQL. Is it running, and is DATABASE_URL in server/.env right?');
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
}

createApp().listen(PORT, () => {
    console.log(`Wolfiehood API listening on http://localhost:${PORT}`);
});