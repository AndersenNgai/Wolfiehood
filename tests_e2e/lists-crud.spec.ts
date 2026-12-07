import { expect, test } from '@playwright/test';
import { registerAndLogin } from './support/app';

test('creates a draft, publishes it, copies it, and deletes the copy', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/lists');
  await page.getByRole('button', { name: 'Create List' }).click();
  await expect(page.getByRole('dialog', { name: 'Edit List' })).toBeVisible();
  await page.getByLabel('Description (optional)').fill('E2E published picks');
  await page.getByLabel('Search for a stock to add').fill('AAPL');
  await page.getByRole('dialog', { name: 'Edit List' }).getByRole('button', { name: 'Search' }).click();
  await page.getByRole('button', { name: /AAPL Apple Inc/ }).click();
  await expect(page.getByText('AAPL', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Publish' }).click();

  await expect(page.getByRole('dialog', { name: 'Edit List' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'AAPL' })).toBeVisible();
  await page.getByRole('button', { name: 'Copy' }).click();
  await expect(page.getByRole('dialog', { name: 'Edit List' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete List' }).click();
  await expect(page).toHaveURL(/\/lists$/);
});
