import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { query as databaseQuery } from '../../src/dataHandler';
import { errorHandler } from '../../src/middleware/errorHandlers';
import { requireTables } from '../../src/middleware/requireTables';
import { useTestDatabase } from '../helpers/database';

const { query } = useTestDatabase({ migrate: false });

function guardedApp(tableName: string) {
    const app = express();
    app.get('/check', requireTables(tableName), (_req, res) => res.send('passed'));
    app.use(errorHandler);
    return app;
}

describe('requireTables middleware', () => {
    it('allows an existing ordinary table', async () => {
        await query('CREATE TABLE ordinary_table (id integer PRIMARY KEY)');

        await request(guardedApp('ordinary_table')).get('/check').expect(200, 'passed');
    });

    it('does not treat a view or a missing relation as an ordinary table', async () => {
        await query('CREATE VIEW ordinary_view AS SELECT 1 AS id');

        const viewResponse = await request(guardedApp('ordinary_view')).get('/check');
        expect(viewResponse.status).toBe(503);
        expect(viewResponse.body.error).toContain('ordinary_view');

        const missingResponse = await request(guardedApp('table_that_is_not_there')).get('/check');
        expect(missingResponse.status).toBe(503);
        expect(missingResponse.body.error).toContain('table_that_is_not_there');
    });

    it('maps a PostgreSQL missing-relation error to a setup response', async () => {
        const app = express();
        app.get('/query', async (_req, res) => {
            await databaseQuery('SELECT * FROM relation_that_is_not_there');
            res.send('unreachable');
        });
        app.use(errorHandler);

        const response = await request(app).get('/query');
        expect(response.status).toBe(503);
        expect(response.body.error).toContain('Database setup not finished');
        expect(response.body.error).not.toContain('relation_that_is_not_there');
    });
});
