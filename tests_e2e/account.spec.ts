import { expect, test } from '@playwright/test';
import { logout, openAccountMenu, registerAndLogin } from './support/app';

test('updates profile details and hides portfolio performance when sharing is disabled', async ({ page }) => {
  const identity = await registerAndLogin(page);
  await page.goto('/stocks/AAPL');
  await page.getByRole('button', { name: 'Trade' }).click();
  await page.getByLabel('Shares').fill('1');
  await page.getByRole('button', { name: 'Place Order' }).click();
  await expect(page.getByRole('status')).toContainText('Bought 1 AAPL');

  await openAccountMenu(page);
  await page.getByRole('menuitem', { name: 'Edit Account' }).click();
  await expect(page.getByRole('heading', { name: 'Edit Account' })).toBeVisible();

  const updatedName = `${identity.username} Updated`;
  await page.getByLabel('User name').fill(updatedName);
  await page.getByLabel('Avatar image').setInputFiles({
    name: 'avatar.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0o8AAAAASUVORK5CYII=', 'base64'),
  });
  await page.getByRole('checkbox').uncheck();
  await page.getByRole('button', { name: 'Complete' }).click();
  await expect(page).toHaveURL(/\/stocks\/AAPL$/);
  await page.goto('/portfolio');
  await expect(page.getByRole('heading', { name: 'My Portfolio' })).toBeVisible();
  await expect(page.getByRole('row').filter({ has: page.getByRole('link', { name: 'AAPL', exact: true }) }).first()).toBeVisible();

  await page.goto('/investors');
  await page.getByLabel('Search by user name').fill(updatedName);
  await page.getByRole('button', { name: 'Search' }).click();
  const profileLink = page.getByRole('link', { name: updatedName });
  await expect(profileLink).toBeVisible();
  await expect(profileLink.locator('xpath=../..')).toContainText('Private');
  const profileHref = await profileLink.getAttribute('href');
  expect(profileHref).not.toBeNull();
  const profileResponse = await page.request.get(`/api${profileHref!}`);
  const profile = await profileResponse.json() as { holdings: unknown; totalReturnPercent: unknown };
  expect(profile.holdings).toBeNull();
  expect(profile.totalReturnPercent).toBeNull();
});

test('changes password only after confirming the current password', async ({ page }) => {
  const identity = await registerAndLogin(page);
  await openAccountMenu(page);
  await page.getByRole('menuitem', { name: 'Edit Account' }).click();
  await page.getByLabel('Current password').fill('wrong-current-password');
  await page.getByLabel('New password', { exact: true }).fill('new-playwright-password-123');
  await page.getByLabel('Confirm new password', { exact: true }).fill('new-playwright-password-123');
  await page.getByRole('button', { name: 'Complete' }).click();
  await expect(page.getByText('Incorrect current password.')).toBeVisible();
  await page.getByLabel('Current password').fill(identity.password);
  await page.getByRole('button', { name: 'Complete' }).click();
  await expect(page).toHaveURL(/\/portfolio$/);

  await logout(page);
  await page.goto('/login');
  await page.getByLabel('Email').fill(identity.email);
  await page.getByLabel('Password', { exact: true }).fill(identity.password);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill('new-playwright-password-123');
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page).toHaveURL(/\/portfolio$/);
});

test('validates account edits and accepts PNG, JPEG, and WebP avatars', async ({ page }) => {
  await registerAndLogin(page);
  await openAccountMenu(page);
  await page.getByRole('menuitem', { name: 'Edit Account' }).click();
  const username = page.getByLabel('User name');
  const complete = page.getByRole('button', { name: 'Complete' });
  const imageBuffers = [
    Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0o8AAAAASUVORK5CYII=', 'base64'),
    Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
    Buffer.from('RIFFxxxxWEBP'),
  ];

  await username.fill('   ');
  await expect(complete).toBeDisabled();
  await username.fill('E2E Validated User');
  await page.getByLabel('New password', { exact: true }).fill('short');
  await page.getByLabel('Confirm new password', { exact: true }).fill('different');
  await expect(complete).toBeDisabled();
  await page.getByLabel('New password', { exact: true }).fill('long-enough-password');
  await page.getByLabel('Confirm new password', { exact: true }).fill('different-password');
  await expect(complete).toBeDisabled();
  await page.getByLabel('New password', { exact: true }).fill('');
  await page.getByLabel('Confirm new password', { exact: true }).fill('');

  for (const [index, name, mimeType] of [
    [0, 'avatar.png', 'image/png'],
    [1, 'avatar.jpg', 'image/jpeg'],
    [2, 'avatar.webp', 'image/webp'],
  ]) {
    await page.getByLabel('Avatar image').setInputFiles({
      name: String(name),
      mimeType: String(mimeType),
      buffer: imageBuffers[Number(index)],
    });
    await expect(complete).toBeEnabled();
    await complete.click();
    await expect(page).toHaveURL(/\/portfolio$/);
    if (index !== 2) {
      await openAccountMenu(page);
      await page.getByRole('menuitem', { name: 'Edit Account' }).click();
      await username.fill('E2E Validated User');
    }
  }
});

test('discards account changes when Cancel is chosen', async ({ page }) => {
  const identity = await registerAndLogin(page);
  await page.goto('/stocks/AAPL');
  await openAccountMenu(page);
  await page.getByRole('menuitem', { name: 'Edit Account' }).click();
  await page.getByLabel('User name').fill('Unsaved account name');
  await page.getByRole('checkbox').uncheck();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(/\/stocks\/AAPL$/);

  await page.goto('/investors');
  await page.getByLabel('Search by user name').fill(identity.username);
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('link', { name: identity.username })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Unsaved account name' })).toHaveCount(0);
});

test('shows an updated username in later comments and returns to the previous screen after editing', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/stocks/AAPL');
  await openAccountMenu(page);
  await page.getByRole('menuitem', { name: 'Edit Account' }).click();
  await page.getByLabel('User name').fill('Visible E2E Name');
  await page.getByRole('button', { name: 'Complete' }).click();
  await expect(page).toHaveURL(/\/stocks\/AAPL$/);

  await page.getByLabel('Write a comment…').fill('Username visibility check');
  await page.getByRole('button', { name: 'Post' }).click();
  await expect(page.getByRole('link', { name: 'Visible E2E Name' })).toBeVisible();
});
