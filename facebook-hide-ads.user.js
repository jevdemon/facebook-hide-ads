// ==UserScript==
// @name         Facebook: hide "Ad" posts
// @match        https://www.facebook.com/*
// @grant        none
// @run-at       document-idle
// @version      2.0
// ==/UserScript==

(() => {
  const LABELS = ['Ad', 'Sponsored'];
  console.log('[hide-ads] running');

  // Text of a node, following SVG <use href="#id"> references (older Facebook label style).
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

  const isAd = post => {
    // 1. Current style (Dec 2026): visible label is scrambled letters with
    //    aria-labelledby pointing at a hidden <span id="...">Ad</span> outside the post.
    for (const el of post.querySelectorAll('[aria-labelledby]')) {
      for (const id of el.getAttribute('aria-labelledby').split(/\s+/)) {
        const ref = id && document.getElementById(id);
        if (ref && LABELS.includes(ref.textContent.trim())) return true;
      }
    }
    // 2. The "Ad" label is wrapped in a link to /ads/about/.
    if (post.querySelector('a[href^="/ads/about"], a[href*="facebook.com/ads/about"]')) return true;
    // 3. Older style: label drawn as an SVG built from <use> references.
    for (const svg of post.querySelectorAll('svg')) {
      if (svg.parentElement.closest('svg') || !svg.querySelector('use')) continue;
      if (LABELS.includes(resolve(svg).trim())) return true;
    }
    return false;
  };

  const scan = () => {
    document.querySelectorAll('div[aria-posinset]').forEach(post => {
      if (post.style.getPropertyValue('display') === 'none') return;
      if (isAd(post)) {
        post.style.setProperty('display', 'none', 'important');
        console.log('[hide-ads] hid post', post.getAttribute('aria-posinset'));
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
