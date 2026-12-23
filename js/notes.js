/* Pencil-drawn music notes that float out of the deck, bounce off the top
   of the page, fall, and slowly pile up along the bottom edge.
   Two canvases: one for notes in the air (redrawn per frame), one for the
   settled pile (redrawn only when it changes), so the cost stays tiny.
   - every note carries a pale paper halo, so it reads on the dark back cover
   - a mouse brushing the pile nudges notes aside; they settle where they land
   - sweep() pushes the whole pile off the page with a pencil broom */
(function () {
  'use strict';
  const App = (window.App = window.App || {});

  const fly = document.getElementById('notesFly');
  const pileCv = document.getElementById('notesPile');
  if (!fly || !pileCv) return;
  const fctx = fly.getContext('2d');
  const pctx = pileCv.getContext('2d');

  const COL = 4;            // heightmap column width (px)
  const MAX_AIR = 14;        // never more than a handful in the air
  const RISE_MS = [1900, 3000];   // how long a note floats up before it starts to drift down
  const FALL_SPEED = [34, 58];    // px/s: a feather, not a stone
  const MAX_PILE = 700;
  const GRAPHITE = '#3a3836';
  const HALO = 'rgba(252,251,247,.94)';
  let W = 0, H = 0, dpr = 1;
  let heights = new Float32Array(1);
  let parts = [];
  let pile = [];
  let sprites = [];
  let spawning = false;
  let raf = 0, lastT = 0, nextSpawn = 0;
  let lastScroll = window.scrollY;
  let swept = [], broom = null, sweepDone = null;
  let shuffleRaf = 0, shuffleT = 0;
  let lvl = 0;                // smoothed loudness of the music, 0..1

  const rand = (a, b) => a + Math.random() * (b - a);
  const maxPileH = () => (W < 700 ? 22 : 34);

  /* ---------- sprites: a few hand-drawn note shapes ---------- */
  function makeSprite(type, color, seed) {
    const S = 34;
    const c = document.createElement('canvas');
    c.width = c.height = Math.round(S * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    x.lineCap = 'round'; x.lineJoin = 'round';

    // pass 0 draws a fat pale halo, pass 1 the note; both share the same jitter
    for (let pass = 0; pass < 2; pass++) {
      const halo = pass === 0;
      const r = App.u.rng(seed);
      const j = (v) => v + (r() - 0.5) * 1.4;
      const extra = halo ? 2.8 : 0;
      x.strokeStyle = x.fillStyle = halo ? HALO : color;

      const head = (cx, cy, filled) => {
        for (let k = 0; k < 2; k++) {
          x.save(); x.translate(j(cx), j(cy)); x.rotate(-0.42 + (r() - 0.5) * 0.15);
          x.beginPath(); x.ellipse(0, 0, 5.2, 3.6, 0, 0, Math.PI * 2);
          x.lineWidth = (k ? 0.7 : 1.3) + extra;
          if (halo) { if (!k) { x.fill(); x.stroke(); } }
          else if (filled && !k) x.fill(); else x.stroke();
          x.restore();
        }
      };
      const line = (x1, y1, x2, y2, w) => {
        x.lineWidth = w + extra; x.beginPath(); x.moveTo(j(x1), j(y1));
        x.quadraticCurveTo(j((x1 + x2) / 2), j((y1 + y2) / 2), j(x2), j(y2)); x.stroke();
      };

      if (type === 0) { // eighth note
        head(12, 25, true); line(16.6, 23.5, 17, 5, 1.4);
        x.lineWidth = 1.4 + extra; x.beginPath(); x.moveTo(17, 5); x.bezierCurveTo(19, 10, 26, 11, 23, 19); x.stroke();
      } else if (type === 1) { // beamed pair
        head(8, 26, true); head(23, 23, true);
        line(12.6, 24.6, 12.8, 7, 1.4); line(27.6, 21.5, 27.8, 4, 1.4);
        line(12.8, 7, 27.8, 4, 3); line(12.8, 11, 27.8, 8, 1.6);
      } else if (type === 2) { // quarter
        head(13, 25, true); line(17.6, 23.4, 18, 4, 1.4);
      } else { // half note
        head(13, 25, false); line(17.6, 23.4, 18, 5, 1.3);
      }
    }
    return { c, s: S };
  }
  function buildSprites() {
    sprites = [];
    for (let t = 0; t < 4; t++) {
      for (let k = 0; k < 2; k++) sprites.push(makeSprite(t, GRAPHITE, 11 + t * 7 + k * 31));
    }
    sprites.push(makeSprite(0, App.RED || '#d8261c', 99));
    sprites.push(makeSprite(1, App.RED || '#d8261c', 199));
  }
  const pickSprite = () => (Math.random() < 0.16 ? sprites[8 + (Math.random() * 2) | 0] : sprites[(Math.random() * 8) | 0]);

  /* ---------- sizing ---------- */
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    [fly, pileCv].forEach((c) => {
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      c.style.width = W + 'px'; c.style.height = H + 'px';
    });
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildSprites();
    // rebuild the heightmap + redraw the pile, re-flowing settled notes to the new width
    heights = new Float32Array(Math.ceil(W / COL) + 1);
    const old = pile; pile = [];
    old.forEach((p) => settle(Math.min(p.x + p.dx, W - 10), p.sprite, p.rot, p.scale, true));
    drawPile();
  }

  function heightAt(x) {
    const i = Math.max(0, Math.min(heights.length - 1, (x / COL) | 0));
    return heights[i];
  }

  function settle(x, sprite, rot, scale, quiet) {
    if (pile.length >= MAX_PILE) return false;
    // slide toward the lowest nearby spot so the pile spreads out naturally
    let best = x, bestH = heightAt(x);
    for (let dx = -70; dx <= 70; dx += 10) {
      const xx = x + dx;
      if (xx < 8 || xx > W - 8) continue;
      const h = heightAt(xx) + Math.abs(dx) * 0.04;
      if (h < bestH - 0.5) { best = xx; bestH = h; }
    }
    const size = sprite.s * scale;
    const h0 = heightAt(best);
    if (h0 >= maxPileH()) return false;
    const y = H - h0 - size * 0.42;
    const p = { x: best, y, rot, sprite, scale, dx: 0, vx: 0, dy: 0, vy: 0, dr: 0 };
    pile.push(p);
    if (!quiet) drawNote(pctx, p);
    // raise the heightmap under the note
    const half = size * 0.5;
    for (let xx = best - half; xx <= best + half; xx += COL) {
      const i = (xx / COL) | 0;
      if (i < 0 || i >= heights.length) continue;
      const fall = 1 - Math.abs(xx - best) / half;
      heights[i] = Math.min(maxPileH(), Math.max(heights[i], h0 + size * 0.32 * (0.4 + fall * 0.6)));
    }
    if (!quiet) App.notes.onPile && App.notes.onPile(pile.length);
    return true;
  }

  function drawSprite(ctx, sp, x, y, rot, scale, alpha) {
    const s = sp.s * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.drawImage(sp.c, -s / 2, -s / 2, s, s);
    ctx.restore();
  }
  const drawNote = (ctx, p) => drawSprite(ctx, p.sprite, p.x + p.dx, p.y + p.dy, p.rot + p.dr, p.scale, 0.92);
  function drawPile() {
    pctx.clearRect(0, 0, W, H);
    for (const p of pile) drawNote(pctx, p);
  }

  /* ---------- the mouse brushing the pile ---------- */
  function onPointer(e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    if (!pile.length || swept.length) return;
    const my = e.clientY, mx = e.clientX;
    if (my < H - maxPileH() - 46) return;
    const R = 42;
    let moved = false;
    for (const p of pile) {
      const px = p.x + p.dx;
      const ddx = px - mx;
      if (ddx > R || ddx < -R) continue;
      const ddy = p.y - my;
      if (ddy > 40 || ddy < -40) continue;
      const d = Math.hypot(ddx, ddy * 0.7);
      if (d >= R) continue;
      const push = (R - d) / R;
      const dir = ddx === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(ddx);
      p.vx += dir * push * (110 + Math.random() * 60);
      p.vy -= push * 60;
      moved = true;
    }
    if (moved && !shuffleRaf) { shuffleT = 0; shuffleRaf = requestAnimationFrame(shuffle); }
  }
  function shuffle(t) {
    shuffleRaf = 0;
    const dt = Math.min(0.05, (t - (shuffleT || t)) / 1000);
    shuffleT = t;
    let active = false;
    for (const p of pile) {
      if (!p.vx && !p.vy && !p.dy) continue;
      p.dx += p.vx * dt;
      p.vx *= Math.pow(0.02, dt);                 // friction: slides a little, then stops
      if (p.dx > 30) { p.dx = 30; p.vx = 0; }
      if (p.dx < -30) { p.dx = -30; p.vx = 0; }
      p.vy += 900 * dt;                           // tiny hop, then back down
      p.dy = Math.min(0, p.dy + p.vy * dt);
      if (p.dy === 0 && p.vy > 0) p.vy = 0;
      p.dr = p.dx * 0.012;
      if (Math.abs(p.vx) < 2) p.vx = 0;
      if (p.vx || p.vy || p.dy) active = true;
    }
    drawPile();
    if (active) shuffleRaf = requestAnimationFrame(shuffle);
  }
  window.addEventListener('pointermove', onPointer, { passive: true });

  /* ---------- simulation ---------- */
  function spawn() {
    const origin = App.player && App.player.emitPoint ? App.player.emitPoint() : { x: W - 60, y: 40 };
    if (!origin) return;
    parts.push({
      x: origin.x + rand(-10, 10), x0: 0, y: origin.y,
      vx: rand(-8, 8), vy: -rand(34, 50) * (0.85 + lvl * 0.3),
      sway: rand(14, 26), phase: rand(0, 6.28), freq: rand(0.7, 1.15),
      rot: rand(-0.3, 0.3), vr: 0, state: 'up', t: 0,
      rise: rand(RISE_MS[0], RISE_MS[1]) / 1000,
      fall: rand(FALL_SPEED[0], FALL_SPEED[1]), drift: 0,
      sprite: pickSprite(), scale: rand(0.72, 1.05), alpha: 0,
      fromTop: origin.y < 80,
    });
  }

  function step(dt) {
    const top = 8;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      p.alpha = Math.min(1, p.alpha + dt * 3);
      const half = (p.sprite.s * p.scale) / 2;
      const swing = Math.sin(p.t * p.freq + p.phase);
      if (p.state === 'up') {
        // float up, slowing as it goes
        p.vy += (-14 - p.vy) * Math.min(1, dt * 0.9);
        p.y += p.vy * dt;
        p.x += (p.vx + Math.cos(p.t * p.freq + p.phase) * p.sway * 0.6) * dt;
        p.rot = swing * 0.22;
        if (p.y - half <= top || p.t >= p.rise || p.fromTop) {
          // turn over and start drifting down
          p.state = 'fall';
          p.y = Math.max(p.y, top + half);
          p.vy = rand(4, 12);
          if (p.fromTop) {
            // launched from the header control: drift toward a random spot along the bottom
            const tFall = Math.max(200, H - p.y) / p.fall;
            p.drift = (rand(W * 0.04, W * 0.96) - p.x) / tFall;
          } else p.drift = rand(-14, 14);
        }
      } else {
        // feather fall: ease toward a slow terminal speed, swinging side to side,
        // tilting into each swing and slowing a little at the end of it
        p.vy += (p.fall * (0.75 + 0.25 * Math.abs(Math.cos(p.t * p.freq + p.phase))) - p.vy) * Math.min(1, dt * 1.6);
        p.y += p.vy * dt;
        p.x += (p.drift + Math.cos(p.t * p.freq + p.phase) * p.sway) * dt;
        p.rot += ((swing * 0.42) - p.rot) * Math.min(1, dt * 3);
        if (p.x < half) { p.x = half; p.drift = Math.abs(p.drift) + 6; }
        if (p.x > W - half) { p.x = W - half; p.drift = -Math.abs(p.drift) - 6; }
        const ground = H - heightAt(p.x) - half * 0.84;
        if (p.y >= ground) {
          if (swept.length) {
            // mid-sweep: just let it slide off with the rest
            swept.push({ ...p, dx: 0, dy: 0, dr: 0, delay: 0, vx: rand(500, 800), vy: -rand(60, 160), vr: rand(2, 6), y: ground });
          } else settle(p.x, p.sprite, p.rot * 0.6 + rand(-0.5, 0.5), p.scale);
          parts.splice(i, 1);
        }
      }
    }
  }

  /* ---------- the broom ---------- */
  // same broom as the button icon: handle, red binding, fanned bristles (origin at the bristle tips)
  const BROOM_HANDLE = new Path2D('M20 -6v26');
  const BROOM_HEAD = new Path2D('M14.6 23.5h10.8l5.6 13.5H9z');
  const BROOM_BRISTLES = new Path2D('M15.6 27l-2.6 9.4M20 27v9.6M24.4 27l2.6 9.4');
  const BROOM_BAND = new Path2D('M15.2 19.6h9.6v3.9h-9.6z');
  function drawBroom(x, y, tilt) {
    fctx.save();
    fctx.translate(x, y);
    fctx.rotate(tilt);
    fctx.scale(1.9, 1.9);
    fctx.translate(-20, -37);
    fctx.lineCap = 'round'; fctx.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      const halo = !pass;
      fctx.strokeStyle = halo ? HALO : GRAPHITE;
      fctx.lineWidth = (halo ? 4 : 0) + 2.2; fctx.stroke(BROOM_HANDLE);
      fctx.fillStyle = halo ? HALO : '#fcfbf7';
      fctx.lineWidth = (halo ? 4 : 0) + 1.5; fctx.fill(BROOM_HEAD); fctx.stroke(BROOM_HEAD);
      fctx.lineWidth = (halo ? 3 : 0) + 1; fctx.stroke(BROOM_BRISTLES);
    }
    fctx.fillStyle = App.RED || '#d8261c'; fctx.strokeStyle = GRAPHITE; fctx.lineWidth = 1.3;
    fctx.fill(BROOM_BAND); fctx.stroke(BROOM_BAND);
    fctx.restore();
  }

  function stepSweep(dt) {
    if (broom) {
      broom.t += dt;
      broom.x = -40 + (W + 120) * Math.min(1, broom.t / broom.dur);
      if (broom.t >= broom.dur) broom = null;
    }
    for (let i = swept.length - 1; i >= 0; i--) {
      const p = swept[i];
      if (p.delay > 0) {
        // wait for the broom to reach it
        if (broom && broom.x + 30 < p.x) continue;
        p.delay = 0;
      }
      p.vy += 900 * dt;
      p.x += p.vx * dt;
      p.y = Math.min(H - 6, p.y + p.vy * dt);
      if (p.y >= H - 6) p.vy = -Math.abs(p.vy) * 0.3;
      p.vx *= Math.pow(0.6, dt);
      p.rot += p.vr * dt;
      p.t = (p.t || 0) + dt;
      if (p.x > W + 40 || p.t > 2.2) swept.splice(i, 1);
    }
    if (!broom && !swept.length && sweepDone) { const d = sweepDone; sweepDone = null; d(); }
  }

  function draw() {
    fctx.clearRect(0, 0, W, H);
    for (const p of parts) drawSprite(fctx, p.sprite, p.x, p.y, p.rot, p.scale, p.alpha);
    for (const p of swept) drawSprite(fctx, p.sprite, p.x, p.y, p.rot, p.scale, Math.max(0, 0.92 - Math.max(0, (p.t || 0) - 1.4)));
    if (broom) drawBroom(broom.x, H - 2, -0.42 + Math.sin(broom.t * 26) * 0.14);
  }

  function loop(t) {
    raf = 0;
    const dt = Math.min(0.05, (t - (lastT || t)) / 1000);
    lastT = t;
    // follow the music gently: louder passages bring notes a little more often, quiet ones fewer
    const raw = App.audio && App.audio.level ? App.audio.level() : 0.4;
    lvl += (raw - lvl) * Math.min(1, dt * 1.5);
    if (spawning && t >= nextSpawn && parts.length < MAX_AIR && document.visibilityState === 'visible') {
      if (lvl > 0.04) spawn();
      nextSpawn = t + rand(1500, 2300) * (1.25 - Math.min(1, lvl) * 0.45);
    }
    step(dt);
    stepSweep(dt);
    draw();
    if (spawning || parts.length || swept.length || broom) raf = requestAnimationFrame(loop);
    else { lastT = 0; fctx.clearRect(0, 0, W, H); }
  }

  function kick() { if (!raf) raf = requestAnimationFrame(loop); }

  // scrolling shakes notes in the air down toward the pile
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const dy = y - lastScroll;
    lastScroll = y;
    if (!parts.length) return;
    for (const p of parts) {
      p.y -= dy * 0.18;
      if (dy > 0) {
        // a soft nudge downward; the feather fall eases it back to a drift
        p.vy += Math.min(dy, 120) * 0.5;
        if (p.state === 'up' && p.vy > 0) { p.state = 'fall'; p.drift = rand(-14, 14); }
      }
    }
  }, { passive: true });

  App.notes = {
    start() {
      if (App.reduced) return;
      spawning = true; nextSpawn = 0; kick();
    },
    stop() { spawning = false; },
    /* push the whole pile off the right edge with a pencil broom; resolves when it's done */
    sweep() {
      return new Promise((resolve) => {
        const old = pile;
        pile = [];
        heights.fill(0);
        pctx.clearRect(0, 0, W, H);
        if (App.reduced || !old.length) {
          App.notes.onPile && App.notes.onPile(0);
          resolve();
          return;
        }
        swept = swept.concat(old.map((p) => ({
          sprite: p.sprite, scale: p.scale, rot: p.rot + p.dr,
          x: p.x + p.dx, y: p.y + p.dy, delay: 1, t: 0,
          vx: rand(560, 980), vy: -rand(80, 260), vr: rand(2, 7),
        })));
        broom = { t: 0, dur: 0.95, x: -40 };
        sweepDone = () => { App.notes.onPile && App.notes.onPile(0); resolve(); };
        kick();
      });
    },
    get count() { return pile.length; },
    onPile: null,
  };

  resize();
  window.addEventListener('resize', App.u.debounce(resize, 150));
})();
