import { expect, test } from '@playwright/test';
import { withE2EDatabase } from './support/database';

test('shows market overview and filters the stock directory', async ({ page }) => {
  await page.goto('/markets');
  await expect(page.getByRole('heading', { name: 'Markets' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Find Stocks' })).toBeVisible();
  await expect(page.getByText('38 results')).toBeVisible();
  await expect(page.getByText(/Closing prices for/)).toBeVisible();
  for (const index of ['S&P 500', 'Dow 30', 'NASDAQ']) {
    await expect(page.getByRole('paragraph').filter({ hasText: index })).toBeVisible();
  }
  await expect(page.getByText(/Equal-weight average of/)).toHaveCount(3);
  for (const heading of ['Top gainers', 'Top losers', 'Most active']) {
    const table = page.locator('section').filter({ has: page.getByRole('heading', { name: heading }) });
    await expect(table.getByRole('heading', { name: heading })).toBeVisible();
    await expect(table.locator('tbody tr')).toHaveCount(5);
  }

  await page.getByLabel('Symbol or name').fill('NVDA');
  await page.getByRole('button', { name: 'Search' }).last().click();
  await expect(page.getByText('1 results')).toBeVisible();
  const stockDirectory = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Find Stocks' }) });
  const resultLink = stockDirectory.getByRole('link', { name: 'NVDA' });
  await expect(resultLink).toBeVisible();

  await resultLink.click();
  await expect(page).toHaveURL(/\/stocks\/NVDA$/);
  await expect(page.getByRole('heading', { name: /NVDA NVIDIA Corporation/ })).toBeVisible();
});

test('filters stocks by name, index, sector, type, and price; paginates and supports every sort option', async ({ page }) => {
  await page.goto('/markets');
  const directory = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Find Stocks' }) });
  const search = directory.getByLabel('Symbol or name');
  await search.fill('Test Company 00');
  await directory.getByLabel('Index').selectOption({ label: 'S&P 500' });
  await directory.getByLabel('Sector').selectOption('Utilities');
  await directory.getByLabel('Type').selectOption({ label: 'Stocks only' });
  await directory.getByLabel('Minimum price').fill('50');
  await directory.getByLabel('Maximum price').fill('50');
  await search.press('Enter');
  await expect(directory.getByText('1 results')).toBeVisible();
  await expect(directory.getByRole('link', { name: 'TST00' })).toBeVisible();

  await directory.getByRole('button', { name: 'Clear' }).click();
  await expect(directory.getByText('38 results')).toBeVisible();
  await directory.getByLabel('Type').selectOption({ label: 'ETFs only' });
  await directory.getByRole('button', { name: 'Search' }).click();
  await expect(directory.getByText('3 results')).toBeVisible();
  await expect(directory.getByRole('link', { name: 'SPY' })).toBeVisible();
  await expect(directory.getByRole('link', { name: 'ETFX' })).toBeVisible();
  await directory.getByRole('button', { name: 'Clear' }).click();
  await expect(directory.getByText('38 results')).toBeVisible();
  await expect(directory.getByText('Page 1 of 2')).toBeVisible();
  await directory.getByRole('button', { name: 'Next' }).click();
  await expect(directory.getByText('Page 2 of 2')).toBeVisible();

  const sorts = [
    'Symbol (A-Z)', 'Symbol (Z-A)', 'Name (A-Z)', 'Name (Z-A)', 'Price (Hi-Lo)',
    'Price (Lo-Hi)', 'Day change (Hi-Lo)', 'Day change (Lo-Hi)', 'Volume (Hi-Lo)', 'Volume (Lo-Hi)',
  ];
  const sort = directory.getByLabel('Sort by');
  for (const label of sorts) {
    await sort.selectOption({ label });
    await expect(directory.getByText('Page 1 of 2')).toBeVisible();
    const response = await page.request.get(`/api/stocks?sort=${encodeURIComponent(await sort.inputValue())}`);
    expect(response.ok()).toBe(true);
    const result = await response.json() as { stocks: Array<{ symbol: string }> };
    const firstVisible = await directory.locator('table tbody tr').first().getByRole('link').textContent();
    expect(firstVisible).toBe(result.stocks[0].symbol);
  }
  await sort.selectOption('pricehilo');
  await directory.getByRole('button', { name: 'Next' }).click();
  await expect(directory.locator('table tbody tr').last()).toContainText('NOPR');
});

test('shows a clear message when the price dataset is empty', async ({ page }) => {
  await withE2EDatabase(async database => {
    const prices = await database.query('SELECT symbol, date, open, high, low, close, volume FROM prices');
    await database.query('DELETE FROM prices');
    try {
      await page.goto('/markets');
      await expect(page.getByRole('heading', { name: 'Markets' })).toBeVisible();
      await expect(page.getByText('No closing-price data is available yet.')).toBeVisible();
    } finally {
      for (const row of prices.rows) {
        await database.query(
          `INSERT INTO prices (symbol, date, open, high, low, close, volume)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [row.symbol, row.date, row.open, row.high, row.low, row.close, row.volume],
        );
      }
    }
  });
});
