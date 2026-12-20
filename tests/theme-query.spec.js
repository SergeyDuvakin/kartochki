const { test, expect } = require('@playwright/test');
const { openManual } = require('./helpers');

test('Anton empty link starts clean and keeps a card added afterwards', async ({ page, browserName }) => {
  test.skip(browserName !== 'webkit', 'personal-link start is the WebKit / iOS case');
  await page.goto('/index.html?theme=anton&empty=1');
  await page.waitForFunction(() => window.__app && window.__app.theme);
  await expect(page.locator('html')).toHaveAttribute('data-user-theme', 'anton');
  await expect(page.locator('#stack .card')).toHaveCount(0);
  await expect(page.locator('#empty')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('kartochki_profile_theme'))).toBe('anton');
  expect(page.url()).toContain('theme=anton');
  expect(page.url()).toContain('empty=1');

  await openManual(page, 'Антон карта');
  await page.locator('#form button[type="submit"]').click();
  await page.locator('#editor').waitFor({ state: 'hidden' });
  await expect(page.locator('#stack .card')).toHaveCount(1);
  await expect(page.locator('#stack .card')).toContainText('Антон карта');

  await page.goto('/index.html?theme=anton&empty=1');
  await page.waitForFunction(() => window.__app && window.__app.theme);
  await expect(page.locator('html')).toHaveAttribute('data-user-theme', 'anton');
  await expect(page.locator('#stack .card')).toHaveCount(1);
  await expect(page.locator('#stack .card')).toContainText('Антон карта');
  expect(await page.evaluate(() => localStorage.getItem('kartochki_profile_theme'))).toBe('anton');
  expect(await page.evaluate(() => window.__app.cards().some(c => String(c.id).startsWith('seed')))).toBe(false);
});
