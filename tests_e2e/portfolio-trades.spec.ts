import { expect, test } from '@playwright/test';
import { registerAndLogin } from './support/app';

test('buys and sells shares, then resets portfolio and trade history', async ({ page }) => {
  await registerAndLogin(page);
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

  await page.goto('/portfolio');
  await expect(page.getByRole('heading', { name: 'My Portfolio' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'NVDA' }).first()).toBeVisible();
  await expect(page.getByText('No trades yet.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start Over' }).click();
  await expect(page.getByRole('status')).toContainText('portfolio was reset');
  await expect(page.getByText('No positions yet.')).toBeVisible();
  await expect(page.getByText('No trades yet.')).toBeVisible();
});
