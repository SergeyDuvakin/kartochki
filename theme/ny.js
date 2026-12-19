// «Праздник» motion: snow, garland, baubles, New Year salute.
// Decor only. The barcode panel is never a target.
(function () {
  'use strict';
  const V = 32;
  const SNOW_MAX = 32;
  const params = { snow: SNOW_MAX };
  let snowRun = null;

  function palette() {
    return window.NY_PALETTE || { gold: '#E8B15A', goldDeep: '#C9843A', red: '#E07A78', redDeep: '#C45C62', cream: '#FFF6E8', glow: '#F8D7B0' };
  }
  function saluteDay(date) {
    const m = date.getMonth(), d = date.getDate();
    return (m === 11 && d === 31) || (m === 0 && d === 1);
  }

  function snow(fx, reduced) {
    if (!fx) return;
    if (snowRun) { cancelAnimationFrame(snowRun); snowRun = 0; }
    fx.querySelectorAll('.flake').forEach(n => n.remove());
    const n = Math.max(8, Math.min(SNOW_MAX, params.snow | 0));
    const list = [];
    const names = ['snowflake-1', 'snowflake-2', 'snowflake-3', 'snowflake-4', 'flake-dot', 'flake-dot'];
    for (let i = 0; i < n; i++) {
      const tier = i % 5 === 0 ? 'near' : (i % 3 === 0 ? 'mid' : 'far');
      const e = document.createElement('img');
      e.className = 'flake ' + tier;
      e.alt = '';
      e.draggable = false;
      e.src = 'assets/ny/' + names[i % names.length] + '.svg?v=' + V;
      const s = tier === 'near' ? 26 + (i % 3) * 3 : tier === 'mid' ? 15 + (i % 3) : 9 + (i % 2);
      e.style.width = e.style.height = s + 'px';
      fx.appendChild(e);
      const w = Math.max(fx.clientWidth, innerWidth) || 360;
      const h = (fx.clientHeight || innerHeight) || 700;
      list.push({
        e, s, tier,
        x: ((i * 67) % 100) / 100 * Math.max(1, w - s),
        y: ((i + 0.35) / n) * h,
        v: tier === 'near' ? 16 + (i % 3) * 2 : tier === 'mid' ? 26 + (i % 3) * 2 : 38 + (i % 4) * 2,
        ph: i, amp: tier === 'near' ? 10 : 6, sw: tier === 'near' ? 4200 : 2800,
      });
    }
    const W = () => fx.clientWidth || innerWidth;
    const H = () => fx.clientHeight || innerHeight;
    function place(b, t) {
      const drift = Math.sin(t / b.sw + b.ph) * b.amp;
      const rot = Math.sin(t / 1600 + b.ph) * (b.tier === 'near' ? 16 : 10);
      b.e.style.transform = 'translate3d(' + (b.x + drift).toFixed(1) + 'px,' + b.y.toFixed(1) + 'px,0) rotate(' + rot.toFixed(1) + 'deg)';
    }
    let last = performance.now();
    let run = !reduced && !document.hidden;
    function tick(t) {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const h = H(), w = W();
      for (const b of list) {
        b.y += b.v * dt;
        if (b.y > h + 8) { b.y = -b.s; b.x = Math.random() * Math.max(1, w - b.s); }
        place(b, t);
      }
      if (run) snowRun = requestAnimationFrame(tick);
      else snowRun = 0;
    }
    list.forEach(b => place(b, 0));
    if (run) snowRun = requestAnimationFrame(tick);
    document.addEventListener('visibilitychange', () => {
      const was = run;
      run = !reduced && !document.hidden;
      if (run && !was) { last = performance.now(); snowRun = requestAnimationFrame(tick); }
      if (!run && snowRun) { cancelAnimationFrame(snowRun); snowRun = 0; }
    });
  }

  function garland(g, reduced) {
    if (!g || g.querySelector('.bulb')) return;
    const P = palette();
    const xs = [27.23, 70.57, 112, 154.7, 193.57, 228.4, 271.11, 314, 355.94, 393.72, 427.4, 467.61, 508, 548.47, 580.08];
    const ys = [22.2, 31.4, 39.0, 33.1, 22.5, 22.3, 32.0, 40.0, 33.7, 22.6, 22.1, 30.1, 37.0, 31.8, 22.3];
    const cols = [P.gold, P.red, P.gold, P.redDeep, P.cream];
    const glows = [P.glow, P.red, P.gold, P.redDeep, P.glow];
    const durs = [2.6, 2.2, 3.1, 2.4, 3.4, 2.1, 2.8, 2.3, 3.2, 2.5, 2.9, 3.6, 2.0, 3.0, 2.7];
    const delays = [0.1, 1.4, 0.6, 2.1, 1.1, 2.6, 0.3, 1.8, 2.8, 0.5, 2.0, 1.2, 2.4, 0.2, 1.0];
    const runner = document.createElement('i');
    runner.className = 'runner';
    g.appendChild(runner);
    let runRaf = 0, runN = 0;
    xs.forEach((x, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bulb';
      b.setAttribute('aria-label', 'Лампочка');
      b.style.left = (x / 600 * 100).toFixed(2) + '%';
      b.style.setProperty('--cy', (ys[i] / 52 * 100).toFixed(2));
      b.style.setProperty('--c', cols[i % cols.length]);
      b.style.setProperty('--glow', glows[i % glows.length]);
      b.style.setProperty('--dur', durs[i] + 's');
      b.style.setProperty('--delay', delays[i] + 's');
      b.dataset.i = String(i);
      b.innerHTML = '<i></i>';
      b.addEventListener('click', ev => {
        ev.stopPropagation();
        if (reduced) return;
        b.classList.remove('hot'); void b.offsetWidth; b.classList.add('hot');
        clearTimeout(b._hot); b._hot = setTimeout(() => b.classList.remove('hot'), 520);
        nudge(g, (x / 600));
        if (runRaf) cancelAnimationFrame(runRaf);
        runner.classList.add('on');
        g.dataset.run = String(++runN);
        const box = g.getBoundingClientRect();
        const t0 = performance.now();
        const step = now => {
          if (document.hidden) { runner.classList.remove('on'); runRaf = 0; return; }
          const k = Math.min(1, (now - t0) / 1080);
          const e = 1 - Math.pow(1 - k, 3);
          const dir = i < xs.length * 0.55 ? 1 : -1;
          const at = i + dir * e * (dir > 0 ? xs.length - 1 - i : i);
          const bi = Math.max(0, Math.min(xs.length - 1, Math.round(at)));
          const px = xs[bi] / 600 * box.width;
          const py = ys[bi] / 52 * box.height;
          runner.style.transform = 'translate3d(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px,0)';
          const prev = g.querySelector('.bulb.pass');
          if (prev && prev.dataset.i !== String(bi)) prev.classList.remove('pass');
          const el = g.querySelector('.bulb[data-i="' + bi + '"]');
          if (el) el.classList.add('pass');
          if (k < 1) runRaf = requestAnimationFrame(step);
          else { runner.classList.remove('on'); const p = g.querySelector('.bulb.pass'); if (p) p.classList.remove('pass'); runRaf = 0; }
        };
        runRaf = requestAnimationFrame(step);
      });
      g.appendChild(b);
    });
    hangBaubles(g, reduced);
  }

  function hangBaubles(g, reduced) {
    const kinds = ['bauble-gold', 'bauble-red', 'bauble-deep', 'bauble-gold'];
    const spots = [18, 41, 67, 86];
    spots.forEach((left, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bauble';
      b.setAttribute('aria-label', 'Шарик');
      b.style.left = left + '%';
      b.style.animationDelay = (i * 0.4) + 's';
      const img = document.createElement('img');
      img.alt = '';
      img.draggable = false;
      img.src = 'assets/ny/' + kinds[i] + '.svg?v=' + V;
      b.appendChild(img);
      b.addEventListener('click', ev => { ev.stopPropagation(); if (!reduced) swing(b); });
      g.appendChild(b);
    });
  }

  function swing(el) {
    el.classList.remove('swing');
    void el.offsetWidth;
    el.classList.add('swing');
    clearTimeout(el._sw);
    el._sw = setTimeout(() => el.classList.remove('swing'), 900);
  }
  function nudge(g, t) {
    const all = [...g.querySelectorAll('.bauble')];
    if (!all.length) return;
    let best = all[0], bd = 99;
    all.forEach(el => {
      const x = parseFloat(el.style.left) / 100;
      const d = Math.abs(x - t);
      if (d < bd) { bd = d; best = el; }
    });
    swing(best);
  }

  function salute(date, reduced) {
    const on = saluteDay(date);
    const ny = window.__app && window.__app.ny;
    if (ny) { ny.saluteDay = on; ny.saluted = false; }
    if (!on || reduced) return;
    const host = document.getElementById('ny-salute');
    if (!host) return;
    const P = palette();
    for (let i = 0; i < 16; i++) {
      const s = document.createElement('i');
      s.style.left = (6 + (i * 5.6) % 88) + '%';
      s.style.top = (18 + (i * 17) % 62) + '%';
      s.style.background = i % 2 ? P.gold : P.cream;
      s.style.setProperty('--dx', ((i % 2 ? 1 : -1) * (6 + (i % 5) * 3)) + 'px');
      s.style.setProperty('--dy', (-6 - (i % 4) * 4) + 'px');
      host.appendChild(s);
    }
    if (ny) ny.saluted = true;
  }

  function debug() {
    if (new URLSearchParams(location.search).get('debug') !== '1') return;
    const box = document.createElement('div');
    box.className = 'ny-debug';
    box.innerHTML = '<label>Снег <input type="range" min="8" max="32" value="' + params.snow + '"></label>';
    document.body.appendChild(box);
    box.querySelector('input').addEventListener('input', e => {
      params.snow = +e.target.value;
      const fx = document.getElementById('fx');
      snow(fx, matchMedia('(prefers-reduced-motion: reduce)').matches);
    });
  }

  function mount(opts) {
    const reduced = !!(opts && opts.reduced);
    const date = (opts && opts.date) || new Date();
    snow(opts && opts.fx, reduced);
    garland(opts && opts.garland, reduced);
    salute(date, reduced);
    debug();
  }

  function unmount() {
    if (snowRun) { cancelAnimationFrame(snowRun); snowRun = 0; }
    const fx = document.getElementById('fx');
    if (fx) fx.querySelectorAll('.flake').forEach(n => n.remove());
    const g = document.querySelector('.garland');
    if (g) g.querySelectorAll('.bulb, .bauble, .runner').forEach(n => n.remove());
    const host = document.getElementById('ny-salute');
    if (host) host.innerHTML = '';
  }

  window.NyTheme = { mount, unmount, snowCount: SNOW_MAX, saluteDay, params };
})();
