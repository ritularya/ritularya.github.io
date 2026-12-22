/* Opening: the closed sketchbook opens, the name is written in pencil.
   Also boots every other module. */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  const { $, $$, el } = App.u;

  /* ---------------------------------------------------------
     The handwritten name (outlines of La Belle Aurore)
     - a write-on mask reveals it stroke by stroke, once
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

    // faint smudge of graphite under the ink
    const ghost = el('path', { d: data.full, class: 'ghost' }, svg);
    ghost.style.opacity = '0';
    const inner = el('g', { mask: 'url(#nmWrite)' }, svg);
    el('path', { d: data.full, class: 'ink', filter: 'url(#graphite)' }, inner);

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

    App.nav && App.nav.init();
    App.figure && App.figure.init();
    songCredit();
    wireSweep();

    // clicking the name sometimes brings out the cat
    const name = $('#name');
    if (name) name.addEventListener('click', () => App.cat && App.cat.peek('name'));
  }

  /* "Now playing: title / artist", from js/config.js */
  function songCredit() {
    const song = (window.SITE_CONFIG && window.SITE_CONFIG.song) || {};
    if (!song.title) return;
    $$('[data-song-credit]').forEach((n) => {
      n.textContent = '';
      const k = document.createElement('span');
      k.className = 'song-credit__k';
      k.textContent = 'Now playing:';
      n.append(k, ' ' + song.title + (song.artist ? ' \u2014 ' + song.artist : ''));
      n.hidden = false;
    });
  }

  /* bottom-left broom: shows up once notes have piled up */
  function wireSweep() {
    const btn = $('#sweep');
    if (!btn || !App.notes) return;
    let busy = false;
    App.notes.onPile = (n) => {
      if (n > 0) btn.hidden = false;
      btn.classList.toggle('is-visible', n > 0 || busy);
    };
    btn.addEventListener('click', () => {
      if (busy) return;
      busy = true;
      btn.classList.add('is-sweeping');
      App.notes.sweep().then(() => {
        busy = false;
        btn.classList.remove('is-sweeping', 'is-visible');
        btn.blur();
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
