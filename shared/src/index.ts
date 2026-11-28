/**
 * index.ts
 *
 * DTOs are defined here!
 * 
 * In HW 4, things like export type Priority = 'High' | 'Medium' | 'Low'; were here
 */

export const MIN_PASSWORD_LENGTH = 8;

export const DEFAULT_CASH = 100000;

export const DEFAULT_LIST_NAME = 'Draft';

/** the avatar images the server accepts, and how large they may be */
export const AVATAR_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_AVATAR_BYTES = 1024 * 1024; // 1 MB

/** ----------------------- DTOs --------------------------- */

/** every error the server sends has this body */
export interface ErrorBody {
    error: string;
}

/** The logged in user. avatarUrl is null until they upload one. */
export interface UserDTO {
    id: string;
    username: string;
    email: string;
    avatarUrl: string | null;
    isSharingPortfolio: boolean;
}

/* Ignore the stuff below. I will implement lists at a later time






export interface ItemDTO { // One row of a list
    id: string;
    description: string;
    dateEntered: string;
    priority: Priority;
    targetDate: string | null;
    completed: boolean;
}

export interface ListDTO { // A whole list, sent only when it is opened for editing
    id: string;
    name: string;
    items: ItemDTO[];
}

export interface ListMetadata { // All the home screen needs to draw one card, never the items themselves
    id: string;
    name: string;
    itemCount: number;
    completedCount: number;
} */