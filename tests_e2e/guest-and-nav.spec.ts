import { expect, test } from '@playwright/test';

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
});
