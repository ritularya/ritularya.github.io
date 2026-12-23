/* Header: section links, the handwritten brand that appears once you
   scroll into the skills, smooth scrolling with an offset for the bar,
   and the "back to the beginning" link at the end of the book. */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  const { $, $$ } = App.u;

  const pinMQ = matchMedia('(min-width: 900px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)');
  const smallMQ = matchMedia('(max-width: 899px)');

  let bar, nav, brand, toggle, list, left, right;
  let links = [];
  let marks = [];          // [{ key, y }] where each section starts (document y)
  let brandY = 1e9;
  let state = { brand: null, solid: null, active: null };

  const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;
  const headerH = () => (bar ? bar.offsetHeight : 56);

  /* where a link should land, already corrected for the bar */
  function targetY(key) {
    if (key === 'top') return 0;
    const gap = 16;
    if (key === 'skills') {
      if (pinMQ.matches) {
        const inv = $('#inventory');
        return inv ? docTop(inv) - headerH() - 48 : 0;
      }
      const opener = $('#pageBack');
      return opener ? docTop(opener) - headerH() + 2 : 0;
    }
    const el = document.getElementById(key);
    if (!el) return null;
    return Math.max(0, docTop(el) - headerH() - gap);
  }

  function go(key, focusTarget) {
    const y = targetY(key);
    if (y == null) return;
    window.scrollTo({ top: y, behavior: App.reduced ? 'auto' : 'smooth' });
    if (!focusTarget) return;
    const el = key === 'top' ? $('#main') : (key === 'skills' ? $('#skills') : document.getElementById(key));
    if (el) {
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    }
  }

  /* ---------- the small-screen "contents" card ---------- */
  function setOpen(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }

  /* ---------- squeeze: collapse to "contents" when the full row won't fit ---------- */
  function fit() {
    if (!bar) return;
    bar.style.setProperty('--brand-w', (brand.offsetWidth + 18) + 'px');
    if (smallMQ.matches) { bar.classList.add('is-compact'); return; }
    bar.classList.remove('is-compact');
    const need = brand.offsetWidth + 18 + list.scrollWidth + right.offsetWidth + 70;
    bar.classList.toggle('is-compact', need > bar.clientWidth);
  }

  function measure() {
    if (!bar) return;
    fit();
    const vh = window.innerHeight;
    const hero = $('.hero');
    if (pinMQ.matches && hero) {
      const heroTop = docTop(hero);
      const heroScroll = Math.max(1, hero.offsetHeight - vh);
      brandY = heroTop + heroScroll * 0.9;
    } else {
      const opener = $('#pageBack');
      brandY = opener ? docTop(opener) - vh * 0.45 : vh;
    }
    marks = links.map((a) => {
      const key = a.dataset.nav;
      let y;
      if (key === 'skills') y = brandY;
      else {
        const el = document.getElementById(key);
        if (!el) return null;
        y = docTop(el);
      }
      return { key, y };
    }).filter(Boolean);
    // leadership & activities has no link: nothing is underlined while you read it
    const lead = document.getElementById('leadership');
    if (lead) marks.push({ key: null, y: docTop(lead) });
    marks.sort((a, b) => a.y - b.y);
  }

  function update(sy, vh) {
    if (!bar) return;
    const hasBrand = sy > brandY;
    if (hasBrand !== state.brand) {
      state.brand = hasBrand;
      document.body.classList.toggle('has-brand', hasBrand);
    }
    const solid = hasBrand || (!pinMQ.matches && sy > 30);
    if (solid !== state.solid) {
      state.solid = solid;
      bar.classList.toggle('is-solid', solid);
    }
    // the section you are reading
    const probe = sy + headerH() + vh * 0.3;
    let cur = null;   // the opening pages: "Ritul Arya" is home, no link underlined
    for (const m of marks) if (probe >= m.y) cur = m.key;
    if (sy + vh >= document.documentElement.scrollHeight - 4) cur = 'contact';
    if (cur !== state.active) {
      state.active = cur;
      links.forEach((a) => {
        if (a.dataset.nav === cur) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    }
  }

  function init() {
    bar = $('#topbar');
    if (!bar) return;
    nav = $('#nav'); brand = $('#brand'); toggle = $('#navToggle'); list = $('#navList');
    left = $('.topbar__left', bar); right = $('.topbar__right', bar);
    links = $$('a[data-nav]', list);

    links.forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      setOpen(false);
      go(a.dataset.nav, true);
    }));
    const toTop = (e) => { e.preventDefault(); setOpen(false); go('top', false); };
    brand.addEventListener('click', toTop);
    const back = $('#backToTop');
    if (back) back.addEventListener('click', toTop);

    toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });
    document.addEventListener('pointerdown', (e) => {
      if (nav.classList.contains('is-open') && !nav.contains(e.target)) setOpen(false);
    });
    list.addEventListener('click', (e) => { if (e.target.closest('.nav__cv a')) setOpen(false); });

    // the publication's very, very long name
    $$('.clip__toggle').forEach((btn) => {
      const long = document.getElementById(btn.getAttribute('aria-controls'));
      const label = $('.clip__toggle-text', btn);
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', String(open));
        long.hidden = !open;
        label.textContent = open ? 'Fold it back up' : 'Click to see the very, very long name';
        App.scroll && App.scroll.remeasure();
      });
    });

    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    measure();
    update(window.scrollY, window.innerHeight);
  }

  App.nav = { init, measure, update, go };
})();
