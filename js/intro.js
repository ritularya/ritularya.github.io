/* Opening: the closed sketchbook opens, the name is written in pencil.
   Also boots every other module. */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  const { $, $$, el, rng } = App.u;

  /* ---------------------------------------------------------
     The handwritten name (outlines of La Belle Aurore)
     - a write-on mask reveals it stroke by stroke
     - an erase mask is driven by scroll (an invisible eraser)
     --------------------------------------------------------- */
  function buildName() {
    const svg = $('#nameSvg');
    const data = window.NAME_PATHS;
    if (!svg || !data) return null;
    const [vx, vy, vw, vh] = data.viewBox;
    svg.setAttribute('viewBox', data.viewBox.join(' '));

    const defs = el('defs', {}, svg);
    // graphite grain: knocks tiny speckles out of the ink
    const fG = el('filter', { id: 'graphite', x: '-5%', y: '-5%', width: '110%', height: '110%' }, defs);
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.85', numOctaves: '2', seed: '4', result: 'n' }, fG);
    el('feColorMatrix', { in: 'n', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.62', result: 'm' }, fG);
    el('feComposite', { in: 'SourceGraphic', in2: 'm', operator: 'in' }, fG);
    const fS = el('filter', { id: 'smudge', x: '-10%', y: '-10%', width: '120%', height: '120%' }, defs);
    el('feGaussianBlur', { stdDeviation: '2.2' }, fS);

    const mw = el('mask', { id: 'nmWrite', maskUnits: 'userSpaceOnUse', x: vx, y: vy, width: vw, height: vh }, defs);
    el('rect', { x: vx, y: vy, width: vw, height: vh, fill: '#000' }, mw);
    const strokes = el('g', { fill: 'none', stroke: '#fff', 'stroke-width': '17', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, mw);
    const contourEls = data.contours.map((d) => el('path', { d }, strokes));

    const me = el('mask', { id: 'nmErase', maskUnits: 'userSpaceOnUse', x: vx - 40, y: vy - 40, width: vw + 80, height: vh + 80 }, defs);
    el('rect', { x: vx - 40, y: vy - 40, width: vw + 80, height: vh + 80, fill: '#fff' }, me);
    // eraser path: scrubbing zig-zags across the name, left to right
    const r = rng(17);
    let d = `M${vx - 30} ${vy - vh * 0.04}`;
    const zigs = 17;
    for (let i = 1; i <= zigs; i++) {
      const x = vx - 30 + (vw + 60) * (i / zigs);
      const y = i % 2 ? vy + vh * (0.97 + r() * 0.08) : vy - vh * (0.02 + r() * 0.06);
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    const eraser = el('path', { d, fill: 'none', stroke: '#000', 'stroke-width': '118', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', pathLength: '1', 'stroke-dasharray': '1 1', 'stroke-dashoffset': '1' }, me);

    // faint ghost of the graphite left behind once erased
    const ghost = el('path', { d: data.full, class: 'ghost' }, svg);
    ghost.style.opacity = '0';
    const outer = el('g', { mask: 'url(#nmErase)' }, svg);
    const inner = el('g', { mask: 'url(#nmWrite)' }, outer);
    el('path', { d: data.full, class: 'ink', filter: 'url(#graphite)' }, inner);

    // eraser crumbs that appear behind the eraser and drift down
    const crumbs = el('g', { class: 'crumbs' }, svg);
    const crumbList = [];
    for (let i = 0; i < 22; i++) {
      const t = 0.05 + (i / 22) * 0.9;
      const c = el('ellipse', {
        cx: (vx + vw * t + (r() - 0.5) * 50).toFixed(1),
        cy: (vy + vh * (0.55 + r() * 0.45)).toFixed(1),
        rx: (2 + r() * 4).toFixed(1), ry: (1.5 + r() * 2.5).toFixed(1),
        fill: i % 5 === 0 ? '#e9b7b2' : '#8a8780',
      }, crumbs);
      c.style.opacity = 0;
      crumbList.push({ c, t, fall: 30 + r() * 60 });
    }

    let lastE = -1;
    return {
      svg, contourEls, inner, ghost,
      write(instant) {
        if (instant || App.reduced) {
          inner.removeAttribute('mask');
          ghost.style.opacity = '';
          return Promise.resolve();
        }
        const lens = contourEls.map((p) => p.getTotalLength());
        const total = lens.reduce((a, b) => a + b, 0);
        const T = 2300; // ms for the whole name
        let acc = 0;
        contourEls.forEach((p, i) => {
          const L = lens[i];
          // a contour runs around a stroke and back; the mask covers it in ~55% of its length
          const dur = Math.max(90, (L / total) * T * 1.35);
          p.style.strokeDasharray = `${L} ${L}`;
          p.style.strokeDashoffset = L;
          p.getBoundingClientRect();
          p.style.transition = `stroke-dashoffset ${dur}ms cubic-bezier(.4,.1,.6,1) ${acc}ms`;
          acc += (L / total) * T * 0.9;
          requestAnimationFrame(() => { p.style.strokeDashoffset = 0; });
        });
        return new Promise((res) => setTimeout(() => {
          inner.removeAttribute('mask');
          ghost.style.opacity = '';
          res();
        }, acc + 900));
      },
      setErase(e) {
        if (Math.abs(e - lastE) < 0.001) return;
        lastE = e;
        eraser.setAttribute('stroke-dashoffset', (1 - e).toFixed(4));
        for (const k of crumbList) {
          const v = e - k.t;
          if (v <= 0 || e >= 0.999) { k.c.style.opacity = 0; continue; }
          k.c.style.opacity = Math.max(0, 0.75 - v * 1.6).toFixed(2);
          k.c.style.transform = `translateY(${(v * k.fall).toFixed(1)}px)`;
        }
      },
    };
  }

  /* ---------------------------------------------------------
     Opening the book
     --------------------------------------------------------- */
  function reveal(nameCtl, instant) {
    const left = $('#pageLeft');
    left.classList.add('is-revealed');
    const draws = $$('.hero [data-rough], .hero svg:has(.draw)');
    if (instant) draws.forEach((n) => n.classList.add('is-drawn'));
    else draws.forEach((n, i) => setTimeout(() => n.classList.add('is-drawn'), 900 + i * 160));
    if (nameCtl) nameCtl.write(instant);
  }

  function runIntro(nameCtl) {
    const book = $('#book');
    const cover = $('#cover');
    const body = document.body;
    const pinned = App.scrollState && App.scrollState.pinned;
    let opened = false;

    const finish = () => {
      book.classList.add('is-settled');
      body.classList.remove('is-intro');
      App.scroll && App.scroll.remeasure();
    };

    const skip = !!(App.reduced || location.hash.length > 1 || window.scrollY > 40);
    if (skip) {
      book.classList.remove('is-closed');
      book.classList.add('is-open');
      finish();
      reveal(nameCtl, App.reduced);
      if (location.hash.length > 1) {
        const t = document.getElementById(location.hash.slice(1));
        if (t) requestAnimationFrame(() => t.scrollIntoView());
      }
      return;
    }

    const open = () => {
      if (opened) return;
      opened = true;
      book.classList.remove('is-closed');
      book.classList.add('is-open');
      const dur = pinned ? 1500 : 1150;
      setTimeout(() => {
        finish();
        reveal(nameCtl, false);
      }, dur);
    };
    cover.addEventListener('click', open);
    window.addEventListener('keydown', (e) => { if (!opened && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) open(); });
    window.addEventListener('wheel', open, { passive: true, once: true });
    window.addEventListener('touchstart', open, { passive: true, once: true });
    setTimeout(open, 1500);
  }

  /* ---------------------------------------------------------
     Boot
     --------------------------------------------------------- */
  function boot() {
    if ('scrollRestoration' in history) history.scrollRestoration = location.hash ? 'auto' : 'manual';
    if (!location.hash) window.scrollTo(0, 0);
    const nameCtl = buildName();
    App.name = nameCtl;
    App.scroll.prepare();
    App.sketch.init();
    App.player.init();
    App.scroll.init();
    runIntro(nameCtl);

    const sweep = $('#sweep');
    if (sweep && App.notes) {
      App.notes.onPile = (n) => sweep.classList.toggle('is-visible', n > 12);
      sweep.addEventListener('click', () => App.notes.sweep());
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
