/* Scroll-linked everything. Every effect is a pure function of scroll position,
   so scrolling back up rewinds it exactly. */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  const { $, $$, clamp, smooth, range, rng, offsetWithin } = App.u;

  const pinMQ = matchMedia('(min-width: 900px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)');
  const mobileMQ = matchMedia('(max-width: 899px)');

  const state = (App.scrollState = { heroP: 0, leafTurn: 0, pinned: pinMQ.matches });

  let vh = window.innerHeight, sy = window.scrollY;
  let ticking = false;

  // cached layout
  const L = {
    heroTop: 0, heroScroll: 1,
    nameTop: 0, nameH: 1,
    zoneTop: 0,
    rows: [], notes: [], writes: [], parallax: [],
  };

  /* =========================================================
     Section headings: write in from the left, erase out to the right
     ========================================================= */
  function prepareWrites() {
    $$('[data-write]').forEach((n) => {
      if (n.querySelector(':scope > .w-ink')) return;
      const html = n.innerHTML;
      n.innerHTML = `<span class="w-ink">${html}</span><span class="w-ghost" aria-hidden="true">${html}</span>`;
      $$('[data-rough]', n.querySelector('.w-ghost')).forEach((x) => x.removeAttribute('data-rough'));
      $$('[id]', n.querySelector('.w-ghost')).forEach((x) => x.removeAttribute('id'));
    });
  }

  // a clip-path polygon with ragged, eraser-like edges, visible between a% and b%
  function ragged(a, b) {
    const pts = [];
    const n = 7;
    for (let i = 0; i <= n; i++) pts.push(`${(b + (i % 2 ? 1.2 : -1.2)).toFixed(2)}% ${(i / n * 100).toFixed(1)}%`);
    for (let i = n; i >= 0; i--) pts.push(`${(a + (i % 2 ? -1.2 : 1.2)).toFixed(2)}% ${(i / n * 100).toFixed(1)}%`);
    return `polygon(${pts.join(',')})`;
  }

  /* =========================================================
     The hero pencil line: under the name, then down the gutter
     ========================================================= */
  const heroThread = $('#heroThread');
  const spineThread = $('#spineThread');
  let htA, htB, spineP;

  function crPath(pts) {
    // Catmull-Rom through points -> cubic Béziers
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += `C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d;
  }
  function wobbleLine(x, y0, y1, seed, amp = 2.2, stepLen = 130) {
    const r = rng(seed), pts = [];
    const n = Math.max(1, Math.round((y1 - y0) / stepLen));
    for (let i = 1; i <= n; i++) pts.push([x + (i === n ? 0 : (r() - 0.5) * 2 * amp), y0 + (y1 - y0) * (i / n)]);
    return pts;
  }
  function jitter(pts, seed, amp) {
    const r = rng(seed);
    return pts.map(([x, y], i) => (i === 0 ? [x, y] : [x + (r() - 0.5) * amp, y + (r() - 0.5) * amp * 0.6]));
  }

  function buildHero() {
    if (!state.pinned || !heroThread) return;
    const page = $('#pageLeft');
    const name = $('#name');
    const pw = page.offsetWidth, ph = page.offsetHeight;
    const o = offsetWithin(name, page);
    const nw = name.offsetWidth, nh = name.offsetHeight;
    heroThread.setAttribute('viewBox', `0 0 ${pw} ${ph}`);
    const y0 = o.y + nh * 0.93;
    const x0 = o.x + nw * 0.02;
    const pts = [
      [x0, y0], [x0 + nw * 0.25, y0 + 3], [x0 + nw * 0.55, y0 + 1], [x0 + nw * 0.86, y0 + 5],
      [x0 + nw * 0.98, y0 - 6], [x0 + nw * 1.0, y0 - 20], [x0 + nw * 0.93, y0 - 18], [x0 + nw * 0.95, y0 + 4],
      [Math.min(pw - 40, x0 + nw * 1.08), y0 + 40], [pw - 18, y0 + 80], [pw, y0 + 104],
    ];
    const d = crPath(pts);
    htA = heroThread.querySelector('.ht-a'); htB = heroThread.querySelector('.ht-b');
    htA.setAttribute('d', d);
    htB.setAttribute('d', crPath(jitter(pts, 9, 2.4)));
    [htA, htB].forEach((p) => p.setAttribute('pathLength', '1'));
    L.joinY = y0 + 104; // where the line meets the gutter (page coords)

    // gutter line, in stage coordinates
    const stage = $('.stage');
    const sw = stage.offsetWidth, sh = stage.offsetHeight;
    const book = $('#book');
    const bookTop = (sh - book.offsetHeight) / 2;
    spineThread.setAttribute('viewBox', `0 0 ${sw} ${sh}`);
    const cx = sw / 2;
    const sp = [[cx, bookTop + L.joinY], ...wobbleLine(cx, bookTop + L.joinY, sh, 21, 1.6, 90)];
    spineP = spineThread.querySelector('path');
    spineP.setAttribute('d', crPath(sp));
    spineP.setAttribute('pathLength', '1');
  }

  /* =========================================================
     The long line: skills margin -> centre of the timeline
     ========================================================= */
  const zone = $('#threadZone');
  const tsvg = $('#thread');
  const tMain = tsvg && tsvg.querySelector('.thread__main');
  const tGhost = tsvg && tsvg.querySelector('.thread__ghost');
  const tNodes = tsvg && tsvg.querySelector('.thread__nodes');
  const tPencil = tsvg && tsvg.querySelector('.thread__pencil');
  const T = { L: 1, ys: null, xs: null, prefMax: null, step: 6, nodes: [] };

  function buildThread() {
    if (!zone || !tsvg) return;
    const W = zone.clientWidth, H = zone.offsetHeight;
    tsvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const skills = $('#skills'), exp = $('#experience'), tl = $('#timeline');
    const sInner = $('.sheet__inner', skills);
    const sTop = skills.offsetTop, sBot = sTop + skills.offsetHeight;
    const tlO = offsetWithin(tl, zone);
    const tlTop = tlO.y, tlBot = tlTop + tl.offsetHeight;
    const rows = $$('.tl-row', tl).map((r) => tlTop + r.offsetTop);
    const mobile = mobileMQ.matches;
    let pts;
    let lineX;
    if (mobile) {
      lineX = tlO.x + 17;
      pts = [[lineX, sTop], ...wobbleLine(lineX, sTop, tlBot - 30, 5, 1.6, 120)];
    } else {
      const cx = W / 2;
      lineX = cx;
      const innerLeft = offsetWithin(sInner, zone).x;
      const xL = Math.max(18, innerLeft - 30);
      const startY = sTop;
      pts = [
        [cx, startY], [cx + 1, startY + 40], [cx - 30, startY + 90],
        [(cx + xL) / 2, startY + 135], [xL + 36, startY + 175], [xL + 3, startY + 230],
        ...wobbleLine(xL, startY + 230, sBot - 200, 7, 2, 140),
        [xL + 16, sBot - 80], [xL + (cx - xL) * 0.35, sBot + 30], [cx - 60, sBot + 140], [cx - 6, sBot + 230],
        [cx, Math.max(sBot + 300, tlTop - 30)],
        ...wobbleLine(cx, Math.max(sBot + 300, tlTop - 30), tlBot - 60, 13, 1.8, 140),
      ];
    }
    // little flourish at the end
    const e = pts[pts.length - 1];
    pts.push([e[0] + 16, e[1] + 22], [e[0] + 4, e[1] + 40], [e[0] - 14, e[1] + 24], [e[0] + 2, e[1] + 12], [e[0] + 26, e[1] + 56]);

    tMain.setAttribute('d', crPath(pts));
    tGhost.setAttribute('d', crPath(jitter(pts, 3, 2.6)));
    tMain.setAttribute('pathLength', '1');
    tGhost.setAttribute('pathLength', '1');
    tMain.style.strokeDasharray = tGhost.style.strokeDasharray = '1 1';

    // lookup table: arc length -> y (prefix max, so loops don't confuse it)
    const len = tMain.getTotalLength();
    const n = Math.ceil(len / T.step) + 1;
    const xs = new Float32Array(n), ys = new Float32Array(n), pm = new Float32Array(n);
    let m = -1e9;
    for (let i = 0; i < n; i++) {
      const p = tMain.getPointAtLength(Math.min(len, i * T.step));
      xs[i] = p.x; ys[i] = p.y; m = Math.max(m, p.y); pm[i] = m;
    }
    Object.assign(T, { L: len, xs, ys, prefMax: pm, n });

    // timeline nodes
    while (tNodes.firstChild) tNodes.removeChild(tNodes.firstChild);
    T.nodes = rows.map((y, i) => {
      const g = App.u.el('g', { class: 'node' }, tNodes);
      if (window.rough) {
        const rc = rough.svg(tsvg);
        g.appendChild(rc.circle(lineX, y + 4, 15, { stroke: App.INK, strokeWidth: 1.5, roughness: 1.3, fill: i === 0 ? App.RED : App.PAPER, fillStyle: 'solid', seed: 40 + i }));
      }
      return { g, y: y + 4 };
    });
  }

  function updateThread() {
    if (!T.prefMax) return;
    const target = App.reduced ? 1e9 : sy + vh * 0.68 - L.zoneTop;
    const pm = T.prefMax;
    // first index where prefix max >= target
    let lo = 0, hi = T.n - 1;
    if (target <= pm[0]) hi = 0;
    else if (target >= pm[hi]) lo = hi;
    else {
      while (lo < hi) { const mid = (lo + hi) >> 1; if (pm[mid] >= target) hi = mid; else lo = mid + 1; }
    }
    const idx = target <= pm[0] ? 0 : lo;
    const len = Math.min(T.L, idx * T.step);
    const f = len / T.L;
    const off = (1 - f).toFixed(4);
    tMain.style.strokeDashoffset = off;
    tGhost.style.strokeDashoffset = off;
    // the pencil rides the tip of the line
    if (f > 0.002 && f < 0.998) {
      const i2 = Math.max(0, idx - 3);
      const ang = Math.atan2(T.ys[idx] - T.ys[i2], T.xs[idx] - T.xs[i2]) * 180 / Math.PI;
      tPencil.setAttribute('transform', `translate(${T.xs[idx].toFixed(1)},${T.ys[idx].toFixed(1)}) rotate(${(ang - 90 + 22).toFixed(1)})`);
      tPencil.style.opacity = 1;
    } else tPencil.style.opacity = 0;
    T.nodes.forEach((nd) => nd.g.classList.toggle('on', target >= nd.y));
  }

  /* =========================================================
     Skills: pencil rules + handwriting reveal per row
     ========================================================= */
  function buildRows() {
    L.rows = $$('.inv-row').map((row, i) => {
      let svg = row.querySelector('.inv-rule');
      if (!svg) { svg = App.u.el('svg', { class: 'inv-rule', 'aria-hidden': 'true' }); row.appendChild(svg); }
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const w = svg.getBoundingClientRect().width || row.offsetWidth;
      svg.setAttribute('viewBox', `0 0 ${w} 12`);
      if (window.rough) {
        const rc = rough.svg(svg);
        const r = rng(200 + i);
        const line = rc.curve([[0, 6 + r() * 2], [w * 0.3, 5 + r() * 3], [w * 0.7, 6 + r() * 2], [w, 5 + r() * 3]], { stroke: App.INK, strokeWidth: 1.25, roughness: 1, seed: 300 + i });
        App.u.norm(line);
        svg.appendChild(line);
      }
      const paths = $$('path', svg);
      paths.forEach((p) => { p.style.strokeDasharray = '1 1'; });
      return {
        row, paths,
        cat: row.querySelector('.inv-cat'),
        items: row.querySelector('.inv-items'),
        top: row.getBoundingClientRect().top + sy,
        last: -1,
      };
    });
  }
  function updateRows() {
    for (const r of L.rows) {
      const top = r.top - sy;
      const p = App.reduced ? 1 : clamp((vh * 0.96 - top) / (vh * 0.34));
      if (Math.abs(p - r.last) < 0.002) continue;
      r.last = p;
      const off = (1 - smooth(0, 0.85, p)).toFixed(4);
      r.paths.forEach((x) => { x.style.strokeDashoffset = off; });
      const a = smooth(0, 0.6, p), b = smooth(0.25, 1, p);
      r.cat.style.clipPath = a >= 1 ? 'none' : `inset(-10% ${(100 - a * 100).toFixed(1)}% -20% -2%)`;
      r.items.style.clipPath = b >= 1 ? 'none' : `inset(-30% ${(100 - b * 100).toFixed(1)}% -40% -2%)`;
      r.cat.style.opacity = r.items.style.opacity = p > 0 ? 1 : 0;
    }
  }

  /* =========================================================
     Sticky notes: stick on as you arrive, peel off as you leave
     ========================================================= */
  function buildNotes() {
    L.notes = $$('.note').map((n, i) => {
      const r = n.getBoundingClientRect();
      const rot = parseFloat(getComputedStyle(n).getPropertyValue('--rot')) || 0;
      const right = !!n.closest('.tl-col--right');
      return {
        n, paper: n.querySelector('.note__paper'), shadow: n.querySelector('.note__shadow'),
        curl: n.querySelector('.note__curl'),
        bits: $$('.r', n),
        top: r.top + sy, h: r.height, rot, dir: right ? 1 : -1, last: '',
      };
    });
  }
  function updateNotes() {
    const reduced = App.reduced;
    for (const o of L.notes) {
      const top = o.top - sy, bottom = top + o.h;
      if (bottom < -vh * 0.6 || top > vh * 1.4) continue;
      const enter = reduced ? 1 : clamp((vh * 0.97 - top) / (vh * 0.42));
      const exit = reduced ? 0 : clamp((vh * 0.42 - bottom) / (vh * 0.46));
      const key = enter.toFixed(3) + '|' + exit.toFixed(3);
      if (key === o.last) continue;
      o.last = key;

      const e = smooth(0, 1, enter);
      const lift = 1 - e;
      const x = smooth(0, 1, exit);
      const ty = lift * 70 - x * 90;
      const tx = lift * 30 * o.dir + x * 40 * o.dir;
      const rz = o.rot + lift * 7 * o.dir + x * 14 * o.dir;
      const rx = -x * 62;
      const sc = 1 + lift * 0.06 + x * 0.04;
      const op = clamp(e * 1.8) * (1 - smooth(0.55, 1, exit));
      o.paper.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) rotateX(${rx.toFixed(1)}deg) rotate(${rz.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      o.paper.style.opacity = op.toFixed(3);
      o.shadow.style.opacity = (clamp(e * 1.4) * (1 - smooth(0, 0.35, exit)) * 0.9).toFixed(3);
      o.shadow.style.transform = `translate3d(${(tx * 1.3 + lift * 14).toFixed(1)}px,${(ty + lift * 30 + x * 30).toFixed(1)}px,0) rotate(${rz.toFixed(2)}deg) scale(${(1 - x * 0.1).toFixed(3)})`;
      if (o.curl) o.curl.style.transform = `scale(${(1 + x * 3.2).toFixed(3)})`;
      // contents arrive line by line
      const nb = o.bits.length;
      for (let i = 0; i < nb; i++) {
        const t0 = 0.28 + (i / nb) * 0.6;
        const v = reduced ? 1 : clamp((enter - t0) / 0.14);
        o.bits[i].style.opacity = v.toFixed(2);
      }
    }
  }

  /* =========================================================
     [data-write] headings and ruled-page lines
     ========================================================= */
  function buildWrites() {
    L.writes = $$('[data-write]').map((n) => ({
      n, ink: n.querySelector('.w-ink'), ghost: n.querySelector('.w-ghost'), inOnly: n.dataset.write === 'in',
      top: n.getBoundingClientRect().top + sy, h: n.offsetHeight, last: '',
    }));
  }
  function updateWrites() {
    for (const w of L.writes) {
      if (!w.ink) continue;
      const top = w.top - sy, bottom = top + w.h;
      const a = App.reduced ? 100 : clamp((vh * 0.94 - top) / (vh * 0.28)) * 100;
      const er = App.reduced || w.inOnly ? 0 : clamp((vh * 0.16 - bottom) / (vh * 0.2)) * 100;
      const key = a.toFixed(1) + '|' + er.toFixed(1);
      if (key === w.last) continue;
      w.last = key;
      w.ink.style.clipPath = a >= 100 && er <= 0 ? 'none' : ragged(er, a);
      if (w.ghost) w.ghost.style.opacity = er > 0 ? 0.08 : 0;
    }
  }

  /* =========================================================
     Hero: eraser, line, page turn
     ========================================================= */
  const leaf = $('#leaf');
  const pageLeft = $('#pageLeft');
  const cue = $('.scroll-cue');
  let shades = null;

  function ensureShades() {
    if (shades || !leaf) return;
    shades = ['.leaf__front', '.leaf__back'].map((s) => {
      const d = document.createElement('div');
      d.className = 'leaf__shade';
      $(s, leaf).appendChild(d);
      return d;
    });
  }

  function updateHero() {
    if (state.pinned) {
      const p = clamp((sy - L.heroTop) / L.heroScroll);
      state.heroP = p;
      if (App.name) App.name.setErase(smooth(0.02, 0.36, p));
      if (htA) {
        const a = (1 - smooth(0.05, 0.4, p)).toFixed(4);
        htA.style.strokeDashoffset = a; htB.style.strokeDashoffset = a;
        htA.style.strokeDasharray = htB.style.strokeDasharray = '1 1';
      }
      if (spineP) {
        spineP.style.strokeDasharray = '1 1';
        spineP.style.strokeDashoffset = (1 - smooth(0.38, 0.62, p)).toFixed(4);
      }
      const t = smooth(0.4, 0.93, p);
      state.leafTurn = t;
      ensureShades();
      if (t <= 0) { leaf.style.transform = ''; pageLeft.style.visibility = ''; }
      else if (t >= 1) { leaf.style.transform = 'rotateY(-180deg)'; pageLeft.style.visibility = 'hidden'; }
      else { leaf.style.transform = `translateZ(1px) rotateY(${(-180 * t).toFixed(2)}deg)`; pageLeft.style.visibility = ''; }
      shades[0].style.opacity = t < 0.5 ? (t * 2 * 0.95).toFixed(3) : 0;
      shades[1].style.opacity = t > 0.5 ? ((1 - t) * 2 * 0.95).toFixed(3) : 0;
      if (cue) cue.style.opacity = p > 0.015 ? 0 : '';
    } else {
      state.leafTurn = 0;
      if (leaf) leaf.style.transform = '';
      if (pageLeft) pageLeft.style.visibility = '';
      if (App.name && !App.reduced) {
        const bottom = L.nameTop + L.nameH - sy;
        App.name.setErase(clamp((vh * 0.3 - bottom) / (vh * 0.3)));
      }
    }
  }

  /* =========================================================
     Gentle parallax on doodles
     ========================================================= */
  function buildParallax() {
    L.parallax = App.reduced ? [] : $$('[data-parallax]').map((n) => ({ n, k: parseFloat(n.dataset.parallax) || 0 }));
  }
  function updateParallax() {
    for (const p of L.parallax) p.n.style.transform = `translate3d(0,${(sy * p.k).toFixed(1)}px,0)`;
  }

  /* ========================================================= */
  function measure() {
    vh = window.innerHeight;
    sy = window.scrollY;
    state.pinned = pinMQ.matches;
    const hero = $('.hero');
    L.heroTop = hero.getBoundingClientRect().top + sy;
    L.heroScroll = Math.max(1, hero.offsetHeight - vh);
    const name = $('#name');
    L.nameTop = name.getBoundingClientRect().top + sy;
    L.nameH = name.offsetHeight;
    L.zoneTop = zone ? zone.getBoundingClientRect().top + sy : 0;
    // notes are measured without their transforms
    L.notes.forEach((o) => { o.paper.style.transform = ''; });
    buildHero();
    buildThread();
    buildRows();
    buildNotes();
    buildWrites();
    buildParallax();
  }

  function update() {
    ticking = false;
    sy = window.scrollY;
    updateHero();
    updateThread();
    updateRows();
    updateNotes();
    updateWrites();
    updateParallax();
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

  function remeasure() { measure(); update(); }

  App.scroll = {
    prepare: prepareWrites,
    init() {
      measure();
      update();
      window.addEventListener('scroll', request, { passive: true });
      window.addEventListener('resize', App.u.debounce(remeasure, 160));
      pinMQ.addEventListener && pinMQ.addEventListener('change', remeasure);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
      // page height can change late (fonts, images): keep the cache honest
      if ('ResizeObserver' in window) {
        let lastH = document.body.scrollHeight;
        new ResizeObserver(App.u.debounce(() => {
          const h = document.body.scrollHeight;
          if (Math.abs(h - lastH) > 4) { lastH = h; remeasure(); }
        }, 200)).observe(document.body);
      }
    },
    remeasure,
    update: request,
  };
})();
