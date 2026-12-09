// Kovan docs: scroll spy, search, copy buttons
'use strict';
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const secs = $$('.dmain section');
  const links = $$('.dside a[href^="#"], .toc a');
  const spy = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
  }, { rootMargin: '-30% 0px -60% 0px' });
  secs.forEach(s => spy.observe(s));

  // search: hide sections that do not match, highlight the words
  const q = $('.dsearch');
  const orig = new Map(secs.map(s => [s, s.innerHTML]));
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  q.addEventListener('input', () => {
    const v = q.value.trim().toLowerCase();
    secs.forEach(s => {
      s.innerHTML = orig.get(s);
      const hit = !v || s.textContent.toLowerCase().includes(v);
      s.hidden = !hit;
      $(`.dside a[href="#${s.id}"]`).hidden = !hit;
      if (v && hit) {
        const w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); const nodes = [];
        while (w.nextNode()) if (w.currentNode.nodeValue.toLowerCase().includes(v)) nodes.push(w.currentNode);
        nodes.forEach(n => { const sp = document.createElement('span'); sp.innerHTML = n.nodeValue.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(new RegExp(esc(v), 'gi'), m => `<mark class="hit">${m}</mark>`); n.replaceWith(...sp.childNodes); });
      }
    });
    bindCopy();
  });

  const CA = (window.KOVAN && window.KOVAN.CA || '').trim();
  function bindCopy() {
    $$('[data-ca-full]').forEach(c => (c.textContent = CA || 'Not published yet'));
    $$('.cp').forEach(b => b.onclick = async () => {
      const text = b.hasAttribute('data-copy-ca') ? CA : b.dataset.copy;
      if (!text) { b.lastChild.textContent = 'Soon'; return; }
      try { await navigator.clipboard.writeText(text); b.lastChild.textContent = 'Copied'; } catch { b.lastChild.textContent = 'Copy failed'; }
      setTimeout(() => (b.lastChild.textContent = 'Copy'), 1500);
    });
  }
  bindCopy();

  // phones: the contents list folds away
  const side = $('.dside');
  const t = document.createElement('button'); t.type = 'button'; t.className = 'dtoggle'; t.innerHTML = 'Contents <i></i>';
  side.insertBefore(t, q.nextSibling);
  t.onclick = () => side.classList.toggle('open');
  $$('.dside a').forEach(a => a.addEventListener('click', () => side.classList.remove('open')));
})();
