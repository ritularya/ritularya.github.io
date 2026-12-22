// Extra motion: smooth scrolling, parallax, tilt and a cursor ribbon
(() => {
if (!window.gsap || !window.ScrollTrigger || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
gsap.registerPlugin(ScrollTrigger);
const all = s => document.querySelectorAll(s);
const colors = [C.p, C.l, C.u, C.m, C.y];

if (window.Lenis) {
  const lenis = new Lenis({ lerp: 0.08 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  document.documentElement.style.scrollBehavior = 'auto';
  all('a[href^="#"]').forEach(a => a.onclick = e => { e.preventDefault(); lenis.scrollTo(a.getAttribute('href')); });
}

// Name drops in letter by letter
const h1 = document.querySelector('h1');
h1.setAttribute('aria-label', h1.textContent);
h1.innerHTML = [...h1.textContent].map(c => `<span aria-hidden="true">${c}</span>`).join('');
gsap.from('h1 span', { y: -140, rotation: () => gsap.utils.random(-60, 60), opacity: 0, stagger: 0.07, duration: 1.4, ease: 'elastic.out(1,0.5)' });

const hero = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
gsap.to('.hero h1', { y: 140, scale: 0.85, ease: 'none', scrollTrigger: hero });
gsap.to('.hero p, .hero .btn', { y: 70, opacity: 0, ease: 'none', scrollTrigger: hero });

all('h2').forEach(h => gsap.from(h, { x: -90, opacity: 0, scrollTrigger: { trigger: h, start: 'top 92%', end: 'top 60%', scrub: 1 } }));
all('.chips.rv').forEach(c => gsap.from(c.querySelectorAll('span'), { scale: 0, rotation: -25, stagger: 0.05, ease: 'back.out(2)', scrollTrigger: { trigger: c, start: 'top 85%' } }));

all('section:not(.unwrap)').forEach((s, i) => {
  const b = document.createElement('i');
  b.className = 'blob';
  b.style.cssText = `${i % 2 ? 'left' : 'right'}:4%;top:${10 + i * 8}%;background:${colors[i % 5]}`;
  s.prepend(b);
  gsap.fromTo(b, { y: -80 }, { y: 120, ease: 'none', scrollTrigger: { trigger: s, start: 'top bottom', end: 'bottom top', scrub: 1.5 } });
});

if (!matchMedia('(pointer: fine)').matches) return;

all('.card').forEach(c => {
  gsap.set(c, { transformPerspective: 900 });
  const rx = gsap.quickTo(c, 'rotationX', { duration: 0.5 }), ry = gsap.quickTo(c, 'rotationY', { duration: 0.5 });
  c.onpointermove = e => { const r = c.getBoundingClientRect(); ry((e.clientX - r.left) / r.width * 8 - 4); rx(4 - (e.clientY - r.top) / r.height * 8); };
  c.onpointerleave = () => { rx(0); ry(0); };
});

all('.btn').forEach(b => {
  const x = gsap.quickTo(b, 'x', { duration: 0.4 }), y = gsap.quickTo(b, 'y', { duration: 0.4 });
  b.onpointermove = e => { const r = b.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * 0.25); y((e.clientY - r.top - r.height / 2) * 0.25); };
  b.onpointerleave = () => { x(0); y(0); };
});

const cv = document.createElement('canvas');
cv.id = 'trail';
cv.setAttribute('aria-hidden', 'true');
document.body.append(cv);
const ctx = cv.getContext('2d'), mouse = { x: -99, y: -99 };
const points = Array.from({ length: 22 }, () => ({ x: -99, y: -99 }));
const size = () => { cv.width = innerWidth; cv.height = innerHeight; };
size();
addEventListener('resize', size);
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
gsap.ticker.add(() => {
  ctx.clearRect(0, 0, cv.width, cv.height);
  let target = mouse;
  points.forEach((p, i) => {
    p.x += (target.x - p.x) * 0.35;
    p.y += (target.y - p.y) * 0.35;
    target = p;
    const s = Math.ceil((22 - i) / 2);
    ctx.globalAlpha = 1 - i / 24;
    ctx.fillStyle = colors[i % 5];
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  });
});
})();
