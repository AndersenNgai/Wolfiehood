/**
 * User-specific endpoints.
 */
import type { Request, Response } from 'express';
import { MIN_PASSWORD_LENGTH, type UserDTO } from '@wolfiehood/shared';
import { query, withTransaction } from '../dataHandler';
import { toUserDTO, USER_COLUMNS, type UserRow } from '../mappers/userMapper';
import { currentUserId } from '../middleware/checkLogin';
import { HttpError } from '../middleware/errorHandlers';
import { hashPassword, passwordMatches } from '../authentication/passwords';

// Use case 2.3
interface AccountUpdateRequest {
    username?: unknown;
    isSharingPortfolio?: unknown;
    currentPassword?: unknown;
    newPassword?: unknown;
}
interface AccountUpdate {
    username?: string;
    share_portfolio?: boolean;
    password_hash?: string;
}

/** GET /api/users/me, which is also how the client asks "am I logged in?" */
export async function getMe(req: Request, res: Response<UserDTO>) {
    const [user] = await query<UserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [currentUserId(req)]);
    res.json(toUserDTO(existing(user)));
}

/** GET /api/users/me/avatar, the image itself */
export async function getAvatar(req: Request, res: Response) {
    const [user] = await query<{ avatar: Buffer | null; avatar_type: string | null }>(
        'SELECT avatar, avatar_type FROM users WHERE id = $1', [currentUserId(req)]);
    sendAvatar(existing(user), res, true);
}

/** GET /api/users/:id/avatar. Get anyone's avatar */
export async function getAvatarById(req: Request, res: Response) {
    const id = req.params.id;
    if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
        throw new HttpError(404, 'Avatar not found.');
    }
    const [user] = await query<{ avatar: Buffer | null; avatar_type: string | null }>(
        'SELECT avatar, avatar_type FROM users WHERE id = $1::uuid', [id]);
    sendAvatar(user, res, false);
}

function sendAvatar(
    user: { avatar: Buffer | null; avatar_type: string | null } | undefined,
    res: Response,
    isOwnAvatar: boolean,
) {
    if (!user) throw new HttpError(404, 'Avatar not found.');
    if (user.avatar === null || user.avatar_type === null) {
        throw new HttpError(404, isOwnAvatar ? 'You have not uploaded an avatar.' : 'Avatar not found.');
    }
    res.type(user.avatar_type)
        .set('Cache-Control', isOwnAvatar ? 'private, max-age=86400' : 'public, max-age=86400')
        .set('X-Content-Type-Options', 'nosniff')
        .send(user.avatar);
}

/** PUT /api/users/me  */
// Use case 2.3
export async function updateAccount(req: Request, res: Response<UserDTO>) {
    const userId = currentUserId(req);
    const body = (req.body ?? {}) as AccountUpdateRequest;
    const update: AccountUpdate = {};

    if (body.username !== undefined) {
        if (typeof body.username !== 'string' || body.username.trim() === '') {
            throw new HttpError(400, 'Username is all whitespace!');
        }
        update.username = body.username.trim();
    }

    const portfolioSharing = readPortfolioSharingStatus(body.isSharingPortfolio);
    if (portfolioSharing !== undefined) update.share_portfolio = portfolioSharing;

    if (body.newPassword !== undefined) {
        if (typeof body.newPassword !== 'string') {
            throw new HttpError(400, 'New password must be a string.');
        }
        if (body.newPassword.length < MIN_PASSWORD_LENGTH) {
            throw new HttpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
        }
        if (typeof body.currentPassword !== 'string' || body.currentPassword.length === 0) {
            throw new HttpError(400, 'Current password is necessary to change password.');
        }
    }

    const user = await withTransaction(async (client) => {
        const result = await client.query<UserRow & { password_hash: string }>(
            `SELECT ${USER_COLUMNS}, password_hash FROM users WHERE id = $1 FOR UPDATE`,
            [userId]
        );
        const currentUser = existing(result.rows[0]);

        if (body.newPassword !== undefined) {
            const currentPasswordIsCorrect = await passwordMatches(body.currentPassword as string, currentUser.password_hash);
            if (!currentPasswordIsCorrect) {
                throw new HttpError(400, 'Incorrect current password.');
            }
            update.password_hash = await hashPassword(body.newPassword as string);
        }

        const assignments: string[] = [];
        const values: unknown[] = [];
        const addValue = (column: string, value: unknown) => {
            values.push(value);
            assignments.push(`${column} = $${values.length}`);
        };

        if (update.username !== undefined) addValue('username', update.username);
        if (update.share_portfolio !== undefined) addValue('share_portfolio', update.share_portfolio);
        if (update.password_hash !== undefined) addValue('password_hash', update.password_hash);
        if (req.file) {
            addValue('avatar', req.file.buffer);
            addValue('avatar_type', req.file.mimetype);
            assignments.push('avatar_updated_at = NOW()');
        }

        if (assignments.length > 0) {
            values.push(userId);
            await client.query(
                `UPDATE users SET ${assignments.join(', ')} WHERE id = $${values.length}`,
                values
            );
        }

        const updated = await client.query<UserRow>(
            `SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [userId]
        );
        return existing(updated.rows[0]);
    });

    res.status(200).json(toUserDTO(user));
}

function readPortfolioSharingStatus(value: unknown): boolean | undefined {
    if (value === undefined) return undefined;
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    throw new HttpError(400, 'isSharingPortfolio must be true or false.');
}

/**
 * The token said who this is, but the account may have gone since it was made,
 * in which case the token is no longer good for anything.
 */
function existing<Row>(user: Row | undefined): Row {
    if (user === undefined) throw new HttpError(401, 'You need to log in first.');
    return user;
}