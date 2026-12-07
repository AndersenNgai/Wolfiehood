import { expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

export const TEST_PASSWORD = 'playwright-password-123';

export function newIdentity() {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
  return {
    email: `e2e-${suffix}@example.test`,
    username: `E2E User ${suffix}`,
    password: TEST_PASSWORD,
  };
}

export async function registerAndLogin(page: Page, identity = newIdentity()) {
  await page.goto('/register');
  await page.getByLabel('Email').fill(identity.email);
  await page.getByLabel('User name').fill(identity.username);
  await page.getByLabel('Password', { exact: true }).fill(identity.password);
  await page.getByLabel('Confirm password').fill(identity.password);
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email').fill(identity.email);
  await page.getByLabel('Password', { exact: true }).fill(identity.password);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page).toHaveURL(/\/portfolio$/);
  return identity;
}

export async function openAccountMenu(page: Page) {
  await page.getByRole('button', { name: 'Account menu' }).click();
}

export async function logout(page: Page) {
  const menuButton = page.getByRole('button', { name: 'Account menu' });
  if (await menuButton.getAttribute('aria-expanded') !== 'true') await menuButton.click();
  await page.getByRole('menuitem', { name: 'Log Out' }).click();
  await expect(page).toHaveURL('/');
}
