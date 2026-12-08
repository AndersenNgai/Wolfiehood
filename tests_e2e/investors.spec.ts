import { expect, test } from '@playwright/test';
import { withE2EDatabase } from './support/database';

test('shows public investor profiles and leaderboard rows', async ({ page }) => {
  await page.goto('/investors');
  await expect(page.getByRole('heading', { name: 'Investors' })).toBeVisible();
  await page.getByLabel('Search by user name').fill('Sample Investor');
  await page.getByRole('button', { name: 'Search' }).click();
  const sampleInvestor = page.getByRole('link', { name: 'Sample Investor' });
  await expect(sampleInvestor).toBeVisible();
  await sampleInvestor.click();
  await expect(page).toHaveURL(/\/investors\/[^/]+$/);
  await expect(page.getByRole('heading', { name: 'Sample Investor' })).toBeVisible();

  await page.getByRole('link', { name: 'Sample technology picks' }).click();
  await expect(page).toHaveURL(/\/lists\/[^/]+$/);
  await page.getByRole('link', { name: 'Sample Investor' }).click();
  await expect(page).toHaveURL(/\/investors\/[^/]+$/);

  await page.goto('/stocks/AAPL');
  await page.getByRole('link', { name: 'Coverage Investor 00' }).first().click();
  await expect(page).toHaveURL(/\/investors\/[^/]+$/);
  await expect(page.getByRole('heading', { name: 'Coverage Investor 00' })).toBeVisible();
});

test('searches and sorts investors by all criteria, keeping private portfolios last', async ({ page }) => {
  await page.goto('/investors');
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  const search = page.getByLabel('Search by user name');
  await search.fill('Coverage Investor');
  await page.getByRole('button', { name: 'Search' }).click();
  const searchResponse = await page.request.get('/api/investors?username=Coverage%20Investor');
  const searchData = await searchResponse.json() as { totalCount: number; investors: unknown[] };
  expect(searchData.totalCount).toBe(28);
  expect(JSON.stringify(searchData)).not.toContain('@');
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Coverage Investor 00' })).toBeVisible();
  await expect(page.locator('table')).not.toContainText('@');

  const sorts = [
    'Total return (Hi-Lo)', 'Total return (Lo-Hi)', 'Published lists (Hi-Lo)',
    'Published lists (Lo-Hi)', 'User name (A-Z)', 'User name (Z-A)',
  ];
  const sort = page.getByLabel('Sort by');
  for (const label of sorts) {
    await sort.selectOption({ label });
    const response = await page.request.get(
      `/api/investors?username=Coverage%20Investor&sort=${encodeURIComponent(await sort.inputValue())}`,
    );
    expect(response.ok()).toBe(true);
    const data = await response.json() as { investors: Array<{ id: string }> };
    await expect(page.locator('a[href^="/investors/"]').first())
      .toHaveAttribute('href', `/investors/${data.investors[0].id}`);
  }

  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(search).toHaveValue('');
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await search.fill('Coverage Investor');
  await page.getByRole('button', { name: 'Search' }).click();

  await sort.selectOption('totalreturnhilo');
  await search.fill('');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  const privateRow = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'Private Investor' }) });
  await expect(privateRow).toContainText('Private');
  await expect(privateRow.getByRole('cell').first()).toHaveText('—');
});

test('keeps private profile details out of both the page and API while showing published lists', async ({ page }) => {
  const ids = await withE2EDatabase(async database => {
    const result = await database.query(
      `SELECT username, id::text FROM users
       WHERE username IN ('Sample Investor', 'Private Investor')`,
    );
    return Object.fromEntries(result.rows.map(row => [row.username, row.id as string])) as Record<string, string>;
  });
  await page.goto(`/investors/${ids['Private Investor']}`);
  await expect(page.getByRole('heading', { name: 'Private Investor' })).toBeVisible();
  await expect(page.getByText('Private', { exact: true })).toBeVisible();
  await expect(page.getByText('keeps their portfolio private')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Private investor public list' })).toBeVisible();
  await expect(page.getByText('Private investor draft')).toHaveCount(0);
  const privateResponse = await page.request.get(`/api/investors/${ids['Private Investor']}`);
  const privatePayload = await privateResponse.json() as { holdings: unknown; totalReturnPercent: unknown; publishedLists: unknown[] };
  expect(privatePayload.holdings).toBeNull();
  expect(privatePayload.totalReturnPercent).toBeNull();
  expect(JSON.stringify(privatePayload)).not.toContain('@');

  await page.goto(`/investors/${ids['Sample Investor']}`);
  await expect(page.getByRole('img', { name: 'Sample Investor' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'AAPL', exact: true }).first()).toBeVisible();
  const publicResponse = await page.request.get(`/api/investors/${ids['Sample Investor']}`);
  const publicPayload = await publicResponse.json() as { holdings: Array<{ symbol: string }>; publishedLists: unknown[] };
  expect(publicPayload.holdings.some(holding => holding.symbol === 'AAPL')).toBe(true);
  expect(publicPayload.publishedLists).toHaveLength(1);
  expect(JSON.stringify(publicPayload)).not.toContain('@');
});
