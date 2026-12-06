// Checks account forms BEFORE sending (instant feedback). The server checks the same rules again.
import { AVATAR_TYPES, MAX_AVATAR_BYTES, MIN_PASSWORD_LENGTH } from '@wolfiehood/shared';

/** field name -> message. Empty object = all good. */
export type FieldErrors = Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function checkEmail(email: string): string | null {
  if (!email.trim()) return 'Email is required.';
  if (!EMAIL.test(email.trim())) return 'That is not an email address.';
  return null;
}

export function checkUsername(username: string): string | null {
  if (!username.trim()) return 'User name is required.';
  return null;
}

export function checkPassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `A password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  return null;
}

export function checkAvatar(file: File | null | undefined): string | null {
  if (!file) return null;   // avatar is optional
  if (!AVATAR_TYPES.includes(file.type)) return 'Avatar must be a PNG, JPEG or WebP image.';
  if (file.size > MAX_AVATAR_BYTES) return 'Avatar must be 1 MB or smaller.';
  return null;
}

/** 2.1 Create Account */
export function checkRegister(f: { email: string; username: string; password: string; confirm: string; avatar?: File | null }): FieldErrors {
  const errors: FieldErrors = {};
  const add = (field: string, msg: string | null) => { if (msg) errors[field] = msg; };
  add('email', checkEmail(f.email));
  add('username', checkUsername(f.username));
  add('password', checkPassword(f.password));
  if (f.confirm !== f.password) errors.confirm = 'The passwords do not match.';
  add('avatar', checkAvatar(f.avatar));
  return errors;
}

/** 2.2 Log In — only checks that both boxes are filled; the server decides if they are right */
export function checkLogin(f: { email: string; password: string }): FieldErrors {
  const errors: FieldErrors = {};
  if (!f.email.trim()) errors.email = 'Email is required.';
  if (!f.password) errors.password = 'Password is required.';
  return errors;
}

/** 2.3 Edit Account — email can't change; a new password is optional, but needs the current one.
 *  A WRONG current password is not checked here — only the server knows it. */
export function checkEditAccount(f: { username: string; currentPassword: string; newPassword: string; confirm: string; avatar?: File | null }): FieldErrors {
  const errors: FieldErrors = {};
  const add = (field: string, msg: string | null) => { if (msg) errors[field] = msg; };
  add('username', checkUsername(f.username));
  if (f.newPassword) {
    if (!f.currentPassword) errors.currentPassword = 'Enter your current password to change it.';
    add('newPassword', checkPassword(f.newPassword));
    if (f.confirm !== f.newPassword) errors.confirm = 'The passwords do not match.';
  }
  add('avatar', checkAvatar(f.avatar));
  return errors;
}