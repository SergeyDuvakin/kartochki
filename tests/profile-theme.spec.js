const { test, expect } = require('@playwright/test');
const { boot, hidePill } = require('./helpers');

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

async function seedCards(page, cards) {
  await page.evaluate(list => {
    Object.keys(localStorage).forEach(k => { if (k.startsWith('c_') || k === 'mirror') localStorage.removeItem(k); });
    localStorage.setItem('seeded', '1');
    localStorage.setItem('seedV', '2');
    localStorage.setItem('mirror', JSON.stringify(list));
    list.forEach(c => localStorage.setItem('c_' + c.id, JSON.stringify(c)));
  }, cards);
  await page.reload();
  await page.waitForFunction(() => window.__app && window.__app.theme);
  await page.locator('#stack .card').first().waitFor();
}

test('default theme is nastya and the three-dots menu lists only Nastya and Anton', async ({ page }) => {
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
  const labels = await page.locator('.ctx button[data-theme]').allTextContents();
  expect(labels).toEqual(['Настя', 'Антон']);
  await expect(page.locator('.ctx button', { hasText: 'Цитадель' })).toHaveCount(0);
  await expect(page.locator('.ctx button', { hasText: 'Таверна' })).toHaveCount(0);
  await expect(page.locator('.ctx button', { hasText: 'Турнир' })).toHaveCount(0);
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

test('Anton updates chrome, persists, keeps cards, and restores Nastya', async ({ page }) => {
  await boot(page);
  await hidePill(page);
  const before = await page.evaluate(cardSnap);
  expect(before.length).toBeGreaterThan(0);
  const names = before.map(c => c.name);

  await pickTheme(page, 'Антон');
  const live = await page.evaluate(() => ({
    attr: document.documentElement.getAttribute('data-user-theme'),
    stored: localStorage.getItem('kartochki_profile_theme'),
    theme: window.__app.theme.get(),
    meta: document.querySelector('meta[name="theme-color"]').getAttribute('content'),
    ny: document.documentElement.classList.contains('ny'),
    flakes: document.querySelectorAll('#fx .flake').length,
    cards: window.__app.cards().map(c => ({ id: c.id, name: c.name, number: String(c.number), format: c.format, color: c.color, order: c.order || 0 })),
  }));
  expect(live.attr).toBe('anton');
  expect(live.stored).toBe('anton');
  expect(live.theme).toBe('anton');
  expect(live.meta.toLowerCase()).toBe('#1b191d');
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
  expect(afterReload.attr).toBe('anton');
  expect(afterReload.stored).toBe('anton');
  expect(afterReload.meta.toLowerCase()).toBe('#1b191d');
  expect(afterReload.names).toEqual(names);
  expect(afterReload.ny).toBe(false);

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

test('legacy Anton theme ids migrate to anton', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kartochki_profile_theme', 'anton-iron'));
  await boot(page);
  const live = await page.evaluate(() => ({
    attr: document.documentElement.getAttribute('data-user-theme'),
    stored: localStorage.getItem('kartochki_profile_theme'),
    theme: window.__app.theme.get(),
    meta: document.querySelector('meta[name="theme-color"]').getAttribute('content'),
  }));
  expect(live.attr).toBe('anton');
  expect(live.stored).toBe('anton');
  expect(live.theme).toBe('anton');
  expect(live.meta.toLowerCase()).toBe('#1b191d');
});

async function assertWhiteCode(page, themeId) {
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
  expect(seen.panelBg, themeId).toBe('rgb(255, 255, 255)');
  expect(seen.passBg, themeId).not.toBe('rgb(255, 255, 255)');
  expect(seen.gray, themeId).toBe(0);
  expect(seen.dark, themeId).toBeGreaterThan(10);
  expect(seen.light, themeId).toBeGreaterThan(10);
  expect(seen.centered, themeId).toBe(true);
  expect(seen.inside, themeId).toBe(true);
  await page.evaluate(() => document.querySelector('#stack').click());
  await expect(page.locator('#viewer')).toBeHidden();
}

test('opening a barcode or QR in Anton keeps a white code panel', async ({ page }) => {
  await boot(page, { empty: true });
  await seedCards(page, [
    { id: 'ean1', name: 'Пятёрочка', number: '2604117099445', format: 'EAN-13', color: '#f4a9a8', order: 1, uses: 1 },
    { id: 'qr1', name: 'Магнит', number: 'E7000002422988486', format: 'QRCode', color: '#f2b5b8', order: 0, uses: 4 },
  ]);
  await hidePill(page);
  await pickTheme(page, 'Антон');
  await assertWhiteCode(page, 'qr');
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('#stack .card')].find(c => (c.textContent || '').includes('Пятёрочка'));
    const r = el.getBoundingClientRect();
    const opt = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + 18, pointerId: 1, pointerType: 'mouse' };
    el.dispatchEvent(new PointerEvent('pointerdown', opt));
    el.dispatchEvent(new PointerEvent('pointerup', opt));
  });
  await page.locator('#viewer:not(.hidden)').waitFor();
  await page.waitForFunction(() => document.querySelector('#vCode').width > 8);
  const panelBg = await page.evaluate(() => getComputedStyle(document.querySelector('#viewer .panel')).backgroundColor);
  expect(panelBg).toBe('rgb(255, 255, 255)');
});

test('saved Anton theme is applied before app.js, without the holiday class', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kartochki_profile_theme', 'anton-codex'));
  let release;
  const gate = new Promise(r => { release = r; });
  await page.route('**/{app,seed}.js*', async route => { await gate; await route.continue(); });
  page.goto('/index.html', { waitUntil: 'commit' }).catch(() => {});
  await page.waitForFunction(() => document.body && document.querySelector('h1'));
  const early = await page.evaluate(() => ({
    js: !!window.__app,
    attr: document.documentElement.getAttribute('data-user-theme'),
    stored: localStorage.getItem('kartochki_profile_theme'),
    ny: document.documentElement.classList.contains('ny'),
    meta: document.querySelector('meta[name="theme-color"]').getAttribute('content'),
    bg: getComputedStyle(document.documentElement).backgroundColor,
  }));
  expect(early.js).toBe(false);
  expect(early.attr).toBe('anton');
  expect(early.stored).toBe('anton');
  expect(early.ny).toBe(false);
  expect(early.meta.toLowerCase()).toBe('#1b191d');
  expect(early.bg).toBe('rgb(27, 25, 29)');
  release();
  await page.waitForFunction(() => window.__app && window.__app.theme);
  expect(await page.evaluate(() => window.__app.theme.get())).toBe('anton');
});

test('a stack of 14 Anton cards stays centered and scrolls without sideways overflow', async ({ page }) => {
  await boot(page, { empty: true });
  const cards = Array.from({ length: 14 }, (_, i) => ({
    id: 'c' + i,
    name: 'Магазин ' + (i + 1),
    number: '26041170994' + String(10 + i),
    format: 'EAN-13',
    color: '#f4a9a8',
    order: i,
    uses: 14 - i,
  }));
  await seedCards(page, cards);
  await hidePill(page);
  await pickTheme(page, 'Антон');
  await page.waitForTimeout(400);
  const seen = await page.evaluate(() => {
    const scroller = document.querySelector('#scroller');
    const cards = [...document.querySelectorAll('#stack .card')];
    const fills = cards.map(el => getComputedStyle(el).backgroundColor);
    const boxes = cards.map(el => el.getBoundingClientRect());
    const vw = window.innerWidth;
    const overflowX = boxes.some(r => r.left < -1 || r.right > vw + 1);
    const centered = boxes.every(r => Math.abs((r.left + r.right) / 2 - vw / 2) < 8);
    const neighborsDiffer = fills.every((fill, i) => i === 0 || fill !== fills[i - 1]);
    return {
      count: cards.length,
      overflowX,
      centered,
      neighborsDiffer,
      scrolls: scroller.scrollHeight > scroller.clientHeight + 8,
      pageOverflow: document.documentElement.scrollWidth > vw + 1,
    };
  });
  expect(seen.count).toBe(14);
  expect(seen.overflowX).toBe(false);
  expect(seen.pageOverflow).toBe(false);
  expect(seen.centered).toBe(true);
  expect(seen.neighborsDiffer).toBe(true);
  expect(seen.scrolls).toBe(true);
  await page.evaluate(() => { document.querySelector('#scroller').scrollTop = 240; });
  const after = await page.evaluate(() => document.querySelector('#scroller').scrollTop);
  expect(after).toBeGreaterThan(40);
});
