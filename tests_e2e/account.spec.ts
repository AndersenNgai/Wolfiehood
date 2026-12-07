import { expect, test } from '@playwright/test';
import { logout, openAccountMenu, registerAndLogin } from './support/app';

test('updates profile details and hides portfolio performance when sharing is disabled', async ({ page }) => {
  const identity = await registerAndLogin(page);
  await openAccountMenu(page);
  await page.getByRole('menuitem', { name: 'Edit Account' }).click();
  await expect(page.getByRole('heading', { name: 'Edit Account' })).toBeVisible();

  const updatedName = `${identity.username} Updated`;
  await page.getByLabel('User name').fill(updatedName);
  await page.getByLabel('Avatar image').setInputFiles({
    name: 'avatar.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0o8AAAAASUVORK5CYII=', 'base64'),
  });
  await page.getByRole('checkbox').uncheck();
  await page.getByRole('button', { name: 'Complete' }).click();
  await expect(page).toHaveURL(/\/portfolio$/);

  await page.goto('/investors');
  await page.getByLabel('Search by user name').fill(updatedName);
  await page.getByRole('button', { name: 'Search' }).click();
  const profileLink = page.getByRole('link', { name: updatedName });
  await expect(profileLink).toBeVisible();
  await expect(profileLink.locator('xpath=../..')).toContainText('Private');
});

test('changes password only after confirming the current password', async ({ page }) => {
  const identity = await registerAndLogin(page);
  await openAccountMenu(page);
  await page.getByRole('menuitem', { name: 'Edit Account' }).click();
  await page.getByLabel('Current password').fill(identity.password);
  await page.getByLabel('New password', { exact: true }).fill('new-playwright-password-123');
  await page.getByLabel('Confirm new password', { exact: true }).fill('new-playwright-password-123');
  await page.getByRole('button', { name: 'Complete' }).click();
  await expect(page).toHaveURL(/\/portfolio$/);

  await logout(page);
  await page.goto('/login');
  await page.getByLabel('Email').fill(identity.email);
  await page.getByLabel('Password', { exact: true }).fill(identity.password);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill('new-playwright-password-123');
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page).toHaveURL(/\/portfolio$/);
});
