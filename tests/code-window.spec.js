const { test, expect } = require('@playwright/test');
const { boot } = require('./helpers');

const SAMPLES = [
  { id: 'ean13', name: 'Пятёрочка', number: '2604117099445', format: 'EAN-13', color: '#f4a9a8', text: '2604117099445', quiet: 'linear' },
  { id: 'ean8', name: 'Восьмёрка', number: '96385074', format: 'EAN-8', color: '#f9c5d5', text: '96385074', quiet: 'linear' },
  { id: 'upca', name: 'Юпи', number: '036000291452', format: 'UPC-A', color: '#bcd6f5', text: '036000291452', quiet: 'linear' },
  { id: 'c128', name: 'Код', number: 'HELLO-128-PASTEL', format: 'Code128', color: '#d4c1ef', text: 'HELLO-128-PASTEL', quiet: 'linear' },
  { id: 'c39', name: 'Тридцать', number: 'CODE39', format: 'Code39', color: '#f9c9a8', text: 'CODE39', quiet: 'linear' },
  { id: 'itf', name: 'METRO', number: '6430104400975613021711', format: 'ITF', color: '#aec3ee', display: '6430104400975613021711', text: '6430104400975613021711', quiet: 'linear' },
  { id: 'coda', name: 'Кодабар', number: 'A40156B', format: 'Codabar', color: '#a6e3d8', text: 'A40156B', quiet: 'linear' },
  { id: 'qr', name: 'Магнит', number: 'E7000002422988486', format: 'QRCode', color: '#f2b5b8', text: 'E7000002422988486', quiet: 'qr' },
  { id: 'dm', name: 'Матрица', number: 'DM-1', format: 'DataMatrix', color: '#b7dfb9', text: 'DM-1', quiet: 'matrix' },
  { id: 'az', name: 'Ацтек', number: 'AZ-1', format: 'Aztec', color: '#fbe0a7', text: 'AZ-1', quiet: 'matrix' },
  { id: 'pdf', name: 'Ашан', number: 'PDF-417-OK', format: 'PDF417', color: '#9fd3c7', text: 'PDF-417-OK', quiet: 'matrix' },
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
}

function readCode() {
  const canvas = document.querySelector('#vCode');
  const style = getComputedStyle(canvas);
  const dpr = window.devicePixelRatio || 1;
  const img = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  const data = img.data;
  let gray = 0;
  const dark = (x, y) => data[(y * canvas.width + x) * 4] < 40;
  for (let i = 0; i < data.length; i += 16) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (!((r < 8 && g < 8 && b < 8) || (r > 247 && g > 247 && b > 247))) gray++;
  }
  let y = 0;
  while (y < canvas.height) {
    let found = false;
    for (let i = 0; i < canvas.width; i++) if (dark(i, y)) { found = true; break; }
    if (found) break;
    y++;
  }
  let x = 0;
  while (x < canvas.width && !dark(x, y)) x++;
  const left = x;
  let run = 0;
  while (x < canvas.width && dark(x, y)) { run++; x++; }
  let minRun = run || 1;
  let cur = true;
  let n = 0;
  for (let i = left; i < canvas.width; i++) {
    const d = dark(i, y);
    if (d === cur) n++;
    else { if (n > 0 && n < minRun) minRun = n; cur = d; n = 1; }
  }
  const pass = document.querySelector('#vPass').getBoundingClientRect();
  const panel = document.querySelector('#viewer .panel').getBoundingClientRect();
  const num = document.querySelector('#vNum').getBoundingClientRect();
  return {
    w: canvas.width,
    h: canvas.height,
    cssW: parseFloat(style.width),
    cssH: parseFloat(style.height),
    dpr,
    gray,
    left,
    top: y,
    run,
    minRun,
    passBg: getComputedStyle(document.querySelector('#vPass')).backgroundColor,
    panelBg: getComputedStyle(document.querySelector('#viewer .panel')).backgroundColor,
    inset: Math.min(pass.left, innerWidth - pass.right),
    snow: document.querySelectorAll('#viewer .flake, #viewer .snowcap, #viewer .bubble').length,
    numInside: num.width === 0 || (num.left >= panel.left - 1 && num.right <= panel.right + 1),
    copyOwnsNumber: !!document.querySelector('#copyBtn #vNum'),
  };
}

test('every format stays pure black on white and still decodes', async ({ page }) => {
  await boot(page, { empty: true });
  for (const sample of SAMPLES) {
    await show(page, { ...sample, order: 0, uses: 0 });
    await page.waitForFunction(() => document.querySelector('#vCode').width > 8);
    const seen = await page.evaluate(readCode);
    const decoded = await page.evaluate(() => window.__app.decode(
      document.querySelector('#vCode').getContext('2d').getImageData(0, 0, document.querySelector('#vCode').width, document.querySelector('#vCode').height)
    ));
    const text = decoded && decoded.text;
    const upc = sample.format === 'UPC-A' && text === '0' + sample.text;
    expect(text === sample.text || upc, sample.format + ' ' + text).toBe(true);
    expect(seen.gray, sample.format).toBe(0);
    expect(Math.abs(seen.w - seen.cssW * seen.dpr), sample.format).toBeLessThan(0.6);
    expect(Math.abs(seen.h - seen.cssH * seen.dpr), sample.format).toBeLessThan(0.6);
    expect(seen.panelBg).toBe('rgb(255, 255, 255)');
    expect(seen.passBg).not.toBe('rgb(255, 255, 255)');
    expect(await page.locator('#vPass h2')).toHaveCount(0);
    expect(seen.snow).toBe(0);
    const gap = await page.evaluate(() => {
      const card = document.querySelector('#stack .card.open').getBoundingClientRect();
      const pass = document.querySelector('#vPass').getBoundingClientRect();
      return {
        gap: pass.top - card.bottom,
        left: Math.abs(pass.left - card.left),
        right: Math.abs(pass.right - card.right),
        overlap: pass.top < card.bottom - 0.5,
      };
    });
    expect(gap.overlap, sample.format).toBe(false);
    expect(gap.gap, sample.format).toBeGreaterThanOrEqual(12);
    expect(gap.left, sample.format).toBeLessThan(2);
    expect(gap.right, sample.format).toBeLessThan(2);
    expect(seen.inset).toBeGreaterThan(10);
    expect(seen.numInside, sample.format).toBe(true);
    expect(seen.copyOwnsNumber).toBe(true);
    expect(seen.run, sample.format).toBeGreaterThan(1);
    if (sample.quiet === 'qr') {
      const module = seen.run / 7;
      expect(seen.left / module, 'qr quiet').toBeGreaterThanOrEqual(3.9);
      expect(seen.top / module, 'qr quiet').toBeGreaterThanOrEqual(3.9);
      expect(seen.cssW).toBeGreaterThan(160);
      expect(seen.cssW).toBeLessThan(240);
    } else if (sample.quiet === 'linear') {
      expect(seen.left / seen.minRun, sample.format).toBeGreaterThanOrEqual(7);
      expect(seen.cssW).toBeGreaterThan(160);
      expect(seen.cssH).toBeGreaterThan(60);
      expect(seen.cssH).toBeLessThan(120);
    }
  }
});

test('a card without a code stays quiet, and the number still copies', async ({ page, browserName }) => {
  await boot(page, { empty: true });
  await show(page, { id: 'blank', name: 'Пустая', number: '', format: 'Code128', color: '#e7c6ef', order: 0, uses: 0 });
  await expect(page.locator('#vPass')).not.toContainText('Пустая');
  await expect(page.locator('#vEmpty')).toBeVisible();
  await expect(page.locator('#vCode')).toBeHidden();
  expect(await page.evaluate(() => document.querySelector('#vCode').width)).toBe(0);
  await show(page, { id: 'copy', name: 'Копия', number: '2604117099445', format: 'EAN-13', color: '#f4a9a8', order: 0, uses: 0 });
  await page.waitForFunction(() => document.querySelector('#vCode').width > 8);
  if (browserName === 'chromium') {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.click('#copyBtn');
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('2604117099445');
  } else {
    await page.click('#copyBtn');
    await expect(page.locator('.toast.on')).toBeVisible();
  }
});

test('the code panel stays below the card at every phone width', async ({ page }) => {
  await boot(page, { empty: true });
  const cards = [
    { id: 'ean', name: 'Пятёрочка', number: '2604117099445', format: 'EAN-13', color: '#f4a9a8' },
    { id: 'qr', name: 'Магнит', number: 'E7000002422988486', format: 'QRCode', color: '#f2b5b8' },
    { id: 'itf', name: 'METRO', number: '6430104400975613021711', format: 'ITF', color: '#aec3ee', display: '6430104400975613021711' },
    { id: 'pdf', name: 'Ашан', number: 'PDF-417-OK', format: 'PDF417', color: '#9fd3c7' },
    { id: 'dm', name: 'Матрица', number: 'DM-1', format: 'DataMatrix', color: '#b7dfb9' },
    { id: 'az', name: 'Ацтек', number: 'AZ-1', format: 'Aztec', color: '#fbe0a7' },
  ];
  for (const card of cards) {
    await show(page, { ...card, order: 0, uses: 0 });
    for (const width of [320, 375, 414, 430]) {
      await page.waitForTimeout(450);
      await page.evaluate(() => { document.querySelector('#stack').click(); });
      await expect(page.locator('#viewer')).toBeHidden();
      await page.setViewportSize({ width, height: 700 });
      await openTop(page);
      await page.locator('#viewer:not(.hidden)').waitFor();
      await page.waitForFunction(() => document.querySelector('#vCode').width > 8);
      const box = await page.evaluate(() => {
        const card = document.querySelector('#stack .card.open').getBoundingClientRect();
        const pass = document.querySelector('#vPass').getBoundingClientRect();
        const sc = document.querySelector('#scroller');
        return {
          gap: pass.top - card.bottom,
          left: Math.abs(pass.left - card.left),
          right: Math.abs(pass.right - card.right),
          scrolls: sc.scrollHeight > sc.clientHeight + 8 || document.querySelector('#viewer').scrollHeight > document.querySelector('#viewer').clientHeight + 8,
          fits: pass.bottom <= innerHeight + 1 || document.querySelector('#viewer').scrollHeight > document.querySelector('#viewer').clientHeight,
        };
      });
      expect(box.gap, card.format + ' ' + width).toBeGreaterThanOrEqual(12);
      expect(box.left, card.format + ' ' + width).toBeLessThan(2);
      expect(box.right, card.format + ' ' + width).toBeLessThan(2);
      expect(box.fits, card.format + ' ' + width).toBe(true);
    }
  }
  await page.setViewportSize({ width: 390, height: 520 });
  await show(page, { id: 'tall', name: 'Магнит', number: 'E7000002422988486', format: 'QRCode', color: '#f2b5b8', order: 0, uses: 0 });
  const scroll = await page.evaluate(() => {
    const v = document.querySelector('#viewer');
    const card = document.querySelector('#stack .card.open').getBoundingClientRect();
    const pass = document.querySelector('#vPass').getBoundingClientRect();
    return { gap: pass.top - card.bottom, canScroll: v.scrollHeight > v.clientHeight + 4 };
  });
  expect(scroll.gap).toBeGreaterThanOrEqual(12);
  expect(scroll.canScroll).toBe(true);
});

test('reduced motion opens the code window without the rise', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await boot(page);
  await openTop(page);
  await page.locator('#viewer:not(.hidden)').waitFor();
  await page.waitForFunction(() => document.querySelector('#vCode').width > 8);
  const motion = await page.locator('#viewer').evaluate(el => getComputedStyle(el).animationName);
  expect(motion).toBe('none');
  const snow = await page.evaluate(() => document.querySelectorAll('#viewer .flake, #viewer .snowcap').length);
  expect(snow).toBe(0);
});
