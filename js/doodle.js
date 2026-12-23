/* "Doodle something before you go." — a small pencil pad */
(function () {
  'use strict';
  const pad = document.getElementById('pad');
  const cv = document.getElementById('padCanvas');
  if (!pad || !cv) return;
  const ctx = cv.getContext('2d');
  const COLORS = { pencil: '#2a2a2a', red: '#d8261c' };
  let tool = 'pencil';
  let drawing = false, last = null, lastMid = null, lastW = 2, hasInk = false;
  let dpr = 1;

  function resize() {
    const r = cv.getBoundingClientRect();
    if (!r.width) return;
    const old = document.createElement('canvas');
    old.width = cv.width; old.height = cv.height;
    if (cv.width) old.getContext('2d').drawImage(cv, 0, 0);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (old.width) ctx.drawImage(old, 0, 0, cv.width, cv.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  }

  function pos(e) {
    const r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now(), p: e.pressure || 0.5 };
  }

  function stroke(a, ctrl, b, w) {
    ctx.save();
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = 22;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(ctrl.x, ctrl.y, b.x, b.y); ctx.stroke();
    } else {
      ctx.strokeStyle = COLORS[tool];
      // two passes, slightly offset, for a graphite feel
      ctx.globalAlpha = 0.85; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(ctrl.x, ctrl.y, b.x, b.y); ctx.stroke();
      ctx.globalAlpha = 0.28; ctx.lineWidth = Math.max(0.6, w * 0.5);
      ctx.beginPath(); ctx.moveTo(a.x + 0.7, a.y + 0.5); ctx.quadraticCurveTo(ctrl.x + 0.6, ctrl.y + 0.8, b.x + 0.5, b.y + 0.7); ctx.stroke();
    }
    ctx.restore();
  }

  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    drawing = true;
    last = pos(e); lastMid = last;
    // a dot for taps
    if (tool !== 'eraser') {
      ctx.save(); ctx.fillStyle = COLORS[tool]; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(last.x, last.y, 1.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      markInk();
    }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs) {
      const p = pos(ev);
      const dist = Math.hypot(p.x - last.x, p.y - last.y);
      if (dist < 0.8) continue;
      const speed = dist / Math.max(1, p.t - last.t);
      const pressure = ev.pointerType === 'pen' ? 0.6 + p.p : 1;
      const w = Math.max(1, Math.min(3.4, (2.8 - speed * 0.9) * pressure));
      lastW = lastW * 0.7 + w * 0.3;
      const mid = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
      stroke(lastMid, last, mid, lastW);
      lastMid = mid; last = p;
      if (tool !== 'eraser') markInk();
    }
  });
  const end = () => { drawing = false; };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', end);

  function markInk() {
    if (hasInk) return;
    hasInk = true; pad.classList.add('has-ink');
  }

  document.querySelectorAll('.tool[data-tool]').forEach((b) => {
    b.addEventListener('click', () => {
      tool = b.dataset.tool;
      document.querySelectorAll('.tool[data-tool]').forEach((x) => {
        const on = x === b;
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-pressed', String(on));
      });
    });
  });

  document.getElementById('padClear').addEventListener('click', () => {
    const clear = () => { ctx.clearRect(0, 0, cv.width, cv.height); hasInk = false; pad.classList.remove('has-ink'); };
    if (window.App && !App.reduced && pad.animate) {
      pad.animate([{ transform: 'rotate(.6deg)' }, { transform: 'rotate(-1.4deg) translateY(-6px)' }, { transform: 'rotate(.6deg)' }], { duration: 380, easing: 'ease-out' });
      setTimeout(clear, 160);
    } else clear();
  });

  document.getElementById('padSave').addEventListener('click', () => {
    const out = document.createElement('canvas');
    out.width = cv.width; out.height = cv.height;
    const o = out.getContext('2d');
    o.fillStyle = '#fffffd'; o.fillRect(0, 0, out.width, out.height);
    o.drawImage(cv, 0, 0);
    const a = document.createElement('a');
    a.download = 'doodle-for-ritul.png';
    a.href = out.toDataURL('image/png');
    document.body.appendChild(a); a.click(); a.remove();
    // keeping a doodle always brings the cat out to admire it
    window.App && App.cat && App.cat.peek('save');
  });

  resize();
  if ('ResizeObserver' in window) new ResizeObserver(() => resize()).observe(cv);
  else window.addEventListener('resize', resize);
})();
