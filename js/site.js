// Kovan landing
'use strict';
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RPC = 'https://rpc.elysium.kinetiq.xyz';
  const KEYS = [{ id: 1, u: .4165, v: .585, r: .07 }, { id: 2, u: .7051, v: .6, r: .07 }];

  // ---- dropdowns
  $$('.drop').forEach(d => {
    const b = $('button', d);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !d.classList.contains('open');
      $$('.drop.open').forEach(o => { o.classList.remove('open'); $('button', o).setAttribute('aria-expanded', 'false'); });
      d.classList.toggle('open', open); b.setAttribute('aria-expanded', String(open));
    });
  });
  document.addEventListener('click', () => $$('.drop.open').forEach(o => { o.classList.remove('open'); $('button', o).setAttribute('aria-expanded', 'false'); }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.body.click(); });
  $$('.drawer a').forEach(a => a.addEventListener('click', () => { const m = $('.menu'); if (m) m.open = false; }));

  // ---- contract address pill (CA) with copy
  const CA = (window.KOVAN && window.KOVAN.CA || '').trim();
  $$('[data-ca]').forEach(b => {
    const v = $('[data-ca-v]', b);
    if (CA) { v.textContent = CA.slice(0, 6) + '…' + CA.slice(-4); b.title = 'Copy ' + CA; }
    else { b.classList.add('soon'); b.title = 'The contract address will be posted here'; }
    b.addEventListener('click', async () => {
      if (!CA) { v.textContent = 'soon'; b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 600); return; }
      try { await navigator.clipboard.writeText(CA); } catch { const t = document.createElement('textarea'); t.value = CA; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
      b.classList.add('done'); v.textContent = 'Copied';
      setTimeout(() => { b.classList.remove('done'); v.textContent = CA.slice(0, 6) + '…' + CA.slice(-4); }, 1600);
    });
  });

  if (!window.Engrave) return;

  // ---- hero words arrive one by one
  const h1 = $('.say h1');
  if (h1) {
    let i = 0;
    const wrap = (node) => {
      for (const n of [...node.childNodes]) {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(part); return; }
            const sp = document.createElement('span'); sp.className = 'w'; sp.style.setProperty('--i', i++); sp.textContent = part; frag.append(sp);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) wrap(n);
      }
    };
    wrap(h1);
  }
  addEventListener('scroll', () => { const hr = $('.hero'); if (hr) hr.classList.toggle('scrolled', scrollY > 40); }, { passive: true });

  // ---- hero engraving (starts once the intro has lifted)
  const wide = () => innerWidth > 900;
  (window.kovanOpened || Promise.resolve()).then(() => Engrave.mount($('#scene'), {
    src: '/art/padlock.png?v=12', guilloche: true, interactive: true, intro: true, keys: KEYS, breathe: 1.1, ripple: true, scrollPush: true,
    spacing: 4, maxW: 2.9, bend: 16, color: '#d4eef7',
    rays: true,
    fit: (W, H) => wide() ? { x: .69, y: .43, h: Math.min(.8, W / H * .55) } : { x: .5, y: .2, h: .32 },
  })).then(h => {
    // the hero keyholes glow softly in turn
    if (!h) return;
    let i = 0; setInterval(() => { i = (i + 1) % 4; h.set({ k1: i === 1 || i === 3 ? .8 : 0, k2: i === 2 || i === 3 ? .8 : 0 }); }, 1600);
  });

  // ---- the moving chain of blocks
  if (window.Chain && $('#chain')) (window.kovanOpened || Promise.resolve()).then(() => Chain.mount($('#chain')));

  // ---- two-keys demo
  let demo = null;
  Engrave.mount($('#demo'), { src: '/art/padlock.png?v=12', interactive: true, intro: true, keys: KEYS, shackleV: .372, ripple: true, breathe: .6, spacing: 3.6, maxW: 2.6, bend: 12, color: '#d4eef7', fit: { x: .5, y: .5, h: .98 } }).then(h => demo = h);
  const state = { 1: false, 2: false };
  const out = $('#out');
  $$('[data-sig]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.sig; state[k] = !state[k]; b.setAttribute('aria-pressed', String(state[k]));
    if (demo) demo.set({ k1: state[1] ? 1 : 0, k2: state[2] ? 1 : 0, open: state[1] && state[2] ? 1 : 0 });
    out.innerHTML = state[1] && state[2] ? '<b class="ok-t">Both signatures given.</b> The payment is signed and sent.'
      : state[1] || state[2] ? `<b class="warn-t">One signature only.</b> ${state[1] ? 'The address is not confirmed yet.' : 'The password has not signed yet.'}`
      : 'Nothing is signed yet. The payment cannot leave.';
  }));

  // ---- section engravings, drawn when they scroll into view
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      const el = e.target; io.unobserve(el);
      if (el.matches('canvas[data-art]')) {
        const col = el.closest('.art-col');
        Engrave.mount(el, { src: el.dataset.art + '?v=12', intro: true, animate: false, interactive: true, spacing: col ? 3 : 3.5, maxW: col ? 2.2 : 2.6, bend: col ? 6 : 10, color: '#cfe9f2', fit: { x: .5, y: .5, h: .98 } });
      } else el.classList.add('in');
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  $$('.rv, canvas[data-art]').forEach(el => io.observe(el));

  // ---- live Elysium numbers
  const fmt = (n) => n.toLocaleString('en-US');
  async function rpc(method, params = []) {
    const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
    return (await r.json()).result;
  }
  async function live() {
    try {
      const t0 = performance.now();
      const [bn, gp] = await Promise.all([rpc('eth_blockNumber'), rpc('eth_gasPrice')]);
      $('[data-live="lat"]').textContent = Math.round(performance.now() - t0) + ' ms';
      $('[data-live="block"]').textContent = fmt(parseInt(bn, 16));
      const g = parseInt(gp, 16) / 1e9;
      $('[data-live="gas"]').textContent = g < .01 ? g.toFixed(4) : g.toFixed(3);
    } catch {}
    try {
      const r = await fetch('https://api.hyperliquid.xyz/info', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'allMids' }) });
      const m = await r.json();
      if (m.HYPE) $('[data-live="price"]').textContent = '$' + Number(m.HYPE).toFixed(2);
    } catch {}
  }
  live(); setInterval(() => { if (!document.hidden) live(); }, 6000);
})();
