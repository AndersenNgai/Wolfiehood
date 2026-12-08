import { expect, test } from '@playwright/test';
import { registerAndLogin } from './support/app';
import { withE2EDatabase } from './support/database';

test('buys and sells shares, then resets portfolio and trade history', async ({ page }) => {
  const identity = await registerAndLogin(page);
  await page.goto('/stocks/NVDA');
  await page.getByRole('button', { name: 'Trade' }).click();
  await expect(page.getByRole('dialog')).toContainText('Trade NVDA');
  await page.getByLabel('Shares').fill('100000');
  await expect(page.getByRole('button', { name: 'Place Order' })).toBeDisabled();
  await page.getByLabel('Shares').fill('2');
  await page.getByRole('button', { name: 'Place Order' }).click();
  await expect(page.getByRole('status')).toContainText('Bought 2 NVDA');

  await page.getByRole('button', { name: 'Trade' }).click();
  await page.getByRole('button', { name: 'Sell' }).click();
  await page.getByLabel('Shares').fill('1');
  await page.getByRole('button', { name: 'Place Order' }).click();
  await expect(page.getByRole('status')).toContainText('Sold 1 NVDA');

  await page.goto('/lists');
  await page.getByRole('button', { name: 'Create List' }).click();
  await page.getByLabel('Description (optional)').fill('Preserved through portfolio reset');
  await page.getByLabel('Search for a stock to add').fill('AAPL');
  await page.getByRole('dialog', { name: 'Edit List' }).getByRole('button', { name: 'Search' }).click();
  await page.getByRole('button', { name: /AAPL Apple Inc/ }).click();
  await page.getByRole('button', { name: 'Publish' }).click();
  const preservedListUrl = page.url();
  await page.getByLabel('Write a comment…').fill('Comment preserved through reset');
  await page.getByRole('button', { name: 'Post' }).click();
  await expect(page.getByText('Comment preserved through reset')).toBeVisible();

  await page.goto('/portfolio');
  await expect(page.getByRole('heading', { name: 'My Portfolio' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'NVDA' }).first()).toBeVisible();
  await expect(page.getByText('No trades yet.')).toHaveCount(0);
  const positions = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Positions' }) });
  const position = positions.getByRole('row')
    .filter({ has: page.getByRole('link', { name: 'NVDA', exact: true }) })
    .first();
  await expect(position.getByRole('cell').nth(1)).toHaveText('1');
  await expect(position.getByRole('cell').nth(2)).toHaveText('$160.00');
  await expect(position.getByRole('cell').nth(3)).toHaveText('$160.00');
  await expect(position.getByRole('cell').nth(5)).toHaveText('$160.00');
  for (const header of ['Shares', 'Avg cost', 'Price', 'Day', 'Value', 'Gain']) {
    await expect(positions.getByRole('columnheader', { name: header })).toBeVisible();
  }
  const tradeHistory = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Trade history' }) });
  for (const header of ['Date', 'Side', 'Symbol', 'Shares', 'Price', 'Total']) {
    await expect(tradeHistory.getByRole('columnheader', { name: header })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('link', { name: 'NVDA' }).first()).toBeVisible();
  await expect(page.getByText('No trades yet.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start Over' }).click();
  await expect(page.getByRole('status')).toContainText('portfolio was reset');
  await expect(page.getByText('$100,000.00').first()).toBeVisible();
  await expect(page.getByText('No positions yet.')).toBeVisible();
  await expect(page.getByText('No trades yet.')).toBeVisible();
  await page.goto('/investors');
  await page.getByLabel('Search by user name').fill(identity.username);
  await page.getByRole('button', { name: 'Search' }).click();
  const investorRow = page.getByRole('row').filter({ has: page.getByRole('link', { name: identity.username }) });
  await expect(investorRow).toContainText('0.00%');
  await page.goto(preservedListUrl);
  await expect(page.getByText('Comment preserved through reset')).toBeVisible();
});

test('paginates trade history while retaining empty portfolio positions', async ({ page }) => {
  const identity = await registerAndLogin(page);
  await withE2EDatabase(async database => {
    await database.query(
      `INSERT INTO trades (user_id, symbol, type, shares, price, executed_at)
       SELECT id, 'AAPL', CASE WHEN minute_offset % 2 = 0 THEN 'BUY' ELSE 'SELL' END,
              1, 100, NOW() - (minute_offset::text || ' minutes')::interval
       FROM users CROSS JOIN generate_series(0, 25) AS series(minute_offset)
       WHERE email = $1`,
      [identity.email],
    );
  });

  await page.goto('/portfolio');
  await expect(page.getByText('No positions yet.')).toBeVisible();
  const history = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Trade history' }) });
  await expect(history.getByText('Page 1 of 2')).toBeVisible();
  await expect(history.locator('tbody tr')).toHaveCount(25);
  await history.getByRole('button', { name: 'Next' }).click();
  await expect(history.getByText('Page 2 of 2')).toBeVisible();
  await expect(history.locator('tbody tr')).toHaveCount(1);
  await history.getByRole('button', { name: 'Previous' }).click();
  await expect(history.getByText('Page 1 of 2')).toBeVisible();
  await expect(history.locator('tbody tr')).toHaveCount(25);
});

test('enforces trade rules, recalculates weighted average cost, and supports trading from Portfolio', async ({ page }) => {
  const identity = await registerAndLogin(page);
  await expect(page.getByText('$100,000.00').first()).toBeVisible();
  await page.goto('/stocks/NVDA');
  await page.getByRole('button', { name: 'Trade' }).click();
  await page.getByLabel('Shares').fill('1.5');
  await expect(page.getByRole('button', { name: 'Place Order' })).toBeDisabled();
  await page.getByLabel('Shares').fill('2');
  await page.getByRole('button', { name: 'Place Order' }).click();
  await expect(page.getByRole('status')).toContainText('Bought 2 NVDA');

  await withE2EDatabase(async database => {
    await database.query(
      `INSERT INTO prices (symbol, date, open, high, low, close, volume)
       VALUES ('NVDA', '2026-06-02', 199, 202, 198, 200, 2000000)`,
    );
    try {
      await page.goto('/stocks/NVDA');
      await page.getByRole('button', { name: 'Trade' }).click();
      await page.getByLabel('Shares').fill('1');
      await page.getByRole('button', { name: 'Place Order' }).click();
      await expect(page.getByRole('status')).toContainText('Bought 1 NVDA');
      await page.goto('/portfolio');
      const position = page.getByRole('row')
        .filter({ has: page.getByRole('link', { name: 'NVDA', exact: true }) })
        .first();
      await expect(position).toContainText('$173.33');

      const before = await database.query(
        `SELECT cash::text AS cash FROM users WHERE email = $1`,
        [identity.email],
      );
      const tradeCount = await database.query(
        `SELECT COUNT(*)::int AS count FROM trades t JOIN users u ON u.id = t.user_id WHERE u.email = $1`,
        [identity.email],
      );
      const failedOrders = await Promise.all([
        page.request.post('/api/trades', { data: { symbol: 'NVDA', action: 'BUY', shares: 100000 } }),
        page.request.post('/api/trades', { data: { symbol: 'NVDA', action: 'SELL', shares: 999 } }),
        page.request.post('/api/trades', { data: { symbol: 'NVDA', action: 'BUY', shares: 1.5 } }),
      ]);
      for (const response of failedOrders) expect(response.status()).toBe(400);

      const after = await database.query(
        `SELECT cash::text AS cash FROM users WHERE email = $1`,
        [identity.email],
      );
      const tradesAfter = await database.query(
        `SELECT COUNT(*)::int AS count FROM trades t JOIN users u ON u.id = t.user_id WHERE u.email = $1`,
        [identity.email],
      );
      expect(after.rows[0].cash).toBe(before.rows[0].cash);
      expect(tradesAfter.rows[0].count).toBe(tradeCount.rows[0].count);

      await position.getByRole('button', { name: 'Sell' }).click();
      await page.getByRole('dialog').getByLabel('Shares').fill('1');
      await page.getByRole('dialog').getByRole('button', { name: 'Place Order' }).click();
      await expect(page.getByRole('status')).toContainText('Sold 1 NVDA');
      const partial = await database.query(
        `SELECT shares::text AS shares, average_cost::text AS average_cost
         FROM holdings h JOIN users u ON u.id = h.user_id
         WHERE u.email = $1 AND h.symbol = 'NVDA'`,
        [identity.email],
      );
      expect(Number(partial.rows[0].shares)).toBe(2);
      expect(Number(partial.rows[0].average_cost)).toBeCloseTo(520 / 3, 2);

      await page.getByRole('button', { name: 'Sell' }).click();
      await page.getByRole('dialog').getByLabel('Shares').fill('2');
      await page.getByRole('dialog').getByRole('button', { name: 'Place Order' }).click();
      await expect(page.getByRole('status')).toContainText('Sold 2 NVDA');
      const full = await database.query(
        `SELECT COUNT(*)::int AS count FROM holdings h JOIN users u ON u.id = h.user_id
         WHERE u.email = $1 AND h.symbol = 'NVDA'`,
        [identity.email],
      );
      expect(full.rows[0].count).toBe(0);
    } finally {
      await database.query(`DELETE FROM prices WHERE symbol = 'NVDA' AND date = '2026-06-02'`);
    }
  });
});
