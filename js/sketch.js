/* Shared helpers + hand-drawn decorations (rough.js) */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  const NS = 'http://www.w3.org/2000/svg';

  App.INK = '#1f1f1f';
  App.RED = '#d8261c';
  App.PAPER = '#fcfbf7';
  App.NS = NS;
  App.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  App.u = {
    clamp: (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    // smoothstep between edges
    smooth(e0, e1, x) {
      const t = App.u.clamp((x - e0) / (e1 - e0));
      return t * t * (3 - 2 * t);
    },
    range: (e0, e1, x) => App.u.clamp((x - e0) / (e1 - e0)),
    // tiny deterministic PRNG so drawings look the same on every visit
    rng(seed) {
      let s = seed >>> 0 || 1;
      return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    },
    $: (s, r = document) => r.querySelector(s),
    $$: (s, r = document) => Array.from(r.querySelectorAll(s)),
    el(tag, attrs = {}, parent) {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(n);
      return n;
    },
    // offset of el inside an ancestor, using layout values (ignores transforms)
    offsetWithin(el, ancestor) {
      let x = 0, y = 0, n = el;
      while (n && n !== ancestor) {
        x += n.offsetLeft; y += n.offsetTop;
        n = n.offsetParent;
      }
      return { x, y };
    },
    debounce(fn, ms) {
      let t;
      return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
    },
    // mark every path/circle of a rough node as length-1 so dash animations are easy
    norm(node) {
      node.querySelectorAll('path').forEach((p) => p.setAttribute('pathLength', '1'));
      return node;
    },
  };

  const { el } = App.u;

  /* ---------------------------------------------------------------
     [data-rough] decorations: circle | underline | box
     --------------------------------------------------------------- */
  function drawDecoration(host, seedOverride) {
    if (!window.rough) return;
    const type = host.dataset.rough;
    const color = host.dataset.color === 'red' ? App.RED : App.INK;
    const w = host.offsetWidth, h = host.offsetHeight;
    if (!w || !h) return;
    let svg = host.querySelector(':scope > .rough-svg');
    if (!svg) {
      svg = el('svg', { class: 'rough-svg', 'aria-hidden': 'true', focusable: 'false' });
      host.appendChild(svg);
    }
    if (!host._seed) host._seed = 1 + Math.floor(Math.random() * 90000);
    const seed = seedOverride || host._seed;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const rc = rough.svg(svg);
    let px = 0, py = 0, node;
    if (type === 'circle') {
      px = Math.max(10, h * 0.42); py = Math.max(8, h * 0.32);
      const W = w + px * 2, H = h + py * 2;
      node = rc.ellipse(W / 2, H / 2, W - 6, H - 6, { stroke: color, strokeWidth: 1.6, roughness: 1.5, bowing: 2.2, seed });
    } else if (type === 'underline') {
      px = 4; py = 0;
      node = rc.curve([[2, h + 1], [w * 0.4, h + 3.5], [w * 0.75, h + 2], [w + 6, h + 0.5]], { stroke: color, strokeWidth: 1.7, roughness: 1.2, seed });
    } else if (type === 'box') {
      px = 4; py = 4;
      node = rc.rectangle(3, 3, w + px * 2 - 6, h + py * 2 - 6, { stroke: color, strokeWidth: 1.4, roughness: 1.4, bowing: 1.6, seed });
    }
    if (!node) return;
    App.u.norm(node);
    svg.appendChild(node);
    svg.style.left = -px + 'px';
    svg.style.top = -py + 'px';
    svg.setAttribute('width', w + px * 2);
    svg.setAttribute('height', (type === 'underline' ? h + 8 : h + py * 2));
  }

  function decorateAll(root = document) {
    App.u.$$('[data-rough]', root).forEach((n) => drawDecoration(n));
  }

  // "Line boil": redraw buttons with a new seed while hovered, like hand-drawn animation
  function setupBoil() {
    App.u.$$('[data-rough="box"]').forEach((n) => {
      let timer = null, i = 0;
      const seeds = [n._seed || 7, 11, 23, 37].map((s, k) => s + k * 101);
      const start = () => {
        if (App.reduced || timer) return;
        timer = setInterval(() => drawDecoration(n, seeds[(i = (i + 1) % seeds.length)]), 130);
      };
      const stop = () => { clearInterval(timer); timer = null; drawDecoration(n); };
      n.addEventListener('pointerenter', start);
      n.addEventListener('pointerleave', stop);
      n.addEventListener('focus', start);
      n.addEventListener('blur', stop);
    });
  }

  // Draw-on when things come into view (outside the hero, which the intro handles)
  function setupDrawOn() {
    App.u.$$('.draw').forEach((p) => p.setAttribute('pathLength', '1'));
    const targets = App.u.$$('[data-rough], svg:has(.draw)').filter((n) => !n.closest('.hero'));
    if (App.reduced || !('IntersectionObserver' in window)) {
      targets.forEach((n) => n.classList.add('is-drawn'));
      App.u.$$('.hero [data-rough], .hero svg').forEach((n) => n.classList.add('is-drawn'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-drawn'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.4 });
    targets.forEach((n) => io.observe(n));
  }

  App.sketch = { drawDecoration, decorateAll };

  function init() {
    decorateAll();
    setupBoil();
    setupDrawOn();
    const redo = App.u.debounce(() => decorateAll(), 200);
    window.addEventListener('resize', redo);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => decorateAll());
  }
  App.sketch.init = init;
})();
