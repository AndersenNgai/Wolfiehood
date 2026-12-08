import { expect, test } from '@playwright/test';
import { registerAndLogin } from './support/app';
import { withE2EDatabase } from './support/database';

test('posts, edits, replies to, likes, and deletes a stock comment', async ({ page }) => {
  const identity = await registerAndLogin(page);
  await page.goto('/stocks/AAPL');
  const comments = page.locator('section').filter({ has: page.getByRole('heading', { name: /Comments/ }) });

  const original = 'E2E stock comment';
  await page.getByLabel('Write a comment…').fill(original);
  await page.getByRole('button', { name: 'Post' }).click();
  const comment = comments.getByRole('link', { name: identity.username }).first().locator('xpath=../..');
  await expect(comment).toBeVisible();
  await comment.getByRole('button', { name: 'Edit' }).click();
  await comment.getByLabel('Write a comment…').fill('Edited E2E stock comment');
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(comment).toBeVisible();
  await expect(comment).toContainText('(edited)');
  await comment.getByRole('button', { name: 'Edit' }).click();
  await comment.getByLabel('Write a comment…').fill('Cancelled edit');
  await comment.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('Edited E2E stock comment', { exact: true })).toBeVisible();

  await comment.getByRole('button', { name: /Like/ }).click();
  await expect(comment.getByRole('button', { name: /Like \(1\)/ })).toHaveAttribute('aria-pressed', 'true');
  await comment.getByRole('button', { name: /Like \(1\)/ }).click();
  await expect(comment.getByRole('button', { name: /Like \(0\)/ })).toHaveAttribute('aria-pressed', 'false');
  await comment.getByRole('button', { name: /Like \(0\)/ }).click();
  await expect(comment.getByRole('button', { name: /Like \(1\)/ })).toHaveAttribute('aria-pressed', 'true');

  await comment.getByRole('button', { name: 'Reply' }).click();
  await page.getByLabel('Write a reply…').fill('E2E reply');
  await comment.getByRole('button', { name: 'Reply' }).last().click();
  await expect(page.getByText('E2E reply', { exact: true })).toBeVisible();
  await comment.getByRole('button', { name: 'Reply' }).first().click();
  await page.getByLabel('Write a reply…').fill('E2E second reply');
  await comment.getByRole('button', { name: 'Reply' }).last().click();
  await expect(page.getByText('E2E second reply', { exact: true })).toBeVisible();
  const replyTexts = await comment.locator('div.pl-4 p.whitespace-pre-wrap').allTextContents();
  expect(replyTexts).toEqual(['E2E reply', 'E2E second reply']);
  const reply = page.getByText('E2E reply', { exact: true }).locator('xpath=..');
  await expect(reply.getByRole('button', { name: 'Reply' })).toHaveCount(0);

  await comment.getByRole('button', { name: 'Delete' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('Edited E2E stock comment', { exact: true })).toBeVisible();
  await comment.getByRole('button', { name: 'Delete' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Edited E2E stock comment', { exact: true })).toHaveCount(0);
  await expect(page.getByText('E2E reply', { exact: true })).toHaveCount(0);
  await expect(page.getByText('E2E second reply', { exact: true })).toHaveCount(0);
});

test('validates comment length, escapes HTML, supports list comments, and offers a guest login prompt', async ({ page }) => {
  await page.goto('/stocks/AAPL');
  await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Like/ })).toHaveCount(0);

  await registerAndLogin(page);
  await page.goto('/stocks/AAPL');
  const input = page.getByLabel('Write a comment…');
  const post = page.getByRole('button', { name: 'Post' });
  await input.fill('   ');
  await expect(post).toBeDisabled();
  await input.fill('x'.repeat(1001));
  await expect(post).toBeDisabled();
  await expect(page.getByText('Too long: 1001 / 1000 characters')).toBeVisible();

  const markup = '<script>alert(1)</script><img src=x onerror=alert(1)>';
  await input.fill(markup);
  await post.click();
  const escapedComment = page.getByText(markup, { exact: true }).locator('xpath=..');
  await expect(escapedComment).toBeVisible();
  await expect(escapedComment.locator('script')).toHaveCount(0);
  await expect(escapedComment.locator('img[onerror]')).toHaveCount(0);
  const maximumLength = 'x'.repeat(1000);
  await input.fill(maximumLength);
  await post.click();
  await expect(page.getByText(maximumLength, { exact: true })).toBeVisible();

  const listId = await withE2EDatabase(async database => {
    const result = await database.query(`SELECT id::text FROM lists WHERE title = 'Sample technology picks'`);
    return result.rows[0].id as string;
  });
  await page.goto(`/lists/${listId}`);
  await page.getByLabel('Write a comment…').fill('Comment on a published list');
  await page.getByRole('button', { name: 'Post' }).click();
  await expect(page.getByText('Comment on a published list')).toBeVisible();
});

test('sorts comments by newest and popularity and blocks non-authors from editing or deleting', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/stocks/AAPL');
  const comments = page.locator('section').filter({ has: page.getByRole('heading', { name: /Comments/ }) });
  const sort = comments.getByLabel('Sort by');
  await sort.selectOption({ label: 'Newest first' });
  await expect(comments.getByText('Seeded newest comment', { exact: true })).toBeVisible();
  const popular = comments.getByText('Seeded popular comment', { exact: true });
  await expect(popular.locator('xpath=..')).toContainText('2');
  await sort.selectOption({ label: 'Most liked first' });
  const commentTexts = await comments.locator('p.whitespace-pre-wrap').allTextContents();
  expect(commentTexts[0]).toBe('Seeded popular comment');

  const commentResponse = await page.request.get('/api/comments?targetType=STOCK&targetId=AAPL&sort=newest');
  expect(commentResponse.ok()).toBe(true);
  const data = await commentResponse.json() as { comments: Array<{ id: string; text: string }> };
  const seed = data.comments.find(comment => comment.text === 'Seeded popular comment');
  expect(seed).toBeDefined();
  const edit = await page.request.put(`/api/comments/${seed!.id}`, { data: { text: 'unauthorized edit' } });
  const remove = await page.request.delete(`/api/comments/${seed!.id}`);
  expect(edit.status()).toBe(403);
  expect(remove.status()).toBe(403);
  await expect(popular.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await expect(popular.getByRole('button', { name: 'Delete' })).toHaveCount(0);
});
