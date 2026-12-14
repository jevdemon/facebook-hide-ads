# Facebook: hide "Ad" posts

A small userscript that hides sponsored posts ("Ad" / "Sponsored") from the Facebook news feed. Note that I only use this on a desktop browser (Firefox).

NOTE: Facebook changes how it marks ads from time to time. Version 2.0 checks three ways: the hidden label text the "Ad" span points to, the /ads/about/ link, and the old SVG method.

Version 2.0 was tested December 13, 2026 on Firefox with Violentmonkey 2.50.0.

## Why a userscript and not a uBlock Origin filter?

Facebook does not put the word "Ad" in the post as plain text. The label is an SVG built from a chain of `<use>` elements, each pointing (by `href="#id"`) to another SVG definition stored elsewhere in the page, often more than ten levels deep, before reaching the `<text>` element that holds the letters. The browser renders the chain inside shadow roots, so the post's own text never contains "Ad".

uBlock Origin's `:has-text()` only sees the post's own text, so it cannot match the label. In August 2026 the uBlock Origin filter maintainers also announced they would stop maintaining Facebook ad filters.

This script follows the `<use>` chain itself, reads the text at the end of it, and hides the post if the label is exactly "Ad" or "Sponsored".

## Install

1. Install a userscript manager: [Violentmonkey](https://violentmonkey.github.io/) (tested) or Tampermonkey.
2. Open **[facebook-hide-ads.user.js](https://github.com/jevdemon/facebook-hide-ads/raw/main/facebook-hide-ads.user.js)**. Your userscript manager will show an install page; click **Install**.   
3. Reload Facebook.

**Manual install:** if the link opens as plain text instead of an install page, open your userscript manager's dashboard, create a new script, paste in the contents of `facebook-hide-ads.user.js`, and save.

## How it works

- It finds every top-level SVG inside a feed post (`div[aria-posinset]`) that contains a `<use>` element.
- It resolves the `<use>` chain recursively, tracking the IDs it has already visited so circular references can't cause a loop.
- If the resolved label is still empty (Facebook hasn't filled in the definitions yet), it skips that SVG and retries on the next scan.
- If the label matches, it hides the post with `display: none !important`. The `!important` is needed; without it, some ads stayed visible.
- It scans when the page changes (a `MutationObserver`, debounced to 300 ms) and also every 2 seconds.

## Verifying it's running

Open DevTools → Console. If Violentmonkey runs the script as a content script, also enable **Show Content Messages** in the console settings (gear icon). Filter on `[hide-ads]`. You should see:

```
[hide-ads] running
[hide-ads] hid post 2
[hide-ads] hid post 5
...
```

## If ads come back

Facebook changes its markup often. Run this in the console with an ad on screen. It outlines detected ad posts in red without hiding anything:

```js
(() => {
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
  let hits = 0;
  document.querySelectorAll('div[aria-posinset] svg').forEach(svg => {
    if (svg.parentElement.closest('svg') || !svg.querySelector('use')) return;
    if (['Ad', 'Sponsored'].includes(resolve(svg).trim())) {
      svg.closest('div[aria-posinset]').style.outline = '4px solid red';
      hits++;
    }
  });
  console.log('ad posts outlined:', hits);
})();
```

- **The ad gets outlined:** detection still works, and the problem is in timing or in how the post is hidden.
- **The ad doesn't get outlined:** Facebook has changed how the label is built or where posts sit in the page. Right-click the "Ad" label → Inspect and look at the markup again.

## Limitations

- English labels only ("Ad", "Sponsored"). For other languages, add their wording to the `LABELS` array.
- Feed posts only. Sidebar ads, Marketplace, and Reels aren't handled.
- An ad may show briefly (up to about 2 seconds) before it's hidden.
- It depends on Facebook's current markup and will break when that changes.
