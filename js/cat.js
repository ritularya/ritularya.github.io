/* A small cat that peeks in from an edge of the screen:
   paws, then head, a look around, a blink, and back out.
   Six coats share one drawing (black, white, tabby, orange, white-and-orange,
   tuxedo); each visit picks a different coat and a random spot along an edge.
   Triggers:
   - the cassette going in (the very first time, always)
   - clicking the name (with a cooldown, so it never becomes a routine)
   - keeping a doodle from the doodle pad (always)
   - on its own, if it hasn't shown up for two or three minutes */
(function () {
  'use strict';
  const App = (window.App = window.App || {});

  const COOLDOWN = 22000;             // ms between visits for the casual triggers
  const DURATION = 4300;              // ms for one visit (matches the CSS)
  const STILL = 3200;                 // ms for a visit with reduced motion (no movement)
  const IDLE = [120000, 180000];      // ms without a cat before it peeks in by itself
  const COATS = ['black', 'white', 'tabby', 'orange', 'calico', 'tuxedo'];
  const EDGES = ['bottom', 'right', 'left'];

  const SVG = `
<svg class="cat__svg" viewBox="0 0 160 120" aria-hidden="true">
  <g class="cat__head">
    <path class="cat__halo" d="M38 124C33 99 35 77 45 64L42 31l21 17c10-4 24-4 34 0l21-17-3 33c10 13 12 35 7 60z"/>
    <path class="cat__fill" d="M38 124C33 99 35 77 45 64L42 31l21 17c10-4 24-4 34 0l21-17-3 33c10 13 12 35 7 60z"/>
    <path class="cat__cap" d="M42 31l21 17c10-4 24-4 34 0l21-17-3 33c-8-5-18-6-24-3-4 3-7 5-11 5s-7-2-11-5c-6-3-16-2-24 3z"/>
    <path class="cat__blaze" d="M80 66c-5 5-9 11-12 17-6 2-11 8-11 15 0 10 10 18 23 18s23-8 23-18c0-7-5-13-11-15-3-6-7-12-12-17z"/>
    <path class="cat__stripes" d="M71 52l3 9M80 50v10M89 52l-3 9M42 82l11 2M41 90l11 0M118 82l-11 2M119 90l-11 0"/>
    <path class="cat__line" d="M47 39l1 15 9-5M113 39l-1 15-9-5"/>
    <g class="cat__eyes">
      <ellipse cx="65" cy="78" rx="9" ry="7.4" class="cat__white"/>
      <ellipse cx="95" cy="78" rx="9" ry="7.4" class="cat__white"/>
      <g class="cat__pupils">
        <ellipse cx="65" cy="78" rx="3" ry="5.6" class="cat__pupil"/>
        <ellipse cx="95" cy="78" rx="3" ry="5.6" class="cat__pupil"/>
      </g>
    </g>
    <path class="cat__nose" d="M76 90h8l-4 5z"/>
    <path class="cat__mouth" d="M80 95c-1 3-5 4-8 2M80 95c1 3 5 4 8 2"/>
    <path class="cat__whisker" d="M66 93c-9-2-18-2-28 0M66 97c-9 0-17 2-26 5M94 93c9-2 18-2 28 0M94 97c9 0 17 2 26 5"/>
  </g>
  <g class="cat__paws">
    <path class="cat__halo" d="M22 124c-1-11 6-17 15-17s16 6 15 17z"/>
    <path class="cat__paw cat__paw--l" d="M22 124c-1-11 6-17 15-17s16 6 15 17z"/>
    <path class="cat__halo" d="M108 124c-1-11 6-17 15-17s16 6 15 17z"/>
    <path class="cat__paw cat__paw--r" d="M108 124c-1-11 6-17 15-17s16 6 15 17z"/>
    <path class="cat__toe" d="M32 111v5M38 110v5M44 111v5M118 111v5M124 110v5M130 111v5"/>
  </g>
</svg>`;

  let el = null, timer = 0;
  let lastCasual = -1e9;              // last visit from a casual trigger (for the cooldown)
  let lastSeen = performance.now();   // last visit of any kind (for the idle visit)
  let idleGap = 0;
  let visits = 0, lastCoat = '', lastEdge = '';

  const rand = (a, b) => a + Math.random() * (b - a);
  const pickOther = (list, prev) => {
    const pool = list.filter((x) => x !== prev);
    return pool[(Math.random() * pool.length) | 0];
  };
  const nextIdleGap = () => { idleGap = rand(IDLE[0], IDLE[1]); };

  function place() {
    const edge = pickOther(EDGES, lastEdge);
    lastEdge = edge;
    const W = window.innerWidth, H = window.innerHeight;
    const w = el.offsetWidth, h = el.offsetHeight;
    let x, y, rot;
    if (edge === 'bottom') {
      // anywhere along the bottom, clear of the broom at bottom left
      x = W * rand(0.2, 0.86); y = H; rot = 0;
    } else if (edge === 'right') {
      x = W; y = H * rand(0.26, 0.8); rot = -90;
    } else {
      x = 0; y = H * rand(0.26, 0.8); rot = 90;
    }
    // the element's bottom-centre sits on the edge, then it is turned to face inwards
    el.style.left = (x - w / 2).toFixed(0) + 'px';
    el.style.top = (y - h).toFixed(0) + 'px';
    el.style.transform = `rotate(${rot}deg)`;
    el.dataset.edge = edge;
  }

  function dress() {
    const coat = pickOther(COATS, lastCoat);
    lastCoat = coat;
    COATS.forEach((c) => el.classList.toggle('cat--' + c, c === coat));
    el.dataset.coat = coat;
  }

  /* reason: 'insert' | 'name' | 'save' | 'idle' */
  function peek(reason) {
    if (!el) return false;
    const now = performance.now();
    const always = reason === 'save' || (reason === 'insert' && visits === 0);
    const busy = el.classList.contains('is-peeking');
    if (!always) {
      if (busy) return false;
      if (reason !== 'idle' && now - lastCasual < COOLDOWN) return false;
    }
    if (reason !== 'idle') lastCasual = now;
    lastSeen = now; nextIdleGap(); visits++;

    clearTimeout(timer);
    el.classList.remove('is-peeking', 'is-still');
    dress();
    place();
    void el.offsetWidth;
    // with reduced motion the cat simply appears for a moment, without moving
    if (App.reduced) el.classList.add('is-still');
    el.classList.add('is-peeking');
    timer = setTimeout(() => el.classList.remove('is-peeking', 'is-still'), (App.reduced ? STILL : DURATION) + 80);
    return true;
  }

  /* the occasional visit on its own */
  function idleCheck() {
    if (document.hidden || document.body.classList.contains('is-intro')) return;
    if (performance.now() - lastSeen >= idleGap) peek('idle');
  }

  function init() {
    el = document.getElementById('cat');
    if (!el) return;
    el.innerHTML = `<div class="cat__clip">${SVG}</div>`;
    nextIdleGap();
    setInterval(idleCheck, 5000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  App.cat = { peek, get coat() { return lastCoat; } };
})();
