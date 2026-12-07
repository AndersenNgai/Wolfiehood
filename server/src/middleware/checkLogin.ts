// checkLogin.ts
// See if the user is logged in

import type { NextFunction, Request, Response } from 'express';
import { TOKEN_COOKIE, verifyToken } from '../authentication/tokens';
import { HttpError } from './errorHandlers';

// User MUST be logged in
export function enforceLogin(req: Request, _res: Response, next: NextFunction): void {
    const userId = readUserId(req);
    if (userId === null) {
        next(new HttpError(401, '/log in/i'));
        return;
    }
    req.userId = userId;
    next();
}

// For use cases where guest can do it but logged in has more priveleges
export function optionalLogin(req: Request, _res: Response, next: NextFunction): void {
    const userId = readUserId(req);
    if (userId !== null) req.userId = userId;
    next();
}

function readUserId(req: Request): string | null {
    const token = req.cookies?.[TOKEN_COOKIE];
    const userId = typeof token === 'string' ? verifyToken(token) : null;
    return userId;
}

/**
 * For the controllers: the logged in user's id, as req.userId holds it. With
 * no req.userId there is nobody to act for, so the answer is a 401.
 */
export function currentUserId(req: Request): string {
    if (req.userId === undefined) throw new HttpError(401, 'You need to log in first.');
    return req.userId;
}