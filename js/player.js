/* The pencil-sketched cassette deck: drawing + interaction */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  const { $, $$, el } = App.u;

  const INK = App.INK, RED = App.RED, PAPER = App.PAPER;
  let player, svg, rc;
  let inserted = false, playing = false, busy = false;
  let vuRaf = 0, vuAngle = -38;
  let speakerFlip = false;

  const add = (g, n) => { g.appendChild(n); return n; };
  const base = (seed, o = {}) => Object.assign({ stroke: INK, strokeWidth: 1.5, roughness: 1.15, bowing: 1, seed }, o);

  function draw() {
    svg = $('#playerSvg');
    if (!svg || !window.rough) return;
    rc = rough.svg(svg);
    const g = (id) => { const n = $('#' + id, svg); while (n.firstChild) n.removeChild(n.firstChild); return n; };

    /* antenna */
    const ant = g('pAntenna');
    add(ant, rc.line(588, 200, 616, 34, base(3, { strokeWidth: 2.2 })));
    add(ant, rc.line(590, 200, 618, 36, base(4, { strokeWidth: 0.7 })));
    add(ant, rc.circle(617, 32, 9, base(5, { fill: INK, fillStyle: 'solid' })));

    /* body */
    const body = g('pBody');
    add(body, rc.rectangle(30, 200, 580, 280, base(7, { fill: PAPER, fillStyle: 'solid', strokeWidth: 1.9 })));
    add(body, rc.rectangle(33, 203, 575, 275, base(8, { roughness: 1.8, strokeWidth: 0.6, stroke: '#555' })));
    add(body, rc.line(34, 268, 606, 268, base(9)));
    add(body, rc.line(34, 272, 606, 271, base(10, { strokeWidth: 0.5, stroke: '#666' })));
    // shading along the bottom edge (cross-hatch)
    add(body, rc.rectangle(34, 462, 572, 15, base(11, { stroke: 'none', fill: INK, fillStyle: 'hachure', hachureGap: 4.2, fillWeight: 0.5, hachureAngle: -50 })));
    // feet
    add(body, rc.rectangle(74, 480, 64, 12, base(12, { fill: INK, fillStyle: 'hachure', hachureGap: 2.6, fillWeight: 0.8 })));
    add(body, rc.rectangle(502, 480, 64, 12, base(13, { fill: INK, fillStyle: 'hachure', hachureGap: 2.6, fillWeight: 0.8 })));
    // handle stubs + carry handle arcs
    add(body, rc.rectangle(52, 186, 22, 16, base(14, { fill: PAPER, fillStyle: 'solid' })));
    add(body, rc.rectangle(156, 186, 22, 16, base(15, { fill: PAPER, fillStyle: 'solid' })));
    add(body, rc.path('M58 188 C60 150, 170 150, 172 188', base(16, { strokeWidth: 2 })));
    add(body, rc.path('M66 188 C68 160, 162 160, 164 188', base(17, { strokeWidth: 1 })));
    // knobs
    [[78, 234, 34], [126, 234, 24], [166, 234, 24]].forEach(([x, y, d], i) => {
      add(body, rc.circle(x, y, d, base(20 + i, { fill: '#fff', fillStyle: 'solid' })));
      add(body, rc.circle(x, y, d * 0.55, base(30 + i, { strokeWidth: 0.8 })));
      add(body, rc.line(x, y, x + d * 0.3, y - d * 0.32, base(40 + i, { strokeWidth: 1.4 })));
    });
    const lbl = (x, y, t) => { const n = el('text', { x, y, class: 'knob-label', 'text-anchor': 'middle' }, body); n.textContent = t; };
    lbl(78, 263, 'volume'); lbl(126, 263, 'tone'); lbl(166, 263, 'bass');
    // brand plate
    add(body, rc.rectangle(212, 214, 216, 40, base(50, { fill: '#fff', fillStyle: 'solid', strokeWidth: 1.2 })));
    // VU meter
    add(body, rc.rectangle(452, 210, 124, 50, base(51, { fill: '#fff', fillStyle: 'solid', strokeWidth: 1.3 })));
    add(body, rc.arc(512, 256, 82, 66, Math.PI * 1.15, Math.PI * 1.85, false, base(52, { strokeWidth: 1 })));
    add(body, rc.arc(512, 256, 82, 66, Math.PI * 1.67, Math.PI * 1.85, false, base(53, { stroke: RED, strokeWidth: 2.6 })));
    for (let k = 0; k <= 6; k++) {
      const a = Math.PI * (1.18 + k * 0.105);
      add(body, rc.line(512 + Math.cos(a) * 34, 256 + Math.sin(a) * 27, 512 + Math.cos(a) * 40, 256 + Math.sin(a) * 32, base(60 + k, { strokeWidth: 0.9, roughness: 0.6 })));
    }
    const vu = el('text', { x: 466, y: 252, class: 'knob-label' }, body); vu.textContent = 'VU';
    // screws
    [[44, 214], [596, 214], [44, 466], [596, 466]].forEach(([x, y], i) => add(body, rc.circle(x, y, 7, base(70 + i, { strokeWidth: 0.9 }))));

    /* speakers */
    [['spkL', 118], ['spkR', 522]].forEach(([id, cx], i) => {
      const s = g(id);
      add(s, rc.circle(cx, 372, 150, base(80 + i, { fill: '#fff', fillStyle: 'solid', strokeWidth: 1.7 })));
      add(s, rc.circle(cx, 372, 136, base(82 + i, { fill: INK, fillStyle: 'cross-hatch', hachureGap: 6.5, fillWeight: 0.45, strokeWidth: 1.1 })));
      add(s, rc.circle(cx, 372, 96, base(84 + i, { strokeWidth: 1, fill: PAPER, fillStyle: 'solid' })));
      add(s, rc.circle(cx, 372, 96, base(86 + i, { stroke: 'none', fill: INK, fillStyle: 'hachure', hachureGap: 5, fillWeight: 0.4, hachureAngle: 30 })));
      add(s, rc.circle(cx, 372, 38, base(88 + i, { fill: '#fff', fillStyle: 'solid', strokeWidth: 1.4 })));
      add(s, rc.circle(cx, 372, 38, base(90 + i, { stroke: 'none', fill: INK, fillStyle: 'hachure', hachureGap: 3.2, fillWeight: 0.6 })));
      add(s, rc.arc(cx, 372, 30, 30, Math.PI * 1.1, Math.PI * 1.5, false, base(92 + i, { stroke: '#fff', strokeWidth: 2 })));
    });

    /* cassette (local coordinates, 200 x 128) */
    const cb = g('cBody');
    add(cb, rc.rectangle(0, 0, 200, 128, base(100, { fill: '#fffefa', fillStyle: 'solid', strokeWidth: 1.7 })));
    add(cb, rc.rectangle(12, 9, 176, 72, base(101, { fill: '#fff', fillStyle: 'solid', strokeWidth: 1 })));
    add(cb, rc.rectangle(12, 9, 176, 11, base(102, { stroke: 'none', fill: RED, fillStyle: 'solid' })));
    add(cb, rc.rectangle(48, 42, 104, 30, base(103, { fill: '#efebe2', fillStyle: 'solid', strokeWidth: 1.1 })));
    add(cb, rc.line(60, 70, 140, 70, base(104, { stroke: '#5a4a3a', strokeWidth: 2.2, roughness: 0.4 })));
    add(cb, rc.polygon([[40, 128], [54, 98], [146, 98], [160, 128]], base(105, { fill: '#fff', fillStyle: 'solid', strokeWidth: 1.2 })));
    add(cb, rc.circle(72, 113, 9, base(106, { strokeWidth: 1 })));
    add(cb, rc.circle(128, 113, 9, base(107, { strokeWidth: 1 })));
    add(cb, rc.rectangle(94, 108, 12, 10, base(108, { strokeWidth: 0.9 })));
    [[8, 8], [192, 8], [8, 120], [192, 120], [100, 92]].forEach(([x, y], i) => add(cb, rc.circle(x, y, 6, base(110 + i, { strokeWidth: 0.8 }))));
    add(cb, rc.rectangle(166, 26, 14, 14, base(116, { strokeWidth: 0.9 })));
    const a = el('text', { x: 173, y: 37.5, class: 'tape-side', 'text-anchor': 'middle' }, cb); a.textContent = 'A';
    // hatch shading on the right edge of the shell
    add(cb, rc.rectangle(188, 84, 9, 40, base(117, { stroke: 'none', fill: INK, fillStyle: 'hachure', hachureGap: 2.8, fillWeight: 0.5 })));

    [['reelL', 75], ['reelR', 125]].forEach(([id, cx], i) => {
      const r = g(id);
      add(r, rc.circle(cx, 57, 22, base(120 + i, { fill: '#fff', fillStyle: 'solid', strokeWidth: 1.3 })));
      add(r, rc.circle(cx, 57, 9, base(122 + i, { strokeWidth: 1 })));
      for (let k = 0; k < 6; k++) {
        const an = (k / 6) * Math.PI * 2;
        add(r, rc.line(cx + Math.cos(an) * 4.5, 57 + Math.sin(an) * 4.5, cx + Math.cos(an) * 8.6, 57 + Math.sin(an) * 8.6, base(124 + k + i * 6, { strokeWidth: 1.2, roughness: 0.4 })));
      }
    });

    /* things drawn over the cassette: slot lip, window frame, glare */
    const fr = g('pFront');
    add(fr, rc.rectangle(198, 194, 244, 10, base(140, { fill: INK, fillStyle: 'solid', strokeWidth: 1.3 })));
    add(fr, rc.line(196, 192, 444, 192, base(141, { strokeWidth: 0.8 })));
    add(fr, rc.rectangle(214, 284, 212, 132, base(142, { strokeWidth: 2 })));
    add(fr, rc.rectangle(209, 279, 222, 142, base(143, { strokeWidth: 0.8 })));
    add(fr, rc.line(232, 300, 262, 292, base(144, { strokeWidth: 0.9, stroke: '#8a8a8a' })));
    add(fr, rc.line(236, 308, 280, 296, base(145, { strokeWidth: 0.7, stroke: '#9a9a9a' })));

    /* keys */
    const keys = g('pKeys');
    const sym = [
      (x) => [rc.polygon([[x + 24, 436], [x + 13, 444], [x + 24, 452]], base(150, { fill: INK, fillStyle: 'solid', strokeWidth: 0.8 })), rc.polygon([[x + 36, 436], [x + 25, 444], [x + 36, 452]], base(151, { fill: INK, fillStyle: 'solid', strokeWidth: 0.8 }))],
      (x) => [rc.polygon([[x + 19, 435], [x + 33, 444], [x + 19, 453]], base(152, { fill: RED, fillStyle: 'solid', strokeWidth: 1 }))],
      (x) => [rc.rectangle(x + 17, 436, 5, 16, base(153, { fill: INK, fillStyle: 'solid', strokeWidth: 0.8 })), rc.rectangle(x + 28, 436, 5, 16, base(154, { fill: INK, fillStyle: 'solid', strokeWidth: 0.8 }))],
      (x) => [rc.polygon([[x + 15, 446], [x + 25, 435], [x + 35, 446]], base(155, { fill: INK, fillStyle: 'solid', strokeWidth: 0.8 })), rc.rectangle(x + 15, 449, 20, 4, base(156, { fill: INK, fillStyle: 'solid', strokeWidth: 0.8 }))],
    ];
    ['rewind', 'play', 'pause', 'eject'].forEach((name, i) => {
      const x = 214 + i * 54;
      const kg = el('g', { class: 'key-cap', 'data-key': name }, keys);
      add(kg, rc.rectangle(x, 426, 50, 36, base(160 + i, { fill: '#fff', fillStyle: 'solid', strokeWidth: 1.3 })));
      add(kg, rc.line(x + 3, 459, x + 47, 459, base(170 + i, { strokeWidth: 0.6, stroke: '#777' })));
      sym[i](x).forEach((n) => add(kg, n));
    });
  }

  /* ---------- state ---------- */
  function setStatus(text) {
    const live = $('#liveStatus');
    if (live) live.textContent = text;
  }
  function hint(text) {
    const h = $('#deckHint');
    if (h) h.textContent = text;
  }

  function syncUI() {
    document.body.classList.toggle('is-playing', playing);
    player.classList.toggle('is-inserted', inserted);
    const top = $('#musicToggle');
    top.setAttribute('aria-pressed', String(playing));
    $('.topbar__label', top).textContent = playing ? 'Silence the music' : 'Play the music';
    const pp = $('#playPause');
    pp.setAttribute('aria-pressed', String(playing));
    $('.playpause__text', pp).textContent = playing ? 'pause' : 'play';
    $$('.key-cap', svg).forEach((k) => k.classList.toggle('is-down', playing && k.dataset.key === 'play'));
    $('#cassetteBtn').setAttribute('aria-hidden', String(inserted));
    $('#cassetteBtn').tabIndex = inserted ? -1 : 0;
    hint(!inserted ? 'push the tape in.' : playing ? 'side A, playing.' : 'now press play.');
  }

  function pressKey(name) {
    const k = svg && $(`.key-cap[data-key="${name}"]`, svg);
    if (!k) return;
    k.classList.add('is-down');
    setTimeout(() => syncUI(), 160);
  }

  function insert() {
    return new Promise((resolve) => {
      if (inserted) return resolve();
      inserted = true;
      player.classList.add('is-inserted');
      const dur = App.reduced ? 0 : 560;
      setTimeout(() => {
        App.audio.click(1);
        if (!App.reduced) {
          player.classList.remove('is-clunk');
          void player.offsetWidth;
          player.classList.add('is-clunk');
          setTimeout(() => player.classList.remove('is-clunk'), 1150);
        }
        syncUI();
        setStatus('Cassette inserted. Press play.');
        resolve();
      }, dur);
    });
  }

  async function play() {
    if (busy) return;
    busy = true;
    try {
      if (!inserted) await insert();
      pressKey('play');
      App.audio.click(0.5);
      const ok = await App.audio.play();
      playing = !!ok;
      if (playing) {
        App.notes && App.notes.start();
        startVU();
        setStatus('Music playing.');
      }
      syncUI();
    } finally { busy = false; }
  }

  function pause() {
    if (!playing) return;
    pressKey('pause');
    App.audio.click(0.45);
    App.audio.pause();
    playing = false;
    App.notes && App.notes.stop();
    syncUI();
    setStatus('Music paused.');
  }

  function toggle() { return playing ? pause() : play(); }

  function rewind() {
    pressKey('rewind');
    App.audio.click(0.45);
    App.audio.rewind();
    if (!App.reduced) {
      player.classList.add('is-rewinding');
      setTimeout(() => player.classList.remove('is-rewinding'), 650);
    }
  }

  function eject() {
    pressKey('eject');
    if (playing) { App.audio.pause(); playing = false; App.notes && App.notes.stop(); }
    if (!inserted) return syncUI();
    App.audio.click(0.8);
    inserted = false;
    player.classList.add('is-ejecting');
    syncUI();
    setTimeout(() => player.classList.remove('is-ejecting'), 500);
    setStatus('Cassette ejected.');
  }

  /* ---------- VU meter needle ---------- */
  function startVU() {
    if (vuRaf || App.reduced) return;
    const needle = $('#vuNeedle', svg);
    const loop = () => {
      const lvl = App.audio.level();
      const target = playing ? -38 + Math.min(1, lvl) * 70 : -38;
      vuAngle += (target - vuAngle) * 0.25;
      needle.style.transform = `rotate(${vuAngle.toFixed(1)}deg)`;
      if (playing || Math.abs(vuAngle + 38) > 0.5) vuRaf = requestAnimationFrame(loop);
      else { vuRaf = 0; needle.style.transform = ''; }
    };
    vuRaf = requestAnimationFrame(loop);
  }

  /* Where notes come from: the speakers when the deck is on screen, otherwise the top-right control */
  function emitPoint() {
    const turned = App.scrollState && App.scrollState.leafTurn > 0.25;
    if (player && !turned) {
      const r = player.getBoundingClientRect();
      if (r.bottom > 40 && r.top < window.innerHeight - 40 && r.width > 0) {
        speakerFlip = !speakerFlip;
        return { x: r.left + r.width * ((speakerFlip ? 118 : 522) / 640), y: r.top + r.height * (330 / 520) };
      }
    }
    const t = $('#musicToggle').getBoundingClientRect();
    return { x: t.left + 20, y: t.bottom - 6 };
  }

  function init() {
    player = $('#player');
    if (!player) return;
    draw();
    $('#cassetteBtn').addEventListener('click', () => { insert(); });
    $$('.hit--key', player).forEach((b) => b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'play') play();
      else if (act === 'pause') pause();
      else if (act === 'rewind') rewind();
      else if (act === 'eject') eject();
    }));
    $('#playPause').addEventListener('click', toggle);
    $('#musicToggle').addEventListener('click', toggle);
    const vol = $('#volume');
    App.audio.setVolume(parseFloat(vol.value));
    vol.addEventListener('input', () => App.audio.setVolume(parseFloat(vol.value)));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && playing) { /* keep playing in background, like a real deck */ }
    });
    syncUI();
  }

  App.player = { init, insert, play, pause, toggle, eject, rewind, emitPoint, get playing() { return playing; } };
})();
