import { expect, test } from '@playwright/test';
import { registerAndLogin } from './support/app';

test('ranks stocks using published list ratings', async ({ page }) => {
  await page.goto('/trending');
  await expect(page.getByRole('heading', { name: 'Trending Stocks' })).toBeVisible();
  const rows = page.getByRole('row').filter({ has: page.getByRole('link') });
  await expect(rows).toHaveCount(25);
  const scores = await rows.locator('td:nth-child(3)').allTextContents();
  const numericScores = scores.map(Number);
  expect(numericScores).toEqual([...numericScores].sort((a, b) => b - a));
  const symbols = await rows.locator('td:nth-child(2)').allTextContents();
  for (let index = 1; index < numericScores.length; index += 1) {
    if (numericScores[index] === numericScores[index - 1]) {
      expect(symbols[index - 1].localeCompare(symbols[index])).toBeLessThanOrEqual(0);
    }
  }
  const responseStart = Date.now();
  const response = await page.request.get('/api/trending');
  expect(response.ok()).toBe(true);
  expect(Date.now() - responseStart).toBeLessThan(1000);
  const result = await response.json() as { stocks: Array<{ symbol: string; score: number }> };
  expect(result.stocks.some(stock => stock.symbol === 'DRFT')).toBe(false);

  const stockRow = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'AAPL' }) });
  const aapl = result.stocks.find(stock => stock.symbol === 'AAPL');
  expect(aapl).toBeDefined();
  await expect(stockRow.locator('td').nth(2)).toHaveText(String(aapl!.score));
  await expect(stockRow.getByRole('link', { name: 'AAPL' })).toBeVisible();
});

test('updates trending on publication and deletion without changing other stocks’ current scores', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/lists');
  await page.getByRole('button', { name: 'Create List' }).click();
  let editor = page.getByRole('dialog', { name: 'Edit List' });
  await editor.getByLabel('Search for a stock to add').fill('DRFT');
  await editor.getByRole('button', { name: 'Search' }).click();
  await editor.getByRole('button', { name: /DRFT Draft Only Company/ }).click();
  await editor.getByLabel('Rating for DRFT').selectOption('STRONGBUY');
  await editor.getByRole('button', { name: 'Save Draft' }).click();
  const listUrl = page.url();

  await page.goto('/trending');
  await expect(page.getByRole('link', { name: 'DRFT' })).toHaveCount(0);
  const originalScore = await page.getByRole('row')
    .filter({ has: page.getByRole('link', { name: 'AAPL' }) })
    .locator('td').nth(2).textContent();
  expect(originalScore).not.toBeNull();

  await page.goto(listUrl);
  await page.getByRole('button', { name: 'Edit' }).click();
  editor = page.getByRole('dialog', { name: 'Edit List' });
  await editor.getByRole('button', { name: 'Publish' }).click();
  await page.goto('/trending');
  const newScore = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'DRFT' }) });
  await expect(newScore).toContainText('2');
  const aaplAfterPublish = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'AAPL' }) });
  await expect(aaplAfterPublish.locator('td').nth(2)).toHaveText(originalScore!.trim());

  await page.goto(listUrl);
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete List' }).click();
  await page.goto('/trending');
  await expect(page.getByRole('link', { name: 'DRFT' })).toHaveCount(0);
  const aaplAfterDelete = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'AAPL' }) });
  await expect(aaplAfterDelete.locator('td').nth(2)).toHaveText(originalScore!.trim());
});
