import { expect, test } from '@playwright/test';
import { logout, newIdentity, registerAndLogin } from './support/app';

test('validates registration, creates an account, logs in, and logs out', async ({ page }) => {
  const identity = newIdentity();
  await page.goto('/register');

  const create = page.getByRole('button', { name: 'Create Account' });
  await expect(create).toBeDisabled();
  await page.getByLabel('Email').fill(identity.email);
  await page.getByLabel('User name').fill(identity.username);
  await page.getByLabel('Password', { exact: true }).fill(identity.password);
  await page.getByLabel('Confirm password').fill('not-the-password');
  await expect(create).toBeDisabled();
  await page.getByLabel('Confirm password').fill(identity.password);
  await create.click();

  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Password', { exact: true }).fill(identity.password);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page).toHaveURL(/\/portfolio$/);
  await page.getByRole('button', { name: 'Account menu' }).click();
  await expect(page.getByRole('menu')).toContainText(identity.username);
  await logout(page);
});

test('returns a guest to the protected destination after login', async ({ page }) => {
  const identity = await registerAndLogin(page);
  await logout(page);
  await page.goto('/portfolio');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email').fill(identity.email);
  await page.getByLabel('Password', { exact: true }).fill(identity.password);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page).toHaveURL(/\/portfolio$/);
});
