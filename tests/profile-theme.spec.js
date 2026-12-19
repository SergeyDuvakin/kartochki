const { test, expect } = require('@playwright/test');
const { boot, hidePill } = require('./helpers');

const THEMES = [
  { id: 'anton-iron', label: 'Антон · Цитадель', color: '#16141C' },
  { id: 'anton-codex', label: 'Антон · Таверна', color: '#5A3921' },
  { id: 'anton-forge', label: 'Антон · Турнир', color: '#14182A' },
];

async function openMore(page) {
  await page.click('#moreBtn');
  await page.locator('.ctx').waitFor();
}

async function pickTheme(page, label) {
  await openMore(page);
  await page.locator('.ctx button', { hasText: label }).click();
  await page.locator('.ctx').waitFor({ state: 'hidden' }).catch(() => {});
  await page.evaluate(() => document.querySelectorAll('.ctx').forEach(n => n.remove()));
}

async function openTop(page) {
  await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#stack .card')];
    const el = cards.sort((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex))[0];
    const r = el.getBoundingClientRect();
    const opt = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + 18, pointerId: 1, pointerType: 'mouse' };
    el.dispatchEvent(new PointerEvent('pointerdown', opt));
    el.dispatchEvent(new PointerEvent('pointerup', opt));
  });
}

function cardSnap() {
  return window.__app.cards().map(c => ({
    id: c.id, name: c.name, number: String(c.number), format: c.format, color: c.color,
    uses: c.uses || 0, order: c.order || 0, display: c.display || '',
  }));
}

test('default theme is nastya and the three-dots menu lists all four looks', async ({ page }) => {
  await boot(page);
  const start = await page.evaluate(() => ({
    stored: localStorage.getItem('kartochki_profile_theme'),
    attr: document.documentElement.getAttribute('data-user-theme'),
    theme: window.__app.theme.get(),
    meta: document.querySelector('meta[name="theme-color"]').getAttribute('content'),
  }));
  expect(start.theme).toBe('nastya');
  expect(start.attr === null || start.attr === 'nastya').toBe(true);
  expect(start.stored === null || start.stored === 'nastya').toBe(true);

  await openMore(page);
  await expect(page.locator('.ctx-sec', { hasText: 'Оформление' })).toBeVisible();
  for (const label of ['Настя', 'Антон · Цитадель', 'Антон · Таверна', 'Антон · Турнир']) {
    await expect(page.locator('.ctx button', { hasText: label })).toBeVisible();
  }
  const rule = page.locator('.ctx-rule');
  await expect(rule).toBeVisible();
  const order = await page.evaluate(() => {
    const restore = [...document.querySelectorAll('.ctx button')].find(b => b.textContent.includes('Восстановить'));
    const sep = document.querySelector('.ctx-rule');
    const sec = document.querySelector('.ctx-sec');
    return restore && sep && sec && restore.compareDocumentPosition(sep) & Node.DOCUMENT_POSITION_FOLLOWING
      && sep.compareDocumentPosition(sec) & Node.DOCUMENT_POSITION_FOLLOWING;
  });
  expect(order).toBeTruthy();
  await expect(page.locator('.ctx button.on', { hasText: 'Настя' })).toBeVisible();
});

test('each Anton theme updates chrome, persists, keeps cards, and restores Nastya', async ({ page }) => {
  await boot(page);
  await hidePill(page);
  const before = await page.evaluate(cardSnap);
  expect(before.length).toBeGreaterThan(0);
  const names = before.map(c => c.name);

  for (const theme of THEMES) {
    await pickTheme(page, theme.label);
    const live = await page.evaluate(() => ({
      attr: document.documentElement.getAttribute('data-user-theme'),
      stored: localStorage.getItem('kartochki_profile_theme'),
      theme: window.__app.theme.get(),
      meta: document.querySelector('meta[name="theme-color"]').getAttribute('content'),
      ny: document.documentElement.classList.contains('ny'),
      flakes: document.querySelectorAll('#fx .flake').length,
      cards: window.__app.cards().map(c => ({ id: c.id, name: c.name, number: String(c.number), format: c.format, color: c.color, order: c.order || 0 })),
    }));
    expect(live.attr).toBe(theme.id);
    expect(live.stored).toBe(theme.id);
    expect(live.theme).toBe(theme.id);
    expect(live.meta.toLowerCase()).toBe(theme.color.toLowerCase());
    expect(live.ny).toBe(false);
    expect(live.flakes).toBe(0);
    expect(live.cards.map(c => c.name)).toEqual(names);
    expect(live.cards.map(c => c.color)).toEqual(before.map(c => c.color));
    expect(live.cards.map(c => c.number)).toEqual(before.map(c => c.number));

    await page.reload();
    await page.waitForFunction(() => window.__app && window.__app.theme);
    const afterReload = await page.evaluate(() => ({
      attr: document.documentElement.getAttribute('data-user-theme'),
      stored: localStorage.getItem('kartochki_profile_theme'),
      meta: document.querySelector('meta[name="theme-color"]').getAttribute('content'),
      names: window.__app.cards().map(c => c.name),
      ny: document.documentElement.classList.contains('ny'),
    }));
    expect(afterReload.attr).toBe(theme.id);
    expect(afterReload.stored).toBe(theme.id);
    expect(afterReload.meta.toLowerCase()).toBe(theme.color.toLowerCase());
    expect(afterReload.names).toEqual(names);
    expect(afterReload.ny).toBe(false);
  }

  await pickTheme(page, 'Настя');
  const back = await page.evaluate(() => ({
    attr: document.documentElement.getAttribute('data-user-theme'),
    stored: localStorage.getItem('kartochki_profile_theme'),
    theme: window.__app.theme.get(),
    meta: document.querySelector('meta[name="theme-color"]').getAttribute('content'),
    names: window.__app.cards().map(c => c.name),
    radius: getComputedStyle(document.querySelector('#stack .card')).borderRadius,
  }));
  expect(back.theme).toBe('nastya');
  expect(back.attr).toBe('nastya');
  expect(back.stored).toBe('nastya');
  expect(back.meta.toLowerCase()).toBe('#fbf7f8');
  expect(back.names).toEqual(names);
  expect(back.radius).toBe('18px');
});

test('opening a card in each Anton theme keeps a white barcode panel', async ({ page }) => {
  await boot(page, { empty: true });
  await page.evaluate(() => {
    const c = { id: 'qr1', name: 'Магнит', number: 'E7000002422988486', format: 'QRCode', color: '#f2b5b8', order: 0, uses: 0 };
    localStorage.setItem('seeded', '1');
    localStorage.setItem('seedV', '2');
    localStorage.setItem('mirror', JSON.stringify([c]));
    localStorage.setItem('c_' + c.id, JSON.stringify(c));
  });
  await page.reload();
  await page.waitForFunction(() => window.__app && window.__app.theme);
  await hidePill(page);
  for (const theme of THEMES) {
    await pickTheme(page, theme.label);
    await openTop(page);
    await page.locator('#viewer:not(.hidden)').waitFor();
    await page.waitForFunction(() => document.querySelector('#vCode').width > 8);
    await page.waitForTimeout(450);
    const seen = await page.evaluate(() => {
      const canvas = document.querySelector('#vCode');
      const panel = document.querySelector('#viewer .panel');
      const pass = document.querySelector('#vPass');
      const img = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let gray = 0, dark = 0, light = 0;
      for (let i = 0; i < img.length; i += 16) {
        const r = img[i], g = img[i + 1], b = img[i + 2];
        if (r < 8 && g < 8 && b < 8) dark++;
        else if (r > 247 && g > 247 && b > 247) light++;
        else gray++;
      }
      const pr = panel.getBoundingClientRect();
      const cr = canvas.getBoundingClientRect();
      return {
        panelBg: getComputedStyle(panel).backgroundColor,
        canvasBg: getComputedStyle(canvas).backgroundColor,
        passBg: getComputedStyle(pass).backgroundColor,
        gray, dark, light,
        centered: Math.abs((cr.left + cr.right) / 2 - (pr.left + pr.right) / 2) < 12,
        inside: cr.left >= pr.left - 2 && cr.right <= pr.right + 2 && cr.top >= pr.top - 2,
      };
    });
    expect(seen.panelBg, theme.id).toBe('rgb(255, 255, 255)');
    expect(seen.passBg, theme.id).not.toBe('rgb(255, 255, 255)');
    expect(seen.gray, theme.id).toBe(0);
    expect(seen.dark, theme.id).toBeGreaterThan(10);
    expect(seen.light, theme.id).toBeGreaterThan(10);
    expect(seen.centered, theme.id).toBe(true);
    expect(seen.inside, theme.id).toBe(true);
    await page.evaluate(() => document.querySelector('#stack').click());
    await expect(page.locator('#viewer')).toBeHidden();
  }
});

test('saved Anton theme is applied before app.js, without the holiday class', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kartochki_profile_theme', 'anton-iron'));
  let release;
  const gate = new Promise(r => { release = r; });
  await page.route('**/{app,seed}.js*', async route => { await gate; await route.continue(); });
  page.goto('/index.html', { waitUntil: 'commit' }).catch(() => {});
  await page.waitForFunction(() => document.body && document.querySelector('h1'));
  const early = await page.evaluate(() => ({
    js: !!window.__app,
    attr: document.documentElement.getAttribute('data-user-theme'),
    ny: document.documentElement.classList.contains('ny'),
    meta: document.querySelector('meta[name="theme-color"]').getAttribute('content'),
    bg: getComputedStyle(document.body).backgroundColor,
  }));
  expect(early.js).toBe(false);
  expect(early.attr).toBe('anton-iron');
  expect(early.ny).toBe(false);
  expect(early.meta.toLowerCase()).toBe('#16141c');
  expect(early.bg).toBe('rgb(22, 20, 28)');
  release();
  await page.waitForFunction(() => window.__app && window.__app.theme);
  expect(await page.evaluate(() => window.__app.theme.get())).toBe('anton-iron');
});
