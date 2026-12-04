// ==UserScript==
// @name         Facebook: hide "Ad" posts
// @match        https://www.facebook.com/*
// @grant        none
// @run-at       document-idle
// @version      1.0
// ==/UserScript==

(() => {
  const LABELS = ['Ad', 'Sponsored'];
  const checked = new WeakSet();
  console.log('[hide-ads] running');

  const resolve = (n, seen = new Set()) => {
    if (!n) return '';
    if (n.nodeType === 3) return n.data;
    if (n.nodeType !== 1) return '';
    if (n.localName === 'use') {
      const h = n.getAttribute('href') || n.getAttribute('xlink:href') || '';
      if (!h.startsWith('#') || seen.has(h) || seen.size > 200) return '';
      seen.add(h);
      return resolve(document.getElementById(h.slice(1)), seen);
    }
    let s = '';
    for (const c of n.childNodes) s += resolve(c, seen);
    return s;
  };

  const scan = () => {
    document.querySelectorAll('div[aria-posinset] svg').forEach(svg => {
      if (checked.has(svg)) return;
      if (svg.parentElement.closest('svg') || !svg.querySelector('use')) return;
      const text = resolve(svg).trim();
      if (!text) return;            // label not built yet; retry on next scan
      checked.add(svg);
      if (LABELS.includes(text)) {
        const post = svg.closest('div[aria-posinset]');
        if (post && post.style.getPropertyValue('display') !== 'none') {
          post.style.setProperty('display', 'none', 'important');
          console.log('[hide-ads] hid post', post.getAttribute('aria-posinset'));
        }
      }
    });
  };

  let pending = false;
  new MutationObserver(() => {
    if (pending) return;
    pending = true;
    setTimeout(() => { pending = false; scan(); }, 300);
  }).observe(document.body, { childList: true, subtree: true });

  setInterval(scan, 2000);
  scan();
})();
