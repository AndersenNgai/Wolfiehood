import { describe, expect, it } from 'vitest';
import { checkAvatar, checkEditAccount, checkEmail, checkLogin, checkRegister } from '../../src/lib/AccountValidator';

describe('account validation', () => {
  it('validates email and registration fields', () => {
    expect(checkEmail('bad email')).toBe('That is not an email address.');
    expect(checkEmail('  person@example.com  ')).toBeNull();
    expect(checkRegister({
      email: 'person@example.com',
      username: 'Person',
      password: 'short',
      confirm: 'different',
    })).toMatchObject({
      password: expect.any(String),
      confirm: 'The passwords do not match.',
    });
  });

  it('accepts supported small avatars and rejects unsupported or oversized files', () => {
    expect(checkAvatar(new File(['png'], 'avatar.png', { type: 'image/png' }))).toBeNull();
    expect(checkAvatar(new File(['text'], 'avatar.txt', { type: 'text/plain' }))).toContain('PNG');
    expect(checkAvatar(new File([new Uint8Array(1024 * 1024 + 1)], 'large.png', { type: 'image/png' })))
      .toContain('1 MB');
  });

  it('requires login fields and current password only when changing password', () => {
    expect(checkLogin({ email: '', password: '' })).toMatchObject({
      email: expect.any(String),
      password: expect.any(String),
    });
    expect(checkEditAccount({
      username: 'Person',
      currentPassword: '',
      newPassword: 'new-password',
      confirm: 'new-password',
    })).toHaveProperty('currentPassword');
    expect(checkEditAccount({
      username: 'Person',
      currentPassword: '',
      newPassword: '',
      confirm: '',
    })).toEqual({});
  });
});
