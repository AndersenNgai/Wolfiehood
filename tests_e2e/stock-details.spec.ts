import { expect, test } from '@playwright/test';
import { registerAndLogin } from './support/app';

test('adds a stock from its research page to an existing draft', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/lists');
  await page.getByRole('button', { name: 'Create List' }).click();
  await expect(page).toHaveURL(/\/lists\/[^/]+$/);
  await page.getByLabel('Description (optional)').fill('E2E draft');
  await page.getByRole('button', { name: 'Save Draft' }).click();
  await expect(page.getByRole('heading', { name: 'Edit List' })).toHaveCount(0);

  await page.goto('/stocks/AAPL');
  await expect(page.getByRole('heading', { name: /AAPL Apple Inc/ })).toBeVisible();
  await page.getByRole('button', { name: 'Add to List' }).click();
  const draftSelector = page.getByLabel('Draft');
  await expect(draftSelector).toContainText('E2E draft');
  await expect(draftSelector).not.toContainText('Sample technology picks');
  await draftSelector.selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Add', exact: true }).click();

  await expect(page).toHaveURL(/\/lists\/[^/]+$/);
  await expect(page.getByRole('link', { name: 'AAPL' })).toBeVisible();
  const existingDraftUrl = page.url();

  await page.goto('/stocks/AAPL');
  await page.getByRole('button', { name: 'Add to List' }).click();
  await page.getByLabel('Draft').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('AAPL is already in that draft.');
  await page.getByLabel('Draft').selectOption('new');
  await page.getByLabel('Rating').selectOption('STRONGBUY');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page).not.toHaveURL(existingDraftUrl);
  await expect(page.getByRole('link', { name: 'AAPL' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Strong Buy' })).toBeVisible();
});

test('shows stock metadata, price history statistics, fundamentals, returns, and published ratings', async ({ page }) => {
  await page.goto('/stocks/AAPL');
  await expect(page.getByRole('heading', { name: 'AAPL Apple Inc.' })).toBeVisible();
  await expect(page.getByText(/NASDAQ.*Information Technology.*S&P 500/)).toBeVisible();
  await expect(page.getByText('$150.00')).toBeVisible();
  for (const label of ['Open', 'Volume', 'Day high', 'Average volume', 'Day low', '52-week high', '52-week low', 'P/E ratio']) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
  for (const label of ['1W', '1M', '3M', '6M', '1Y']) {
    const returns = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Returns' }) });
    await expect(returns.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByText('Revenue', { exact: true })).toBeVisible();
  await expect(page.getByText('Strong Buy')).toBeVisible();
  await expect(page.getByText('See the lists that include AAPL')).toBeVisible();
});

test('renders missing fundamentals and short price history without NaN or undefined values', async ({ page }) => {
  await page.goto('/stocks/ETFX');
  await expect(page.getByRole('heading', { name: /ETFX Test Index ETF/ })).toBeVisible();
  await expect(page.getByText('No fundamentals for this security.')).toBeVisible();
  await expect(page.getByText(/NaN|undefined/)).toHaveCount(0);

  await page.goto('/stocks/SHORT');
  await expect(page.getByRole('heading', { name: /SHORT Short History Company/ })).toBeVisible();
  await expect(page.getByText(/NaN|undefined/)).toHaveCount(0);
  await expect(page.getByText('—').first()).toBeVisible();

  await page.goto('/stocks/NOPR');
  await expect(page.getByRole('heading', { name: /NOPR No Price Company/ })).toBeVisible();
  await expect(page.getByText('No fundamentals for this security.')).toBeVisible();
  await expect(page.getByText(/NaN|undefined/)).toHaveCount(0);
});
