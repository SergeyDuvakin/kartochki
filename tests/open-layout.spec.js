const { test, expect } = require('@playwright/test');
const { boot, shot } = require('./helpers');

const STACK = [
  { id: 'pyat', name: 'Пятёрочка', number: '2604117099445', format: 'EAN-13', color: '#f4a9a8', display: '2604117099445', order: 0, uses: 9, text: '2604117099445' },
  { id: 'mag', name: 'Магнит', number: 'E7000002422988486', format: 'QRCode', color: '#f2b5b8', display: '', order: 1, uses: 3, text: 'E7000002422988486' },
  { id: 'spar', name: 'SPAR', number: '9152012789066539', format: 'QRCode', color: '#b5dcae', display: '9152012789066539', order: 2, uses: 1, text: '9152012789066539' },
];

async function seedStack(page) {
  await page.evaluate(cards => {
    Object.keys(localStorage).forEach(k => { if (k.startsWith('c_') || k === 'mirror') localStorage.removeItem(k); });
    localStorage.setItem('seeded', '1');
    localStorage.setItem('seedV', '2');
    localStorage.setItem('mirror', JSON.stringify(cards));
    cards.forEach(c => localStorage.setItem('c_' + c.id, JSON.stringify(c)));
  }, STACK);
  await page.reload();
  await page.waitForFunction(() => window.__app && window.__app.decode);
  await page.locator('#stack .card').first().waitFor();
}

async function openNamed(page, name) {
  await page.evaluate(name => {
    const el = [...document.querySelectorAll('#stack .card')].find(c => (c.textContent || '').includes(name));
    const r = el.getBoundingClientRect();
    const opt = { bubbles: true, cancelable: true, clientX: r.left + Math.min(48, r.width / 2), clientY: r.top + 18, pointerId: 1, pointerType: 'mouse' };
    el.dispatchEvent(new PointerEvent('pointerdown', opt));
    el.dispatchEvent(new PointerEvent('pointerup', opt));
  }, name);
  await page.locator('#viewer:not(.hidden)').waitFor();
  await page.waitForFunction(() => document.querySelector('#vCode').width > 8);
  await page.waitForTimeout(700);
}

async function measureOpen(page) {
  return page.evaluate(() => {
    const box = el => {
      const r = el.getBoundingClientRect();
      return { t: r.top, l: r.left, r: r.right, b: r.bottom, w: r.width, h: r.height };
    };
    const overlaps = (a, b) => !(a.r <= b.l + 0.5 || a.l >= b.r - 0.5 || a.b <= b.t + 0.5 || a.t >= b.b - 0.5);
    const open = document.querySelector('#stack .card.open');
    const cap = open.querySelector('.snowcap');
    const viewer = document.querySelector('#viewer');
    const panel = document.querySelector('#viewer .panel');
    const edit = document.querySelector('#editBtn');
    const del = document.querySelector('#delBtn');
    const others = [...document.querySelectorAll('#stack .card:not(.open)')];
    const openBox = box(open);
    const viewerBox = box(viewer);
    const capBox = cap ? box(cap) : openBox;
    const group = {
      t: Math.min(openBox.t, capBox.t, viewerBox.t),
      b: Math.max(openBox.b, viewerBox.b),
      l: Math.min(openBox.l, viewerBox.l),
      r: Math.max(openBox.r, viewerBox.r),
    };
    const visibleOthers = others.filter(el => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05 && r.bottom > 0 && r.top < innerHeight;
    }).map(el => ({ name: (el.querySelector('.nm') || {}).textContent, ...box(el) }));
    const css = getComputedStyle(document.documentElement);
    const safe = {
      t: parseFloat(css.getPropertyValue('--st')) || 0,
      b: parseFloat(css.getPropertyValue('--sb')) || 0,
      l: parseFloat(css.getPropertyValue('--sl')) || 0,
      r: parseFloat(css.getPropertyValue('--sr')) || 0,
    };
    const stackTop = visibleOthers.length ? Math.min(...visibleOthers.map(c => c.t)) : innerHeight - safe.b;
    return {
      vw: innerWidth,
      vh: innerHeight,
      land: document.body.classList.contains('land-open'),
      safe,
      open: openBox,
      panel: box(panel),
      viewer: viewerBox,
      edit: box(edit),
      del: box(del),
      group,
      stackTop,
      visibleOthers,
      topGap: group.t - safe.t,
      bottomGap: stackTop - group.b,
      groupCenterX: (group.l + group.r) / 2,
      groupCenterY: (group.t + group.b) / 2,
      cardCenterX: (openBox.l + openBox.r) / 2,
      panelCenterX: (box(panel).l + box(panel).r) / 2,
      overlapOpen: visibleOthers.some(c => overlaps(c, openBox)),
      overlapPanel: visibleOthers.some(c => overlaps(c, box(panel))),
      overlapEdit: visibleOthers.some(c => overlaps(c, box(edit))),
      overlapDel: visibleOthers.some(c => overlaps(c, box(del))),
      inView: group.l >= safe.l - 1 && group.r <= innerWidth - safe.r + 1 && group.t >= safe.t - 1 && group.b <= innerHeight - safe.b + 1,
    };
  });
}

test('portrait open card is centered in the free zone above the stack', async ({ page }) => {
  await page.setViewportSize({ width: 414, height: 896 });
  await boot(page, { empty: true });
  await seedStack(page);
  for (const card of [STACK[0], STACK[1]]) {
    await openNamed(page, card.name);
    const seen = await measureOpen(page);
    expect(seen.land, card.format + ' portrait').toBe(false);
    expect(seen.visibleOthers.length, card.format + ' stack remains').toBeGreaterThan(0);
    expect(seen.group.b, card.format + ' stays above stack').toBeLessThan(seen.stackTop - 4);
    expect(seen.topGap, card.format + ' top gap').toBeGreaterThan(8);
    expect(seen.bottomGap, card.format + ' gap to stack').toBeGreaterThan(8);
    expect(Math.abs(seen.topGap - seen.bottomGap), card.format + ' vertical balance').toBeLessThan(36);
    expect(Math.abs(seen.cardCenterX - seen.vw / 2), card.format + ' card centered').toBeLessThan(8);
    expect(Math.abs(seen.panelCenterX - seen.vw / 2), card.format + ' panel centered').toBeLessThan(8);
    expect(seen.overlapOpen || seen.overlapPanel || seen.overlapEdit || seen.overlapDel, card.format + ' no overlap').toBe(false);
    await page.evaluate(() => document.querySelector('#stack .card:not(.open)').click());
    await expect(page.locator('#viewer')).toBeHidden();
  }
});

test('landscape open card hides the stack and stays inside the safe viewport', async ({ page }) => {
  await page.setViewportSize({ width: 414, height: 896 });
  await boot(page, { empty: true });
  await seedStack(page);
  for (const card of [STACK[0], STACK[1]]) {
    await page.setViewportSize({ width: 414, height: 896 });
    await openNamed(page, card.name);
    await page.setViewportSize({ width: 896, height: 414 });
    await page.waitForTimeout(750);
    await page.waitForFunction(() => document.querySelector('#vCode').width > 8);
    const seen = await measureOpen(page);
    expect(seen.land, card.format + ' landscape').toBe(true);
    expect(seen.visibleOthers, card.format + ' leftover stack hidden').toEqual([]);
    expect(seen.overlapOpen || seen.overlapPanel || seen.overlapEdit || seen.overlapDel, card.format + ' no overlap').toBe(false);
    expect(seen.inView, card.format + ' group inside viewport').toBe(true);
    expect(Math.abs(seen.groupCenterX - seen.vw / 2), card.format + ' group centered x').toBeLessThan(18);
    expect(Math.abs(seen.groupCenterY - seen.vh / 2), card.format + ' group centered y').toBeLessThan(18);
    expect(seen.open.l, card.format + ' card clear of left edge').toBeGreaterThanOrEqual(seen.safe.l + 8);
    expect(seen.viewer.r, card.format + ' panel clear of right edge').toBeLessThanOrEqual(seen.vw - seen.safe.r - 8);
    expect(seen.panel.h, card.format + ' panel not taller than card').toBeLessThanOrEqual(seen.open.h + 2);
    expect(seen.panel.t, card.format + ' panel top not above card').toBeGreaterThanOrEqual(seen.open.t - 2);
    expect(Math.abs(seen.viewer.t - seen.open.t), card.format + ' card and code tops align').toBeLessThan(4);
    await expect(page.locator('#closeOpenBtn')).toBeVisible();
    await page.locator('#closeOpenBtn').click();
    await expect(page.locator('#viewer')).toBeHidden();
    await expect(page.locator('#stack .card')).toHaveCount(3);
  }
});

test('landscape backdrop tap closes the open card', async ({ page }) => {
  await page.setViewportSize({ width: 896, height: 414 });
  await boot(page, { empty: true });
  await seedStack(page);
  await openNamed(page, 'Пятёрочка');
  await expect(page.locator('#viewer')).toBeVisible();
  await page.mouse.click(40, 40);
  await expect(page.locator('#viewer')).toBeHidden();
});

test('rotating back to portrait keeps the code centered after the layout fix', async ({ page }) => {
  await page.setViewportSize({ width: 414, height: 896 });
  await boot(page, { empty: true });
  await seedStack(page);
  await openNamed(page, 'Пятёрочка');
  await page.setViewportSize({ width: 896, height: 414 });
  await page.waitForTimeout(750);
  await page.setViewportSize({ width: 414, height: 896 });
  await page.waitForTimeout(750);
  const seen = await measureOpen(page);
  expect(seen.land).toBe(false);
  expect(Math.abs(seen.panelCenterX - seen.vw / 2)).toBeLessThan(8);
  expect(seen.group.b).toBeLessThan(seen.stackTop - 4);
  const decoded = await page.evaluate(() => window.__app.decode(
    document.querySelector('#vCode').getContext('2d').getImageData(0, 0, document.querySelector('#vCode').width, document.querySelector('#vCode').height)
  ));
  expect(decoded && decoded.text).toBe('2604117099445');
  await shot(page, 'open-layout-rotate-back');
});
