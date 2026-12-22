/* Pencil-drawn music notes that float out of the deck, bounce off the top
   of the page, fall, and slowly pile up along the bottom edge.
   Two canvases: one for notes in the air (redrawn per frame), one for the
   settled pile (drawn once per landing), so the cost stays tiny. */
(function () {
  'use strict';
  const App = (window.App = window.App || {});

  const fly = document.getElementById('notesFly');
  const pileCv = document.getElementById('notesPile');
  if (!fly || !pileCv) return;
  const fctx = fly.getContext('2d');
  const pctx = pileCv.getContext('2d');

  const COL = 4;            // heightmap column width (px)
  const MAX_AIR = 46;
  const MAX_PILE = 700;
  let W = 0, H = 0, dpr = 1;
  let heights = new Float32Array(1);
  let parts = [];
  let pile = [];
  let sprites = [];
  let spawning = false;
  let raf = 0, lastT = 0, nextSpawn = 0;
  let lastScroll = window.scrollY;

  const rand = (a, b) => a + Math.random() * (b - a);
  const maxPileH = () => (W < 700 ? 22 : 34);

  /* ---------- sprites: a few hand-drawn note shapes ---------- */
  function makeSprite(type, color, seed) {
    const r = App.u.rng(seed);
    const j = (v) => v + (r() - 0.5) * 1.4;
    const S = 34;
    const c = document.createElement('canvas');
    c.width = c.height = Math.round(S * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    x.strokeStyle = color; x.fillStyle = color;
    x.lineCap = 'round'; x.lineJoin = 'round';

    const head = (cx, cy, filled) => {
      for (let pass = 0; pass < 2; pass++) {
        x.save(); x.translate(j(cx), j(cy)); x.rotate(-0.42 + (r() - 0.5) * 0.15);
        x.beginPath(); x.ellipse(0, 0, 5.2, 3.6, 0, 0, Math.PI * 2);
        x.lineWidth = pass ? 0.7 : 1.3;
        if (filled && !pass) x.fill(); else x.stroke();
        x.restore();
      }
    };
    const line = (x1, y1, x2, y2, w) => {
      x.lineWidth = w; x.beginPath(); x.moveTo(j(x1), j(y1));
      x.quadraticCurveTo(j((x1 + x2) / 2), j((y1 + y2) / 2), j(x2), j(y2)); x.stroke();
    };

    if (type === 0) { // eighth note
      head(12, 25, true); line(16.6, 23.5, 17, 5, 1.4);
      x.lineWidth = 1.4; x.beginPath(); x.moveTo(17, 5); x.bezierCurveTo(19, 10, 26, 11, 23, 19); x.stroke();
    } else if (type === 1) { // beamed pair
      head(8, 26, true); head(23, 23, true);
      line(12.6, 24.6, 12.8, 7, 1.4); line(27.6, 21.5, 27.8, 4, 1.4);
      line(12.8, 7, 27.8, 4, 3); line(12.8, 11, 27.8, 8, 1.6);
    } else if (type === 2) { // quarter
      head(13, 25, true); line(17.6, 23.4, 18, 4, 1.4);
    } else { // half note
      head(13, 25, false); line(17.6, 23.4, 18, 5, 1.3);
    }
    return { c, s: S };
  }
  function buildSprites() {
    sprites = [];
    for (let t = 0; t < 4; t++) {
      for (let k = 0; k < 2; k++) sprites.push(makeSprite(t, '#2b2b2b', 11 + t * 7 + k * 31));
    }
    sprites.push(makeSprite(0, App.RED || '#d8261c', 99));
    sprites.push(makeSprite(1, App.RED || '#d8261c', 199));
  }
  const pickSprite = () => (Math.random() < 0.14 ? sprites[8 + (Math.random() * 2) | 0] : sprites[(Math.random() * 8) | 0]);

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
    old.forEach((p) => settle(Math.min(p.x, W - 10), p.sprite, p.rot, p.scale, true));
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
    const p = { x: best, y, rot, sprite, scale };
    pile.push(p);
    drawSprite(pctx, p.sprite, p.x, p.y, p.rot, p.scale, 0.85);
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

  /* ---------- simulation ---------- */
  function spawn() {
    const origin = App.player && App.player.emitPoint ? App.player.emitPoint() : { x: W - 60, y: 40 };
    if (!origin) return;
    parts.push({
      x: origin.x + rand(-10, 10), x0: 0, y: origin.y,
      vx: rand(-14, 14), vy: rand(-95, -60),
      sway: rand(8, 18), phase: rand(0, 6.28), freq: rand(1.2, 2.2),
      rot: rand(-0.3, 0.3), vr: 0, state: 'up', t: 0,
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
      if (p.state === 'up') {
        p.vy -= 6 * dt;
        p.y += p.vy * dt;
        p.x += (p.vx + Math.cos(p.t * p.freq + p.phase) * p.sway) * dt;
        p.rot = Math.sin(p.t * p.freq + p.phase) * 0.25;
        if (p.y - half <= top || p.fromTop) {
          // bonk: hit the top edge of the page, then fall
          p.state = 'fall';
          p.y = Math.max(p.y, top + half);
          p.vy = rand(10, 60);
          if (p.fromTop) {
            // launched from the top-right control: aim for a random spot along the bottom
            const tFall = Math.sqrt((2 * Math.max(200, H - p.y)) / 560);
            p.vx = (rand(W * 0.04, W * 0.96) - p.x) / tFall;
          } else p.vx = rand(-40, 40);
          p.vr = rand(-3, 3);
        }
      } else {
        p.vy = Math.min(p.vy + 560 * dt, 900);
        if (!p.fromTop) p.vx *= 0.995;
        p.y += p.vy * dt;
        p.x += p.vx * dt;
        p.rot += p.vr * dt;
        if (p.x < half) { p.x = half; p.vx = Math.abs(p.vx) * 0.5; }
        if (p.x > W - half) { p.x = W - half; p.vx = -Math.abs(p.vx) * 0.5; }
        const ground = H - heightAt(p.x) - half * 0.84;
        if (p.y >= ground) {
          settle(p.x, p.sprite, p.rot * 0.6 + rand(-0.5, 0.5), p.scale);
          parts.splice(i, 1);
        }
      }
    }
  }

  function draw() {
    fctx.clearRect(0, 0, W, H);
    for (const p of parts) drawSprite(fctx, p.sprite, p.x, p.y, p.rot, p.scale, p.alpha);
  }

  function loop(t) {
    raf = 0;
    const dt = Math.min(0.05, (t - (lastT || t)) / 1000);
    lastT = t;
    if (spawning && t >= nextSpawn && parts.length < MAX_AIR && document.visibilityState === 'visible') {
      spawn();
      if (Math.random() < 0.25) spawn();
      nextSpawn = t + rand(380, 620);
    }
    step(dt);
    draw();
    if (spawning || parts.length) raf = requestAnimationFrame(loop);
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
        p.vy += Math.min(dy, 120) * 4;
        if (p.state === 'up' && p.vy > 0) { p.state = 'fall'; p.vr = rand(-2, 2); }
      }
    }
  }, { passive: true });

  App.notes = {
    start() {
      if (App.reduced) return;
      spawning = true; nextSpawn = 0; kick();
    },
    stop() { spawning = false; },
    sweep() {
      pile = [];
      heights.fill(0);
      pileCv.animate ? pileCv.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400 }).onfinish = () => pctx.clearRect(0, 0, W, H) : pctx.clearRect(0, 0, W, H);
      App.notes.onPile && App.notes.onPile(0);
    },
    get count() { return pile.length; },
    onPile: null,
  };

  resize();
  window.addEventListener('resize', App.u.debounce(resize, 150));
})();
