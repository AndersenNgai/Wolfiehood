import { expect, test } from '@playwright/test';

test('ranks stocks using published list ratings', async ({ page }) => {
  await page.goto('/trending');
  await expect(page.getByRole('heading', { name: 'Trending Stocks' })).toBeVisible();
  const stockRow = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'AAPL' }) });
  await expect(stockRow).toContainText('2');
  await expect(stockRow.getByRole('link', { name: 'AAPL' })).toBeVisible();
});
