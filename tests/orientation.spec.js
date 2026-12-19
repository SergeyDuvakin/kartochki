const { test, expect } = require('@playwright/test');
const { boot, shot } = require('./helpers');

const CARDS = [
  { id: 'ean', name: 'Пятёрочка', number: '2604117099445', format: 'EAN-13', color: '#f4a9a8', text: '2604117099445' },
  { id: 'qr', name: 'Магнит', number: 'E7000002422988486', format: 'QRCode', color: '#f2b5b8', text: 'E7000002422988486' },
];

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

async function show(page, card) {
  await page.evaluate(c => {
    Object.keys(localStorage).forEach(k => { if (k.startsWith('c_') || k === 'mirror') localStorage.removeItem(k); });
    localStorage.setItem('seeded', '1');
    localStorage.setItem('seedV', '2');
    localStorage.setItem('mirror', JSON.stringify([c]));
    localStorage.setItem('c_' + c.id, JSON.stringify(c));
  }, card);
  await page.reload();
  await page.waitForFunction(() => window.__app && window.__app.decode);
  await openTop(page);
  await page.locator('#viewer:not(.hidden)').waitFor();
  await page.waitForFunction(() => document.querySelector('#vCode').width > 8);
}

async function measureCode(page) {
  return page.evaluate(() => {
    const canvas = document.querySelector('#vCode');
    const panel = document.querySelector('#viewer .panel');
    const viewer = document.querySelector('#viewer');
    const c = canvas.getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    const v = viewer.getBoundingClientRect();
    const vw = innerWidth, vh = innerHeight;
    const cx = (c.left + c.right) / 2;
    return {
      vw, vh,
      left: c.left, right: c.right, top: c.top, bottom: c.bottom, w: c.width, h: c.height,
      fullyVisible: c.width > 40 && c.height > 40 && c.left >= -1 && c.top >= -1 && c.right <= vw + 1 && c.bottom <= vh + 1,
      inPanel: c.left >= p.left - 1.5 && c.right <= p.right + 1.5 && c.top >= p.top - 1.5 && c.bottom <= p.bottom + 1.5,
      inViewer: c.left >= v.left - 1.5 && c.right <= v.right + 1.5,
      panelCenterDelta: Math.abs(cx - (p.left + p.right) / 2),
      viewCenterDelta: Math.abs(cx - vw / 2),
      viewerLeft: v.left, viewerWidth: v.width,
    };
  });
}

async function settle(page) {
  await page.waitForTimeout(650);
  await page.waitForFunction(() => document.querySelector('#vCode').width > 8);
}

function assertPortrait(seen, label) {
  expect(seen.fullyVisible, label + ' fully visible').toBe(true);
  expect(seen.inPanel, label + ' inside panel').toBe(true);
  expect(seen.inViewer, label + ' inside viewer').toBe(true);
  expect(seen.panelCenterDelta, label + ' centered in panel').toBeLessThan(8);
  expect(seen.viewCenterDelta, label + ' centered in viewport').toBeLessThan(16);
}

function assertLandscape(seen, label) {
  expect(seen.fullyVisible, label + ' fully visible').toBe(true);
  expect(seen.inPanel, label + ' inside panel').toBe(true);
  expect(seen.inViewer, label + ' inside viewer').toBe(true);
  expect(seen.panelCenterDelta, label + ' centered in panel').toBeLessThan(8);
  expect(seen.left, label + ' not shifted off left').toBeGreaterThan(-1);
  expect(seen.right, label + ' not shifted off right').toBeLessThan(seen.vw + 1);
}

test('barcode and QR stay centered and fully visible after portrait-landscape-portrait', async ({ page }) => {
  await boot(page, { empty: true });
  for (const card of CARDS) {
    await page.setViewportSize({ width: 390, height: 844 });
    await show(page, { ...card, order: 0, uses: 0 });
    await settle(page);
    const portrait = await measureCode(page);
    assertPortrait(portrait, card.format + ' portrait');
    await shot(page, 'orient-' + card.id + '-1-portrait');

    await page.setViewportSize({ width: 844, height: 390 });
    await settle(page);
    const landscape = await measureCode(page);
    assertLandscape(landscape, card.format + ' landscape');
    await shot(page, 'orient-' + card.id + '-2-landscape');

    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    const back = await measureCode(page);
    assertPortrait(back, card.format + ' back to portrait');
    await shot(page, 'orient-' + card.id + '-3-back');

    const decoded = await page.evaluate(() => window.__app.decode(
      document.querySelector('#vCode').getContext('2d').getImageData(0, 0, document.querySelector('#vCode').width, document.querySelector('#vCode').height)
    ));
    const text = decoded && decoded.text;
    expect(text, card.format + ' still decodes').toBe(card.text);
  }
});

test('manifest asks for portrait and orientation lock calls stay safe', async ({ page }) => {
  await boot(page);
  const man = await page.evaluate(async () => (await fetch('manifest.webmanifest', { cache: 'no-store' })).json());
  expect(man.orientation).toBe('portrait');
  const safe = await page.evaluate(async () => {
    const out = { threw: false, tg: typeof (window.Telegram && Telegram.WebApp && Telegram.WebApp.lockOrientation), screen: typeof (screen.orientation && screen.orientation.lock) };
    try {
      if (window.Telegram && Telegram.WebApp && typeof Telegram.WebApp.lockOrientation === 'function') Telegram.WebApp.lockOrientation();
    } catch (e) { out.threw = true; }
    try {
      const lock = screen.orientation && screen.orientation.lock;
      if (typeof lock === 'function') {
        const p = lock.call(screen.orientation, 'portrait');
        if (p && typeof p.catch === 'function') await p.catch(() => {});
      }
    } catch (e) { out.threw = true; }
    return out;
  });
  expect(safe.threw).toBe(false);
});
