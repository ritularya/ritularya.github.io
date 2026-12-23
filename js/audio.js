/* Music engine.
   1) Plays the file named in js/config.js (assets/audio/track.mp3 by default).
   2) Otherwise falls back to a small lo-fi loop synthesised in the browser
      (Web Audio), with a bit of tape hiss, so the deck always works.
   Nothing ever autoplays: play() is only called from a click or key press. */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  const CFG = (window.SITE_CONFIG && window.SITE_CONFIG.song) || {};
  const TRACK_URL = CFG.src || 'assets/audio/track.mp3';

  let ctx = null;
  let el = null;          // <audio> for the supplied track
  let mode = null;        // 'file' | 'synth'
  let synth = null;
  let fileGain = null, fileAn = null; // routing for a supplied track, so the notes can follow it
  let volume = 0.6;
  let playing = false;
  let noiseBuf = null;

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function noise(c, seconds) {
    if (noiseBuf && noiseBuf.duration >= seconds) return noiseBuf;
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * Math.max(seconds, 2)), c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseBuf = b;
    return b;
  }

  /* -------- mechanical click (cassette in, keys) -------- */
  function click(strength = 1) {
    const c = ensureCtx();
    if (!c) return;
    const t = c.currentTime + 0.005;
    const amp = (0.35 + volume * 0.65) * strength;
    const src = c.createBufferSource();
    src.buffer = noise(c, 2);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.45 * amp, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);
    src.connect(bp).connect(g).connect(c.destination);
    src.start(t, Math.random()); src.stop(t + 0.06);
    const o = c.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.1);
    const og = c.createGain();
    og.gain.setValueAtTime(0.32 * amp, t);
    og.gain.exponentialRampToValueAtTime(0.0008, t + 0.13);
    o.connect(og).connect(c.destination);
    o.start(t); o.stop(t + 0.15);
  }

  /* -------- lo-fi fallback synth -------- */
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const BPM = 76;
  const STEP = 60 / BPM / 4; // sixteenth
  // ii – V – I – vi in C, voiced softly
  const CHORDS = [
    { bass: 38, notes: [53, 57, 60, 64] },      // Dm9
    { bass: 43, notes: [53, 59, 64, 69] },      // G13-ish
    { bass: 36, notes: [52, 55, 59, 62] },      // Cmaj9
    { bass: 45, notes: [55, 60, 64, 71] },      // Am9
  ];
  const MELODY = [
    [[2, 76, 4], [6, 74, 2], [8, 72, 6]],
    [[4, 74, 2], [6, 76, 2], [8, 79, 6]],
    [[2, 79, 2], [4, 76, 4], [10, 74, 2], [12, 76, 4]],
    [[0, 72, 8], [12, 69, 4]],
  ];

  function makeSynth(c) {
    const out = c.createGain(); out.gain.value = 0;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2700; lp.Q.value = 0.2;
    const analyser = c.createAnalyser(); analyser.fftSize = 512;
    lp.connect(out); out.connect(analyser); analyser.connect(c.destination);

    // cassette hiss
    const hiss = c.createBufferSource(); hiss.buffer = noise(c, 2); hiss.loop = true;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4500;
    const hg = c.createGain(); hg.gain.value = 0.012;
    hiss.connect(hp).connect(hg).connect(out); hiss.start();

    // tape wow
    const lfo = c.createOscillator(); lfo.frequency.value = 0.5;
    const lfoG = c.createGain(); lfoG.gain.value = 6;
    lfo.connect(lfoG); lfo.start();

    let step = 0, bar = 0, loop = 0, nextTime = 0, timer = null;

    function keys(m, t, dur, vel) {
      const f = mtof(m);
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.06 * vel, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.022 * vel, t + 0.7);
      g.gain.exponentialRampToValueAtTime(0.0005, t + dur + 0.5);
      const o1 = c.createOscillator(); o1.type = 'sine'; o1.frequency.value = f;
      const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f; o2.detune.value = 5;
      const o3 = c.createOscillator(); o3.type = 'sine'; o3.frequency.value = f * 2;
      const g2 = c.createGain(); g2.gain.value = 0.25;
      const g3 = c.createGain(); g3.gain.setValueAtTime(0.18, t); g3.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      [o1, o2, o3].forEach((o) => lfoG.connect(o.detune));
      o1.connect(g); o2.connect(g2).connect(g); o3.connect(g3).connect(g);
      g.connect(lp);
      [o1, o2, o3].forEach((o) => { o.start(t); o.stop(t + dur + 0.6); });
    }
    function bass(m, t, dur) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(m);
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(lp); o.start(t); o.stop(t + dur + 0.05);
    }
    function lead(m, t, dur) {
      const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(m);
      const vib = c.createOscillator(); vib.frequency.value = 5; const vg = c.createGain(); vg.gain.value = 8;
      vib.connect(vg).connect(o.detune);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1700;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.25);
      o.connect(f).connect(g).connect(lp);
      o.start(t); vib.start(t); o.stop(t + dur + 0.3); vib.stop(t + dur + 0.3);
    }
    function kick(t) {
      const o = c.createOscillator(); o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
      const g = c.createGain(); g.gain.setValueAtTime(0.42, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      o.connect(g).connect(lp); o.start(t); o.stop(t + 0.34);
    }
    function snare(t) {
      const s = c.createBufferSource(); s.buffer = noise(c, 2);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 0.7;
      const g = c.createGain(); g.gain.setValueAtTime(0.13, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      s.connect(f).connect(g).connect(lp); s.start(t, Math.random()); s.stop(t + 0.22);
    }
    function hat(t, v) {
      const s = c.createBufferSource(); s.buffer = noise(c, 2);
      const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7200;
      const g = c.createGain(); g.gain.setValueAtTime(0.035 * v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.045);
      s.connect(f).connect(g).connect(lp); s.start(t, Math.random()); s.stop(t + 0.06);
    }

    function scheduleStep(s, t) {
      const ch = CHORDS[bar % 4];
      const swing = s % 4 === 2 ? STEP * 0.22 : 0;
      if (s === 0) ch.notes.forEach((n, i) => keys(n, t + i * 0.022, STEP * 15, 1));
      if (s === 11) ch.notes.slice(1).forEach((n, i) => keys(n, t + swing + i * 0.015, STEP * 3, 0.45));
      if (s === 0) bass(ch.bass, t, STEP * 6);
      if (s === 7) bass(ch.bass + 12, t, STEP * 2);
      if (s === 10) bass(ch.bass, t + swing, STEP * 4);
      if (s === 0 || s === 10 || (s === 7 && bar % 2)) kick(t + (s === 10 ? swing : 0));
      if (s === 4 || s === 12) snare(t);
      if (s % 2 === 0) hat(t + swing, s % 4 === 0 ? 1 : 0.6);
      if (loop % 2 === 1) MELODY[bar % 4].forEach(([st, m, d]) => { if (st === s) lead(m, t, d * STEP); });
    }

    function tick() {
      while (nextTime < c.currentTime + 0.25) {
        scheduleStep(step, nextTime);
        nextTime += STEP;
        step++;
        if (step === 16) { step = 0; bar++; if (bar % 4 === 0) loop++; }
      }
    }

    return {
      start() {
        nextTime = Math.max(c.currentTime + 0.06, nextTime);
        out.gain.cancelScheduledValues(c.currentTime);
        out.gain.setTargetAtTime(volume * 0.9, c.currentTime, 0.08);
        clearInterval(timer);
        timer = setInterval(tick, 40);
        tick();
      },
      stop() {
        clearInterval(timer); timer = null;
        out.gain.cancelScheduledValues(c.currentTime);
        out.gain.setTargetAtTime(0, c.currentTime, 0.05);
      },
      rewind() { step = 0; bar = 0; loop = 0; nextTime = c.currentTime + 0.05; },
      setVolume(v) { out.gain.setTargetAtTime(playing ? v * 0.9 : 0, c.currentTime, 0.05); },
      level() {
        const a = new Uint8Array(analyser.fftSize);
        analyser.getByteTimeDomainData(a);
        let sum = 0;
        for (let i = 0; i < a.length; i++) { const v = (a[i] - 128) / 128; sum += v * v; }
        return Math.min(1, Math.sqrt(sum / a.length) * 5);
      },
    };
  }

  async function play() {
    const c = ensureCtx();
    if (mode !== 'synth') {
      if (!el) {
        el = new Audio();
        el.src = TRACK_URL;
        el.loop = true;
        el.preload = 'auto';
      }
      el.volume = volume;
      try {
        await el.play();
        mode = 'file';
        playing = true;
        routeFile(c);
        return true;
      } catch (err) {
        if (err && err.name === 'NotAllowedError') return false;
        mode = 'synth'; // no track supplied (or unsupported): use the built-in loop
      }
    }
    if (!c) return false;
    if (!synth) synth = makeSynth(c);
    playing = true;
    synth.start();
    return true;
  }

  /* Over http(s) the track runs through an analyser, so the music notes can follow its loudness.
     Opened from file:// the browser would mute a routed track, so it's left as it is there. */
  function routeFile(c) {
    if (fileAn || !c || !/^https?:$/.test(location.protocol)) return;
    try {
      const src = c.createMediaElementSource(el);
      fileGain = c.createGain();
      fileGain.gain.value = volume;
      fileAn = c.createAnalyser();
      fileAn.fftSize = 512;
      src.connect(fileGain).connect(fileAn).connect(c.destination);
      el.volume = 1;
    } catch (e) { fileGain = fileAn = null; }
  }

  function pause() {
    playing = false;
    if (mode === 'file' && el) el.pause();
    if (synth) synth.stop();
  }

  function rewind() {
    if (mode === 'file' && el) el.currentTime = 0;
    if (synth) synth.rewind();
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (el) el.volume = fileGain ? 1 : volume;
    if (fileGain) fileGain.gain.value = volume;
    if (synth) synth.setVolume(volume);
  }

  function level() {
    if (!playing) return 0;
    if (mode === 'synth' && synth) return synth.level();
    if (fileAn) {
      const a = new Uint8Array(fileAn.fftSize);
      fileAn.getByteTimeDomainData(a);
      let sum = 0;
      for (let i = 0; i < a.length; i++) { const v = (a[i] - 128) / 128; sum += v * v; }
      return Math.min(1, Math.sqrt(sum / a.length) * 4);
    }
    return 0.45;
  }

  App.audio = { play, pause, rewind, setVolume, level, click, get playing() { return playing; }, get volume() { return volume; } };
})();
