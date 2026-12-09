// Kovan — line-engraving renderer.
// Turns a relief map (R = shade, G = depth, B = mask) into engraved lines on a canvas.
'use strict';
window.Engrave = (() => {
  const cache = new Map();
  function loadMap(src) {
    if (cache.has(src)) return cache.get(src);
    const pr = new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
        res({ w: img.width, h: img.height, d: x.getImageData(0, 0, img.width, img.height).data });
      };
      img.onerror = rej; img.src = src;
    });
    cache.set(src, pr); return pr;
  }

  // opts: { src, color, spacing, maxW, bend, fit:{x,y,h}, guilloche, interactive, intro }
  async function mount(canvas, opts) {
    const map = await loadMap(opts.src);
    const ctx = canvas.getContext('2d');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, dpr = 1, box = null;
    const st = { t0: performance.now(), mx: -1e4, my: -1e4, hover: 0, inView: true, scroll: 0, k1: 0, k2: 0, open: 0, push: 0, ripples: [] };
    const target = { k1: 0, k2: 0, open: 0 };

    function layout() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      const f = typeof opts.fit === 'function' ? opts.fit(W, H) : (opts.fit || { x: .5, y: .5, h: .9 });
      const bh = H * f.h, bw = bh * map.w / map.h;
      box = { x: W * f.x - bw / 2, y: H * f.y - bh / 2, w: bw, h: bh };
    }
    layout(); addEventListener('resize', () => { layout(); kick(); });

    const sample = (u, v) => {
      const x = Math.min(map.w - 1, Math.max(0, u * map.w | 0)), y = Math.min(map.h - 1, Math.max(0, v * map.h | 0));
      const i = (y * map.w + x) * 4;
      return [map.d[i] / 255, map.d[i + 1] / 255, map.d[i + 2] / 255];
    };
    // keyholes on the padlock relief (in map uv), lit by the signature states
    const keys = opts.keys || [];

    const kick = () => { if (!st.running && st.inView) { st.running = true; requestAnimationFrame(loop); } };
    if (opts.interactive) {
      addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); st.mx = e.clientX - r.left; st.my = e.clientY - r.top; if (st.mx > -60 && st.my > -60 && st.mx < W + 60 && st.my < H + 60) kick(); }, { passive: true });
      document.addEventListener('pointerleave', () => { st.mx = st.my = -1e4; });
    }
    if (opts.ripple) {
      canvas.addEventListener('pointerdown', (e) => { const r = canvas.getBoundingClientRect(); st.ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }); kick(); });
    }
    if (opts.scrollPush) {
      let lastY = scrollY;
      addEventListener('scroll', () => { const d = Math.max(-1, Math.min(1, (scrollY - lastY) / 120)); lastY = scrollY; st.push = Math.max(-1, Math.min(1, st.push + d * .35)); kick(); }, { passive: true });
    }
    const io = new IntersectionObserver(([e]) => { st.inView = e.isIntersecting; if (st.inView) kick(); });
    io.observe(canvas);

    function guilloche(t) {
      const cx = box.x + box.w / 2, cy = box.y + box.h * .5;
      const R0 = box.h * .2, R1 = Math.hypot(W, H) * .75;
      if (opts.rays) { // sunburst behind the subject
        ctx.lineWidth = .8 * dpr;
        for (let k = 0; k < 72; k++) {
          const a = k / 72 * Math.PI * 2 + t * .00002;
          ctx.strokeStyle = `rgba(${opts.gc || '52,183,221'},${k % 3 ? .07 : .14})`;
          ctx.beginPath(); ctx.moveTo((cx + Math.cos(a) * R0 * 1.6) * dpr, (cy + Math.sin(a) * R0 * 1.6) * dpr); ctx.lineTo((cx + Math.cos(a) * R1) * dpr, (cy + Math.sin(a) * R1) * dpr); ctx.stroke();
        }
      }
      ctx.lineWidth = .7 * dpr;
      for (let k = 0; k < 46; k++) {
        const r = R0 + (R1 - R0) * k / 46;
        const a = (.012 + .02 * (k % 3)) * r;
        ctx.strokeStyle = `rgba(${opts.gc || '52,183,221'},${(.16 - k * .0025).toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i <= 260; i++) {
          const th = i / 260 * Math.PI * 2;
          const rr = r + a * Math.sin(th * (14 + (k % 4) * 3) + t * .00025 * (k % 2 ? 1 : -1) + k);
          const x = (cx + Math.cos(th) * rr) * dpr, y = (cy + Math.sin(th) * rr * .92) * dpr;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      // dark halo behind the subject
      const g = ctx.createRadialGradient(cx * dpr, cy * dpr, 0, cx * dpr, cy * dpr, box.h * .62 * dpr);
      g.addColorStop(0, opts.halo || 'rgba(4,16,20,.96)'); g.addColorStop(.75, opts.halo || 'rgba(4,16,20,.9)'); g.addColorStop(1, 'rgba(4,16,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx * dpr, cy * dpr, box.h * .62 * dpr, 0, 7); ctx.fill();
    }

    function draw(now) {
      const t = now - st.t0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (opts.guilloche) guilloche(t);
      const sp = (opts.spacing || 3.4), maxW = (opts.maxW || 2.4), bend = (opts.bend || 10);
      const rows = Math.floor(box.h / sp);
      const reveal = reduce || !opts.intro ? 1 : Math.min(1, t / 1600);
      const stepX = 1.6;
      ctx.fillStyle = opts.color || '#d6eef6';
      const cxm = st.mx, cym = st.my, hov = st.hover;
      for (let j = 0; j < rows; j++) {
        const v = (j + .5) / rows;
        const by = box.y + v * box.h;
        // row-by-row wipe on intro (top to bottom with a soft edge)
        const rv = Math.min(1, Math.max(0, reveal * 1.25 * rows - j * 1.0) / (rows * .25));
        if (rv <= 0) continue;
        let run = null;
        const flush = () => {
          if (!run || run.top.length < 2) { run = null; return; }
          ctx.fillStyle = run.hot ? (opts.hot || '#7ff0bf') : (opts.color || '#d6eef6');
          ctx.beginPath();
          ctx.moveTo(run.top[0], run.top[1]);
          for (let i = 2; i < run.top.length; i += 2) ctx.lineTo(run.top[i], run.top[i + 1]);
          for (let i = run.bot.length - 2; i >= 0; i -= 2) ctx.lineTo(run.bot[i], run.bot[i + 1]);
          ctx.closePath(); ctx.fill(); run = null;
        };
        const xEnd = box.x + box.w * Math.min(1, rv * 1.05);
        for (let x = box.x; x <= xEnd; x += stepX) {
          const u = (x - box.x) / box.w;
          const [sh, dep, m] = sample(u, v);
          if (m < .5) { flush(); continue; }
          let lum = Math.pow(Math.min(1, Math.max(0, (sh - .12) / .8)), 1.5);
          let hot = false;
          for (const k of keys) {
            const d = Math.hypot((u - k.u) * map.w / map.h, v - k.v), on = k.id === 1 ? st.k1 : st.k2;
            if (d < k.r && on > .05) { const g = (1 - d / k.r) * on; lum = Math.max(lum, g * 1.15); if (g > .2) hot = true; }
          }
          let y = by - dep * bend;
          if (opts.breathe) y += Math.sin(x * .011 + t * .0011 + j * .13) * opts.breathe * (.4 + dep);
          if (st.push) y += Math.sin(x * .02 + j * .4) * st.push * 6 * dep;
          for (const rp of st.ripples) {
            const age = now - rp.t, rad = age * .55, d = Math.hypot(x - rp.x, y - rp.y), band = d - rad;
            if (Math.abs(band) < 40) { const k = (1 - Math.abs(band) / 40) * (1 - age / 1400); y += Math.sin(band * .25) * 7 * k; lum = Math.min(1, lum + .5 * k); }
          }
          if (opts.shackleV && v < opts.shackleV) y -= st.open * box.h * .07;
          // pointer ripple
          if (hov > .01) {
            const dx = x - cxm, dy = y - cym, d = Math.hypot(dx, dy);
            if (d < 140) { const f = (1 - d / 140); y += Math.sin(d * .09 - t * .008) * 3.2 * f * hov; lum = Math.min(1, lum + f * .35 * hov); }
          }
          const w = Math.max(.18, lum * maxW);
          if (run && run.hot !== hot) flush();
          if (!run) run = { top: [], bot: [], hot };
          run.top.push(x * dpr, (y - w / 2) * dpr); run.bot.push(x * dpr, (y + w / 2) * dpr);
        }
        flush();
      }
    }

    function loop(now) {
      if (!st.inView) { st.running = false; return; }
      const over = st.mx > box.x && st.mx < box.x + box.w && st.my > box.y && st.my < box.y + box.h;
      st.hover += ((over ? 1 : 0) - st.hover) * .08;
      st.push *= .92; if (Math.abs(st.push) < .002) st.push = 0;
      st.ripples = st.ripples.filter(r => now - r.t < 1400);
      for (const k in target) st[k] += (target[k] - st[k]) * .08;
      if (opts.onHover) { const h = over; if (h !== st._h) { st._h = h; opts.onHover(h); } }
      draw(now);
      const moving = Math.abs(target.k1 - st.k1) + Math.abs(target.k2 - st.k2) + Math.abs(target.open - st.open) > .002;
      if (opts.animate !== false || st.hover > .01 || moving || st.push || st.ripples.length || now - st.t0 < 2200) requestAnimationFrame(loop); else st.running = false;
    }
    st.running = true; requestAnimationFrame(loop);
    return { set(o) { Object.assign(target, o); kick(); } };
  }
  return { mount };
})();
