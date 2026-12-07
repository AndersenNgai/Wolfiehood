import { expect, test } from '@playwright/test';
import { registerAndLogin } from './support/app';

test('posts, edits, replies to, likes, and deletes a stock comment', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/stocks/AAPL');

  const original = 'E2E stock comment';
  await page.getByLabel('Write a comment…').fill(original);
  await page.getByRole('button', { name: 'Post' }).click();
  let comment = page.getByText(original, { exact: true }).locator('xpath=..');
  await expect(comment).toBeVisible();
  await comment.getByRole('button', { name: 'Edit' }).click();
  await comment.getByLabel('Write a comment…').fill('Edited E2E stock comment');
  await page.getByRole('button', { name: 'Save' }).click();

  comment = page.getByText('Edited E2E stock comment', { exact: true }).locator('xpath=..');
  await expect(comment).toBeVisible();
  await comment.getByRole('button', { name: /Like/ }).click();
  await expect(comment.getByRole('button', { name: /Like \(1\)/ })).toHaveAttribute('aria-pressed', 'true');
  await comment.getByRole('button', { name: 'Reply' }).click();
  await page.getByLabel('Write a reply…').fill('E2E reply');
  await comment.getByRole('button', { name: 'Reply' }).last().click();
  await expect(page.getByText('E2E reply', { exact: true })).toBeVisible();

  await comment.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Edited E2E stock comment', { exact: true })).toHaveCount(0);
  await expect(page.getByText('E2E reply', { exact: true })).toHaveCount(0);
});
