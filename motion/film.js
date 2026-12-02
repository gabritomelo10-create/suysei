// Motion de apresentação da marca Suysei — 30 anos. Um projeto BRITTO* GROUP.
// Roteiro: a gota de tinta → 30 anos → a lenda (rio, travessia Japão–Brasil, cachoeira) → a carpa vira o símbolo →
// estética sumi-ê → pattern → cores → tipografia → aplicações → assinatura → créditos.
// Tudo é função do tempo: uma timeline GSAP pausada para o texto e um desenho por quadro para os canvases,
// então qualquer instante pode ser renderizado com exatidão (window.__motion.seek(t)).
import { KoiSwim } from '../assets/js/koi-swim.js';
import { KoiPainter } from '../assets/js/koi-painter.js';
import { wordmark, kanjiChar, casa } from '../assets/js/brand.js';
import M from '../assets/js/map-data.js';
import * as Wd from './worlds.js';
const { W, H, clamp01, seg, smooth, lerp, mod, makeStroke, drawStroke, sample, taper, rng, FALL } = Wd;

const { gsap } = window;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RENDER = /[?&]render/.test(location.search);
if (RENDER) document.body.classList.add('is-render');
const ctx = (id) => $(id).getContext('2d');

// ------------------------------------------------------------------ roteiro
const SC = { intro: [0, 4.3], trinta: [3.7, 10], river: [10, 20.5], map: [20.5, 28.5], fall: [28.5, 47.8], lock: [40.6, 55.5], sumi: [55.5, 65.5], pattern: [65.5, 75.5], colors: [75.5, 80.5], type: [80.5, 84.5], apps: [84.5, 102.5], close: [102.5, 108.5], credit: [108.5, 114.6] };
const DURATION = 114.6;
const WIPES = [[10, '#bc1621'], [20.5, '#0d0d0d'], [28.5, '#0d0d0d'], [55.5, '#efebe3'], [65.5, '#0d0d0d'], [75.5, '#bc1621'], [80.5, '#efebe3'], [84.5, '#0d0d0d'], [102.5, '#bc1621'], [108.5, '#0d0d0d']];
const PAPER = [[55.5, 65.5], [80.5, 84.5]];
const BAND = [[71, 75.5]];
const NARR = [
  [6.6, 9.6, 'Antes do restaurante, antes do nome, havia uma lenda.'],
  [10.6, 14.2, 'Conta a lenda japonesa que, nos rios, milhares de carpas nadam com a correnteza.'],
  [14.4, 17.4, 'Mas só as mais destemidas nadam <em>contra</em> ela.'],
  [17.6, 20.2, 'E seguem rio acima, em busca de um novo destino.'],
  [20.9, 23.4, 'Assim também fez uma família que deixou o Japão.'],
  [23.6, 26.4, 'Cruzou o oceano rumo ao Brasil: sem mapa pronto, contra a correnteza.'],
  [26.5, 28.3, 'Do outro lado do mundo, recomeçou.'],
  [29.1, 32.2, 'Ao pé da grande cachoeira, muitas carpas tentam subir.'],
  [32.4, 35, 'Poucas têm coragem de enfrentar as águas mais fortes.'],
  [35.2, 38.4, 'Ela salta, escorrega, tenta de novo. Como quem chega a um novo mundo e não desiste.'],
  [38.6, 40.8, 'Cada salto vence a força da água.'],
  [41, 43.2, 'E, no alto, a carpa vira <em>símbolo</em>.'],
  [43.4, 46, 'A que sobe é a força que conquista. A que desce, a gratidão às raízes.'],
  [46.2, 48.8, 'Juntas, desenham a cauda luminosa de um cometa.'],
  [49, 51.2, '<em>Suysei</em> significa cometa.'],
  [51.5, 55, 'Uma marca preparada para atravessar o tempo.'],
  [61, 64.6, 'Na Suysei, cada traço nasce do pincel. Nada aqui finge ser o que não é.'],
  [71.4, 75, 'O pattern é a água da lenda: a correnteza que a carpa enfrenta, vestindo cada peça da marca.'],
];

// ------------------------------------------------------------------ utilidades de texto
function splitWords(el) {
  const walk = (node) => [...node.childNodes].forEach((n) => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) frag.append(' '); else { const s = document.createElement('span'); s.className = 'w'; s.textContent = w; frag.append(s); } });
      n.replaceWith(frag);
    } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
  });
  walk(el); return $$('.w', el);
}
function splitChars(el) { const t = el.textContent; el.textContent = ''; return [...t].map((c) => { const s = document.createElement('span'); s.className = 'ch'; s.textContent = c === ' ' ? ' ' : c; el.append(s); return s; }); }

// ------------------------------------------------------------------ peças da marca
const fish = new KoiSwim($('#koi-main'), [.82, .12, .17]);
const grays = [0, 1, 2].map((i) => new KoiSwim($(`#gray-${i}`), [.62, .64, .7]));
[fish, ...grays].forEach((f) => f.resize(W, H));
const P = { A: fish.mk(), B: fish.mk(), L: fish.mk(), G: grays.map((g) => g.mk()) };
const sumiKoi = new KoiPainter($('#sumi-koi'), { color: '#141414', ink: .3 });
const closeKoi = new KoiPainter($('#close-koi'), { color: '#7d0d15' });
$('#lock-word').append(wordmark()); $('#lock-casa').append(casa()); $('#close-word').append(wordmark());
for (let i = 0; i < 5; i++) { $('#lock-kanji').append(kanjiChar(i)); $('#close-kanji').append(kanjiChar(i)); }
$$('.pv__seal').forEach((s) => s.append(wordmark()));

// pinturas
const riverBg = Wd.paintRiver();
const fallArt = Wd.paintFall();
$('#fall-back').append(fallArt.back); $('#fall-main').append(fallArt.main); $('#fall-fg').append(fallArt.fg);

// mapa da travessia
const MS = 1080 / M.h, MX = (W - M.w * MS) / 2;
const base = ([x, y]) => ({ x: x * MS + MX, y: y * MS });
const TOK = base(M.tokyo), SP = base(M.sp), C1 = base([520, -60]), C2 = base([1180, 120]);
const bez = (u) => {
  if (u < 0) return { x: TOK.x + 3 * (C1.x - TOK.x) * u, y: TOK.y + 3 * (C1.y - TOK.y) * u };
  u = Math.min(1, u); const v = 1 - u;
  return { x: v * v * v * TOK.x + 3 * v * v * u * C1.x + 3 * v * u * u * C2.x + u * u * u * SP.x, y: v * v * v * TOK.y + 3 * v * v * u * C1.y + 3 * v * u * u * C2.y + u * u * u * SP.y };
};
$('#map-svg').innerHTML = `
  <defs>
    <radialGradient id="gl"><stop offset="0" stop-color="#ff2a37" stop-opacity=".7"/><stop offset="1" stop-color="#ff2a37" stop-opacity="0"/></radialGradient>
    <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
  </defs>
  <g id="mcam">
    <g transform="translate(${MX} 0) scale(${MS})">
      ${[-1, 0, 1].map((i) => `<line x1="0" x2="${M.w}" y1="${M.equator + i * M.tropic}" y2="${M.equator + i * M.tropic}" stroke="rgba(233,233,233,.07)" stroke-dasharray="2 8"/>`).join('')}
      <path d="${M.land}" fill="#1d1d1f" filter="url(#rough)"/>
      <path d="${M.japan}" fill="#bc1621" filter="url(#rough)"/>
      <path id="br" d="${M.brazil}" fill="#3a1418" filter="url(#rough)"/>
      <path d="M${M.tokyo} C520,-60 1180,120 ${M.sp}" fill="none" stroke="rgba(201,164,92,.35)" stroke-width="1.6" stroke-dasharray="1 8" stroke-linecap="round"/>
    </g>
    <circle cx="${TOK.x}" cy="${TOK.y}" r="90" fill="url(#gl)"/>
    <circle id="gl-br" cx="${SP.x}" cy="${SP.y}" r="140" fill="url(#gl)" opacity="0"/>
    <g font-family="Barlow, sans-serif" font-weight="700" fill="#e9e9e9" letter-spacing="5">
      <text x="${TOK.x + 30}" y="${TOK.y - 30}" font-size="18">JAPÃO</text>
      <text id="lb-br" x="${SP.x - 175}" y="${SP.y + 52}" font-size="18" opacity="0">BRASIL</text>
    </g>
  </g>`;
const routeStroke = makeStroke(sample(bez, (t) => 9 * (.45 + .55 * taper(t, .02, .1)), 420), { bristles: 18, seed: 9, dry: .8, thin: .16 });
const camKeys = [[0, TOK.x, TOK.y, 2.3], [5.4, 960, 540, 1], [8, 1560, 790, 1.5]];
const mapCam = (lt) => {
  let i = 0; while (i < camKeys.length - 2 && lt > camKeys[i + 1][0]) i++;
  const [a, ax, ay, as] = camKeys[i], [b, bx, by, bs] = camKeys[i + 1], k = smooth(seg(lt, a, b));
  return { fx: lerp(ax, bx, k), fy: lerp(ay, by, k), s: lerp(as, bs, k) };
};

// aplicações
const CATS = [
  ['Ambiente', 'Fachada · noren · salão · recepção', 'fachada', ['noren', 'quadros-salao', 'balcao-recepcao']],
  ['Mesa e bar', 'Louças · jogo americano · carta de drinks', 'pratos', ['jogo-americano', 'carta-drinks-capa', 'porta-copos']],
  ['Embalagens', 'Sacolas · delivery · papel de seda', 'sacola-preta', ['caixa-delivery', 'caixas-andares', 'papel-seda']],
  ['Uniformes', 'Dólmã · avental · camiseta', 'dolma-black', ['uniforme-cozinha', 'avental-banner', 'camiseta-black']],
  ['Papelaria e digital', 'Cartões · vale-presente · cardápio digital', 'envelope-cartao', ['vale-presente', 'menu-app', 'cardapio-display']],
];
const FLASH = ['tampa', 'sacolas-off-white', 'menu-capa-guardanapo', 'uniforme-black', 'drinks-2', 'avental-off-white', 'drinks-1'];
const img = (f) => `<img src="assets/img/mockups/${f}.webp" alt="">`;
$('#apps').innerHTML = CATS.map(([t, sub, hero, tiles], i) => `
  <div class="cat" style="z-index:${i + 1}">
    <div class="cat__hero">${img(hero)}</div>
    ${tiles.map((f, k) => `<div class="tile t${k + 1}">${img(f)}</div>`).join('')}
    <div class="cat__shade"></div>
    <h3 class="cat__title">${t}</h3><p class="cat__sub">${sub}</p>
  </div>`).join('');
$('#flash').innerHTML = FLASH.map((f) => `<div class="fl">${img(f)}</div>`).join('');
const CAT0 = 84.7, CATD = 3.3, FL0 = CAT0 + CATD * CATS.length, FLD = .18;

// narração
const narr = $('#narr');
NARR.forEach(([a, b, html]) => { const p = document.createElement('p'); p.className = 'nar'; p.innerHTML = html; narr.append(p); p._t = [a, b]; });

// ------------------------------------------------------------------ timeline (texto e DOM)
const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } });
const wordsIn = (el, at, o = {}) => tl.from(splitWords(typeof el === 'string' ? $(el) : el), { y: 46, opacity: 0, filter: 'blur(12px)', duration: 1, stagger: .06, ease: 'expo.out', ...o }, at);
$$('.nar').forEach((p) => { const [a, b] = p._t; tl.from(splitWords(p), { y: 24, opacity: 0, filter: 'blur(8px)', duration: .6, stagger: .035, ease: 'power2.out' }, a).to(p, { opacity: 0, filter: 'blur(6px)', duration: .35, ease: 'power1.in' }, b - .35); });

// abertura
tl.from('#intro-k', { opacity: 0, y: 14, duration: .8 }, 1.5)
  .from('#intro-name', { opacity: 0, letterSpacing: '.6em', filter: 'blur(14px)', duration: 1.3, ease: 'expo.out' }, 1.65)
  .from('#intro-name i', { rotation: -360, scale: 2.5, duration: 1.4, ease: 'expo.out' }, 1.65)
  .from('#intro-k2', { opacity: 0, y: 14, duration: .8 }, 2.3)
  .to('.intro__txt', { opacity: 0, y: -30, duration: .5, ease: 'power2.in' }, 3.3)
  .to('#intro-cv', { scale: 6, opacity: 0, duration: 1, ease: 'power2.in', transformOrigin: '960px 470px' }, 3.3);
// 30
tl.fromTo('#s-trinta', { opacity: 0 }, { opacity: 1, duration: .6, ease: 'none' }, 3.7)
  .fromTo('#trinta-cv', { scale: 1.08 }, { scale: 1, duration: 6.3, ease: 'power2.out', transformOrigin: '850px 520px' }, 3.7);
wordsIn('#tr-anos', 5.5);
tl.from(splitChars($('#tr-name')), { yPercent: 80, opacity: 0, filter: 'blur(10px)', duration: .9, stagger: .05, ease: 'expo.out' }, 5.75)
  .from('#tr-k', { opacity: 0, x: -20, duration: 1 }, 6.4);
// capítulos
for (const [id, at] of [['#ch-river', 10.3], ['#ch-map', 20.8], ['#ch-fall', 28.8]]) tl.from(id, { opacity: 0, x: -30, duration: .9 }, at).to(id, { opacity: 0, duration: .6 }, at + 3);
// símbolo e assinatura
const lk = { y: 0, s: 1 };
tl.fromTo('#koi-left', { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.3, ease: 'power2.inOut' }, 43)
  .fromTo('#lock-bg', { opacity: 0 }, { opacity: 1, duration: 1.3, ease: 'none' }, 45.3)
  .fromTo('#lock-word', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.2, ease: 'power2.inOut' }, 46)
  .from('#lock-kanji svg', { opacity: 0, filter: 'blur(8px)', scale: 1.25, duration: .8, stagger: .1 }, 46.8)
  .from('#lock-casa', { opacity: 0, y: 10, duration: 1 }, 47.4)
  .to(lk, { y: -40, s: .92, duration: 1.2, ease: 'power3.inOut' }, 49.8)
  .from('#lock-30 .rule', { scaleX: 0, duration: 1, ease: 'expo.out' }, 50.4)
  .from('#lock-30 b', { opacity: 0, letterSpacing: '.4em', filter: 'blur(10px)', duration: 1.2, ease: 'expo.out' }, 50.5);
// sumi-ê
tl.fromTo('#s-sumi', { scale: 1 }, { scale: 1.035, duration: 10, ease: 'none' }, 55.5)
  .from('#sumi-k', { opacity: 0, y: 20, duration: .8 }, 55.8)
  .from('#sumi-t', { opacity: 0, y: 60, filter: 'blur(16px)', duration: 1.3, ease: 'expo.out' }, 56)
  .from(['#sumi-1', '#sumi-2', '#sumi-3'], { opacity: 0, x: -40, duration: .8, stagger: .35 }, 59.3)
  .from('#hanko', { opacity: 0, scale: 1.8, rotation: -12, duration: .7, ease: 'back.out(2)' }, 63.8);
wordsIn('#sumi-l', 56.9, { stagger: .05 });
// pattern
tl.from('#pat-k', { opacity: 0, y: 20, duration: .8 }, 65.8);
wordsIn('#pat-h1', 66.2);
tl.to('#pat-h1', { opacity: 0, y: -30, filter: 'blur(10px)', duration: .5, ease: 'power2.in' }, 68.4);
wordsIn('#pat-h2', 68.8);
tl.to('#pat-cv', { opacity: 0, duration: 1, ease: 'none' }, 69.4)
  .to('#pat-flow', { opacity: .2, duration: 1.2, ease: 'none' }, 69.2)
  .to('.pat__steps', { opacity: 0, duration: .5 }, 70.6)
  .from('.pv', { yPercent: 100, duration: 1.1, stagger: .15, ease: 'expo.out' }, 71)
  .from('.pv__seal', { opacity: 0, scale: .7, duration: 1, stagger: .15, ease: 'back.out(1.6)' }, 71.5)
  .from('.pv p', { opacity: 0, y: 20, duration: .8, stagger: .15 }, 71.8);
// cores
wordsIn('#colors-t', 75.6, { stagger: .08 });
tl.from('.sw', { yPercent: (i) => (i % 2 ? -100 : 100), duration: 1, stagger: .1, ease: 'expo.out' }, 76.6)
  .from('.sw > :not(.sw__koi)', { opacity: 0, y: 24, duration: .8, stagger: .03 }, 77.2)
  .from('.sw__koi', { scale: .5, rotation: -40, opacity: 0, duration: 1.4, stagger: .1, ease: 'expo.out' }, 77)
  .to('.sw', { flexGrow: (i) => [2.4, 1, .7, .7][i], duration: 1, ease: 'power3.inOut' }, 78.7);
// tipografia
tl.from('#type-k', { opacity: 0, y: 20, duration: .7 }, 80.6)
  .from('#tf-1', { opacity: 0, x: -80, duration: 1, ease: 'expo.out' }, 80.7)
  .from('#tf-2', { opacity: 0, x: 80, duration: 1, ease: 'expo.out' }, 80.9)
  .from('.tf__aa', { scale: .7, duration: 1.4, ease: 'expo.out', transformOrigin: '0 100%' }, 80.7);
wordsIn('#type-line', 81.8, { stagger: .08 });
// aplicações
$$('.cat').forEach((c, i) => {
  const a = CAT0 + i * CATD;
  tl.fromTo($('.cat__hero', c), { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)', duration: .6, ease: 'power3.inOut' }, a)
    .fromTo($('.cat__hero img', c), { scale: 1.3 }, { scale: 1.05, duration: 1.6, ease: 'power2.out' }, a)
    .from(splitChars($('.cat__title', c)), { yPercent: 100, opacity: 0, duration: .7, stagger: .025, ease: 'expo.out' }, a + .25)
    .from($('.cat__sub', c), { opacity: 0, y: 16, duration: .6 }, a + .5)
    .to($('.cat__title', c), { scale: .5, duration: .7, ease: 'power3.inOut', transformOrigin: '0 100%' }, a + 1.35);
  $$('.tile', c).forEach((t, k) => {
    tl.fromTo(t, { clipPath: ['inset(0 100% 0 0)', 'inset(0 0 100% 0)', 'inset(100% 0 0 0)'][k] }, { clipPath: 'inset(0% 0% 0% 0%)', duration: .6, ease: 'power3.inOut' }, a + 1.3 + k * .12)
      .fromTo($('img', t), { scale: 1.22 }, { scale: 1.02, duration: 2.2, ease: 'power2.out' }, a + 1.3 + k * .12);
  });
});
// encerramento
tl.fromTo('#s-close', { scale: 1.04 }, { scale: 1, duration: 6, ease: 'power2.out' }, 102.5)
  .fromTo('#close-word', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1, ease: 'power2.inOut' }, 104)
  .from('#close-kanji svg', { opacity: 0, filter: 'blur(8px)', duration: .7, stagger: .1 }, 104.6)
  .from('#close-30', { opacity: 0, letterSpacing: '.9em', duration: 1.2, ease: 'expo.out' }, 105.1)
  .from('#close-line span', { opacity: 0, y: 34, filter: 'blur(10px)', duration: 1, stagger: .55, ease: 'expo.out' }, 105.7);
// créditos
tl.from('#cr-k', { opacity: 0, y: 16, duration: .9 }, 108.8)
  .from('#cr-name', { opacity: 0, letterSpacing: '.5em', filter: 'blur(16px)', duration: 1.5, ease: 'expo.out' }, 109)
  .from('#cr-ast', { rotation: -540, scale: 3, duration: 1.8, ease: 'expo.out' }, 109)
  .from('#cr-desc', { opacity: 0, y: 16, duration: .9 }, 109.8)
  .from('#cr-foot', { opacity: 0, y: 12, duration: .9 }, 110.4)
  .to('#s-credit', { opacity: 0, duration: 1, ease: 'power1.in' }, DURATION - 1);
tl.set({}, {}, DURATION);

// ------------------------------------------------------------------ desenho por quadro
const C = { intro: ctx('#intro-cv'), trinta: ctx('#trinta-cv'), river: ctx('#river-cv'), riverFx: ctx('#river-fx'), map: ctx('#map-cv'), moon: ctx('#fall-moon'), fall: ctx('#fall-fx'), lock: ctx('#lock-fx'), sumi: ctx('#sumi-cv'), pat: ctx('#pat-cv'), wipe: ctx('#wipe-cv') };
const secs = Object.fromEntries(Object.keys(SC).map((k) => [k, $(`#s-${k}`)]));
const inR = (t, [a, b]) => t >= a && t < b;
const RED = 'rgba(209,31,43,1)';

function drawIntro(t) {
  const x = C.intro; x.clearRect(0, 0, W, H);
  const d = seg(t, .3, .95);
  if (d > 0 && d < 1) { const y = lerp(-40, 470, d * d); x.fillStyle = RED; x.beginPath(); x.ellipse(960, y, 12, 12 + 26 * d, 0, 0, 7); x.fill(); }
  const p = 1 - Math.pow(1 - seg(t, .95, 2.1), 3);
  if (p <= 0) return;
  x.fillStyle = RED; x.beginPath(); x.arc(960, 470, 46 * p, 0, 7); x.fill();
  Wd.bloom.forEach((s) => drawStroke(x, s, p, RED));
  for (const dt of Wd.bloomDots) { const k = seg(p, dt.at, dt.at + .4); if (k > 0) { x.beginPath(); x.arc(lerp(960, dt.x, k), lerp(470, dt.y, k), dt.r * k, 0, 7); x.fill(); } }
}
function drawTrinta(t) {
  const x = C.trinta; x.clearRect(0, 0, W, H);
  Wd.thirty.forEach((s, i) => drawStroke(x, s, seg(t, [4, 4.5, 4.9][i], [4.6, 5.2, 5.9][i]), RED));
}
function riverKoi(t) {
  const lt = t - SC.river[0], headX = 240 + lt * 190, camX = Math.max(0, Math.min(Wd.RIVER_W - W, headX - 760));
  C.river.drawImage(riverBg, camX, 0, W, H, 0, 0, W, H);
  const fx = C.riverFx; fx.clearRect(0, 0, W, H);
  Wd.drawRiverFx(fx, lt, camX);
  // carpas que descem com a correnteza
  [[3300, 360, 240, 0], [2700, 720, 300, 2], [4100, 610, 270, 4]].forEach(([x0, y0, sp, ph], i) => {
    const hx = x0 - lt * sp;
    const f = (u) => ({ x: -u * 100 - camX, y: y0 + 50 * Math.sin(-u * 100 / 230 + ph) });
    const g = grays[i], Pp = P.G[i];
    g.wave(g.follow(Pp, f, -hx / 100, .22), lt + ph, .06, 1.2, 8); g.draw(Pp, .3);
  });
  // a carpa vermelha nada contra
  const f = (u) => ({ x: u * 100 - camX, y: Wd.riverY(u * 100) });
  fish.wave(fish.follow(P.A, f, headX / 100, .3), lt, .065, 1.25, 9);
  fish.draw(P.A, 1);
  // ondas na cabeça
  const hx = headX - camX, hy = Wd.riverY(headX);
  for (let k = 0; k < 3; k++) { const ph = mod(lt * .9 + k / 3, 1); fx.strokeStyle = `rgba(233,233,233,${(1 - ph) * .25})`; fx.lineWidth = 2; fx.beginPath(); fx.ellipse(hx, hy, 30 + ph * 140, 14 + ph * 60, 0, 0, 7); fx.stroke(); }
}
function mapKoi(t) {
  const lt = t - SC.map[0], { fx: cx, fy: cy, s } = mapCam(lt);
  $('#mcam').setAttribute('transform', `translate(960 540) scale(${s}) translate(${-cx} ${-cy})`);
  const prog = smooth(seg(lt, .6, 6.6));
  const x = C.map; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
  x.setTransform(s, 0, 0, s, 960 - cx * s, 540 - cy * s); drawStroke(x, routeStroke, prog, 'rgba(255,42,55,.95)'); x.setTransform(1, 0, 0, 1, 0, 0);
  const V = (p) => ({ x: (p.x - cx) * s + 960, y: (p.y - cy) * s + 540 });
  fish.wave(fish.follow(P.A, (u) => V(bez(u / 100)), prog * 100, .17 * s), lt, .05, 1.2, 8);
  fish.draw(P.A, 1);
  const arr = seg(lt, 6.1, 7.1);
  $('#br').setAttribute('fill', `rgb(${lerp(58, 188, arr) | 0},${lerp(20, 22, arr) | 0},${lerp(24, 33, arr) | 0})`);
  $('#gl-br').setAttribute('opacity', arr); $('#lb-br').setAttribute('opacity', arr);
}
const climbKeys = [[0, 0], [1.2, 0], [3.4, .36], [4, .29], [6.2, .64], [6.8, .56], [9.6, .95], [11, 1]];
const climbAt = (lt) => { let i = 0; while (i < climbKeys.length - 2 && lt > climbKeys[i + 1][0]) i++; const [a, va] = climbKeys[i], [b, vb] = climbKeys[i + 1]; return lerp(va, vb, smooth(seg(lt, a, b))); };
function fallScene(t) {
  const lt = t - SC.fall[0], F = FALL;
  const climb = climbAt(lt), koiY = lerp(F.pool - 50, F.lip - 12, climb);
  const mainOff = Math.max(-(F.mainH - H), Math.min(0, 640 - koiY)), c = 1 + mainOff / (F.mainH - H);
  const backOff = -(F.backH - H) * (1 - c), fgOff = -(F.fgH - H) * (1 - c);
  $('#fall-back').style.transform = `translateY(${backOff}px)`; $('#fall-main').style.transform = `translateY(${mainOff}px)`; $('#fall-fg').style.transform = `translateY(${fgOff}px)`;
  // lua vermelha (some quando a carpa vira símbolo)
  const mx = C.moon, m = F.moon, ma = 1 - .85 * seg(t, 41.2, 43.8);
  mx.clearRect(0, 0, W, H); mx.save(); mx.translate(0, backOff);
  const g = mx.createRadialGradient(m.x, m.y, m.r * .8, m.x, m.y, m.r * 3.2); g.addColorStop(0, `rgba(188,22,33,${.34 * ma})`); g.addColorStop(1, 'rgba(188,22,33,0)');
  mx.fillStyle = g; mx.fillRect(0, -200, W, 1500);
  mx.globalAlpha = ma; mx.fillStyle = '#b3141f'; mx.beginPath(); mx.arc(m.x, m.y, m.r, 0, 7); mx.fill();
  mx.globalCompositeOperation = 'destination-out'; drawStroke(mx, fallArt.moonRim, 1, '#000'); mx.restore();
  // água caindo, espuma e névoa
  const x = C.fall; x.clearRect(0, 0, W, H); x.lineCap = 'round';
  const fh = F.pool - F.lip;
  for (const s of [...Wd.fallSheets, ...Wd.fallStreaks]) {
    const y = F.lip + mod(s.ph + lt * s.sp, fh + s.L) - s.L, y0 = Math.max(F.lip, y), y1 = Math.min(F.pool, y + s.L);
    if (y1 <= y0) continue;
    x.strokeStyle = `rgba(235,238,245,${s.a})`; x.lineWidth = s.w; x.beginPath(); x.moveTo(s.x, y0 + mainOff); x.lineTo(s.x + Math.sin(y * .01) * 2, y1 + mainOff); x.stroke();
  }
  for (const f of Wd.foam) {
    const r = f.r * (.85 + .15 * Math.sin(lt * f.sp + f.ph)), yy = f.y + mainOff;
    if (yy < -r || yy > H + r) continue;
    const fg = x.createRadialGradient(f.x, yy, 0, f.x, yy, r); fg.addColorStop(0, 'rgba(235,238,245,.12)'); fg.addColorStop(1, 'rgba(235,238,245,0)');
    x.fillStyle = fg; x.fillRect(f.x - r, yy - r, r * 2, r * 2);
  }
  // a carpa
  const fighting = climb > 0 && climb < 1, fight = Math.sin(lt * 2.7) * .5 + Math.sin(lt * 4.3) * .3;
  const hx = 960 + Math.sin(lt * 1.3) * 16, hy = koiY + mainOff + fight * 14 * (fighting ? 1 : .3);
  fish.wave(fish.line(P.B, hx, hy, -Math.PI / 2 + Math.sin(lt * 1.9) * .09, .28), lt, fighting ? .09 : .06, 1.25, 11);
  let pose = P.B;
  const swim = 1 - smooth(seg(lt, .9, 1.7));
  if (swim > 0) {
    const py = F.pool - 40 + mainOff;
    fish.wave(fish.follow(P.A, (u) => ({ x: 960 + Math.cos(u) * 190, y: py + Math.sin(u) * 46 }), lt * 1.5 + 2.2, .28), lt, .05, 1.2, 6);
    pose = swim >= 1 ? P.A : fish.mix(P.B, P.A, swim);
  }
  if (fighting) for (let i = 0; i < 22; i++) { // respingos
    const ph = mod(lt * 2.4 + i / 22, 1), a = i * 2.39;
    x.fillStyle = `rgba(240,242,248,${(1 - ph) * .55})`; x.beginPath(); x.arc(hx + Math.cos(a) * (20 + ph * 90), hy - 30 + Math.sin(a) * 30 + ph * ph * 140, 2.4 * (1 - ph) + .6, 0, 7); x.fill();
  }
  return pose;
}
function lockScene(t, pose) {
  // a carpa salta e se contorce até a pose exata do logotipo (a cabeça chega primeiro)
  const q = seg(t, 40.8, 43);
  fish.logo(P.L, 960, 420 + lk.y, 560 / 1200 * lk.s);
  if (q >= 1 || !pose) return P.L;
  if (q <= 0) return pose;
  const O = fish.mix(pose, P.L, (s) => smooth(clamp01(q * 1.6 - (1 - s) * .6)));
  const lift = Math.sin(smooth(q) * Math.PI) * 170;
  for (let i = 0; i < O.y.length; i++) O.y[i] -= lift * (.4 + .6 * i / (O.y.length - 1));
  return O;
}
function drawLockFx(t) {
  const x = C.lock; x.clearRect(0, 0, W, H);
  // cometa cruzando o céu
  const cp = seg(t, 41.3, 42.9);
  if (cp > 0 && cp < 1) {
    const hx = lerp(-200, 2100, cp), hy = lerp(90, 330, cp), g = x.createLinearGradient(hx - 420, hy - 44, hx, hy);
    g.addColorStop(0, 'rgba(255,42,55,0)'); g.addColorStop(1, 'rgba(255,230,200,.95)');
    x.strokeStyle = g; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(hx - 420, hy - 44); x.lineTo(hx, hy); x.stroke();
    const r = x.createRadialGradient(hx, hy, 0, hx, hy, 60); r.addColorStop(0, 'rgba(255,250,235,1)'); r.addColorStop(.3, 'rgba(255,42,55,.5)'); r.addColorStop(1, 'rgba(255,42,55,0)');
    x.fillStyle = r; x.beginPath(); x.arc(hx, hy, 60, 0, 7); x.fill();
  }
  // órbita do cometa ao redor do símbolo
  const ob = seg(t, 43.6, 45.2), oa = 1 - seg(t, 45.8, 46.8);
  if (ob > 0 && oa > 0) {
    x.save(); x.translate(960, 420 + lk.y); x.scale(lk.s, lk.s); x.translate(-960, -420); x.globalAlpha = oa;
    drawStroke(x, Wd.orbit, ob, 'rgba(240,212,157,.75)'); x.restore();
  }
}
function drawSumi(t) {
  const x = C.sumi; x.clearRect(0, 0, W, H);
  drawStroke(x, Wd.enso, seg(t, 56, 57.6), '#141414');
  const d = seg(t, 57.4, 57.8);
  if (d > 0) { x.fillStyle = '#141414'; for (const p of Wd.ensoDots) { x.beginPath(); x.arc(p.x, p.y, p.r * d, 0, 7); x.fill(); } }
  Wd.underlines.forEach((s, i) => drawStroke(x, s, seg(t, 59.5 + i * .35, 60 + i * .35), '#bc1621'));
}
function drawPattern(t) {
  const x = C.pat; x.clearRect(0, 0, W, H);
  Wd.waveStrokes.forEach((s, i) => {
    if (i === 5) drawStroke(x, s, seg(t, 65.9, 67), 'rgba(240,240,240,.95)');
    else { const o = Math.abs(i - 5); drawStroke(x, s, seg(t, 67 + o * .14, 67.9 + o * .14), 'rgba(240,240,240,.55)'); }
  });
  const bp = `${-t * 70}px ${t * 16}px`;
  $('#pat-flow').style.backgroundPosition = bp; $$('.pv .pat').forEach((p) => { p.style.backgroundPosition = bp; p.style.webkitMaskPosition = bp; p.style.maskPosition = bp; });
}

const lockEl = $('#lock'), koiLeft = $('#koi-left'), grain = $('#grain');
let lastT = -1;
function draw(t) {
  if (t === lastT) return; lastT = t;
  for (const k in SC) secs[k].style.visibility = inR(t, SC[k]) ? 'visible' : 'hidden';
  lockEl.style.visibility = t >= 45.8 && t < SC.lock[1] ? 'visible' : 'hidden';
  narr.classList.toggle('is-dark', PAPER.some((r) => inR(t, r)));
  narr.classList.toggle('band', BAND.some((r) => inR(t, r)));
  if (inR(t, SC.intro)) drawIntro(t);
  if (inR(t, SC.trinta)) drawTrinta(t);
  // carpa principal
  let usedFish = false;
  if (inR(t, SC.river)) { riverKoi(t); usedFish = true; } else grays.forEach((g) => g.clear());
  if (inR(t, SC.map)) { mapKoi(t); usedFish = true; }
  if (t >= SC.fall[0] && t < SC.lock[1]) {
    const pose = t < SC.fall[1] ? fallScene(t) : null;
    fish.draw(lockScene(t, pose), 1); usedFish = true;
  }
  if (!usedFish) fish.clear();
  if (inR(t, SC.lock)) {
    drawLockFx(t);
    const tr = `translate(0px, ${lk.y}px) scale(${lk.s})`; koiLeft.style.transform = tr; lockEl.style.transform = tr;
  }
  if (inR(t, SC.sumi)) { drawSumi(t); sumiKoi.render(seg(t, 61, 63.6)); }
  if (inR(t, SC.pattern)) drawPattern(t);
  if (inR(t, SC.apps)) {
    const ci = Math.max(0, Math.min(CATS.length - 1, Math.floor((t - CAT0) / CATD)));
    $$('.cat').forEach((c, i) => { c.style.visibility = t >= CAT0 + i * CATD && t < CAT0 + (i + 1) * CATD + .65 && t < FL0 + .05 ? 'visible' : 'hidden'; });
    $('#apps-n').textContent = String(ci + 1).padStart(2, '0');
    const fi = Math.floor((t - FL0) / FLD);
    $('#flash').style.visibility = t >= FL0 ? 'visible' : 'hidden';
    $$('.fl').forEach((f, i) => { f.style.visibility = i === Math.min(fi, FLASH.length - 1) && t >= FL0 ? 'visible' : 'hidden'; const im = $('img', f); im.style.transform = `scale(${1.15 - .1 * seg(t, FL0 + i * FLD, FL0 + (i + 1) * FLD)})`; });
  }
  if (inR(t, SC.close)) closeKoi.render(seg(t, 102.8, 104.6));
  // transições a pincel
  const wx = C.wipe; wx.clearRect(0, 0, W, H);
  for (const [m, col] of WIPES) Wd.drawWipe(wx, t, m, col);
  const f = Math.floor(t * 24), r = rng(f + 1);
  grain.style.transform = `translate(${(r() - .5) * 200}px, ${(r() - .5) * 200}px)`;
}
tl.eventCallback('onUpdate', () => draw(tl.time()));

// ------------------------------------------------------------------ pronto
const imgs = $$('img').map((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = im.onerror = r; })));
const ready = Promise.all([document.fonts.ready, fish.ready, ...grays.map((g) => g.ready), sumiKoi.ready, closeKoi.ready, ...imgs]).then(() => { lastT = -1; tl.seek(0); draw(0); });
window.__motion = { duration: DURATION, ready, seek(t) { tl.seek(t, false); lastT = -1; draw(t); } };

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
