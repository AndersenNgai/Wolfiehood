import { expect, test } from '@playwright/test';
import { registerAndLogin } from './support/app';
import { withE2EDatabase } from './support/database';

test('searches published lists and likes a list', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/lists');
  await page.getByLabel("Owner's user name").fill('Sample Investor');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('link', { name: 'Sample technology picks' })).toBeVisible();

  await page.getByRole('link', { name: 'Sample technology picks' }).click();
  const like = page.getByRole('button', { name: /Like/ }).first();
  await expect(like).toBeVisible();
  await like.click();
  await expect(like).toHaveAttribute('aria-pressed', 'true');
});

test('shows only published lists to guests and hides another investor’s draft from direct navigation', async ({ page }) => {
  const draftId = await withE2EDatabase(async database => {
    const result = await database.query(
      `SELECT id::text FROM lists WHERE title = 'Private investor draft'`,
    );
    return result.rows[0].id as string;
  });

  await page.goto('/lists');
  await expect(page.getByRole('heading', { name: 'Recommendation Lists' })).toBeVisible();
  await expect(page.getByText('30 results')).toBeVisible();
  await expect(page.getByText('Private investor draft')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Create List' })).toHaveCount(0);

  await page.goto(`/lists/${draftId}`);
  await expect(page.getByText("That list doesn't exist.")).toBeVisible();
});

test('supports all list sort orders and resets pagination when sorting', async ({ page }) => {
  await page.goto('/lists');
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();

  const sorts = [
    'Date (New-Old)', 'Date (Old-New)', 'Likes (Hi-Lo)', 'Likes (Lo-Hi)',
    'Comments (Hi-Lo)', 'Comments (Lo-Hi)', 'Owner user name (A-Z)',
    'Owner user name (Z-A)', 'Number of stocks (Hi-Lo)', 'Number of stocks (Lo-Hi)',
  ];
  const sort = page.getByLabel('Sort by');
  for (const label of sorts) {
    await sort.selectOption({ label });
    await expect(page.getByText('Page 1 of 2')).toBeVisible();
    const response = await page.request.get(`/api/lists?sort=${encodeURIComponent(await sort.inputValue())}`);
    expect(response.ok()).toBe(true);
    const result = await response.json() as { lists: Array<{ id: string }> };
    const href = await page.locator('a[href^="/lists/"]').first().getAttribute('href');
    expect(href).toBe(`/lists/${result.lists[0].id}`);
  }
});

test('filters by owner and symbol, clears filters, and toggles a list like without duplicates', async ({ page }) => {
  const listId = await withE2EDatabase(async database => {
    const result = await database.query(
      `SELECT id::text FROM lists WHERE title = 'Coverage picks 00'`,
    );
    return result.rows[0].id as string;
  });
  await registerAndLogin(page);
  await page.goto('/lists');
  await page.getByLabel("Owner's user name").fill('Coverage Investor');
  await page.getByLabel('Symbol').fill('TST00');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText('1 results')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Coverage picks 00' })).toBeVisible();

  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.getByText('My Recommendation Lists')).toBeVisible();
  await expect(page.getByText(/no lists yet/i)).toBeVisible();

  await page.goto(`/lists/${listId}`);
  const like = page.getByRole('button', { name: /Like/ });
  await like.click();
  await expect(like).toHaveAttribute('aria-pressed', 'true');
  await expect(like).toContainText('2');
  await page.reload();
  const persistedLike = page.getByRole('button', { name: /Like/ });
  await expect(persistedLike).toHaveAttribute('aria-pressed', 'true');
  await persistedLike.click();
  await expect(persistedLike).toHaveAttribute('aria-pressed', 'false');
  await expect(persistedLike).toContainText('1');
  await page.context().clearCookies();
  await page.goto(`/lists/${listId}`);
  await expect(page.getByText('1 likes')).toBeVisible();
  await expect(page.getByRole('button', { name: /Like/ })).toHaveCount(0);
});
