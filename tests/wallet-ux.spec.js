const { test, expect } = require('@playwright/test');
const { boot } = require('./helpers');

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

async function pickTheme(page, id) {
  await page.evaluate(next => window.__app.theme.set(next), id);
  await page.waitForFunction(next => window.__app.theme.get() === next, id);
}

const NASTYA_COLORS = ['#f4a9a8', '#a8d5bd', '#a9d8ea', '#f9c9a8', '#d4c1ef', '#b7dfb9', '#f2b5b8', '#bcd6f5', '#fbe0a7', '#c3c4f2', '#a9cfb0', '#f8c99b', '#e7c6ef', '#9fd3c7'];

async function seedMany(page, n = 14, varied = false) {
  const cards = Array.from({ length: n }, (_, i) => ({
    id: 'w' + i,
    name: 'Карта ' + (i + 1),
    number: '46000000000' + String(10 + i),
    format: i % 2 ? 'QRCode' : 'EAN-13',
    color: varied ? NASTYA_COLORS[i % NASTYA_COLORS.length] : '#f4a9a8',
    display: '46000000000' + String(10 + i),
    order: i,
    uses: n - i,
  }));
  await page.evaluate(list => {
    Object.keys(localStorage).forEach(k => { if (k.startsWith('c_') || k === 'mirror') localStorage.removeItem(k); });
    localStorage.setItem('seeded', '1');
    localStorage.setItem('seedV', '2');
    localStorage.setItem('manualOrder', '1');
    localStorage.setItem('mirror', JSON.stringify(list));
    list.forEach(c => localStorage.setItem('c_' + c.id, JSON.stringify(c)));
  }, cards);
  await page.reload();
  await page.waitForFunction(() => window.__app && window.__app.theme);
  await page.locator('#stack .card').first().waitFor();
}

async function stackChrome(page) {
  return page.evaluate(() => [...document.querySelectorAll('#stack .card')]
    .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
    .map(el => {
      const card = el.getBoundingClientRect();
      const icon = el.querySelector('.kicon');
      const tail = el.querySelector('.tail');
      const fmt = el.querySelector('.fmt');
      const vis = node => {
        if (!node) return { present: false, display: 'none', left: 0, right: 0 };
        const cs = getComputedStyle(node);
        const r = node.getBoundingClientRect();
        return { present: true, display: cs.display, left: r.left, right: r.right, text: node.textContent };
      };
      return {
        name: (el.querySelector('.nm') && el.querySelector('.nm').textContent) || '',
        isLast: el.classList.contains('is-last'),
        left: Math.round(card.left),
        top: card.top,
        icon: vis(icon),
        tail: vis(tail),
        fmt: vis(fmt),
        cardLeft: card.left,
        cardWidth: card.width,
      };
    }));
}

test('Anton stack keeps the left emblem and hides tail/fmt; Nastya still shows them', async ({ page }) => {
  await boot(page);
  await expect(page.locator('#stack .card')).toHaveCount(7);

  const nastya = await stackChrome(page);
  expect(nastya.length).toBe(7);
  expect(nastya.every(c => Math.abs(c.left - nastya[0].left) <= 1)).toBe(true);
  expect(nastya.some(c => c.tail.present && c.tail.display !== 'none')).toBe(true);
  expect(nastya.every(c => c.fmt.present && c.fmt.display !== 'none')).toBe(true);

  await pickTheme(page, 'anton');
  await page.locator('#stack .card .kicon').first().waitFor();
  await page.waitForFunction(() => {
    const cards = [...document.querySelectorAll('#stack .card')]
      .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex));
    if (cards.length < 7) return false;
    const first = cards[0].getBoundingClientRect().left;
    const last = cards[cards.length - 1].getBoundingClientRect().left;
    return last > first + 60;
  });
  const anton = await stackChrome(page);
  expect(anton.length).toBe(7);
  expect(anton[anton.length - 1].isLast).toBe(true);
  for (const card of anton) {
    expect(card.icon.present, card.name + ' emblem').toBe(true);
    expect(card.icon.display).not.toBe('none');
    expect(card.icon.left, card.name + ' emblem stays left').toBeLessThan(card.cardLeft + card.cardWidth / 2);
    expect(card.tail.display, card.name + ' tail hidden').toBe('none');
    expect(card.fmt.display, card.name + ' fmt hidden').toBe('none');
  }
  for (let i = 1; i < anton.length; i++) {
    expect(anton[i].left, 'Anton staircase step ' + i).toBeGreaterThan(anton[i - 1].left);
  }

  await page.locator('#stack .card').last().click();
  await page.locator('#viewer:not(.hidden)').waitFor();
  await page.waitForFunction(() => document.querySelector('#vCode').width > 8);
  const opened = await page.evaluate(() => {
    const card = document.querySelector('#stack .card.open');
    const fmt = card && card.querySelector('.fmt');
    return {
      num: (document.querySelector('#vNum') && document.querySelector('#vNum').textContent) || '',
      fmt: fmt ? getComputedStyle(fmt).display : 'missing',
      fmtText: fmt ? fmt.textContent : '',
      code: document.querySelector('#vCode').width,
    };
  });
  expect(opened.num.replace(/\s/g, '').length).toBeGreaterThan(4);
  expect(opened.fmt).not.toBe('none');
  expect(opened.fmtText.length).toBeGreaterThan(0);
  expect(opened.code).toBeGreaterThan(8);
});

async function assertWalletScroll(page, theme) {
  await seedMany(page, 14, theme === 'nastya');
  if (theme === 'anton') {
    await pickTheme(page, 'anton');
    await page.locator('#stack .card .kicon').first().waitFor();
  }
  await page.waitForFunction(() => document.querySelectorAll('#stack .card').length === 14);
  await page.waitForFunction(() => {
    const sc = document.querySelector('#scroller');
    const cards = [...document.querySelectorAll('#stack .card')];
    return sc.scrollHeight - sc.clientHeight > 80
      && cards.every(el => Number(getComputedStyle(el).opacity) > 0.95)
      && cards.every(el => /translate3d\([^,]+,\s*[0-9.]+px/.test(el.style.transform || ''));
  });
  await page.waitForTimeout(700);

  const before = await page.evaluate(() => {
    const header = document.querySelector('header.top').getBoundingClientRect();
    const sc = document.querySelector('#scroller');
    const cards = [...document.querySelectorAll('#stack .card')]
      .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
      .map(el => {
        const r = el.getBoundingClientRect();
        return { left: Math.round(r.left), top: r.top };
      });
    return {
      headerTop: header.top,
      headerH: header.height,
      scTop: sc.getBoundingClientRect().top,
      firstTop: cards[0].top,
      lastTop: cards[cards.length - 1].top,
      lefts: cards.map(c => c.left),
      scroll: sc.scrollTop,
    };
  });
  expect(before.headerH).toBeGreaterThan(40);
  expect(before.scTop).toBeGreaterThanOrEqual(before.headerTop + before.headerH - 2);

  if (theme === 'nastya') {
    expect(before.lefts.every(x => Math.abs(x - before.lefts[0]) <= 1)).toBe(true);
  } else {
    expect(before.lefts[before.lefts.length - 1]).toBeGreaterThan(before.lefts[0] + 20);
    expect(new Set(before.lefts).size).toBeGreaterThanOrEqual(7);
  }

  await page.locator('#scroller').evaluate(el => { el.scrollTop = Math.min(220, el.scrollHeight - el.clientHeight); });
  await page.waitForFunction(() => document.querySelector('#scroller').scrollTop > 80);
  await page.waitForFunction(() => {
    const sc = document.querySelector('#scroller');
    const first = [...document.querySelectorAll('#stack .card')]
      .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))[0];
    if (!first) return false;
    return first.getBoundingClientRect().top >= sc.getBoundingClientRect().top - 8
      && /scale\(/.test(first.style.transform || '');
  });

  const mid = await page.evaluate(() => {
    const header = document.querySelector('header.top').getBoundingClientRect();
    const sc = document.querySelector('#scroller');
    const scBox = sc.getBoundingClientRect();
    const cards = [...document.querySelectorAll('#stack .card')]
      .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
      .map(el => {
        const r = el.getBoundingClientRect();
        const t = el.style.transform || '';
        const scale = /scale\(([0-9.]+)\)/.exec(t);
        return { left: Math.round(r.left), top: r.top, scale: scale ? Number(scale[1]) : 1 };
      });
    const tucked = cards.filter(c => c.top <= scBox.top + 52);
    const baubles = [...document.querySelectorAll('.garland .bauble')].map(el => el.getBoundingClientRect().bottom);
    const colors = [...document.querySelectorAll('#stack .card')]
      .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
      .slice(0, 3)
      .map(el => getComputedStyle(el).backgroundImage || el.style.background);
    return {
      headerTop: header.top,
      headerBottom: header.bottom,
      firstTop: cards[0].top,
      lastTop: cards[cards.length - 1].top,
      lefts: cards.map(c => c.left),
      tucked: tucked.length,
      tuckedTops: tucked.map(c => Math.round(c.top)),
      minScale: Math.min(...cards.map(c => c.scale)),
      scroll: sc.scrollTop,
      scTop: scBox.top,
      baubleBottom: baubles.length ? Math.max(...baubles) : 0,
      colors,
    };
  });

  expect(Math.abs(mid.headerTop - before.headerTop), theme + ' header stays put').toBeLessThanOrEqual(1);
  expect(mid.scroll).toBeGreaterThan(80);
  expect(mid.lastTop).toBeLessThan(before.lastTop - 40);
  expect(mid.firstTop).toBeGreaterThan(mid.scTop - 8);
  expect(mid.firstTop).toBeGreaterThanOrEqual(mid.headerBottom - 1);
  if (theme === 'nastya' && mid.baubleBottom) {
    expect(mid.firstTop, 'Nastya tucked deck stays below hanging garland baubles').toBeGreaterThanOrEqual(mid.baubleBottom + 2);
  }
  expect(mid.tucked, theme + ' top cards tuck at the scroller edge').toBeGreaterThanOrEqual(3);
  expect(mid.tuckedTops[1]).toBeGreaterThan(mid.tuckedTops[0] + 6);
  expect(mid.tuckedTops[2]).toBeGreaterThan(mid.tuckedTops[1] + 6);
  expect(Math.min(...mid.tuckedTops)).toBeGreaterThanOrEqual(Math.round(mid.scTop) - 8);
  if (theme === 'nastya') {
    expect(new Set(mid.colors).size, 'varied Nastya card colors').toBeGreaterThanOrEqual(3);
  }
  expect(mid.minScale).toBeGreaterThanOrEqual(0.96);
  expect(mid.minScale).toBeLessThanOrEqual(1);

  if (theme === 'nastya') {
    expect(mid.lefts.every(x => Math.abs(x - mid.lefts[0]) <= 2)).toBe(true);
  } else {
    expect(mid.lefts[mid.lefts.length - 1]).toBeGreaterThan(mid.lefts[0] + 16);
    expect(new Set(mid.lefts).size).toBeGreaterThanOrEqual(7);
  }

  await page.locator('#scroller').evaluate(el => { el.scrollTop = 0; });
  await page.waitForFunction(() => document.querySelector('#scroller').scrollTop === 0);
  await page.waitForFunction(() => {
    const first = [...document.querySelectorAll('#stack .card')]
      .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))[0];
    return first && !/scale\(/.test(first.style.transform || '');
  });
  const back = await page.evaluate(() => {
    const header = document.querySelector('header.top').getBoundingClientRect();
    const first = [...document.querySelectorAll('#stack .card')]
      .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))[0]
      .getBoundingClientRect();
    return { headerTop: header.top, firstTop: first.top };
  });
  expect(Math.abs(back.headerTop - before.headerTop)).toBeLessThanOrEqual(1);
  expect(Math.abs(back.firstTop - before.firstTop)).toBeLessThan(8);
}

test('Nastya 14-card stack scrolls cards only and tucks the top deck', async ({ page }, info) => {
  await boot(page);
  await assertWalletScroll(page, 'nastya');
  if (info.project.name === 'webkit') {
    await page.locator('#scroller').evaluate(el => { el.scrollTop = Math.min(220, el.scrollHeight - el.clientHeight); });
    await page.waitForFunction(() => {
      const first = [...document.querySelectorAll('#stack .card')]
        .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))[0];
      return first && /scale\(/.test(first.style.transform || '');
    });
    const fs = require('fs');
    fs.mkdirSync('/opt/cursor/artifacts', { recursive: true });
    await page.screenshot({ path: '/opt/cursor/artifacts/nastya-scrolled-wallet.png' });
  }
});

test('Anton 14-card stack scrolls cards only and keeps the diagonal tuck', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => localStorage.setItem('kartochki_profile_theme', 'anton'));
  await assertWalletScroll(page, 'anton');
});
