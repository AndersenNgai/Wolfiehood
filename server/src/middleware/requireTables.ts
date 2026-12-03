import type { NextFunction, Request, Response } from 'express';
import { query } from '../dataHandler';
import { HttpError } from './errorHandlers';

/**
 * Before a controller queries a table(s), see that the table(s) actually exists
 * For instance, the server receives a request before any import scripts have been run
 */
export function requireTables(...tableNames: string[]) {
    // Returns a function
    return async (_req: Request, _res: Response, next: NextFunction): Promise<void> => {
        const missing: string[] = [];
        for (const tableName of tableNames) {
            const [result] = await query<{ exists: boolean }>(
                `SELECT COALESCE(
                    (SELECT relkind = 'r'
                     FROM pg_class
                     WHERE oid = to_regclass($1)),
                    FALSE
                ) AS exists`,
                [tableName]
            );
            if (!result?.exists) missing.push(tableName);
        }
        if (missing.length > 0)
            throw new HttpError(
                503,
                `Database setup is incomplete; missing table(s): ${missing.join(', ')}. Follow the setup instructions in README.md.`
            );
        next();
    };
}