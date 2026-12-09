// Kovan landing — scroll story, 3D reveals, tilt
'use strict';
(() => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const hdr = $('#hdr'), story = $('#story'), frames = $$('.frame'), rail = $$('.rail i'), hint = $('#hint'), device = $('#device');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let lock = null;
  try { lock = window.Lock3D && Lock3D.mount($('#lock')); } catch (e) { console.warn('3D disabled', e); }
  if (lock) lock.onHover((on) => { $('.stage').classList.toggle('lock-hover', on); });

  const poses = [
    { ry: -0.6, rx: -0.16, k1: 0, k2: 0, lift: 0 },
    { ry: -0.18, rx: -0.06, k1: 1, k2: 0, lift: 0 },
    { ry: 0.2, rx: -0.06, k1: 1, k2: 1, lift: 0 },
    { ry: 0.62, rx: -0.12, k1: 1, k2: 1, lift: 0.46 },
  ];
  let curFrame = -1;
  function layout() {
    const wide = innerWidth > 900;
    return wide ? { offX: 0.36, offY: -0.02, scale: Math.min(1.05, innerWidth / 1300) } : { offX: 0, offY: 0.44, scale: 0.5 };
  }

  function onScroll() {
    const y = scrollY;
    hdr.classList.toggle('solid', y > 30);
    const span = story.offsetHeight - innerHeight;
    const p = Math.min(1, Math.max(0, (y - story.offsetTop) / span));
    const f = p < 0.22 ? 0 : p < 0.47 ? 1 : p < 0.72 ? 2 : 3;
    if (f !== curFrame) {
      frames.forEach((el, i) => { el.classList.toggle('on', i === f); el.classList.toggle('past', i < f); });
      rail.forEach((el, i) => el.classList.toggle('on', i === f));
      curFrame = f;
    }
    if (hint) hint.style.opacity = p > 0.03 ? 0 : 1;
    if (lock) {
      const pose = poses[f];
      const local = (p - [0, 0.22, 0.47, 0.72][f]) / 0.25; // 0..1 inside the frame
      lock.set({ ...layout(), ...pose, ry: pose.ry + (local - 0.5) * 0.25, scatter: p > 0.9 ? (p - 0.9) * 12 : 0 });
    }
    // 3D wallet preview flattens as it scrolls into view
    if (device) {
      const r = device.getBoundingClientRect();
      const t = Math.min(1, Math.max(0, 1 - (r.top - innerHeight * 0.2) / (innerHeight * 0.7)));
      device.style.setProperty('--tilt', ((1 - t) * 26).toFixed(2) + 'deg');
      device.style.setProperty('--sc', (0.9 + t * 0.1).toFixed(3));
    }
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  // reveal on scroll (3D)
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); if (e.target.dataset.count) countUp(e.target); }
  }, { rootMargin: '0px 0px -10% 0px' });
  $$('.r3d, .step, [data-count]').forEach(el => io.observe(el));

  function countUp(el) {
    const end = +el.dataset.count; if (!end || reduce) return;
    const t0 = performance.now(), d = 1400;
    const tick = (now) => { const k = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - k, 4); el.textContent = Math.round(end * e); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }

  // tilt cards
  if (!reduce && matchMedia('(hover: hover)').matches) {
    $$('[data-tilt]').forEach(card => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.transform = `perspective(900px) rotateY(${(x - 0.5) * 12}deg) rotateX(${(0.5 - y) * 10}deg) translateZ(6px)`;
        card.style.setProperty('--mx', x * 100 + '%'); card.style.setProperty('--my', y * 100 + '%');
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }
})();
