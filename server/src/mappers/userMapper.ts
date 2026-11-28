// userMapper.ts
// Turns rows from database into UserDTO

import type { UserDTO } from '@wolfiehood/shared';

// What we want from the database
export interface UserRow {
    id: string;
    email: string;
    username: string;
    avatar_updated_at: Date | null;
    share_portfolio: boolean;
}

/** the columns toUserJSON reads, for a SELECT or a RETURNING */
export const USER_COLUMNS = 'id, username, email, avatar_updated_at, share_portfolio';

export function toUserDTO(row: UserRow): UserDTO {
    return {
        id: row.id,
        email: row.email,
        username: row.username,
        avatarUrl: row.avatar_updated_at
            ? `/api/users/me/avatar?v=${row.avatar_updated_at.getTime()}`
            : null,
        isSharingPortfolio: row.share_portfolio
    };
}