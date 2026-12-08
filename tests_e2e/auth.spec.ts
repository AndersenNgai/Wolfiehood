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
  await page.goBack();
  await expect(page).not.toHaveURL(/\/portfolio$/);

  await page.goto('/register');
  await page.getByLabel('Email').fill(identity.email);
  await page.getByLabel('User name').fill(`${identity.username} duplicate`);
  await page.getByLabel('Password', { exact: true }).fill(identity.password);
  await page.getByLabel('Confirm password').fill(identity.password);
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page.getByText(/already an account with that email address/i)).toBeVisible();
});

test('rejects invalid registration fields and an oversized avatar before submitting', async ({ page }) => {
  const identity = newIdentity();
  await page.goto('/register');
  const create = page.getByRole('button', { name: 'Create Account' });
  await page.getByLabel('Email').fill('not-an-email');
  await page.getByLabel('User name').fill(identity.username);
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByLabel('Confirm password').fill('short');
  await expect(create).toBeDisabled();

  await page.getByLabel('Email').fill(identity.email);
  await page.getByLabel('Password', { exact: true }).fill(identity.password);
  await page.getByLabel('Confirm password').fill(identity.password);
  await page.getByLabel('Avatar image').setInputFiles({
    name: 'too-large.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(1024 * 1024 + 1),
  });
  await expect(create).toBeDisabled();
  await expect(page.getByText('Avatar must be 1 MB or smaller.')).toBeVisible();
  expect(page.url()).toContain('/register');
});

test('uses the same generic login error for an unknown email and a wrong password', async ({ page }) => {
  const identity = await registerAndLogin(page);
  await logout(page);
  await page.goto('/login');
  await page.getByLabel('Email').fill('unknown@example.test');
  await page.getByLabel('Password', { exact: true }).fill(identity.password);
  await page.getByRole('button', { name: 'Log In' }).click();
  const error = await page.getByRole('alert').textContent();
  expect(error).not.toBeNull();
  await page.getByLabel('Email').fill(identity.email);
  await page.getByLabel('Password', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page.getByRole('alert')).toHaveText(error!);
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
