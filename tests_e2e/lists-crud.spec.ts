import { expect, test } from '@playwright/test';
import { registerAndLogin } from './support/app';
import { withE2EDatabase } from './support/database';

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
  const originalUrl = page.url();
  await page.getByRole('button', { name: 'Copy' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit List' });
  await expect(editor).toBeVisible();
  await expect(editor.getByText('AAPL')).toBeVisible();
  await editor.getByLabel('Description (optional)').fill('Copy of my published list');
  await editor.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('Copy of my published list')).toBeVisible();
  const copyUrl = page.url();
  await page.goto(originalUrl);
  await expect(page.getByText('E2E published picks')).toBeVisible();
  await expect(page.getByText('Copy of my published list')).toHaveCount(0);
  await page.goto(copyUrl);
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete List' }).click();
  await expect(page).toHaveURL(/\/lists$/);
});

test('edits list fields and order, blocks duplicates and empty publication, and discards cancelled edits', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/lists');
  await page.getByRole('button', { name: 'Create List' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit List' });
  await expect(editor.getByRole('button', { name: 'Publish' })).toBeDisabled();

  const search = editor.getByLabel('Search for a stock to add');
  await search.fill('AAPL');
  await editor.getByRole('button', { name: 'Search' }).click();
  await editor.getByRole('button', { name: /AAPL Apple Inc/ }).click();
  await search.fill('AAPL');
  await editor.getByRole('button', { name: 'Search' }).click();
  await editor.getByRole('button', { name: /AAPL Apple Inc/ }).click();
  await expect(editor.getByText('AAPL is already in this list.')).toBeVisible();

  await search.fill('TST00');
  await editor.getByRole('button', { name: 'Search' }).click();
  await editor.getByRole('button', { name: /TST00 Test Company 00/ }).click();
  await editor.getByLabel('Rating for TST00').selectOption('STRONGSELL');
  await editor.getByLabel('Target price for TST00').fill('75');
  await editor.getByLabel('Target price for TST00').press('Tab');
  await editor.getByLabel('Note for TST00').fill('Review after earnings');
  await editor.getByLabel('Note for TST00').press('Tab');
  await editor.getByRole('button', { name: 'Move TST00 up' }).click();
  await expect(editor.locator('tbody tr').first()).toContainText('TST00');
  await editor.getByRole('button', { name: 'Remove AAPL' }).click();
  await editor.getByRole('button', { name: 'Undo' }).click();
  await expect(editor.getByRole('button', { name: 'Remove AAPL' })).toBeVisible();
  await editor.getByRole('button', { name: 'Redo' }).click();
  await expect(editor.getByRole('button', { name: 'Remove AAPL' })).toHaveCount(0);

  await editor.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('No stocks yet. Click Edit to add some.')).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Edit List' })).toHaveCount(0);
});

test('copies another investor’s published list as an independent editable draft', async ({ page }) => {
  const sourceId = await withE2EDatabase(async database => {
    const result = await database.query(`SELECT id::text FROM lists WHERE title = 'Sample technology picks'`);
    return result.rows[0].id as string;
  });
  await registerAndLogin(page);
  await page.goto(`/lists/${sourceId}`);
  await expect(page.getByText('Long-term pick')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Copy' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit List' });
  await expect(editor.getByText('AAPL')).toBeVisible();
  await editor.getByLabel('Description (optional)').fill('Independent copied version');
  await editor.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('Independent copied version')).toBeVisible();

  await page.goto(`/lists/${sourceId}`);
  await expect(page.getByText('Long-term pick')).toBeVisible();
  await expect(page.getByText('Independent copied version')).toHaveCount(0);
});

test('cancels list deletion, then removes the list with its comments and likes', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/lists');
  await page.getByRole('button', { name: 'Create List' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit List' });
  await editor.getByLabel('Description (optional)').fill('Cascade delete fixture');
  await editor.getByLabel('Search for a stock to add').fill('DRFT');
  await editor.getByRole('button', { name: 'Search' }).click();
  await editor.getByRole('button', { name: /DRFT Draft Only Company/ }).click();
  await editor.getByLabel('Rating for DRFT').selectOption('STRONGSELL');
  await editor.getByRole('button', { name: 'Publish' }).click();
  const listUrl = page.url();
  const listId = listUrl.split('/').pop()!;
  await page.getByRole('button', { name: /Like/ }).click();
  await page.getByLabel('Write a comment…').fill('Delete cascade comment');
  await page.getByRole('button', { name: 'Post' }).click();
  await expect(page.getByText('Delete cascade comment')).toBeVisible();

  await page.getByRole('button', { name: 'Delete' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('Delete cascade comment')).toBeVisible();
  await expect(page.getByRole('button', { name: /Like/ }).first()).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Delete' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete List' }).click();
  await expect(page).toHaveURL(/\/lists$/);
  await expect(page.getByText('Cascade delete fixture')).toHaveCount(0);

  const comments = await page.request.get(`/api/comments?targetType=LIST&targetId=${listId}`);
  expect(comments.status()).toBe(404);
  const cascades = await withE2EDatabase(async database => database.query(
    `SELECT
       (SELECT COUNT(*)::int FROM comments WHERE list_id = $1::uuid) AS comments,
       (SELECT COUNT(*)::int FROM list_likes WHERE list_id = $1::uuid) AS likes`,
    [listId],
  ));
  expect(cascades.rows[0]).toEqual({ comments: 0, likes: 0 });

  const trending = await page.request.get('/api/trending');
  const trendingData = await trending.json() as { stocks: Array<{ symbol: string }> };
  expect(trendingData.stocks.some(stock => stock.symbol === 'DRFT')).toBe(false);
});
