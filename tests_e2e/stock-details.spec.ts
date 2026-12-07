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
  await draftSelector.selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Add', exact: true }).click();

  await expect(page).toHaveURL(/\/lists\/[^/]+$/);
  await expect(page.getByRole('link', { name: 'AAPL' })).toBeVisible();
});
