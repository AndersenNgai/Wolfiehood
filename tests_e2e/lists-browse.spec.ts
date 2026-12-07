import { expect, test } from '@playwright/test';
import { registerAndLogin } from './support/app';

test('searches published lists and likes a list', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/lists');
  await page.getByLabel("Owner's user name").fill('Sample Investor');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('link', { name: 'Sample technology picks' })).toBeVisible();

  await page.getByRole('link', { name: 'Sample technology picks' }).click();
  const like = page.getByRole('button', { name: /Like/ });
  await expect(like).toBeVisible();
  await like.click();
  await expect(like).toHaveAttribute('aria-pressed', 'true');
});
