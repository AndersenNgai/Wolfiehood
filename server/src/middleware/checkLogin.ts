// checkLogin.ts
// See if the user is logged in

import type { NextFunction, Request, Response } from 'express';
import { TOKEN_COOKIE, verifyToken } from '../authentication/tokens';
import { HttpError } from './errorHandlers';

export function checkLogin(req: Request, _res: Response, next: NextFunction): void {
    const token = req.cookies?.[TOKEN_COOKIE];
    const userId = typeof token === 'string' ? verifyToken(token) : null;

    if (userId === null) {
        next(new HttpError(401, '/log in/i'));
        return;
    }

    req.userId = userId;
    next();
}

/**
 * For the controllers: the logged in user's id, as req.userId holds it. With
 * no req.userId there is nobody to act for, so the answer is a 401.
 */
export function currentUserId(req: Request): string {
    if (req.userId === undefined) throw new HttpError(401, 'You need to log in first.');
    return req.userId;
}