// Motion de apresentação da marca Suysei (1920×1080).
// Tudo é uma única timeline GSAP pausada; os canvases (cometa, cachoeira, pinceladas) são funções do tempo,
// então qualquer quadro pode ser renderizado exatamente (window.__motion.seek(t)) para gerar o vídeo.
import { KoiPainter } from '../assets/js/koi-painter.js';
import { wordmark, kanjiChar, casa } from '../assets/js/brand.js';
import M from '../assets/js/map-data.js';

const { gsap } = window;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const smooth = (x) => x * x * (3 - 2 * x);
const RENDER = /[?&]render/.test(location.search);
if (RENDER) document.body.classList.add('is-render');

// ---------- utilidades ----------
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function splitWords(el) {
  const walk = (node) => [...node.childNodes].forEach((n) => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((w) => {
        if (!w) return;
        if (/^\s+$/.test(w)) frag.append(' ');
        else { const s = document.createElement('span'); s.className = 'w'; s.textContent = w; frag.append(s); }
      });
      n.replaceWith(frag);
    } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
  });
  walk(el);
  return $$('.w', el);
}
const wordsIn = (tl, el, at, { stagger = .06, dur = 1.1 } = {}) =>
  tl.from(splitWords(el), { y: 46, opacity: 0, filter: 'blur(12px)', duration: dur, stagger, ease: 'expo.out' }, at);
function lockup(root, color) {
  const word = $('.lockup__word', root), kj = $('.lockup__kanji', root), cs = $('.lockup__casa', root);
  word.append(wordmark()); cs.append(casa());
  for (let i = 0; i < 5; i++) kj.append(kanjiChar(i));
  return { koi: new KoiPainter($('.lockup__koi', root), { color }), word, kanji: $$('svg', kj), casa: cs };
}

// ---------- peças ----------
const sym = lockup($('#lockup'), '#bc1621');
const sign = lockup($('#sign-lockup'), '#7d0d15');
const seal = new KoiPainter($('#seal-koi'), { color: '#ffffff' });
$('#seal-word').append(wordmark());

// mapa da travessia
const [tx, ty] = M.tokyo, [sx, sy] = M.sp;
$('#map').innerHTML = `
  <svg viewBox="0 0 ${M.w} ${M.h}" preserveAspectRatio="xMidYMid slice">
    <defs>
      <radialGradient id="gl"><stop offset="0" stop-color="#ff2a37" stop-opacity=".7"/><stop offset="1" stop-color="#ff2a37" stop-opacity="0"/></radialGradient>
      <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
    </defs>
    <g id="cam" style="transform-origin:${tx}px ${ty}px">
      ${[-1, 0, 1].map((i) => `<line x1="0" x2="${M.w}" y1="${M.equator + i * M.tropic}" y2="${M.equator + i * M.tropic}" stroke="rgba(233,233,233,.06)" stroke-dasharray="2 8"/>`).join('')}
      <path d="${M.land}" fill="#202020" filter="url(#rough)"/>
      <path id="jp" d="${M.japan}" fill="#bc1621" filter="url(#rough)"/>
      <path id="br" d="${M.brazil}" fill="#3a1418" filter="url(#rough)"/>
      <circle id="gl-jp" cx="${tx}" cy="${ty}" r="80" fill="url(#gl)"/>
      <circle id="gl-br" cx="${sx}" cy="${sy}" r="120" fill="url(#gl)" opacity="0"/>
      <path id="route-dots" d="M${tx},${ty} C520,-60 1180,120 ${sx},${sy}" fill="none" stroke="rgba(201,164,92,.35)" stroke-width="2" stroke-dasharray="1 9" stroke-linecap="round"/>
      <path id="route" d="M${tx},${ty} C520,-60 1180,120 ${sx},${sy}" fill="none" stroke="#ff2a37" stroke-width="3.5" stroke-linecap="round"/>
      <circle id="head" r="7" fill="#fff"/><circle id="head-gl" r="34" fill="url(#gl)"/>
      <g font-family="Barlow, sans-serif" font-size="15" font-weight="600" letter-spacing="4" fill="#e9e9e9">
        <text id="lb-jp" x="${tx + 22}" y="${ty - 18}">TÓQUIO</text>
        <text id="lb-br" x="${sx - 150}" y="${sy + 42}" opacity="0">SÃO PAULO</text>
      </g>
    </g>
  </svg>`;
const route = $('#route'), RL = route.getTotalLength();
route.style.strokeDasharray = RL; route.style.strokeDashoffset = RL;

// aplicações
const APPS = [['fachada', 'Fachada'], ['noren', 'Noren'], ['pratos', 'Mesa posta'], ['sacola-preta', 'Embalagens'], ['caixa-delivery', 'Delivery'], ['uniforme-black', 'Uniforme'], ['carta-drinks-capa', 'Carta de drinks'], ['envelope-cartao', 'Papelaria']];
$('#apps-reel').innerHTML = APPS.map(([f]) => `<div class="shot"><img src="assets/img/mockups/${f}.webp" alt=""></div>`).join('');
$('#apps-total').textContent = String(APPS.length).padStart(2, '0');

// ---------- canvases: funções do tempo ----------
const cCtx = $('#comet-cv').getContext('2d'), fCtx = $('#fall-cv').getContext('2d');
const stars = (() => { const r = rng(3); return Array.from({ length: 260 }, () => ({ x: r() * 1920, y: r() * 1080, s: r() * 1.6 + .3, a: r() * .5 + .15, ph: r() * 6.28 })); })();
const sparks = (() => { const r = rng(9); return Array.from({ length: 420 }, (_, i) => ({ u: i / 420, dx: (r() - .5) * 2, dy: (r() - .3) * 2, s: r() * 2.2 + .5, life: r() * 1.4 + .6 })); })();
const cb = (u) => { // trajetória do cometa (bezier cúbica)
  const p = [[-260, 180], [620, 40], [1240, 520], [2240, 900]], v = 1 - u;
  const f = (i) => v * v * v * p[0][i] + 3 * v * v * u * p[1][i] + 3 * v * u * u * p[2][i] + u * u * u * p[3][i];
  return [f(0), f(1)];
};
function drawComet(t) {
  const c = cCtx; c.clearRect(0, 0, 1920, 1080);
  for (const s of stars) { c.globalAlpha = s.a * (.6 + .4 * Math.sin(t * 2 + s.ph)); c.fillStyle = '#fff'; c.fillRect(s.x, s.y, s.s, s.s); }
  c.globalAlpha = 1;
  const FLY = [.2, 3.6], u = smooth(seg(t, ...FLY)), dur = FLY[1] - FLY[0];
  if (u <= 0) return;
  c.globalCompositeOperation = 'lighter';
  // centelhas que ficam para trás
  for (const p of sparks) {
    if (p.u > u) break;
    const age = (u - p.u) * dur + Math.max(0, t - FLY[1]);
    if (age > p.life) continue;
    const [x, y] = cb(p.u), k = 1 - age / p.life;
    c.fillStyle = `rgba(255,${120 + 100 * k | 0},${80 * k | 0},${k * .9})`;
    c.beginPath(); c.arc(x + p.dx * age * 60, y + p.dy * age * 40 + age * age * 30, p.s * k, 0, 7); c.fill();
  }
  // cauda
  const fade = 1 - seg(t, FLY[1], FLY[1] + 1.2);
  for (let k = 70; k >= 0; k--) {
    const uu = u - k * .0045; if (uu < 0) continue;
    const [x, y] = cb(uu), q = 1 - k / 70;
    c.strokeStyle = `rgba(255,${60 + 160 * q | 0},${40 + 80 * q | 0},${q * q * .5 * fade})`;
    const [x2, y2] = cb(Math.max(0, uu - .0045));
    c.lineWidth = 2 + q * q * 16; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x2, y2); c.lineTo(x, y); c.stroke();
  }
  if (u < 1) {
    const [hx, hy] = cb(u), g = c.createRadialGradient(hx, hy, 0, hx, hy, 90);
    g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(.12, 'rgba(255,210,150,.9)'); g.addColorStop(.4, 'rgba(255,42,55,.35)'); g.addColorStop(1, 'rgba(255,42,55,0)');
    c.fillStyle = g; c.beginPath(); c.arc(hx, hy, 90, 0, 7); c.fill();
  }
  c.globalCompositeOperation = 'source-over';
}
const streams = (() => { const r = rng(21); return Array.from({ length: 230 }, () => { const x = 820 + (r() - .5) * 1300 * (r() < .7 ? .55 : 1); return { x, len: 120 + r() * 360, sp: 1100 + r() * 900, ph: r() * 3000, a: .04 + r() * .2, w: .6 + r() * 2.4 }; }); })();
function drawFall(lt) {
  const c = fCtx; c.clearRect(0, 0, 1920, 1080);
  for (const s of streams) {
    const y = ((s.ph + lt * s.sp) % (1080 + s.len)) - s.len;
    const g = c.createLinearGradient(0, y, 0, y + s.len);
    g.addColorStop(0, 'rgba(233,233,233,0)'); g.addColorStop(1, `rgba(233,233,233,${s.a})`);
    c.strokeStyle = g; c.lineWidth = s.w; c.beginPath(); c.moveTo(s.x, y); c.lineTo(s.x, y + s.len); c.stroke();
  }
  const m = c.createRadialGradient(960, 1150, 0, 960, 1150, 900);
  m.addColorStop(0, 'rgba(233,233,233,.22)'); m.addColorStop(1, 'rgba(233,233,233,0)');
  c.fillStyle = m; c.fillRect(0, 0, 1920, 1080);
}

// ---------- roteiro ----------
const S = { comet: [0, 6.2], mani: [6, 12.6], origin: [12.4, 19.4], map: [19.2, 27], legend: [26.8, 35.2], symbol: [35, 44.4], colors: [44.2, 50.4], type: [50.2, 55.6], pattern: [55.4, 60.2], apps: [60, 70], sign: [69.8, 76.4], credit: [76.2, 80.6] };
const DURATION = 80.6;
const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } });
const scene = (id, [a, b], { fin = .6, fout = .6, noIn = false } = {}) => {
  const el = `#s-${id}`;
  if (noIn) tl.set(el, { autoAlpha: 1 }, a); else tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: fin, ease: 'none' }, a);
  tl.to(el, { autoAlpha: 0, duration: fout, ease: 'none' }, b - fout);
};

// 1. cometa
scene('comet', S.comet, { noIn: true });
tl.from('#comet-kj', { opacity: 0, scale: 1.25, filter: 'blur(24px)', duration: 1.8, ease: 'expo.out' }, 2.6)
  .from('#comet-cap', { opacity: 0, y: 24, letterSpacing: '.9em', duration: 1.6, ease: 'expo.out' }, 3.3)
  .to('.comet__txt', { scale: 1.04, duration: 6, ease: 'none' }, 0);

// 2. manifesto
scene('mani', S.mani);
tl.from('#s-mani .kicker', { opacity: 0, y: 20, duration: 1 }, 6.3);
wordsIn(tl, $('#mani-h'), 6.6, { stagger: .07, dur: 1.2 });
tl.fromTo('#mani-h', { scale: 1 }, { scale: 1.04, duration: 6.6, ease: 'none', transformOrigin: '0 50%' }, 6);

// 3. origem
scene('origin', S.origin);
tl.fromTo('#origin-photo', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.4, ease: 'power3.inOut' }, 12.4)
  .fromTo('#origin-photo img', { scale: 1.22 }, { scale: 1, duration: 7, ease: 'none' }, 12.4)
  .from('#origin-year', { opacity: 0, y: 80, duration: 1.4, ease: 'expo.out' }, 13.1)
  .from('#origin-k', { opacity: 0, y: 20, duration: 1 }, 13.7);
wordsIn(tl, $('#origin-1'), 14.5);
wordsIn(tl, $('#origin-2'), 16.2);

// 4. travessia
scene('map', S.map, { fin: .8 });
tl.fromTo('#cam', { scale: 1.9 }, { scale: 1, duration: 5.2, ease: 'power2.inOut' }, 19.2)
  .to(route, { strokeDashoffset: 0, duration: 3.8, ease: 'power1.inOut' }, 20.2)
  .from('#route-dots', { opacity: 0, duration: 1 }, 20.2)
  .to('#gl-br', { opacity: 1, duration: 1 }, 23.8)
  .to('#br', { fill: '#bc1621', duration: 1, ease: 'none' }, 23.8)
  .to('#lb-br', { opacity: 1, duration: .8 }, 24.1)
  .from('#map-k', { opacity: 0, y: 20, duration: 1 }, 20.6);
wordsIn(tl, $('#map-h'), 21.1, { stagger: .05 });
const headAt = { u: 0 };
tl.to(headAt, { u: 1, duration: 3.8, ease: 'power1.inOut' }, 20.2);

// 5. a lenda
scene('legend', S.legend);
gsap.set('#legend-koi', { y: 1150, rotation: 0 });
tl.to('#legend-koi', { y: 430, duration: 3.2, ease: 'power2.out' }, 27)
  .to('#legend-koi', { keyframes: [{ y: 470, rotation: 4, duration: .5 }, { y: 400, rotation: -5, duration: .6 }, { y: 455, rotation: 3, duration: .5 }, { y: 380, rotation: -2, duration: .5 }], ease: 'sine.inOut' }, 30.2)
  .to('#legend-koi', { y: -720, rotation: -14, duration: 1.6, ease: 'power3.in' }, 32.4)
  .from('#legend-k', { opacity: 0, y: 20, duration: 1 }, 27.3);
wordsIn(tl, $('#legend-1'), 27.7, { stagger: .07 });
tl.to('#legend-1', { opacity: 0, y: -40, filter: 'blur(10px)', duration: .7, ease: 'power2.in' }, 30.9);
wordsIn(tl, $('#legend-2'), 31.4, { stagger: .07 });

// 6. o símbolo
scene('symbol', S.symbol);
tl.from('#sym-k', { opacity: 0, y: 20, duration: 1 }, 35.3)
  .fromTo('#lockup', { scale: 1.08 }, { scale: 1, duration: 9.4, ease: 'none' }, 35)
  .fromTo(sym.word, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.2, ease: 'power2.inOut' }, 38.4)
  .from(sym.kanji, { opacity: 0, filter: 'blur(8px)', scale: 1.2, duration: .8, stagger: .12 }, 39.1)
  .from(sym.casa, { opacity: 0, duration: 1 }, 39.7)
  .from('#sym-n1', { opacity: 0, x: -30, duration: 1 }, 40.5)
  .from('#sym-n2', { opacity: 0, x: 30, duration: 1 }, 41)
  .to('#sym-k', { opacity: 0, duration: .6 }, 40.2);

// 7. cores
scene('colors', S.colors, { noIn: true });
tl.from('#colors-t', { opacity: 0, y: 40, filter: 'blur(12px)', duration: 1.1, ease: 'expo.out' }, 44.3)
  .from('.sw', { yPercent: 100, duration: 1.1, stagger: .12, ease: 'expo.out' }, 45.3)
  .from('.sw > *', { opacity: 0, y: 24, duration: .9, stagger: .04 }, 46)
  .to('.sw', { flexGrow: (i) => [2.2, 1, .7, .7][i], duration: 1.2, ease: 'power3.inOut' }, 48.4);

// 8. tipografia
scene('type', S.type, { fin: .5 });
tl.from('#type-k', { opacity: 0, y: 20, duration: .9 }, 50.4)
  .from('#tf-1', { opacity: 0, x: -60, duration: 1.2, ease: 'expo.out' }, 50.6)
  .from('#tf-2', { opacity: 0, x: 60, duration: 1.2, ease: 'expo.out' }, 50.9)
  .from('.tf__aa', { scale: .8, duration: 1.6, ease: 'expo.out', transformOrigin: '0 100%' }, 50.6);
wordsIn(tl, $('#type-line'), 52.2, { stagger: .09 });

// 9. pattern
scene('pattern', S.pattern);
tl.fromTo('#pat', { x: -140, y: 80, scale: 1.12 }, { x: 140, y: -80, scale: 1, duration: 4.8, ease: 'none' }, 55.4)
  .fromTo('#pat', { opacity: 0 }, { opacity: .16, duration: 1.2, ease: 'none' }, 55.4)
  .from('#seal', { scale: .6, rotation: -10, opacity: 0, duration: 1.3, ease: 'back.out(1.6)' }, 55.8)
  .from('#pat-k', { opacity: 0, y: 20, duration: 1 }, 56.8);

// 10. aplicações
scene('apps', S.apps, { fin: .4 });
const shots = $$('.shot'), SHOT = 1.2;
shots.forEach((s, i) => {
  const a = 60.1 + i * SHOT;
  tl.fromTo(s, { clipPath: i ? 'inset(0 0 0 100%)' : 'inset(0 0 0 0%)' }, { clipPath: 'inset(0 0 0 0%)', duration: .55, ease: 'power3.inOut' }, a)
    .fromTo($('img', s), { scale: 1.16, xPercent: i % 2 ? 2 : -2 }, { scale: 1.02, xPercent: 0, duration: SHOT + .8, ease: 'none' }, a);
});
tl.from('.apps__hud', { opacity: 0, duration: .6 }, 60.3);

// 11. assinatura
scene('sign', S.sign);
tl.fromTo(sign.word, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1, ease: 'power2.inOut' }, 71.8)
  .from(sign.kanji, { opacity: 0, filter: 'blur(8px)', duration: .7, stagger: .1 }, 72.3)
  .from(sign.casa, { opacity: 0, duration: .8 }, 72.8)
  .from('#sign-line span', { opacity: 0, y: 34, filter: 'blur(10px)', duration: 1.1, stagger: .6, ease: 'expo.out' }, 73.3);

// 12. créditos
scene('credit', S.credit, { fout: 1 });
tl.from('#cr-k', { opacity: 0, y: 16, duration: 1 }, 76.5)
  .from('#cr-name', { opacity: 0, letterSpacing: '.5em', filter: 'blur(14px)', duration: 1.6, ease: 'expo.out' }, 76.8)
  .from('#cr-desc', { opacity: 0, y: 16, duration: 1 }, 77.7);
tl.set({}, {}, DURATION);

// ---------- desenho por quadro ----------
const head = $('#head'), headGl = $('#head-gl'), grain = $('#grain');
let lastT = -1;
function draw(t) {
  if (t === lastT) return; lastT = t;
  if (t <= S.comet[1]) drawComet(t);
  if (t >= S.legend[0] && t <= S.legend[1]) drawFall(t - S.legend[0]);
  if (t >= S.map[0] && t <= S.map[1]) {
    const p = route.getPointAtLength(RL * headAt.u);
    for (const e of [head, headGl]) { e.setAttribute('cx', p.x); e.setAttribute('cy', p.y); }
    head.style.opacity = headGl.style.opacity = headAt.u > 0 && headAt.u < 1 ? 1 : headAt.u >= 1 ? .6 : 0;
  }
  sym.koi.render(seg(t, 35.5, 38.9));
  seal.render(1);
  sign.koi.render(seg(t, 70.1, 72.2));
  // índice da aplicação na tela
  const i = Math.max(0, Math.min(APPS.length - 1, Math.floor((t - 60.1 + .25) / SHOT)));
  $('#apps-label').textContent = APPS[i][1]; $('#apps-n').textContent = String(i + 1).padStart(2, '0');
  // grão de filme a 24 q/s
  const f = Math.floor(t * 24), r = rng(f + 1);
  grain.style.transform = `translate(${(r() - .5) * 200}px, ${(r() - .5) * 200}px)`;
}
tl.eventCallback('onUpdate', () => draw(tl.time()));

// ---------- pronto para tocar / renderizar ----------
const imgs = $$('img').map((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = im.onerror = r; })));
const ready = Promise.all([document.fonts.ready, sym.koi.ready, sign.koi.ready, seal.ready, ...imgs]).then(() => { lastT = -1; tl.seek(0); draw(0); });
window.__motion = { duration: DURATION, ready, seek(t) { tl.seek(t, false); lastT = -1; draw(t); } };

// palco proporcional à janela
const stage = $('#stage');
const fit = () => { const k = RENDER ? 1 : Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `scale(${k})`; };
addEventListener('resize', fit); fit();

if (!RENDER) {
  const play = $('#play'), scrub = $('#scrub'), time = $('#time');
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  tl.eventCallback('onUpdate', () => { draw(tl.time()); scrub.value = tl.progress() * 1000; time.textContent = fmt(tl.time()); });
  tl.eventCallback('onComplete', () => { play.textContent = '↺'; });
  play.addEventListener('click', () => { if (tl.progress() >= 1) tl.restart(); else tl.paused(!tl.paused()); play.textContent = tl.paused() ? '▶' : '❚❚'; });
  scrub.addEventListener('input', () => { tl.pause(); play.textContent = '▶'; tl.progress(scrub.value / 1000); });
  ready.then(() => { tl.play(0); play.textContent = '❚❚'; });
}
