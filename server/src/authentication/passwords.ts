/**
 * passwords.ts
 *
 * Passwords are stored in the database as hashes. Not plaintext.
 * Passwords are NEVER sent in the UserDTO
 * Look at homework 4
 */

import bcrypt from 'bcrypt';
import { BCRYPT_ROUNDS } from '../config';

export async function hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function passwordMatches(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
}