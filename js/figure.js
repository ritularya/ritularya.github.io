/* fig. 02: conformance testing, roughly.
   A tester and a device under test trade packets over the wire; a magnifying
   glass in the middle checks each one against the spec. Most pass (a tick),
   now and then one misbehaves (a red cross). Drawn with rough.js in the same
   pencil hand as the cassette deck. */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  const { $, el, clamp } = App.u;

  const INK = '#1f1f1f', RED = '#d8261c', PAPER = '#fffefa', PENCIL = '#6e6e6e';
  const LENS = { x: 320, y: 206, r: 58 };
  const LANES = [
    { d: 'M176 182Q320 170 462 182', dir: 1 },   // tester asks
    { d: 'M462 232Q320 244 176 232', dir: -1 },  // device answers
  ];
  const PER_LANE = 3;
  const PERIOD = 4.6; // seconds for a packet to cross

  let svg, packets = [], lanePaths = [], raf = 0, visible = false, t0 = 0;

  function rc() { return window.rough ? rough.svg(svg) : null; }
  function add(parent, node) { if (node) parent.appendChild(node); return node; }
  const base = (seed, o) => Object.assign({ stroke: INK, strokeWidth: 1.4, roughness: 1.1, bowing: 0.8, seed }, o || {});

  function drawBack(r) {
    const g = $('#f2Back', svg);
    // the tester: a monitor with a trace on screen
    add(g, r.rectangle(40, 150, 128, 92, base(1, { fill: PAPER, fillStyle: 'solid', strokeWidth: 1.7 })));
    add(g, r.rectangle(50, 160, 108, 66, base(2, { strokeWidth: 1 })));
    add(g, r.curve([[58, 206], [70, 206], [76, 180], [84, 214], [92, 192], [100, 206], [112, 200], [122, 206], [150, 206]], base(3, { stroke: RED, strokeWidth: 1.3, roughness: 0.6 })));
    add(g, r.line(104, 242, 104, 258, base(4, { strokeWidth: 1.6 })));
    add(g, r.rectangle(78, 258, 52, 8, base(5, { fill: INK, fillStyle: 'hachure', hachureGap: 2.6, fillWeight: 0.6 })));
    add(g, r.line(56, 234, 70, 234, base(6, { strokeWidth: 0.8, stroke: PENCIL })));

    // the device under test: a small server box with slots and lights
    add(g, r.rectangle(478, 140, 124, 130, base(7, { fill: PAPER, fillStyle: 'solid', strokeWidth: 1.7 })));
    [170, 200, 230].forEach((y, i) => add(g, r.line(490, y, 590, y, base(8 + i, { strokeWidth: 0.9 }))));
    [[494, 154], [508, 154], [522, 154]].forEach(([x, y], i) => add(g, r.circle(x, y, 7, base(12 + i, { strokeWidth: 0.9, fill: i === 2 ? RED : 'none', fillStyle: 'solid' }))));
    [[560, 182], [560, 212], [560, 242]].forEach(([x, y], i) => add(g, r.rectangle(x, y, 22, 10, base(16 + i, { strokeWidth: 0.9 }))));
    add(g, r.rectangle(596, 146, 4, 120, base(20, { stroke: 'none', fill: INK, fillStyle: 'hachure', hachureGap: 2.4, fillWeight: 0.5 })));

    // the wire, both ways, with arrowheads
    LANES.forEach((ln, i) => {
      add(g, r.path(ln.d, base(30 + i, { strokeWidth: 1.5, roughness: 0.9 })));
      const p = el('path', { d: ln.d, fill: 'none', stroke: 'none' }, g);
      lanePaths.push(p);
    });
    add(g, r.linearPath([[452, 174], [464, 182], [452, 190]], base(34, { strokeWidth: 1.5 })));
    add(g, r.linearPath([[186, 224], [174, 232], [186, 240]], base(35, { strokeWidth: 1.5 })));

    // arrow from the note to the lens
    add(g, r.curve([[300, 74], [286, 96], [292, 122], [300, 140]], base(36, { stroke: RED, strokeWidth: 1.3 })));
    add(g, r.linearPath([[292, 132], [300, 142], [306, 131]], base(37, { stroke: RED, strokeWidth: 1.3 })));
  }

  function drawLens(r) {
    const g = $('#f2Lens', svg);
    el('circle', { cx: LENS.x, cy: LENS.y, r: LENS.r - 2, fill: 'rgba(220,228,236,.28)' }, g);
    add(g, r.line(361, 247, 402, 292, base(40, { strokeWidth: 7, roughness: 0.5 })));
    add(g, r.line(364, 250, 398, 288, base(41, { strokeWidth: 3, stroke: PAPER, roughness: 0.4 })));
    add(g, r.circle(LENS.x, LENS.y, LENS.r * 2, base(42, { strokeWidth: 2.2 })));
    add(g, r.circle(LENS.x, LENS.y, LENS.r * 2 - 12, base(43, { strokeWidth: 0.8, stroke: PENCIL })));
    add(g, r.arc(LENS.x, LENS.y, LENS.r * 1.6, LENS.r * 1.6, Math.PI * 1.08, Math.PI * 1.42, false, base(44, { strokeWidth: 1.4, stroke: '#9a9a9a' })));
  }

  function makePacket(r, i) {
    const g = el('g', { class: 'f2-pkt' }, $('#f2Packets', svg));
    const body = el('g', { class: 'f2-pkt__body' }, g);
    add(body, r.rectangle(-14, -9.5, 28, 19, base(60 + i, { fill: PAPER, fillStyle: 'solid', strokeWidth: 1.3, roughness: 0.8 })));
    add(body, r.linearPath([[-14, -9.5], [0, 2], [14, -9.5]], base(70 + i, { strokeWidth: 1, roughness: 0.6 })));
    const tint = el('rect', { x: -13, y: -8.5, width: 26, height: 17, fill: RED, opacity: 0 }, body);
    const ok = el('g', { class: 'f2-mark f2-mark--ok' }, g);
    add(ok, r.linearPath([[-6, -20], [-1.5, -15], [7, -25]], base(80 + i, { strokeWidth: 1.8, roughness: 0.5 })));
    const bad = el('g', { class: 'f2-mark f2-mark--bad' }, g);
    add(bad, r.line(-5, -26, 5, -15, base(90 + i, { strokeWidth: 2, stroke: RED, roughness: 0.5 })));
    add(bad, r.line(5, -26, -5, -15, base(95 + i, { strokeWidth: 2, stroke: RED, roughness: 0.5 })));
    ok.style.opacity = 0; bad.style.opacity = 0;
    return { g, body, tint, ok, bad };
  }

  /* place every packet for time t (seconds) */
  function frame(t) {
    let k = 0;
    LANES.forEach((ln, li) => {
      const path = lanePaths[li];
      const L = path.getTotalLength();
      for (let j = 0; j < PER_LANE; j++, k++) {
        const pk = packets[k];
        const raw = t / PERIOD + j / PER_LANE + li * 0.17;
        const cycle = Math.floor(raw);
        const u = raw - cycle;
        const pt = path.getPointAtLength(u * L);
        const dist = Math.hypot(pt.x - LENS.x, pt.y - LENS.y);
        const mag = 1 + 0.4 * clamp(1 - (dist - 22) / 26);
        const fade = clamp(u / 0.06) * clamp((1 - u) / 0.06);
        pk.g.setAttribute('transform', `translate(${pt.x.toFixed(1)},${pt.y.toFixed(1)})`);
        pk.body.setAttribute('transform', `scale(${mag.toFixed(3)}) rotate(${(Math.sin(raw * 6.3) * 4).toFixed(1)})`);
        pk.g.style.opacity = fade.toFixed(3);
        // inspected once it has passed the middle of the lens
        const past = ln.dir > 0 ? pt.x > LENS.x + 6 : pt.x < LENS.x - 6;
        const isBad = li === 1 && (cycle * PER_LANE + j) % 4 === 1;
        pk.ok.style.opacity = past && !isBad ? 1 : 0;
        pk.bad.style.opacity = past && isBad ? 1 : 0;
        pk.tint.setAttribute('opacity', past && isBad ? 0.16 : 0);
      }
    });
  }

  function loop(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    frame((now - t0) / 1000);
    raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf && visible && !App.reduced) raf = requestAnimationFrame(loop); }

  function init() {
    svg = $('#fig2Svg');
    if (!svg) return;
    const r = rc();
    if (!r) return;
    drawBack(r);
    for (let i = 0; i < LANES.length * PER_LANE; i++) packets.push(makePacket(r, i));
    drawLens(r);
    t0 = performance.now() - 1200;
    // a still frame first: one packet in the lens, one caught
    frame(PERIOD * 0.62);
    if (App.reduced) return;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => {
        visible = es.some((e) => e.isIntersecting);
        kick();
      }, { rootMargin: '80px' }).observe(svg);
    } else { visible = true; kick(); }
    document.addEventListener('visibilitychange', kick);
  }

  App.figure = { init };
})();
