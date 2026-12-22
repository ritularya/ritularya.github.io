/* A small black cat that peeks in from an edge of the screen:
   paws, then head, a look around, a blink, and back out.
   Triggered by the cassette going in and by clicking the name,
   with a cooldown so it never becomes a routine. */
(function () {
  'use strict';
  const App = (window.App = window.App || {});

  const COOLDOWN = 22000;   // ms between visits
  const DURATION = 4300;    // ms for one visit (matches the CSS)
  const EDGES = ['bottom', 'right', 'bottom', 'left'];

  const SVG = `
<svg class="cat__svg" viewBox="0 0 160 120" aria-hidden="true">
  <g class="cat__head">
    <path class="cat__halo" d="M38 124C33 99 35 77 45 64L42 31l21 17c10-4 24-4 34 0l21-17-3 33c10 13 12 35 7 60z"/>
    <path class="cat__fill" d="M38 124C33 99 35 77 45 64L42 31l21 17c10-4 24-4 34 0l21-17-3 33c10 13 12 35 7 60z"/>
    <path class="cat__line" d="M47 39l1 15 9-5M113 39l-1 15-9-5"/>
    <g class="cat__eyes">
      <ellipse cx="65" cy="78" rx="9" ry="7.4" class="cat__white"/>
      <ellipse cx="95" cy="78" rx="9" ry="7.4" class="cat__white"/>
      <g class="cat__pupils">
        <ellipse cx="65" cy="78" rx="3" ry="5.6" class="cat__pupil"/>
        <ellipse cx="95" cy="78" rx="3" ry="5.6" class="cat__pupil"/>
      </g>
    </g>
    <path d="M76 90h8l-4 5z" fill="#d8261c"/>
    <path class="cat__line" d="M80 95c-1 3-5 4-8 2M80 95c1 3 5 4 8 2"/>
    <path class="cat__whisker" d="M66 93c-9-2-18-2-28 0M66 97c-9 0-17 2-26 5M94 93c9-2 18-2 28 0M94 97c9 0 17 2 26 5"/>
  </g>
  <g class="cat__paws">
    <path class="cat__halo" d="M22 124c-1-11 6-17 15-17s16 6 15 17z"/>
    <path class="cat__fill" d="M22 124c-1-11 6-17 15-17s16 6 15 17z"/>
    <path class="cat__halo" d="M108 124c-1-11 6-17 15-17s16 6 15 17z"/>
    <path class="cat__fill" d="M108 124c-1-11 6-17 15-17s16 6 15 17z"/>
    <path class="cat__toe" d="M32 111v5M38 110v5M44 111v5M118 111v5M124 110v5M130 111v5"/>
  </g>
</svg>`;

  let el = null, last = -1e9, edgeIdx = 0, timer = 0, visits = 0;

  function place() {
    const edge = EDGES[edgeIdx++ % EDGES.length];
    const W = window.innerWidth, H = window.innerHeight;
    const w = el.offsetWidth, h = el.offsetHeight;
    let x, y, rot;
    if (edge === 'bottom') {
      // stay clear of the broom at bottom left
      x = W * (0.58 + Math.random() * 0.22); y = H; rot = 0;
    } else if (edge === 'right') {
      x = W; y = H * (0.42 + Math.random() * 0.26); rot = -90;
    } else {
      x = 0; y = H * (0.36 + Math.random() * 0.26); rot = 90;
    }
    // the element's bottom-centre sits on the edge, then it is turned to face inwards
    el.style.left = (x - w / 2).toFixed(0) + 'px';
    el.style.top = (y - h).toFixed(0) + 'px';
    el.style.transform = `rotate(${rot}deg)`;
    el.dataset.edge = edge;
  }

  function peek(reason) {
    if (!el || App.reduced) return false;
    const now = performance.now();
    const first = visits === 0 && reason === 'insert';
    if (!first && now - last < COOLDOWN) return false;
    if (el.classList.contains('is-peeking')) return false;
    last = now; visits++;
    place();
    el.classList.remove('is-peeking');
    void el.offsetWidth;
    el.classList.add('is-peeking');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove('is-peeking'), DURATION + 80);
    return true;
  }

  function init() {
    el = document.getElementById('cat');
    if (!el) return;
    el.innerHTML = `<div class="cat__clip">${SVG}</div>`;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  App.cat = { peek };
})();
