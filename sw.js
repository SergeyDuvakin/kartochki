// Карточки — offline cache. Bump VERSION with every release (matches version.json).
const VERSION = 34;
const CACHE = 'kartochki-v' + VERSION;
const SHELL = ['./', 'index.html', 'style.css?v=34', 'app.js?v=34', 'theme/palette.js?v=34', 'theme/ny.js?v=34', 'seed.js?v=34', 'version.json', 'manifest.webmanifest',
  'icon-180.png', 'icon-192.png', 'icon-512.png', 'vendor/telegram-web-app.js?v=34', 'vendor/bwip-js-4.11.4.min.js',
  'assets/fonts/pixelify-sans-cyrillic-400.woff2', 'assets/fonts/pixelify-sans-latin-400.woff2',
  'assets/fonts/pixelify-sans-cyrillic-700.woff2', 'assets/fonts/pixelify-sans-latin-700.woff2',
  'assets/fonts/tektur-cyrillic-500.woff2', 'assets/fonts/tektur-latin-500.woff2',
  'assets/fonts/tektur-cyrillic-600.woff2', 'assets/fonts/tektur-latin-600.woff2',
  'assets/anton/atlas.png', 'assets/anton/atlas.json', 'assets/anton/manifest.json',
  'assets/anton/bg-castle-wall.webp?v=34',
  'assets/anton/sprites/bg_arch_corner.png?v=34', 'assets/anton/sprites/bg_battlement.png?v=34',
  'assets/anton/sprites/bg_ledge.png?v=34', 'assets/anton/sprites/bg_pillar.png?v=34', 'assets/anton/sprites/bg_wall_tile.png?v=34',
  'assets/anton/sprites/rivet_gold.png?v=34',
  'assets/anton/sprites/card_plate_crimson.png?v=34', 'assets/anton/sprites/card_plate_navy.png?v=34',
  'assets/anton/sprites/card_plate_forest.png?v=34', 'assets/anton/sprites/card_plate_gold.png?v=34',
  'assets/anton/sprites/card_plate_bronze.png?v=34', 'assets/anton/sprites/card_plate_slate.png?v=34',
  'assets/anton/sprites/card_plate_parchment.png?v=34',
  'assets/anton/sprites/emblem_axe.png?v=34', 'assets/anton/sprites/emblem_banner.png?v=34',
  'assets/anton/sprites/emblem_crest.png?v=34', 'assets/anton/sprites/emblem_crown.png?v=34',
  'assets/anton/sprites/emblem_helm.png?v=34', 'assets/anton/sprites/emblem_shield.png?v=34',
  'assets/anton/sprites/emblem_swords.png?v=34', 'assets/anton/sprites/emblem_tower.png?v=34',
  'assets/anton/sprites/frame_barcode.png?v=34', 'assets/anton/sprites/frame_button_bronze.png?v=34',
  'assets/anton/sprites/frame_button_danger.png?v=34', 'assets/anton/sprites/frame_button_save.png?v=34',
  'assets/anton/sprites/frame_card.png?v=34', 'assets/anton/sprites/frame_header_bar.png?v=34',
  'assets/anton/sprites/frame_modal.png?v=34',
  'assets/anton/sprites/icon_camera.png?v=34', 'assets/anton/sprites/icon_check.png?v=34',
  'assets/anton/sprites/icon_close.png?v=34', 'assets/anton/sprites/icon_dots.png?v=34',
  'assets/anton/sprites/icon_gallery.png?v=34', 'assets/anton/sprites/icon_plus.png?v=34',
  'assets/anton/sprites/icon_search.png?v=34',
  'assets/ny/background.svg?v=34', 'assets/ny/header-snowflake.svg?v=34',
  'assets/ny/bauble-gold.svg?v=34', 'assets/ny/bauble-red.svg?v=34', 'assets/ny/bauble-deep.svg?v=34',
  'assets/ny/garland-bright.svg?v=34', 'assets/ny/garland-dim.svg?v=34', 'assets/ny/garland-wire.svg?v=34',
  'assets/ny/snowflake-1.svg?v=34', 'assets/ny/snowflake-2.svg?v=34', 'assets/ny/snowflake-3.svg?v=34', 'assets/ny/snowflake-4.svg?v=34',
  'assets/ny/flake-dot.svg?v=34', 'assets/ny/snow-cap-a.svg?v=34', 'assets/ny/snow-cap-b.svg?v=34', 'assets/ny/snow-cap-c.svg?v=34', 'assets/ny/snow-cap-d.svg?v=34',
  'assets/ny/snow-cap-a-tall.svg?v=34', 'assets/ny/snow-cap-b-tall.svg?v=34', 'assets/ny/snow-cap-c-tall.svg?v=34', 'assets/ny/snow-cap-d-tall.svg?v=34',
  'assets/ny/sparkle-white.svg?v=34', 'assets/ny/sparkle-gold.svg?v=34'];
const LAZY = ['vendor/zxing-wasm-2.2.4-full.js', 'vendor/zxing_full.wasm']; // scanner: cached in background, not required to install

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    c.addAll(LAZY.map(u => new Request(u, { cache: 'reload' }))).catch(() => {});
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kartochki-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
const fresh = (req, ms) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('slow')), ms);
  fetch(req, { cache: 'no-store' }).then(r => { clearTimeout(t); r.ok ? res(r) : rej(new Error(r.status)); }, e => { clearTimeout(t); rej(e); });
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const path = url.pathname;
  if (path.endsWith('/version.json')) { // always ask the network; offline -> cached copy
    e.respondWith(fetch(req, { cache: 'no-store' }).catch(() => caches.match('version.json', { ignoreSearch: true }).then(r => r || new Response('{"v":0}', { headers: { 'content-type': 'application/json' } }))));
    return;
  }
  if (req.mode === 'navigate' || path.endsWith('/') || path.endsWith('/index.html')) { // page: network first (short timeout), then cache
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try { const r = await fresh(new Request(url.origin + url.pathname), 3500); c.put('index.html', r.clone()); return r; }
      catch (_) { return (await c.match('index.html')) || (await c.match('./')) || (await caches.match('index.html', { ignoreSearch: true })) || (await caches.match(req, { ignoreSearch: true })) || Response.error(); }
    })());
    return;
  }
  // versioned assets: cache first, refreshed in the background
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req) || await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => Response.error());
  })());
});
