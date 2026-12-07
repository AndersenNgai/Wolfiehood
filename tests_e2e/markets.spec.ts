import { expect, test } from '@playwright/test';

test('shows market overview and filters the stock directory', async ({ page }) => {
  await page.goto('/markets');
  await expect(page.getByRole('heading', { name: 'Markets' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Find Stocks' })).toBeVisible();
  await expect(page.getByText('6 results')).toBeVisible();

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
