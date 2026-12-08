import { expect, test } from '@playwright/test';
import { withE2EDatabase } from './support/database';

test('lets guests browse public pages while protecting account-only routes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Markets' }).click();
  await expect(page).toHaveURL(/\/markets$/);
  await expect(page.getByRole('heading', { name: 'Find Stocks' })).toBeVisible();

  await page.getByRole('link', { name: 'Trending' }).click();
  await expect(page).toHaveURL(/\/trending$/);
  await expect(page.getByRole('heading', { name: 'Trending Stocks' })).toBeVisible();

  await page.getByRole('link', { name: 'Lists' }).click();
  await expect(page).toHaveURL(/\/lists$/);
  await expect(page.getByRole('button', { name: 'Create List' })).toHaveCount(0);

  await page.goto('/portfolio');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('button', { name: 'Account menu' }).click();
  await expect(page.getByRole('menuitem', { name: 'Create Account' })).toBeVisible();
  await page.goto('/account');
  await expect(page).toHaveURL(/\/login$/);
});

test('hides authenticated actions from guests and preserves browser navigation across public screens', async ({ page }) => {
  const sampleListId = await withE2EDatabase(async database => {
    const result = await database.query(`SELECT id::text FROM lists WHERE title = 'Sample technology picks'`);
    return result.rows[0].id as string;
  });
  await page.goto('/stocks/AAPL');
  await expect(page.getByRole('button', { name: 'Trade' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add to List' })).toHaveCount(0);
  await expect(page.getByLabel('Write a comment…')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();

  await page.goto(`/lists/${sampleListId}`);
  await expect(page.getByRole('button', { name: 'Copy' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Like/ })).toHaveCount(0);

  for (const [label, path] of [
    ['Markets', '/markets'],
    ['Trending', '/trending'],
    ['Lists', '/lists'],
    ['Investors', '/investors'],
  ]) {
    await page.getByRole('link', { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`${path.replace('/', '\\/')}$`));
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page');
  }

  await page.goBack();
  await expect(page).toHaveURL(/\/lists$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/investors$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Investors' })).toBeVisible();

  for (const path of ['/stocks/DOESNOTEXIST', '/lists/not-a-real-id', '/this-page-does-not-exist']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible();
  }
});
