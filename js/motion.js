// Kovan — page grain, pixel cursor trail, engraved arrivals
'use strict';
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- grain: a small tile of blue noise laid over the page
  const tile = document.createElement('canvas'); tile.width = tile.height = 140;
  const tg = tile.getContext('2d'), img = tg.createImageData(140, 140);
  for (let i = 0; i < 140 * 140; i++) { const r = Math.random(); img.data.set([120, 200, 230, r > .55 ? (r - .55) * 2.2 * 22 : 0], i * 4); }
  tg.putImageData(img, 0, 0);
  const grain = document.createElement('div'); grain.className = 'grain'; grain.setAttribute('aria-hidden', 'true');
  grain.style.backgroundImage = `url(${tile.toDataURL()})`;
  document.body.append(grain);

  // ---- arrivals: titles are "engraved" in, the rest rises
  if (!reduce && document.body.classList.contains('site')) {
    const els = [...document.querySelectorAll('main h2, main h3, main .lead, main .big, main .tiles li, main .facts li, main .run-steps li, main .rules article, main .faq details, main .cols article, main .acts, main .tw')];
    const io = new IntersectionObserver((list) => {
      for (const v of list) {
        const e = v.target;
        if (!v.isIntersecting) continue;
        io.unobserve(e); e.classList.remove('wait');
        e.classList.add(e.matches('h2') ? 'cut' : 'come');
      }
    }, { rootMargin: '0px 0px -8% 0px' });
    requestAnimationFrame(() => els.forEach((e) => { if (e.getBoundingClientRect().top > innerHeight) e.classList.add('wait'); io.observe(e); }));
    addEventListener('animationend', (e) => { if (e.animationName === 'k-come' || e.animationName === 'k-cut') e.target.classList.remove('come', 'cut'); });
  }

  // ---- cursor: a dithered trail of pixels that closes into a turning ring over anything clickable
  if (reduce || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
  const D = 4; // one trail pixel = 4 screen pixels
  const BAYER = [[0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26], [12, 44, 4, 36, 14, 46, 6, 38], [60, 28, 52, 20, 62, 30, 54, 22], [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25], [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21]];
  const COLORS = ['#cdeef8', '#7fd3ee', '#34b7dd'];
  const cv = document.createElement('canvas'), x = cv.getContext('2d');
  cv.className = 'trail'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv);
  let w = 0, h = 0, pts = [], at = null, hot = 0, running = false;
  const fit = () => { w = cv.width = Math.ceil(innerWidth / D); h = cv.height = Math.ceil(innerHeight / D); };
  fit(); addEventListener('resize', fit);
  const LIFE = 460;
  const HOT = 'a, button:not(:disabled), summary, label, select';
  addEventListener('scroll', () => {
    if (!at) return;
    const el = document.elementFromPoint(at.x * D, at.y * D);
    at.on = !!(el && el.closest(HOT));
    if (!running) { running = true; requestAnimationFrame(frame); }
  }, { passive: true });
  function frame(now) {
    x.clearRect(0, 0, w, h);
    pts = pts.filter((p) => now - p.t < LIFE);
    for (const p of pts) {
      const f = 1 - (now - p.t) / LIFE, r = 2.8 * f;
      for (let j = Math.floor(p.y - 3); j <= p.y + 3; j++) {
        for (let i = Math.floor(p.x - 3); i <= p.x + 3; i++) {
          if (i < 0 || j < 0 || Math.hypot(i - p.x, j - p.y) > r) continue;
          if (f * .85 < BAYER[j & 7][i & 7] / 64) continue;
          x.fillStyle = COLORS[f > .72 ? 2 : f > .38 ? 1 : 0]; x.fillRect(i, j, 1, 1);
        }
      }
    }
    hot += ((at && at.on ? 1 : 0) - hot) * .22;
    if (at && hot > .04) {
      x.fillStyle = COLORS[2];
      const r = 4.5 + 3 * hot;
      for (let k = 0; k < 18; k++) {
        if (k / 18 > hot) continue;
        const a = k / 18 * Math.PI * 2 + now / 850;
        x.fillRect(Math.round(at.x + r * Math.cos(a)), Math.round(at.y + r * Math.sin(a)), 1, 1);
      }
    }
    running = pts.length > 0 || hot > .04;
    if (running) requestAnimationFrame(frame);
  }
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const px = e.clientX / D, py = e.clientY / D, old = at || { x: px, y: py };
    const n = Math.min(14, Math.ceil(Math.hypot(px - old.x, py - old.y) / 2)), t = performance.now();
    for (let k = 1; k <= n; k++) pts.push({ x: old.x + (px - old.x) * k / n, y: old.y + (py - old.y) * k / n, t });
    at = { x: px, y: py, on: e.target instanceof Element && !!e.target.closest(HOT) };
    if (!running) { running = true; requestAnimationFrame(frame); }
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { if (at) at.on = false; });
})();
