// Kovan hero: an endless row of engraved stone blocks (each one a payment, sealed by two signatures),
// sliding over an engraved floor, with a river of lines below. Click a block to seal it.
'use strict';
window.Chain = (() => {
  function mount(canvas, opts = {}) {
    const ctx = canvas.getContext('2d');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const INK = '207,233,242', ACC = '52,183,221', OK = '95,224,163', GROUND = '#05161a';
    let W = 0, H = 0, dpr = 1, L = null;
    let off = 0, last = performance.now(), inView = true;
    const st = { push: 0 };

    // deterministic noise
    const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    const blocks = [];
    for (let i = 0; i < 24; i++) {
      const dots = []; for (let k = 0; k < 25; k++) dots.push(rnd(i * 31 + k) > .52);
      const jag = []; for (let k = 0; k < 16; k++) jag.push((rnd(i * 7 + k * 3.3) - .5));
      blocks.push({ id: i, dots, jag, k: i % 6 === 2, seal: 0, sealT: 0, hue: rnd(i * 5) });
    }

    function layout() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      const S = Math.max(70, Math.min(170, H * .42, W * .11));
      L = { S, gap: S * .62, base: H * .62, horizon: H * .3, river: H * .8 };
    }
    layout(); addEventListener('resize', layout);

    const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (inView) { last = performance.now(); requestAnimationFrame(loop); } });
    io.observe(canvas);
    let lastY = scrollY;
    addEventListener('scroll', () => { const d = (scrollY - lastY); lastY = scrollY; st.push = Math.max(-40, Math.min(40, st.push + d * .25)); }, { passive: true });

    // ---------- drawing helpers
    const P = (x, y) => [x * dpr, y * dpr];
    function poly(pts) { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x * dpr, y * dpr) : ctx.moveTo(x * dpr, y * dpr)); ctx.closePath(); }
    function hatch(pts, step, angle, color, width, wob, seed) {
      ctx.save(); poly(pts); ctx.clip();
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      const x0 = Math.min(...xs) - 20, x1 = Math.max(...xs) + 20, y0 = Math.min(...ys) - 20, y1 = Math.max(...ys) + 20;
      ctx.strokeStyle = color;
      const ca = Math.cos(angle), sa = Math.sin(angle), span = Math.hypot(x1 - x0, y1 - y0);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      for (let d = -span / 2, n = 0; d < span / 2; d += step, n++) {
        ctx.lineWidth = (width * (.65 + .7 * rnd(seed + n * 1.7))) * dpr;
        ctx.beginPath();
        for (let t = -span / 2; t <= span / 2; t += 6) {
          const w = wob ? Math.sin(t * .09 + n * .7 + seed) * wob + (rnd(seed + n + t) - .5) * wob * .6 : 0;
          const x = cx + ca * t - sa * (d + w), y = cy + sa * t + ca * (d + w);
          t === -span / 2 ? ctx.moveTo(x * dpr, y * dpr) : ctx.lineTo(x * dpr, y * dpr);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    function rough(x0, y0, x1, y1, jag, k0, amp) { // edge with a few chips
      const pts = []; const n = 4;
      for (let i = 0; i <= n; i++) { const t = i / n; const j = i === 0 || i === n ? 0 : jag[(k0 + i) % jag.length] * amp; pts.push([x0 + (x1 - x0) * t + (y1 - y0) / Math.hypot(x1 - x0, y1 - y0 || 1) * j, y0 + (y1 - y0) * t - (x1 - x0) / Math.hypot(x1 - x0, y1 - y0 || 1) * j]); }
      return pts;
    }

    function drawFloor(t) {
      const { horizon, base, river, S } = L;
      // perspective floor: converging lines that slide with the row
      const vx = W * .55, vy = horizon - 40;
      ctx.lineWidth = 1 * dpr;
      const spacing = 70, shift = (off * 1.0) % spacing;
      for (let x = -W; x < W * 2; x += spacing) {
        const bx = x - shift;
        ctx.strokeStyle = `rgba(${INK},.13)`;
        ctx.beginPath(); ctx.moveTo(...P(vx + (bx - vx) * .18, base - S * .25)); ctx.lineTo(...P(bx, river)); ctx.stroke();
      }
      for (let i = 0; i < 9; i++) {
        const f = i / 8, y = base - S * .25 + (river - base + S * .25) * (f * f);
        ctx.strokeStyle = `rgba(${INK},${(.08 + f * .1).toFixed(3)})`;
        ctx.beginPath(); ctx.moveTo(...P(0, y)); ctx.lineTo(...P(W, y)); ctx.stroke();
      }
      // river of thick wavy lines
      const rows = 14;
      for (let j = 0; j < rows; j++) {
        const f = j / (rows - 1), y = river + (H - river) * f * f + 4;
        ctx.strokeStyle = `rgba(${INK},${(.28 + f * .5).toFixed(3)})`;
        ctx.lineWidth = (1 + f * 4.5) * dpr;
        ctx.beginPath();
        for (let x = 0; x <= W + 10; x += 8) {
          const yy = y + Math.sin(x * (.012 - f * .004) + t * .0016 * (1 + f) + j * .8) * (2 + f * 9) + st.push * .05 * f;
          x ? ctx.lineTo(x * dpr, yy * dpr) : ctx.moveTo(x * dpr, yy * dpr);
        }
        ctx.stroke();
      }
    }

    function drawBlock(b, x, now) {
      const { S, base } = L;
      const age = now - b.sealT, pulse = b.sealT ? Math.max(0, 1 - age / 900) : 0;
      const lift = Math.sin(Math.min(1, age / 900) * Math.PI) * 14 * (b.sealT && age < 900 ? 1 : 0);
      const fx = x, fy = base - S - lift + Math.sin(now * .0012 + b.id) * 1.5;
      const dx = S * .3, dy = -S * .2;
      const J = S * .03;
      const front = [...rough(fx, fy, fx + S, fy, b.jag, 0, J), ...rough(fx + S, fy, fx + S, fy + S, b.jag, 4, J).slice(1), ...rough(fx + S, fy + S, fx, fy + S, b.jag, 8, J).slice(1), ...rough(fx, fy + S, fx, fy, b.jag, 12, J).slice(1, -1)];
      const top = [[fx, fy], [fx + dx, fy + dy], [fx + S + dx, fy + dy], [fx + S, fy]];
      const side = [[fx + S, fy], [fx + S + dx, fy + dy], [fx + S + dx, fy + S + dy], [fx + S, fy + S]];
      // shadow on the floor
      ctx.fillStyle = 'rgba(0,0,0,.35)'; poly([[fx + 6, fy + S], [fx + S + dx + 10, fy + S + dy + 4], [fx + S + dx + 30, fy + S + 10], [fx + 20, fy + S + 14]]); ctx.fill();
      // mask the faces with the ground, then engrave them
      ctx.fillStyle = GROUND; poly(side); ctx.fill(); poly(top); ctx.fill(); poly(front); ctx.fill();
      hatch(side, 3.4, -.12, `rgba(${INK},.38)`, 1, 1.2, b.id * 3 + 1);
      hatch(top, 2.6, 0, `rgba(${INK},.95)`, 1.25, .6, b.id * 3 + 2);
      hatch(front, 3, 0, `rgba(${INK},.78)`, 1.15, 1.4, b.id * 3);
      // recessed panel with the signature pattern
      const pi = S * .17, px = fx + pi, py = fy + pi, ps = S - pi * 2;
      ctx.fillStyle = '#04141a'; ctx.fillRect(px * dpr, py * dpr, ps * dpr, ps * dpr);
      ctx.strokeStyle = `rgba(${INK},.55)`; ctx.lineWidth = 1 * dpr; ctx.strokeRect(px * dpr, py * dpr, ps * dpr, ps * dpr);
      const lit = `rgba(${pulse > 0 || b.seal ? OK : INK},${(.92).toFixed(2)})`;
      if (b.k) {
        ctx.save(); ctx.translate(px * dpr, py * dpr); const sc = ps / 64 * dpr; ctx.scale(sc, sc);
        ctx.fillStyle = b.seal ? `rgb(${OK})` : '#e8eef0';
        ctx.fill(new Path2D('M14 8h9a3 3 0 0 1 3 3v15.5L44.8 8.9A3 3 0 0 1 47 8h7.2c2.7 0 4 3.2 2.1 5.1L35.6 33.6 22.4 46.8V53a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3z'));
        ctx.fillStyle = `rgb(${ACC})`; ctx.fill(new Path2D('M39.4 37.4 56.3 51c2 1.9.7 5-2 5h-7.6a3 3 0 0 1-2.1-.9L33.2 43.6z'));
        ctx.restore();
      } else {
        const c = ps / 5, r = c * .26;
        ctx.fillStyle = lit;
        for (let k = 0; k < 25; k++) {
          const on = b.dots[k] || (pulse > 0 && rnd(k + Math.floor(age / 90)) > .5);
          if (!on) continue;
          ctx.beginPath(); ctx.arc((px + c * (k % 5 + .5)) * dpr, (py + c * (Math.floor(k / 5) + .5)) * dpr, r * dpr, 0, 7); ctx.fill();
        }
      }
      // seal flash
      if (pulse > 0) {
        ctx.strokeStyle = `rgba(${OK},${pulse.toFixed(3)})`; ctx.lineWidth = 2 * dpr;
        ctx.strokeRect((fx - 6 * (1 - pulse)) * dpr, (fy - 6 * (1 - pulse)) * dpr, (S + 12 * (1 - pulse)) * dpr, (S + 12 * (1 - pulse)) * dpr);
      }
      b._box = { x: fx, y: fy, w: S + dx, h: S - dy };
    }

    function drawClamp(x0, x1) {
      const y = L.base - L.S * .55;
      ctx.strokeStyle = `rgba(${ACC},.85)`; ctx.lineWidth = 2.2 * dpr;
      const mx = (x0 + x1) / 2, w = (x1 - x0) / 2;
      for (const ox of [-w * .45, w * .45]) { ctx.beginPath(); ctx.ellipse((mx + ox) * dpr, y * dpr, w * .62 * dpr, L.S * .09 * dpr, 0, 0, 7); ctx.stroke(); }
    }

    function draw(now) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      blocks.forEach(b => (b._box = null));
      drawFloor(now);
      const { S, gap } = L, step = S + gap, n = Math.ceil(W / step) + 3;
      const start = -((off % step) + step);
      const first = Math.floor(off / step);
      const xs = [];
      for (let i = 0; i < n; i++) xs.push(start + i * step);
      for (let i = 0; i < n - 1; i++) drawClamp(xs[i] + S * 1.15, xs[i + 1]);
      for (let i = 0; i < n; i++) { const b = blocks[((first + i) % blocks.length + blocks.length) % blocks.length]; drawBlock(b, xs[i], now); }
      // fade both ends into the page
      const g = ctx.createLinearGradient(0, 0, canvas.width, 0);
      g.addColorStop(0, GROUND); g.addColorStop(.06, 'rgba(5,22,26,0)'); g.addColorStop(.94, 'rgba(5,22,26,0)'); g.addColorStop(1, GROUND);
      ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    function loop(now) {
      if (!inView) return;
      const dt = Math.min(64, now - last); last = now;
      if (!reduce) off += dt * .03 + st.push * .02;
      st.push *= .9;
      draw(now);
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    // click a block: it lifts and its pattern seals in green
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      for (const b of blocks) {
        const bx = b._box; if (!bx) continue;
        if (x > bx.x && x < bx.x + bx.w && y > bx.y - 20 && y < bx.y + bx.h) { b.sealT = performance.now(); b.seal = 1; setTimeout(() => (b.seal = 0), 2600); if (opts.onSeal) opts.onSeal(b); break; }
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      canvas.style.cursor = blocks.some(b => b._box && x > b._box.x && x < b._box.x + b._box.w && y > b._box.y && y < b._box.y + b._box.h) ? 'pointer' : '';
    });
  }
  return { mount };
})();
