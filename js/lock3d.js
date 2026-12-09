// Kovan — 3D particle padlock (raw WebGL, no dependencies)
'use strict';
window.Lock3D = (() => {
  const VS = `
  attribute vec3 aP; attribute vec3 aN; attribute float aG; attribute float aR;
  uniform mat3 uRot; uniform float uT, uLift, uK1, uK2, uScatter, uAspect, uDpr, uScale;
  uniform vec2 uOff; uniform vec2 uMouse; uniform float uHover;
  varying vec3 vC; varying float vA;
  void main(){
    vec3 p = aP; vec3 n = aN;
    if (aG > 0.5 && aG < 1.5) p.y += uLift;
    // breathing jitter
    p += n * sin(uT*1.4 + aR*60.0) * 0.012;
    // scatter outwards (intro + scroll)
    vec3 dir = normalize(p + vec3(aR-.5, fract(aR*7.13)-.5, fract(aR*13.7)-.5)*1.6);
    p += dir * uScatter * (0.6 + aR*2.2) + vec3(0.0, uScatter*uScatter*(aR-.5)*1.5, 0.0);
    // dust drifts slowly
    if (aG > 3.5) { p.y += sin(uT*0.25 + aR*20.0)*0.15; p.x += cos(uT*0.2 + aR*31.0)*0.15; }
    vec3 rp = uRot * p; vec3 rn = uRot * n;
    float z = 5.4 - rp.z;
    float f = 2.05 * uScale;
    gl_Position = vec4(rp.x*f/z/uAspect + uOff.x, rp.y*f/z + uOff.y, 0.0, 1.0);
    // hover: particles flee the cursor and glow
    vec2 dm = gl_Position.xy - uMouse; dm.x *= uAspect;
    float rm = length(dm);
    float infl = uHover * smoothstep(0.3, 0.0, rm);
    vec2 push = (dm / max(rm, 1e-3)) * infl * (0.07 + aR*0.06);
    gl_Position.xy += vec2(push.x / uAspect, push.y);
    vec3 L = normalize(vec3(-0.45, 0.6, 0.85));
    float lit = max(dot(rn, L), 0.0);
    float rim = pow(1.0 - abs(rn.z), 2.0);
    float a = 0.24 + 0.8*lit + 0.55*rim;
    vec3 base = mix(vec3(0.36,0.45,0.86), vec3(0.86,0.9,1.0), lit*0.85 + rim*0.4);
    float size = 1.5;
    // keyholes: light up when a signature is given
    if (aG > 1.5 && aG < 3.5) {
      float k = aG < 2.5 ? uK1 : uK2;
      base = mix(base*0.7, vec3(0.42,1.0,0.72), k);
      a = mix(a*0.8, 1.0, k); size += k*1.2;
    }
    if (aG > 0.5 && aG < 1.5) { base = mix(base, vec3(0.42,1.0,0.72), smoothstep(0.0,0.45,uLift)*0.55); }
    if (aG > 3.5) { a = 0.18 + 0.25*aR; base = vec3(0.55,0.64,1.0); size = 1.0 + aR; }
    // hover glow near cursor + gentle pulse on keyholes
    base = mix(base, vec3(0.86,0.92,1.0), infl*0.7); a += infl*0.9; size += infl*1.4;
    if (aG > 1.5 && aG < 3.5) { float pul = uHover*(0.35+0.35*sin(uT*5.0 + aG*1.6)); base = mix(base, vec3(0.55,0.75,1.0), pul); a += pul*0.6; }
    float sparkle = step(0.985 - uHover*0.02, fract(aR*91.0 + uT*0.35));
    a += sparkle*0.6;
    vC = base; vA = a * (1.0 - smoothstep(0.6, 1.6, uScatter)*0.7);
    gl_PointSize = size * uDpr * (5.4 / z) * (1.0 + sparkle*0.8);
  }`;
  const FS = `
  precision mediump float;
  varying vec3 vC; varying float vA;
  void main(){
    float d = length(gl_PointCoord - 0.5);
    float m = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vC * m * vA, m * vA);
  }`;

  // ---------------- geometry
  function build() {
    const P = [], N = [], G = [], R = [];
    const push = (p, n, g) => { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); G.push(g); R.push(Math.random()); };
    // rounded box (body)
    const C = [0, -0.47, 0], H = [1.05, 0.8, 0.42], rc = 0.3;
    const sdf = (x, y, z) => {
      const qx = Math.abs(x - C[0]) - (H[0] - rc), qy = Math.abs(y - C[1]) - (H[1] - rc), qz = Math.abs(z - C[2]) - (H[2] - rc);
      const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
      return Math.hypot(mx, my, mz) + Math.min(Math.max(qx, qy, qz), 0) - rc;
    };
    const grad = (x, y, z) => {
      const e = 1e-3;
      const g = [sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)];
      const l = Math.hypot(...g) || 1; return [g[0] / l, g[1] / l, g[2] / l];
    };
    const keys = [[-0.46, 2], [0.46, 3]];
    const inKey = (x, y) => {
      for (const [cx, g] of keys) {
        const dx = x - cx, dy = y - (-0.32);
        if (dx * dx + dy * dy < 0.15 * 0.15) return g;
        if (y < -0.32 && y > -0.82 && Math.abs(dx) < 0.06 + (-0.32 - y) * 0.12) return g;
      }
      return 0;
    };
    let n = 0;
    while (n < 17000) {
      let x = C[0] + (Math.random() * 2 - 1) * (H[0] + 0.05), y = C[1] + (Math.random() * 2 - 1) * (H[1] + 0.05), z = C[2] + (Math.random() * 2 - 1) * (H[2] + 0.05);
      for (let i = 0; i < 3; i++) { const d = sdf(x, y, z), g = grad(x, y, z); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
      const nn = grad(x, y, z);
      if (nn[2] < -0.5 && Math.random() < 0.55) continue; // fewer points on the back
      if (nn[2] > 0.9) {
        const k = inKey(x, y);
        if (k) { if (Math.random() < 0.7) push([x, y, z - 0.1 - Math.random() * 0.06], [0, 0, 1], k); n++; continue; }
      }
      push([x, y, z], nn, 0); n++;
    }
    // keyhole rims (bright outline)
    for (const [cx, g] of keys) {
      for (let i = 0; i < 900; i++) {
        const t = Math.random();
        let x, y;
        if (t < 0.55) { const a = Math.random() * Math.PI * 2; x = cx + Math.cos(a) * 0.155; y = -0.32 + Math.sin(a) * 0.155; if (y < -0.4 && Math.abs(x - cx) < 0.07) continue; }
        else { const yy = -0.36 - Math.random() * 0.46; const w = 0.06 + (-0.32 - yy) * 0.12; x = cx + (Math.random() < 0.5 ? -w : w); y = yy; }
        push([x, y, H[2] + C[2] - 0.01 + (Math.random() - 0.5) * 0.02], [0, 0, 1], g);
      }
    }
    // shackle: two legs + arc, tube
    const legX = 0.6, yBot = 0.15, yTop = 0.78, tr = 0.13;
    const arcLen = Math.PI * legX, legLen = yTop - yBot, total = arcLen + 2 * legLen;
    for (let i = 0; i < 7000; i++) {
      const s = Math.random() * total;
      let cx, cy, tx, ty; // centre + tangent
      if (s < legLen) { cx = -legX; cy = yBot + s; tx = 0; ty = 1; }
      else if (s < legLen + arcLen) { const a = Math.PI - (s - legLen) / legX; cx = Math.cos(a) * legX; cy = yTop + Math.sin(a) * legX; tx = Math.sin(a); ty = -Math.cos(a); }
      else { cx = legX; cy = yTop - (s - legLen - arcLen); tx = 0; ty = -1; }
      const th = Math.random() * Math.PI * 2;
      // normal in plane perpendicular to tangent: combine (ty,-tx,0) and (0,0,1)
      const nx = -ty * Math.cos(th), ny = tx * Math.cos(th), nz = Math.sin(th);
      push([cx + nx * tr, cy + ny * tr, nz * tr], [nx, ny, nz], 1);
    }
    // dust
    for (let i = 0; i < 1400; i++) {
      const r = 2.2 + Math.random() * 2.6, a = Math.random() * Math.PI * 2, b = Math.acos(Math.random() * 2 - 1);
      push([r * Math.sin(b) * Math.cos(a), r * Math.cos(b) * 0.7, r * Math.sin(b) * Math.sin(a)], [0, 0, 1], 4);
    }
    return { P: new Float32Array(P), N: new Float32Array(N), G: new Float32Array(G), R: new Float32Array(R), count: G.length };
  }

  function rotMat(ax, ay) {
    const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay);
    // R = Rx * Ry  (column-major for GLSL)
    return new Float32Array([cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);
  }

  function mount(canvas) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    gl.useProgram(prog);
    const geo = build();
    const attr = (name, data, size) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); };
    attr('aP', geo.P, 3); attr('aN', geo.N, 3); attr('aG', geo.G, 1); attr('aR', geo.R, 1);
    const U = {}; ['uRot', 'uT', 'uLift', 'uK1', 'uK2', 'uScatter', 'uAspect', 'uDpr', 'uScale', 'uOff', 'uMouse', 'uHover'].forEach(k => U[k] = gl.getUniformLocation(prog, k));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST);

    // target state (set from outside) and eased current state
    const target = { k1: 0, k2: 0, lift: 0, scatter: 0, rx: -0.1, ry: 0, offX: 0, offY: 0, scale: 1 };
    const cur = { ...target, scatter: 2.2 };
    const mouse = { x: 0, y: 0, sx: 0, sy: 0, inside: false };
    let hover = 0, hovered = false, burst = 0, onHover = null;
    addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; mouse.inside = true; }, { passive: true });
    document.addEventListener('pointerleave', () => { mouse.inside = false; });
    addEventListener('pointerdown', () => { if (hovered) burst = 0.55; });
    const isOver = () => {
      if (!mouse.inside || cur.scatter > 0.5) return false;
      const r = canvas.getBoundingClientRect();
      const nx = ((mouse.x + 1) / 2 * innerWidth - r.left) / r.width * 2 - 1;
      const ny = -(((mouse.y + 1) / 2 * innerHeight - r.top) / r.height * 2 - 1);
      const dx = (nx - cur.offX) * (w / h), dy = ny - cur.offY;
      return Math.abs(dx) < 0.62 * cur.scale && dy > -0.62 * cur.scale && dy < 0.72 * cur.scale;
    };

    let dpr = 1, w = 0, h = 0;
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize(); addEventListener('resize', resize);

    let running = true, t0 = performance.now();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const io = new IntersectionObserver(([e]) => { running = e.isIntersecting; if (running) requestAnimationFrame(frame); });
    io.observe(canvas);

    function frame(now) {
      if (!running) return;
      const t = (now - t0) / 1000;
      const k = reduce ? 1 : 0.06;
      for (const key in target) cur[key] += (target[key] - cur[key]) * (key === 'scatter' ? 0.04 : k);
      mouse.sx += (mouse.x - mouse.sx) * 0.05; mouse.sy += (mouse.y - mouse.sy) * 0.05;
      const over = isOver();
      if (over !== hovered) { hovered = over; if (onHover) onHover(over); }
      hover += ((over ? 1 : 0) - hover) * 0.08;
      burst *= 0.93;
      const follow = 0.35 + hover * 0.45;
      const ry = cur.ry + (reduce ? 0 : Math.sin(t * 0.35) * 0.28 * (1 - hover * 0.6)) + mouse.sx * follow;
      const rx = cur.rx + mouse.sy * (0.18 + hover * 0.22);
      const r = canvas.getBoundingClientRect();
      const mnx = ((mouse.x + 1) / 2 * innerWidth - r.left) / r.width * 2 - 1;
      const mny = -(((mouse.y + 1) / 2 * innerHeight - r.top) / r.height * 2 - 1);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniformMatrix3fv(U.uRot, false, rotMat(rx, ry));
      gl.uniform1f(U.uT, t); gl.uniform1f(U.uLift, cur.lift + hover * 0.09 * (1 - Math.min(1, cur.lift * 3))); gl.uniform1f(U.uK1, cur.k1); gl.uniform1f(U.uK2, cur.k2);
      gl.uniform1f(U.uScatter, cur.scatter + burst); gl.uniform2f(U.uMouse, mnx, mny); gl.uniform1f(U.uHover, hover); gl.uniform1f(U.uAspect, w / h); gl.uniform1f(U.uDpr, dpr);
      gl.uniform1f(U.uScale, cur.scale * (1 + hover * 0.035)); gl.uniform2f(U.uOff, cur.offX, cur.offY);
      gl.drawArrays(gl.POINTS, 0, geo.count);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return { set(o) { Object.assign(target, o); }, onHover(fn) { onHover = fn; } };
  }
  return { mount };
})();
