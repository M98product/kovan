// Kovan intro, once per visit: the K fills from its foot, then glides into the header
// while the blue sheet, drawn as dithered waves, lifts off the page.
'use strict';
(() => {
  const root = document.documentElement, box = document.getElementById('load');
  let first = false;
  try { const n = performance.getEntriesByType('navigation')[0]; first = !sessionStorage.kovan && !(n && n.type === 'back_forward'); sessionStorage.kovan = 1; } catch {}
  let opened;
  window.kovanOpened = new Promise((r) => (opened = r));
  const end = () => { root.classList.remove('loading'); root.classList.add('opened'); if (box) box.remove(); opened(); };
  if (!box || !first || matchMedia('(prefers-reduced-motion: reduce)').matches) { end(); return; }
  root.classList.add('loading');

  const W = innerWidth, H = innerHeight, D = 4;
  const size = Math.round(Math.min(W, H) * (W < H ? .36 : .22));
  const mark = box.querySelector('.ld-mark');
  Object.assign(mark.style, { width: size + 'px', height: size + 'px', left: (W - size) / 2 + 'px', top: (H * .46 - size / 2) + 'px' });

  // dithered waves on the sheet, keeping clear of the mark
  const cv = box.querySelector('canvas'), cw = Math.ceil(W / D), ch = Math.ceil(H / D) + 10;
  cv.width = cw; cv.height = ch; cv.style.width = cw * D + 'px'; cv.style.height = ch * D + 'px';
  const ctx = cv.getContext('2d'), img = ctx.createImageData(cw, ch), px = new Uint32Array(img.data.buffer);
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const rgb = (h) => 0xff000000 | (parseInt(h.slice(5, 7), 16) << 16) | (parseInt(h.slice(3, 5), 16) << 8) | parseInt(h.slice(1, 3), 16);
  const GROUND = rgb('#0e3a46'), BANDS = ['#155061', '#1d6478', '#2a86a1'].map(rgb);
  const cx = W / 2 / D, cy = H * .46 / D, s = size / D;
  for (let j = 0, k = 0; j < ch; j++) for (let i = 0; i < cw; i++, k++) {
    const clear = Math.min(1, Math.max(0, (Math.hypot(i - cx, j - cy) / s - .7) * 2.2));
    const v = j + Math.sin(i / 19) * 4 + Math.sin(i / 43 + j / 55) * 8;
    const f = (.5 + .5 * Math.cos(v / 2.4)) * clear * (.7 + .3 * Math.sin(i / 35 - j / 25));
    px[k] = f > .22 + B4[(j % 4) * 4 + (i % 4)] * .6 ? BANDS[f > .78 ? 2 : f > .5 ? 1 : 0] : GROUND;
  }
  ctx.putImageData(img, 0, 0);

  const EASE = 'cubic-bezier(.32,.72,0,1)';
  const fill = mark.querySelector('.ld-fill');
  // 1. the mark fills from its foot
  fill.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 420, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
  setTimeout(() => {
    // 2. glide into the header logo
    const t = document.querySelector('.top .logo svg');
    const r = t ? t.getBoundingClientRect() : { left: 24, top: 24, width: 24, height: 24 };
    const m = mark.getBoundingClientRect();
    const sc = r.width / m.width;
    mark.animate([{ transform: 'none' }, { transform: `translate(${r.left - m.left}px,${r.top - m.top}px) scale(${sc})` }], { duration: 620, easing: EASE, fill: 'forwards' });
    box.querySelector('.ld-sheet').animate([{ transform: 'none' }, { transform: 'translateY(-105%)' }], { duration: 760, easing: EASE, fill: 'forwards' });
    opened(); root.classList.add('opened');
    setTimeout(() => mark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).onfinish = end, 600);
  }, 520);
  setTimeout(end, 2400); // never block the page
})();
