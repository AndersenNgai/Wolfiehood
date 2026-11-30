// Checks account forms BEFORE sending (instant feedback). The server checks the same rules again.
import { AVATAR_TYPES, MAX_AVATAR_BYTES, MIN_PASSWORD_LENGTH } from '@wolfiehood/shared';

/** field name -> message. Empty object = all good. */
export type FieldErrors = Record<string, string>;

export function checkEmail(email: string): string | null {
  // TODO: empty -> 'Email is required'; not like a@b.c (regex) -> 'Enter a valid email'
  void email; return null;
}

export function checkUsername(username: string): string | null {
  // TODO: blank (only spaces) -> 'User name is required'
  void username; return null;
}

export function checkPassword(password: string): string | null {
  // TODO: shorter than MIN_PASSWORD_LENGTH -> message
  void password; void MIN_PASSWORD_LENGTH; return null;
}

export function checkAvatar(file: File | null | undefined): string | null {
  // TODO: no file -> null (optional); type not in AVATAR_TYPES -> message; size > MAX_AVATAR_BYTES -> message
  void file; void AVATAR_TYPES; void MAX_AVATAR_BYTES; return null;
}

/** 2.1 Create Account: email, username, password, confirm === password, avatar */
export function checkRegister(f: { email: string; username: string; password: string; confirm: string; avatar?: File | null }): FieldErrors {
  // TODO: errors.email = checkEmail(...) if not null, ... errors.confirm = 'Passwords do not match'
  void f; return {};
}

/** 2.2 Log In: both boxes filled (the server decides if they are right) */
export function checkLogin(f: { email: string; password: string }): FieldErrors {
  // TODO
  void f; return {};
}

/** 2.3 Edit Account: username, avatar; IF newPassword given -> currentPassword required, newPassword valid, confirm matches */
export function checkEditAccount(f: { username: string; currentPassword: string; newPassword: string; confirm: string; avatar?: File | null }): FieldErrors {
  // TODO
  void f; return {};
}