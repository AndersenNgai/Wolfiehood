import { expect, test } from '@playwright/test';

test('shows public investor profiles and leaderboard rows', async ({ page }) => {
  await page.goto('/investors');
  await expect(page.getByRole('heading', { name: 'Investors' })).toBeVisible();
  const sampleInvestor = page.getByRole('link', { name: 'Sample Investor' });
  await expect(sampleInvestor).toBeVisible();
  await sampleInvestor.click();
  await expect(page).toHaveURL(/\/investors\/[^/]+$/);
  await expect(page.getByRole('heading', { name: 'Sample Investor' })).toBeVisible();
});
