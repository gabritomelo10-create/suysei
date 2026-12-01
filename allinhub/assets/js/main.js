import { mountBrand, logo } from './brand.js';
import { SYMBOL, PARTS } from './brand-paths.js';
import { initFlight, T as FT } from './flight.js';
import { initPattern } from './pattern.js';
import { initNorthMap } from './northmap.js';

const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

mountBrand();

/* ---------------- scroll suave ---------------- */
let lenis = null;
if (!reduced && Lenis) {
  lenis = new Lenis({ lerp: .1, smoothWheel: true });
  window.__lenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const t = $(a.getAttribute('href')); if (!t) return; e.preventDefault();
  lenis ? lenis.scrollTo(t, { duration: 1.6 }) : t.scrollIntoView({ behavior: 'smooth' });
}));

/* ---------------- loader: o grid do projeto é traçado ---------------- */
const lg = $('#loader-grid');
{
  const s = 23, h = 230, lines = [];
  for (let y = 0; y <= h; y += s) lines.push(`<line x1="0" y1="${y}" x2="400" y2="${y}"/>`);
  for (let x = -100; x <= 400; x += s) lines.push(`<line x1="${x}" y1="${h}" x2="${x + h * .4}" y2="0"/>`);
  const k = 300 / SYMBOL.w;
  lg.innerHTML = `<g opacity=".35">${lines.join('')}</g><path d="${SYMBOL.d}" transform="translate(50 ${(230 - SYMBOL.h * k) / 2}) scale(${k})"/>`;
}
const counter = { v: 0 }, num = $('#loader-num');
gsap.to(lg.querySelectorAll('line'), { strokeDashoffset: 0, duration: 1.4, stagger: .012, ease: 'power2.out' });
gsap.to(lg.querySelector('path'), { opacity: 1, duration: .8, delay: 1.1 });
// nada segura a abertura para sempre: cada espera tem prazo
const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
const loads = [document.fonts.ready, new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r)))].map((p) => Promise.race([p, wait(4000)]));
gsap.to(counter, { v: 90, duration: 1.8, ease: 'power1.out', onUpdate: () => { num.textContent = Math.round(counter.v); } });

/* ---------------- hero: o voo do globo até a placa, conduzido pela rolagem ---------------- */
const flight = initFlight($('#hero-gl')).catch((e) => { console.warn('voo 3D indisponível', e); return null; });
initPattern($('#hero-pattern'));
const caption = $('#hero-caption span');
// legenda do lugar sobrevoado, pelo tempo do voo
const PLACES = [[0, 'Brasil'], [1.5, 'Região Norte'], [2.6, 'Manaus · AM'], [FT.cut + .3, 'All In Hub']];
let place = '';
const setPlace = (t) => {
  const txt = t > FT.end - .9 ? '' : PLACES.reduce((a, [at, n]) => (t >= at ? n : a), '');
  if (txt === place) return; place = txt; caption.textContent = txt;
  $('#hero-caption').classList.toggle('is-off', !txt);
  if (txt) gsap.fromTo(caption, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .5 });
};
let film = null;
function buildFilm(fl) {
  const tl = gsap.timeline({ paused: true });
  if (fl) tl.fromTo(fl.state, { t: 0 }, { t: FT.end, duration: FT.end, ease: 'none', onUpdate: () => setPlace(fl.state.t) }, 0);
  tl.set('#hero-gl', { opacity: 1 }, 0).set('#hero-brand', { opacity: 0 }, 0)
    .fromTo('.hero__flash', { opacity: 0 }, { opacity: 1, duration: .3, ease: 'power2.in', immediateRender: false }, FT.cut - .3).to('.hero__flash', { opacity: 0, duration: .8, ease: 'power2.out' }, FT.cut)
    .fromTo('#hero-brand', { opacity: 0 }, { opacity: 1, duration: .9, ease: 'power2.inOut', immediateRender: false }, FT.end - .7)
    .to('#hero-gl', { opacity: 0, duration: .9 }, FT.end - .4)
    .fromTo('.hero__logo', { scale: 2.1, filter: 'blur(10px)' }, { scale: 1, filter: 'blur(0px)', duration: 1.6, ease: 'power3.out' }, FT.end - .7)
    .fromTo('.hero__be1', { letterSpacing: '1.4em', opacity: 0 }, { letterSpacing: '.62em', opacity: 1, duration: 1.4, ease: 'power3.out' }, FT.end + .3)
    .fromTo('.hero__be2', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }, FT.end + .8)
    .to({}, { duration: .8 }); // a assinatura fica parada um pouco antes de a página seguir
  return tl;
}
let heroST = null;
async function playHero() {
  // se o 3D demorar (aparelho lento, rede), a página abre na assinatura e o voo entra quando ficar pronto
  const fl = await Promise.race([flight, wait(6000, null)]);
  if (!fl) {
    film = buildFilm(null); film.progress(1);
    if (!reduced) flight.then((late) => { if (late) startFlight(late); });
    return;
  }
  startFlight(fl);
}
function startFlight(fl) {
  heroST?.kill();
  film = buildFilm(fl); window.__film = film;
  if (reduced) { film.progress(1); return; }
  // a rolagem é a linha do tempo do voo
  const prog = { v: 0 };
  heroST = ScrollTrigger.create({
    trigger: '#hero', start: 'top top', end: 'bottom bottom',
    onUpdate: (st) => {
      gsap.to(prog, { v: st.progress, duration: .7, ease: 'power2.out', overwrite: true, onUpdate: () => film.progress(prog.v) });
      gsap.to('.hero__hint--start', { opacity: st.progress < .02 ? 1 : 0, duration: .4, overwrite: true });
      gsap.to('.hero__hint--end', { opacity: st.progress > .96 ? 1 : 0, duration: .4, overwrite: true });
      gsap.to('.hero__ui', { autoAlpha: st.progress > .82 ? 0 : 1, duration: .4, overwrite: true });
    },
  });
  film.progress(heroST.progress);
  if (heroST.progress < .02) gsap.to('.hero__hint--start', { opacity: 1, duration: .8, delay: .6 });
}
$('#hero-skip').addEventListener('click', () => { const h = $('#hero'), y = h.offsetTop + h.offsetHeight - innerHeight; lenis ? lenis.scrollTo(y, { duration: 2.4 }) : scrollTo({ top: y, behavior: 'smooth' }); });

Promise.all([...loads, Promise.race([flight, wait(6000)]), wait(1900)]).then(() => {
  gsap.to(counter, { v: 100, duration: .4, onUpdate: () => { num.textContent = Math.round(counter.v); } });
  setTimeout(() => {
    $('#loader').classList.add('is-done'); document.body.classList.remove('is-loading');
    lenis?.start(); playHero(); ScrollTrigger.refresh();
  }, 450);
});

/* ---------------- cursor, magnético, tilt ---------------- */
if (finePointer) {
  const cur = $('.cursor'), dot = $('.cursor__dot'), ring = $('.cursor__ring');
  const pos = { x: innerWidth / 2, y: innerHeight / 2 }, rp = { ...pos };
  addEventListener('pointermove', (e) => { pos.x = e.clientX; pos.y = e.clientY; dot.style.transform = `translate(${pos.x}px,${pos.y}px)`; }, { passive: true });
  gsap.ticker.add(() => { rp.x += (pos.x - rp.x) * .16; rp.y += (pos.y - rp.y) * .16; ring.style.transform = `translate(${rp.x}px,${rp.y}px)`; });
  document.addEventListener('pointerover', (e) => cur.classList.toggle('is-hover', !!e.target.closest('a, button, [data-tilt], [data-lightbox], canvas[data-stage], .compare__box')));
  $$('[data-magnetic]').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: .6, ease: 'elastic.out(1,.4)' }), yTo = gsap.quickTo(el, 'y', { duration: .6, ease: 'elastic.out(1,.4)' });
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * .25); yTo((e.clientY - r.top - r.height / 2) * .3); });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
  $$('[data-tilt]').forEach((el) => {
    const amt = el.dataset.tilt === 'soft' ? 4 : 9;
    gsap.set(el, { transformPerspective: 1000 });
    const rx = gsap.quickTo(el, 'rotationX', { duration: .8, ease: 'power3.out' }), ry = gsap.quickTo(el, 'rotationY', { duration: .8, ease: 'power3.out' });
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; ry((x - .5) * amt * 2); rx(-(y - .5) * amt * 2); el.style.setProperty('--lx', `${x * 100}%`); el.style.setProperty('--ly', `${y * 100}%`); });
    el.addEventListener('pointerleave', () => { rx(0); ry(0); });
  });
}

/* ---------------- nav e progresso ---------------- */
gsap.to('.progress span', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });
let lastY = 0;
ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (s) => { const y = s.scroll(), nav = $('#nav'); nav.classList.toggle('is-hidden', y > lastY && y > 500); nav.classList.toggle('is-solid', y > $('#hero').offsetHeight - innerHeight * 1.2); lastY = y; } });
$$('.nav__links a').forEach((a) => {
  const sec = $(a.getAttribute('href')); if (!sec) return;
  ScrollTrigger.create({ trigger: sec, start: 'top 50%', end: 'bottom 50%', onToggle: (s) => a.classList.toggle('is-active', s.isActive) });
});

/* ---------------- revelações de texto ---------------- */
$$('[data-split]').forEach((el) => {
  // quebra por palavras (mantém as palavras inteiras) e anima cada uma subindo de trás de uma máscara
  const walk = (node) => [...node.childNodes].forEach((n) => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) frag.append(w); else { const o = document.createElement('span'); o.style.cssText = 'display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.06em'; const i = document.createElement('span'); i.className = 'sw'; i.style.display = 'inline-block'; i.textContent = w; o.append(i); frag.append(o); } });
      n.replaceWith(frag);
    } else if (n.nodeType === 1) walk(n);
  });
  walk(el);
  if (!reduced) gsap.from($$('.sw', el), { yPercent: 110, duration: 1.1, stagger: .05, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 86%' } });
});
if (!reduced) ScrollTrigger.batch('[data-reveal]', { start: 'top 88%', once: true, onEnter: (els) => gsap.from(els, { y: 40, opacity: 0, duration: 1.1, stagger: .08, ease: 'expo.out' }) });
$$('[data-words]').forEach((el) => {
  const walk = (node) => [...node.childNodes].forEach((n) => {
    if (n.nodeType === 3) { const frag = document.createDocumentFragment(); n.textContent.split(/(\s+)/).forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) frag.append(w); else { const s = document.createElement('span'); s.className = 'w'; s.textContent = w; frag.append(s); } }); n.replaceWith(frag); }
    else if (n.nodeType === 1) walk(n);
  });
  walk(el);
  const ws = $$('.w', el);
  ScrollTrigger.create({ trigger: el, start: 'top 82%', end: 'bottom 45%', scrub: true, onUpdate: (st) => ws.forEach((w, i) => { w.style.opacity = .14 + .86 * clamp01(st.progress * ws.length * 1.15 - i); }) });
});
// parallax de imagens
$$('[data-parallax]').forEach((el) => {
  const amt = +el.dataset.parallax;
  gsap.fromTo(el, { yPercent: -amt }, { yPercent: amt, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
});

/* ---------------- manifesto: as linhas convergem ---------------- */
(() => {
  const sec = $('#manifesto'), cv = $('#mani-lines'), ctx = cv.getContext('2d'), ps = $$('#mani-text p');
  ps.forEach((p) => { const walk = (node) => [...node.childNodes].forEach((n) => { if (n.nodeType === 3) { const f = document.createDocumentFragment(); n.textContent.split(/(\s+)/).forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) f.append(w); else { const s = document.createElement('span'); s.className = 'mw'; s.style.opacity = .12; s.textContent = w; f.append(s); } }); n.replaceWith(f); } else if (n.nodeType === 1) walk(n); }); walk(p); });
  let W = 0, H = 0, PR = 1, P = 0;
  const L = Array.from({ length: 220 }, (_, i) => ({ a: Math.random() * Math.PI * 2, r: .55 + Math.random() * .6, s: Math.random(), i }));
  const resize = () => { PR = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * PR; cv.height = H * PR; };
  new ResizeObserver(resize).observe(cv); resize();
  function draw(t) {
    ctx.setTransform(PR, 0, 0, PR, 0, 0); ctx.clearRect(0, 0, W, H);
    const narrow = W < 760, fx = narrow ? W * .5 : W * .78, fy = narrow ? H * .82 : H * .5;
    const conv = seg(P, .05, .55), multi = seg(P, .55, .72), expo = seg(P, .72, .9);
    const count = Math.floor(60 + 160 * Math.max(multi, expo * 1.0) + 60 * conv);
    const R = Math.hypot(W, H);
    for (let k = 0; k < Math.min(L.length, count); k++) {
      const l = L[k], a = l.a + Math.sin(t * .0002 + l.i) * .05;
      const x0 = fx + Math.cos(a) * R * l.r, y0 = fy + Math.sin(a) * R * l.r;
      // antes da convergência as linhas são soltas, paralelas à inclinação do grid; depois apontam para o ponto
      const free = 1 - conv, len = .25 + .75 * conv;
      const tx = x0 + (fx - x0) * len, ty = y0 + (fy - y0) * len;
      const px = x0 + Math.cos(-1.19) * 140 * free, py = y0 + Math.sin(-1.19) * 140 * free;
      const ex = tx * conv + px * free, ey = ty * conv + py * free;
      ctx.strokeStyle = `rgba(103,196,101,${.08 + .22 * conv * l.s + .25 * expo * l.s})`; ctx.lineWidth = .6 + l.s * .8 * (1 + expo);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
    }
    const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 60 + 220 * (conv + expo));
    g.addColorStop(0, `rgba(140,240,138,${.15 + .5 * conv})`); g.addColorStop(1, 'rgba(103,196,101,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `rgba(220,255,218,${conv})`; ctx.beginPath(); ctx.arc(fx, fy, 3 + 4 * expo, 0, 7); ctx.fill();
  }
  let vis = false; new IntersectionObserver(([e]) => { vis = e.isIntersecting; }).observe(cv);
  (function loop(t) { requestAnimationFrame(loop); if (vis) draw(t); })(0);
  const n = ps.length;
  ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: (st) => {
    P = st.progress;
    ps.forEach((p, i) => {
      const a = i / n, b = (i + 1) / n, local = seg(P, a, b);
      const vis = i === n - 1 ? seg(P, a, a + .03) : seg(P, a, a + .03) * (1 - seg(P, b - .025, b));
      p.style.opacity = vis; p.style.transform = `translateY(${(1 - seg(P, a, a + .04)) * 40 - seg(P, b - .025, b) * 40 * (i < n - 1)}px)`;
      const ws = $$('.mw', p); ws.forEach((w, k) => { w.style.opacity = .12 + .88 * clamp01(local * 1.6 * ws.length - k); });
    });
  } });
})();

/* ---------------- pilares: scroll horizontal ---------------- */
(() => {
  const track = $('#pillars-track'), bar = $('#pillars-bar');
  const dist = () => Math.max(0, track.scrollWidth - innerWidth);
  gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '.pillars', pin: '.pillars__pin', start: 'top top', end: () => `+=${dist() + innerHeight * .4}`, scrub: 1, invalidateOnRefresh: true, onUpdate: (s) => { bar.style.transform = `scaleX(${s.progress})`; } } });
  $$('.poster', track).forEach((p, i) => gsap.from(p, { opacity: 0, y: 80, rotationY: -12, duration: 1.2, delay: i * .08, ease: 'expo.out', scrollTrigger: { trigger: '.pillars', start: 'top 70%' } }));
})();

/* ---------------- comparação ---------------- */
(() => {
  const box = $('#compare'), handle = $('#compare-handle');
  let drag = false;
  const set = (x) => { const r = box.getBoundingClientRect(), v = Math.max(4, Math.min(96, (x - r.left) / r.width * 100)); box.style.setProperty('--x', v + '%'); handle.setAttribute('aria-valuenow', Math.round(v)); };
  box.addEventListener('pointerdown', (e) => { drag = true; box.setPointerCapture(e.pointerId); set(e.clientX); });
  box.addEventListener('pointermove', (e) => { if (drag) set(e.clientX); });
  box.addEventListener('pointerup', () => { drag = false; });
  handle.addEventListener('keydown', (e) => { const v = parseFloat(box.style.getPropertyValue('--x')) || 50; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const n = Math.max(4, Math.min(96, v + (e.key === 'ArrowLeft' ? -5 : 5))); box.style.setProperty('--x', n + '%'); } });
  // convite: a cortina abre sozinha ao entrar na tela
  const o = { v: 92 };
  if (innerWidth > 760) ScrollTrigger.create({ trigger: box, start: 'top 70%', once: true, onEnter: () => gsap.fromTo(o, { v: 92 }, { v: 38, duration: 1.8, ease: 'expo.inOut', onUpdate: () => box.style.setProperty('--x', o.v + '%') }) });
})();

/* ---------------- a casa: A • I • H se juntam ---------------- */
(() => {
  const svg = $('#casa-svg'), steps = $$('#casa-steps li');
  const NS = 'http://www.w3.org/2000/svg';
  svg.innerHTML = `
    <defs>
      ${Object.entries(PARTS).map(([k, pts]) => `<clipPath id="cp-${k}"><polygon points="${pts}"/></clipPath>`).join('')}
      <linearGradient id="casa-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#67C465"/><stop offset="1" stop-color="#00602E"/></linearGradient>
    </defs>
    <line class="guide" id="casa-ground" x1="-80" y1="${SYMBOL.h + 2}" x2="1080" y2="${SYMBOL.h + 2}"/>
    <g id="casa-parts">
      ${['a', 'i', 'h'].map((k) => `<g class="part" data-k="${k}"><path d="${SYMBOL.d}" clip-path="url(#cp-${k})" fill="#00602E"/></g>`).join('')}
    </g>
    <path id="casa-outline" d="${SYMBOL.d}" fill="none" stroke="#67C465" stroke-width="6" stroke-linejoin="round"/>
    <g id="casa-labels">
      <text class="lbl" x="250" y="-90">A</text><text class="lbl" x="440" y="-90">I</text><text class="lbl" x="690" y="-90">H</text>
    </g>
    <g id="casa-dims" fill="none" stroke="#2A2E31" stroke-width="2">
      <path d="M0 ${SYMBOL.h + 40} V${SYMBOL.h + 70} M1000 ${SYMBOL.h + 40} V${SYMBOL.h + 70} M0 ${SYMBOL.h + 55} H1000"/>
      <text x="500" y="${SYMBOL.h + 110}" fill="#2A2E31" stroke="none" font-size="30" font-weight="700" text-anchor="middle" letter-spacing="6">A • I • H = CASA</text>
    </g>`;
  const parts = $$('.part', svg), labels = $$('#casa-labels text', svg), outline = $('#casa-outline', svg), dims = $('#casa-dims', svg), ground = $('#casa-ground', svg);
  const len = outline.getTotalLength(); outline.style.strokeDasharray = len;
  const off = { a: [-330, 40, 0], i: [0, -40, 0], h: [330, 40, 0] };
  ScrollTrigger.create({ trigger: '.casa', start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: (st) => {
    const p = st.progress, join = gsap.parseEase('expo.inOut')(seg(p, .22, .5)), draw = seg(p, .5, .72), fill = seg(p, .62, .8), end = seg(p, .78, .95);
    // as letras se aproximam e se sobrepõem: onde o I é compartilhado, a cor se soma até virar um bloco só
    $('#casa-parts', svg).setAttribute('transform', `translate(500 300) scale(${.8 + .2 * join}) translate(-500 -300)`);
    $('#casa-labels', svg).setAttribute('transform', `translate(500 300) scale(${.8 + .2 * join}) translate(-500 -300)`);
    parts.forEach((g) => { const [x, y] = off[g.dataset.k], k = 1 - join; g.setAttribute('transform', `translate(${x * k} ${y * k})`); g.firstElementChild.setAttribute('fill', fill > 0 ? 'url(#casa-g)' : '#00602E'); g.style.opacity = join < 1 ? .78 : .78 + .22 * fill; });
    labels.forEach((l, i) => { l.style.opacity = 1 - seg(p, .3, .48); const [x, y] = off[['a', 'i', 'h'][i]]; l.setAttribute('transform', `translate(${x * (1 - join)} ${y * (1 - join)})`); });
    outline.style.strokeDashoffset = len * (1 - draw); outline.style.opacity = draw * (1 - fill * .7);
    ground.style.opacity = seg(p, .45, .6);
    dims.style.opacity = end;
    const i = p < .22 ? 0 : p < .5 ? 1 : p < .78 ? 2 : 3;
    steps.forEach((s, k) => s.classList.toggle('is-active', k === i));
  } });
})();

/* ---------------- versões ---------------- */
(() => {
  const cv = $('#versions-canvas'), box = $('#versions-logo'), label = $('#versions-label');
  let v = 'horizontal', bg = 'light';
  const scheme = { light: '', dark: '-dark', green: '-white', gold: '-gold' };
  const names = { light: 'positiva', dark: 'negativa', green: 'monocromática branca', gold: 'dourada (premium)' };
  const vn = { horizontal: 'Horizontal', vertical: 'Vertical', symbol: 'Símbolo' };
  const render = () => {
    const kind = v === 'symbol' ? { light: 'symbol-deep', dark: 'symbol', green: 'symbol-white', gold: 'symbol-gold' }[bg] : v + scheme[bg];
    box.dataset.v = v; box.innerHTML = logo(kind); cv.dataset.bg = bg; label.textContent = `${vn[v]} · ${names[bg]}`;
    gsap.fromTo(box, { scale: .92, opacity: 0 }, { scale: 1, opacity: 1, duration: .9, ease: 'expo.out' });
  };
  $$('[data-v]').forEach((b) => b.addEventListener('click', () => { v = b.dataset.v; $$('[data-v]').forEach((x) => x.classList.toggle('is-active', x === b)); render(); }));
  $$('[data-bg]').forEach((b) => b.addEventListener('click', () => { bg = b.dataset.bg; $$('[data-bg]').forEach((x) => x.classList.toggle('is-active', x === b)); render(); }));
  render();
})();

/* ---------------- o verde: o mapa do Norte conduzido pela rolagem ---------------- */
(() => {
  const map = initNorthMap($('#north-map')), steps = $$('#verde-steps li'), ticks = $$('.verde__ticks span');
  ScrollTrigger.create({ trigger: '#verde-story', start: 'top top', end: 'bottom bottom', onUpdate: (st) => {
    const p = st.progress; map.setProgress(p);
    const i = p < .34 ? 0 : p < .64 ? 1 : 2;
    steps.forEach((s, k) => s.classList.toggle('is-active', k === i)); ticks.forEach((t, k) => t.classList.toggle('is-on', k <= i));
  } });
})();

/* ---------------- cores ---------------- */
const toast = $('#toast'); let toastT;
$$('.swatch').forEach((s) => s.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(s.dataset.hex); toast.textContent = `${s.dataset.hex} copiado`; } catch { toast.textContent = s.dataset.hex; }
  toast.classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('is-on'), 1800);
}));
gsap.from('.swatch', { y: 60, opacity: 0, stagger: .06, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.palette', start: 'top 80%' } });
(() => {
  const bar = $('#ratio-bar'), input = $('#ratio-input'), n = $('#ratio-n'), g = $('#ratio-g'), verdict = $('#ratio-verdict');
  const upd = () => { const r = +input.value; bar.style.setProperty('--r', r); n.textContent = `${100 - r}%`; g.textContent = `${r}%`;
    verdict.classList.toggle('is-off', r > 40 || r < 15);
    verdict.textContent = r > 40 ? 'Verde demais: ele passa a dominar e perde a força de destaque.' : r < 15 ? 'Verde de menos: a marca perde energia e reconhecimento.' : 'Na medida: o verde como energia e destaque.'; };
  input.addEventListener('input', upd); upd();
})();

/* ---------------- tipografia ---------------- */
(() => {
  const text = $('#tt-text'), w = $('#tt-weight'), size = $('#tt-size'), out = $('#tt-out'), wl = $('#tt-wlabel'), sl = $('#tt-slabel');
  const weights = [[200, 'Extralight'], [300, 'Light'], [400, 'Regular'], [600, 'Semibold'], [700, 'Bold'], [800, 'Extrabold']];
  let tcase = 'upper';
  const render = () => { const [fw, name] = weights[+w.value]; out.textContent = text.value || ' '; out.style.fontWeight = fw; out.style.fontSize = `min(${size.value}px, 11vw)`; out.style.textTransform = tcase === 'upper' ? 'uppercase' : 'none'; wl.textContent = name; sl.textContent = `${size.value} px`; };
  [text, w, size].forEach((el) => el.addEventListener('input', render));
  $$('[data-case]').forEach((b) => b.addEventListener('click', () => { tcase = b.dataset.case; $$('[data-case]').forEach((x) => x.classList.toggle('is-active', x === b)); render(); }));
  render();
  gsap.from('#typo-weights span', { y: 60, opacity: 0, stagger: .07, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '#typo-weights', start: 'top 85%' } });
})();

/* ---------------- pattern ---------------- */
(() => {
  const sec = $('#pattern'), pat = initPattern($('#pattern-canvas'));
  $$('[data-pt]').forEach((b) => b.addEventListener('click', () => { sec.dataset.pt = b.dataset.pt; pat.setMode(b.dataset.pt); $$('[data-pt]').forEach((x) => x.classList.toggle('is-active', x === b)); }));
  const mono = $('#pattern-mono');
  mono.addEventListener('click', () => { const on = mono.getAttribute('aria-pressed') !== 'true'; mono.setAttribute('aria-pressed', on); pat.setMono(on); });
  ScrollTrigger.create({ trigger: sec, start: 'top 75%', onEnter: () => pat.rebuild() });
  // ao chegar na seção, o monograma aparece sozinho uma vez
  ScrollTrigger.create({ trigger: sec, start: 'top 30%', once: true, onEnter: () => { mono.setAttribute('aria-pressed', 'true'); pat.setMono(true); } });
})();

/* ---------------- tom de voz ---------------- */
$$('.vpair').forEach((b) => {
  b.addEventListener('click', () => { if (!finePointer) b.classList.toggle('is-on'); });
  // no toque não há hover: a frase certa aparece quando o cartão chega ao meio da tela
  if (!finePointer) ScrollTrigger.create({ trigger: b, start: 'top 62%', end: 'bottom 20%', onToggle: (st) => b.classList.toggle('is-on', st.isActive) });
});

/* ---------------- ecossistema ---------------- */
(() => {
  const data = [
    ['Educação', 'Educação cria repertório e método.', 'O Hub dá forma e palco para isso virar workshop, imersão, treinamento corporativo, certificação e aula aberta.', 'Educação deixa de ser produto e vira experiência recorrente e escalável.'],
    ['Consultoria', 'Consultoria define direção, plano e execução.', 'O Hub vira o ambiente de implementação e ativação: reuniões ampliadas, apresentações, kickoffs, eventos de posicionamento.', 'A consultoria não fica no PowerPoint: aparece no mundo, com entrega.'],
    ['Cast', 'O Cast gera mídia, narrativa e distribuição.', 'O Hub oferece ambiente e estrutura para gravar com qualidade e transforma episódios em encontros, debates e eventos ao vivo.', 'O Cast ganha presença física; o Hub ganha alcance contínuo.'],
    ['Club', 'O Club é conexão, confiança e oportunidade.', 'O Hub é vantagem e materialização: prioridade, condições especiais e um lugar para o membro colocar seus projetos na rua com força.', 'O Club vira mais do que networking: vira plataforma real de ação.'],
  ];
  const panel = $('#eco-panel'), nodes = $$('.eco__node');
  const show = (i) => {
    const [n, a, b, c] = data[i];
    nodes.forEach((x, k) => x.classList.toggle('is-active', k === i));
    panel.innerHTML = `<span class="eyebrow">Hub ↔ ${n}</span><h3>All In <span>${n}</span></h3><dl><dt>A frente</dt><dd>${a}</dd><dt>O Hub</dt><dd>${b}</dd><dt>Efeito no Group</dt><dd class="eco__effect">${c}</dd></dl>`;
    gsap.from(panel.children, { y: 20, opacity: 0, stagger: .06, duration: .7, ease: 'expo.out' });
  };
  nodes.forEach((b, i) => b.addEventListener('click', () => show(i)));
  show(0);
  gsap.from('.eco__node', { scale: 0, duration: 1, stagger: .1, ease: 'elastic.out(1,.6)', scrollTrigger: { trigger: '#eco-map', start: 'top 75%' } });
})();

/* ---------------- aplicações: palcos 3D sob demanda ---------------- */
$$('.appcat').forEach((sec) => {
  const canvas = $('canvas[data-stage]', sec), tip = $('.appcat__tip', sec), btns = $$('.aobj', sec);
  if (canvas) ScrollTrigger.create({ trigger: sec, start: 'top 160%', once: true, onEnter: () => import('./stage3d.js').then(async ({ createStage }) => {
    try {
      const st = await createStage(canvas, canvas.dataset.stage.split(','), { tip });
      btns.forEach((b) => b.addEventListener('click', () => { btns.forEach((x) => { const on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-pressed', on); }); st.show(+b.dataset.obj); }));
    } catch (err) { console.warn('3D indisponível', err); if (tip) tip.textContent = 'Visualização 3D indisponível neste navegador'; }
  }) });
  gsap.from($$('.aphoto', sec), { y: 70, opacity: 0, stagger: .08, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: $('.appcat__photos', sec), start: 'top 88%' } });
  gsap.from($('.appcat__head', sec).children, { y: 50, opacity: 0, stagger: .1, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: sec, start: 'top 80%' } });
});
// galerias deslizantes no celular
$$('.appcat__photos').forEach((g) => {
  const bar = document.createElement('p'); bar.className = 'appcat__swipe'; bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = `<span>Deslize</span><i><b></b></i><span class="appcat__count">1/${g.children.length}</span>`;
  g.after(bar);
  const count = bar.querySelector('.appcat__count'), kids = [...g.children];
  const upd = () => { const max = g.scrollWidth - g.clientWidth; if (max <= 0) return; bar.style.setProperty('--sp', Math.max(.08, g.scrollLeft / max)); const i = Math.round(g.scrollLeft / max * (kids.length - 1)); count.textContent = `${i + 1}/${kids.length}`; };
  g.addEventListener('scroll', upd, { passive: true });
});

/* ---------------- síntese: os andares sobem ---------------- */
(() => {
  const floors = $$('#synth-tower .floor'), end = $('#synth-end');
  ScrollTrigger.create({ trigger: '.synth', start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: (st) => {
    const p = st.progress;
    floors.forEach((f, i) => { const k = gsap.parseEase('expo.out')(seg(p, .08 + i * .14, .24 + i * .14)); f.style.opacity = k; f.style.transform = `translateY(${(1 - k) * -140}px) rotateX(${(1 - k) * -50}deg)`; });
    end.style.opacity = seg(p, .82, .95); end.style.transform = `translateY(${(1 - seg(p, .82, .95)) * 20}px)`;
  } });
})();

/* ---------------- toque: equivalentes dos efeitos de cursor ---------------- */
if (!finePointer && !reduced) {
  $$('[data-tilt]').forEach((el) => gsap.fromTo(el, { transformPerspective: 900, rotationX: 7, rotationY: -2 }, { rotationX: -4, rotationY: 2, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: .6 } }));
}

/* ---------------- lightbox ---------------- */
(() => {
  const lb = $('#lightbox'), img = $('img', lb), cap = $('.lightbox__cap', lb);
  let list = [], idx = 0;
  const open = (i) => { idx = (i + list.length) % list.length; const f = list[idx], im = $('img', f); img.src = im.currentSrc || im.src; img.alt = im.alt; cap.textContent = $('figcaption', f)?.innerText.replace('\n', ' · ') || ''; lb.classList.add('is-open'); lb.setAttribute('aria-hidden', 'false'); lenis?.stop(); };
  const close = () => { lb.classList.remove('is-open'); lb.setAttribute('aria-hidden', 'true'); lenis?.start(); };
  $$('[data-lightbox]').forEach((f) => { const go = () => { list = $$('[data-lightbox]', f.closest('section') || document); open(list.indexOf(f)); }; f.addEventListener('click', go); f.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); });
  $('.lightbox__close', lb).addEventListener('click', close);
  $('.lightbox__nav--prev', lb).addEventListener('click', () => open(idx - 1));
  $('.lightbox__nav--next', lb).addEventListener('click', () => open(idx + 1));
  lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
  addEventListener('keydown', (e) => { if (!lb.classList.contains('is-open')) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') open(idx + 1); if (e.key === 'ArrowLeft') open(idx - 1); });
})();

addEventListener('load', () => ScrollTrigger.refresh());
