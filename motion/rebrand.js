// Suysei — vídeo de apresentação do rebranding (30 anos). Um projeto BRITTO* GROUP.
// Montagem a 100 BPM (1 tempo = 0,6 s; 1 compasso = 2,4 s), sincronizada com a trilha e os efeitos (tools/score.py).
// 1. Logo reveal · 2. A história em sumi-ê (rolo emakimono) · 3. A lenda da carpa → o símbolo · 4. Sistema: palavras-chave,
// tipografia, paleta, pattern, mockups · 5. Assinatura · 6. Créditos. Tudo é função do tempo (window.__motion.seek).
import { makeStroke, drawStroke, sample, taper, rng } from '../assets/js/sumi.js';
import { KoiSwim } from '../assets/js/koi-swim.js';
import { KoiPainter } from '../assets/js/koi-painter.js';
import { wordmark, kanjiChar, casa } from '../assets/js/brand.js';

const { gsap } = window;
const W = 1920, H = 1080, B = .6, BAR = 2.4, DURATION = 96;
const RENDER = /[?&]render/.test(location.search);
if (RENDER) document.body.classList.add('is-render');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const sm = (x) => x * x * (3 - 2 * x);
const eo = (x) => 1 - Math.pow(1 - x, 3);
const eio = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const mod = (a, n) => ((a % n) + n) % n;
const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const INK = '#141414', RED = '#bc1621', PAPER = '#efebe3';

// ------------------------------------------------------------------ seções (tempos em segundos, alinhados aos compassos)
const S = { logo: [0, 9.6], hist: [9.6, 38.4], leg: [38.4, 57.6], kw: [57.6, 60], type: [60, 64.8], pal: [64.8, 69.6], pat: [69.6, 74.4], mock: [74.4, 86.4], fin: [86.4, 91.2], cred: [91.2, 96] };
const inS = (t, k) => t >= S[k][0] && t < S[k][1];
const WIPES = [[9.6, PAPER], [38.4, INK], [57.6, RED], [91.2, '#0d0d0d']];

// ------------------------------------------------------------------ canvases
const cv = $('#cv'), ctx = cv.getContext('2d'), fx = $('#fx').getContext('2d'), wipe = $('#wipe').getContext('2d');
const koiCv = $('#koi-cv'), fish = new KoiSwim(koiCv, [.737, .086, .129]); fish.resize(W, H);
const PA = fish.mk(), PB = fish.mk(), PL = fish.mk();
// papel com fibras (pintado uma vez)
const paperTex = (() => {
  const c = cvs(W + 200, H + 200), x = c.getContext('2d'), R = rng(77);
  x.fillStyle = PAPER; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${R() < .5 ? '120,105,85' : '255,255,250'},${R() * .05})`; x.fillRect(R() * c.width, R() * c.height, 1 + R() * 3, 1 + R() * 3); }
  for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(110,95,75,${.03 + R() * .04})`; x.lineWidth = .6; x.beginPath(); const px = R() * c.width, py = R() * c.height, a = R() * 6.28, L = 10 + R() * 40; x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + 1) * L * .5, py + Math.sin(a + 1) * L * .5, px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke(); }
  const g = x.createRadialGradient(c.width / 2, c.height / 2, 300, c.width / 2, c.height / 2, 1300); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(80,60,40,.18)'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  return c;
})();
const drawPaper = (x, ox = 0, oy = 0) => { x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(paperTex, -100 + mod(ox, 200) - 100, -100 + mod(oy, 200) - 100); };

// texto com revelação letra a letra (canvas)
function textIn(x, str, px, py, p, { font = '400 60px Kalnia', color = INK, ls = 0, align = 'left', rise = 18 } = {}) {
  if (p <= 0) return;
  x.save(); x.font = font; x.fillStyle = color; x.textBaseline = 'alphabetic'; x.letterSpacing = `${ls}px`;
  const total = x.measureText(str).width; let cx = align === 'center' ? px - total / 2 : px;
  const n = str.length;
  for (let i = 0; i < n; i++) {
    const ch = str[i], k = clamp01(p * (n + 6) / 6 - i / 6 * (n / (n + 6)) * 6 / n * n / 6);
    const kk = clamp01((p * (n + 8) - i) / 8);
    x.globalAlpha = eo(kk); x.fillText(ch, cx, py + (1 - eo(kk)) * rise);
    cx += x.measureText(ch).width + ls;
  }
  x.restore();
}
// revelação por pinceladas: o conteúdo aparece onde o pincel passou
class BrushReveal {
  constructor(w, h, seed, { rows = 5, vertical = false } = {}) {
    this.w = w; this.h = h; this.c = cvs(w, h); this.x = this.c.getContext('2d'); this.rows = rows;
    const R = rng(seed);
    this.strokes = [...Array(rows)].map((_, i) => {
      const along = vertical ? h : w, across = vertical ? w : h, o = (i + .5) / rows * across, wd = across / rows * 1.7, d = i % 2 ? -1 : 1;
      return makeStroke(sample((t) => { const a = d > 0 ? lerp(-60, along + 60, t) : lerp(along + 60, -60, t), b = o + Math.sin(t * 4 + i) * 10 + (R() - .5) * 6; return vertical ? { x: b, y: a } : { x: a, y: b }; }, (t) => wd * (.75 + .25 * taper(t, .06, .15)), 140), { bristles: 40, seed: seed + i, dry: .55, thin: .09 });
    });
  }
  draw(x, px, py, p, content, { op = 'source-over', alpha = 1 } = {}) {
    if (p <= 0) return;
    const o = this.x; o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, this.w, this.h);
    this.strokes.forEach((s, i) => drawStroke(o, s, clamp01(p * 1.35 - i / this.rows * .35), '#000'));
    if (p >= .98) { o.globalAlpha = seg(p, .98, 1); o.fillRect(0, 0, this.w, this.h); o.globalAlpha = 1; }
    o.globalCompositeOperation = 'source-in'; content(o, this.w, this.h); o.globalCompositeOperation = 'source-over';
    x.save(); x.globalAlpha = alpha; x.globalCompositeOperation = op; x.drawImage(this.c, px, py); x.restore();
  }
}
const cover = (o, img, w, h, filter = 'none', zoom = 1) => { if (!img) return; const s = Math.max(w / img.width, h / img.height) * zoom, iw = img.width * s, ih = img.height * s; o.filter = filter; o.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih); o.filter = 'none'; };

// transição: pinceladas largas cobrem a tela e se apagam do outro lado
const wipeStrokes = [...Array(7)].map((_, i) => { const y = -30 + i * 185, d = i % 2 ? -1 : 1, tilt = (i % 3 - 1) * 40; return makeStroke(sample((t) => ({ x: d > 0 ? lerp(-260, W + 260, t) : lerp(W + 260, -260, t), y: y + tilt * (t - .5) + Math.sin(t * 5 + i) * 14 }), (t) => 300 * (.75 + .25 * taper(t, .08, .2)), 160), { bristles: 70, seed: 500 + i, dry: .25, thin: .07 }); });
function drawWipe(x, t, m, color) {
  const a = m - .5, b = m + .55; if (t < a || t > b) return;
  x.save();
  if (t <= m) { wipeStrokes.forEach((s, i) => drawStroke(x, s, seg(t, a + i * .03, m - .07), color)); x.globalAlpha = seg(t, m - .14, m); x.fillStyle = color; x.fillRect(0, 0, W, H); }
  else { x.fillStyle = color; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'destination-out'; wipeStrokes.forEach((s, i) => drawStroke(x, s, seg(t, m + .02 + i * .03, b - .1), '#000')); x.globalAlpha = seg(t, m, m + .16); x.fillRect(0, 0, W, H); }
  x.restore();
}

// ------------------------------------------------------------------ DOM
const dom = $('#dom');
const layer = (id, html, style = '') => { dom.insertAdjacentHTML('beforeend', `<div class="L" id="${id}" style="${style}">${html}</div>`); return $(`#${id}`); };
const lockHTML = (color, tag = '') => `<div class="lock" style="color:${color}"><canvas class="lock__koi"></canvas><div class="lock__word"></div><div class="lock__kanji"></div><div class="lock__casa"></div>${tag ? `<p class="lock__tag">${tag}</p>` : ''}</div>`;
function fillLock(root) { $('.lock__word', root).append(wordmark()); $('.lock__casa', root).append(casa()); for (let i = 0; i < 5; i++) $('.lock__kanji', root).append(kanjiChar(i)); return { lock: $('.lock', root), word: $('.lock__word', root), kanji: $$('.lock__kanji svg', root), casa: $('.lock__casa', root), tag: $('.lock__tag', root), koi: $('.lock__koi', root) }; }
const Llogo = layer('L-logo', lockHTML('#fff', 'Nova identidade · 30 anos'), 'background:transparent');
const logo = fillLock(Llogo); const logoKoi = new KoiPainter(logo.koi, { color: RED });
const Lleg = layer('L-leg', lockHTML(INK), 'background:transparent');
const leg = fillLock(Lleg); leg.koi.style.visibility = 'hidden'; leg.lock.style.transform = 'translate(0px,10px) scale(.857)';
const caps = [
  [S.leg[0] + .4, 43, 'Diz a lenda: só as carpas mais destemidas nadam contra a correnteza.'],
  [43.4, 47.4, 'Ao pé da grande cachoeira, poucas têm coragem de subir.'],
  [47.6, 50.6, 'Ela salta, escorrega, tenta de novo.'],
  [52.9, 55.3, 'A que sobe é a força que conquista. A que desce, a gratidão às raízes.'],
  [55.4, 57.5, 'Juntas, desenham um cometa: Suysei.'],
].map(([a, b, s]) => { const el = document.createElement('p'); el.className = 'cap cap--ink'; el.textContent = s; Lleg.append(el); return { a, b, el }; });
const legKw = [[41.4, 'CORAGEM'], [47.4, 'PERSEVERANÇA'], [51, 'CONQUISTA']].map(([a, s]) => { const el = document.createElement('p'); el.className = 'kw'; el.style.color = RED; el.textContent = s; Lleg.append(el); return { a, el }; });
const histCap = (() => { const el = document.createElement('p'); el.className = 'cap cap--ink'; el.textContent = 'E, por trás do nome, uma lenda.'; dom.append(el); return el; })();
// palavras-chave
const KW = [['TRADIÇÃO', PAPER, INK], ['DISCIPLINA', RED, '#fff'], ['HOSPITALIDADE', '#0d0d0d', '#ff2a37'], ['ATEMPORAL', PAPER, RED]];
const Lkw = KW.map(([w, bg, c], i) => layer(`L-kw${i}`, `<p class="big" style="color:${c};font-size:${w.length > 10 ? 190 : 230}px">${w}</p>`, `background:${bg}`));
// tipografia
const Ltype = layer('L-type', `
  <p class="sys-k" style="color:#ff2a37">Tipografia</p><p class="sys-n">01 / 04</p>
  <p class="type-row" id="ty-name" style="top:190px;font-family:Kalnia;font-weight:400;font-size:330px;line-height:1">Kalnia</p>
  <p class="type-row" id="ty-abc" style="top:560px;font-family:Kalnia;font-size:120px;color:rgba(255,255,255,.35)">Aa Bb Cc Dd Ee Ff Gg Hh Ii Jj Kk Ll Mm Nn Oo Pp Qq Rr Ss Tt</p>
  <p class="type-row" id="ty-name2" style="top:190px;font-family:Barlow;font-weight:800;font-size:330px;line-height:1;letter-spacing:-.01em">Barlow</p>
  <p class="type-row" id="ty-abc2" style="top:560px;font-family:Barlow;font-weight:600;font-size:120px;color:rgba(255,255,255,.35)">Aa Bb Cc Dd Ee Ff Gg Hh Ii Jj Kk Ll Mm Nn Oo Pp</p>
  <p class="type-row" id="ty-line" style="top:820px;font-family:Kalnia;font-size:84px;color:#ff2a37">A força que cruza o universo.</p>`, 'background:#0d0d0d');
// paleta
const PAL = [['Vermelho Suysei', '#BC1621', 'O calor e a força do cometa.', '#bc1621', '#fff'], ['Preto Nanquim', '#0D0D0D', 'O céu que o cometa atravessa.', '#0d0d0d', '#fff'], ['Off-white', '#E9E9E9', 'O papel, o vazio e o respiro.', '#e9e9e9', '#0d0d0d'], ['Dourado', '#C9A45C', 'A prosperidade de quem vence.', '#c9a45c', '#0d0d0d']];
const Lpal = layer('L-pal', PAL.map(([n, h, d, bg, c], i) => `<div class="sw" id="sw${i}" style="background:${bg};color:${c}"><h3>${n}</h3><p>${h}</p><small>${d}</small></div>`).join('') + '<p class="sys-k" style="color:#fff;mix-blend-mode:difference">Paleta</p><p class="sys-n" style="mix-blend-mode:difference">02 / 04</p>', 'background:#0d0d0d');
// pattern
const Lpat = layer('L-pat', `
  <div class="pat" id="pt-flow" style="opacity:0"></div>
  <div class="L" id="pt-red" style="background:#bc1621"><div class="pat" style="opacity:.22"></div><div class="wm" style="position:absolute;left:660px;top:470px;width:600px;color:#fff"></div></div>
  <div class="L" id="pt-paper" style="background:#e9e9e9"><div class="pat" style="background:#0d0d0d;-webkit-mask:url(assets/img/brand/pattern.webp) 0 0/820px auto repeat;mask:url(assets/img/brand/pattern.webp) 0 0/820px auto repeat;opacity:.15"></div><div class="wm" style="position:absolute;left:660px;top:470px;width:600px;color:#bc1621"></div></div>
  <div class="L" id="pt-black" style="background:#0d0d0d"><div class="pat" style="opacity:.12"></div><div class="wm" style="position:absolute;left:660px;top:470px;width:600px;color:#fff"></div></div>
  <p class="sys-k" style="color:#ff2a37;z-index:2">Pattern · a correnteza</p><p class="sys-n" style="z-index:2">03 / 04</p>`, 'background:transparent');
$$('.wm', Lpat).forEach((w) => w.append(wordmark()));
// mockups: um corte por tempo, depois rajada em colcheias
const MOCK = [['Ambiente', ['fachada', 'noren', 'quadros-salao', 'balcao-recepcao']], ['Mesa', ['pratos', 'jogo-americano', 'porta-copos', 'carta-drinks-capa']], ['Embalagens', ['sacola-preta', 'caixa-delivery', 'caixas-andares', 'papel-seda']], ['Uniformes', ['dolma-black', 'uniforme-cozinha', 'avental-banner', 'camiseta-black']]];
const RUSH = ['envelope-cartao', 'vale-presente', 'menu-app', 'cardapio-display', 'tampa', 'sacolas-off-white', 'menu-capa-guardanapo', 'drinks-1'];
const shots = []; MOCK.forEach(([k, fs], ci) => fs.forEach((f, i) => shots.push({ f, k, n: ci, d: B }))); RUSH.forEach((f) => shots.push({ f, k: 'Papelaria e digital', n: 4, d: B / 2 }));
let st = S.mock[0]; shots.forEach((s) => { s.a = st; st += s.d; });
const Lmock = layer('L-mock', shots.map((s) => `<div class="shot"><img src="assets/img/mockups/${s.f}.webp" alt=""></div>`).join('') + '<p class="sys-k" style="color:#fff;z-index:3;text-shadow:0 2px 16px rgba(0,0,0,.7)">Aplicações</p><p class="sys-n" style="z-index:3">04 / 04</p><p class="shot-k" id="mk-k" style="z-index:3"></p>', 'background:#0d0d0d');
const shotEls = $$('.shot', Lmock);
// assinatura e créditos
const Lfin = layer('L-fin', lockHTML('#fff', 'Nova identidade · 30 anos') + '<p class="cap cap--light" id="fin-line" style="bottom:70px;font-size:58px">Isso é tradição. Isso é Suysei.</p>', 'background:#bc1621');
const fin = fillLock(Lfin); const finKoi = new KoiPainter(fin.koi, { color: '#7d0d15' });
const Lcred = layer('L-cred', '<div class="credit"><p class="a" id="cr-a">Rebranding por</p><p class="b" id="cr-b">BRITTO<i id="cr-i">*</i> GROUP</p><p class="c" id="cr-c">Identidade visual · Guia de marca · Motion</p></div>', 'background:#0d0d0d');

// ------------------------------------------------------------------ timeline (DOM)
const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } });
// logo reveal
tl.fromTo(logo.word, { clipPath: 'inset(0 100% 0 0)', scale: 1.12, filter: 'blur(14px)' }, { clipPath: 'inset(0 0% 0 0)', scale: 1, filter: 'blur(0px)', duration: .5, ease: 'expo.out' }, 4.8)
  .from(logo.kanji, { opacity: 0, y: 20, filter: 'blur(8px)', duration: .5, stagger: .3 }, 5.4)
  .from(logo.casa, { opacity: 0, y: 10, duration: .7 }, 6.9)
  .from(logo.tag, { opacity: 0, letterSpacing: '1.2em', duration: 1.2, ease: 'expo.out' }, 7.5)
  .fromTo(logo.lock, { scale: 1.06 }, { scale: 1, duration: 9.6, ease: 'power1.out' }, 0);
// lenda: assinatura no papel
tl.fromTo(leg.word, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: .8, ease: 'power2.inOut' }, 55.2)
  .from(leg.kanji, { opacity: 0, duration: .4, stagger: .15 }, 55.8)
  .from(leg.casa, { opacity: 0, duration: .6 }, 56.4);
// palavras-chave
Lkw.forEach((L, i) => { const a = S.kw[0] + i * B; tl.fromTo($('.big', L), { scale: 1.25, letterSpacing: '.3em', filter: 'blur(10px)' }, { scale: 1, letterSpacing: '0em', filter: 'blur(0px)', duration: .45, ease: 'expo.out' }, a); });
// tipografia
tl.from('#ty-name', { xPercent: 40, opacity: 0, duration: .8, ease: 'expo.out' }, 60)
  .fromTo('#ty-abc', { x: 0 }, { x: -900, duration: 2.4, ease: 'none' }, 60)
  .set(['#ty-name', '#ty-abc'], { opacity: 0 }, 62.4).set(['#ty-name2', '#ty-abc2'], { opacity: 1 }, 62.4)
  .from('#ty-name2', { xPercent: -40, duration: .8, ease: 'expo.out' }, 62.4)
  .fromTo('#ty-abc2', { x: -900 }, { x: 0, duration: 2.4, ease: 'none' }, 62.4)
  .from('#ty-line', { opacity: 0, y: 30, duration: .8, ease: 'expo.out' }, 61.2);
gsap.set(['#ty-name2', '#ty-abc2'], { opacity: 0 });
// paleta: uma cor por tempo
PAL.forEach((_, i) => { tl.fromTo(`#sw${i}`, { left: `${i * 25}%`, width: '25%', yPercent: i % 2 ? 100 : -100 }, { yPercent: 0, duration: .45, ease: 'expo.out' }, S.pal[0] + i * B); });
tl.from('#L-pal .sw > *', { opacity: 0, y: 20, duration: .5, stagger: .04 }, S.pal[0] + .3);
const prop = [[0, 46], [46, 28], [74, 17], [91, 9]];
prop.forEach(([l, w], i) => tl.to(`#sw${i}`, { left: `${l}%`, width: `${w}%`, duration: .7, ease: 'power4.inOut' }, 67.2));
// pattern
tl.fromTo('#pt-flow', { opacity: 0, scale: 1.4 }, { opacity: .22, scale: 1, duration: 1.2, ease: 'power2.out' }, 71.1);
// assinatura final
tl.fromTo(fin.word, { clipPath: 'inset(0 100% 0 0)', scale: 1.1 }, { clipPath: 'inset(0 0% 0 0)', scale: 1, duration: .45, ease: 'expo.out' }, 86.5)
  .from(fin.kanji, { opacity: 0, y: 14, duration: .4, stagger: .15 }, 87.6)
  .from(fin.tag, { opacity: 0, letterSpacing: '1.2em', duration: 1, ease: 'expo.out' }, 88.2)
  .from('#fin-line', { opacity: 0, y: 24, filter: 'blur(10px)', duration: 1, ease: 'expo.out' }, 88.8)
  .fromTo(fin.lock, { scale: 1.08 }, { scale: 1, duration: 4.8, ease: 'power2.out' }, 86.4);
gsap.set(fin.lock, { y: -40 });
// créditos
tl.from('#cr-a', { opacity: 0, y: 14, duration: .7 }, 91.6)
  .from('#cr-b', { opacity: 0, letterSpacing: '.5em', filter: 'blur(16px)', duration: 1.3, ease: 'expo.out' }, 91.8)
  .from('#cr-i', { rotation: -540, scale: 3, duration: 1.6, ease: 'expo.out' }, 91.8)
  .from('#cr-c', { opacity: 0, y: 14, duration: .8 }, 92.6)
  .to('#L-cred', { opacity: 0, duration: .9, ease: 'power1.in' }, 95.1);
tl.set({}, {}, DURATION);

// ------------------------------------------------------------------ 1. logo reveal (canvas)
const bloom = (() => { const R = rng(88); return Array.from({ length: 30 }, (_, i) => { const a = i / 30 * 6.283 + R() * .2, L = 70 + R() * 230; return makeStroke(sample((t) => ({ x: 960 + Math.cos(a) * (20 + t * L), y: 430 + Math.sin(a) * (20 + t * L) + Math.sin(t * 4 + i) * 6 }), (t) => (34 + R() * 10) * taper(t, .05, .7), 50), { bristles: 18, seed: 600 + i, dry: .9, thin: .14 }); }); })();
function drawLogo(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0d0d0d'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(960, 430, 50, 960, 430, 900); g.addColorStop(0, `rgba(60,8,12,${.9 * sm(seg(t, 1, 4.8))})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const d = seg(t, .3, .9);
  if (d > 0 && d < 1) { ctx.fillStyle = RED; ctx.beginPath(); ctx.ellipse(960, lerp(-40, 430, d * d), 12, 12 + 26 * d, 0, 0, 7); ctx.fill(); }
  const p = eo(seg(t, .9, 1.9)), fade = 1 - sm(seg(t, 2.4, 4.2));
  if (p > 0 && fade > 0) { ctx.globalAlpha = fade; ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(960, 430, 40 * p, 0, 7); ctx.fill(); bloom.forEach((s) => drawStroke(ctx, s, p, RED)); ctx.globalAlpha = 1; }
  logoKoi.render(eio(seg(t, 1.3, 4.5)));
  const fl = Math.max(0, 1 - (t - 4.8) / .35); if (t >= 4.8 && fl > 0) { fx.fillStyle = `rgba(255,240,235,${fl * .55})`; fx.fillRect(0, 0, W, H); }
}

// ------------------------------------------------------------------ 2. a história (rolo emakimono)
const ST = [960, 2880, 4800, 6720, 8640, 10560]; // centros das estações
const stT = (i) => S.hist[0] + i * BAR * 2; // cada estação dura 2 compassos
const imgs = {};
const histPhotos = [['h-primeiros', 140, 200, 760, 520], ['h-1974', 3960, 200, 900, 640], ['h-takeaway', 5900, 210, 880, 620], ['h-nome', 8720, 170, 600, 430], ['h-hoje', 9700, 190, 1000, 700]];
const reveals = histPhotos.map(([, , , w, h], i) => new BrushReveal(w, h, 40 + i * 9, { rows: 5 }));
const kanjiRev = new BrushReveal(900, 520, 333, { rows: 3, vertical: true });
const histStrokes = (() => {
  const L = [];
  const add = (t0, t1, s, color = INK) => L.push({ t0, t1, s, color });
  const R = rng(17);
  // estação 1: Japão — Fuji, sol vermelho, pinheiro
  const fuji = (t) => { const pts = [[880, 820], [1240, 430], [1330, 420], [1720, 820]], k = t * 3, i = Math.min(2, Math.floor(k)), f = k - i; return { x: lerp(pts[i][0], pts[i + 1][0], f), y: lerp(pts[i][1], pts[i + 1][1], f) + Math.sin(t * 20) * 3 }; };
  add(stT(0) + .5, stT(0) + 1.6, makeStroke(sample(fuji, (t) => 26 * taper(t, .03, .12), 300), { bristles: 30, seed: 1, dry: .9, thin: .12 }));
  add(stT(0) + .9, stT(0) + 1.8, makeStroke(sample((t) => ({ x: lerp(1150, 1420, t), y: 520 + Math.sin(t * 9) * 16 }), (t) => 14 * taper(t, .1, .4), 80), { bristles: 16, seed: 2, dry: 1.1, thin: .15 }), 'rgba(20,20,20,.75)');
  add(stT(0) + 1.1, stT(0) + 2.2, makeStroke(sample((t) => ({ x: lerp(700, 1900, t), y: 840 + Math.sin(t * 7) * 18 }), (t) => 18 * taper(t, .05, .2), 200), { bristles: 22, seed: 3, dry: 1.2, thin: .14 }), 'rgba(20,20,20,.5)');
  // estação 2: o Pacífico — ondas
  for (let r = 0; r < 6; r++) { const y0 = 560 + r * 70, amp = 46 - r * 4; add(stT(1) + .2 + r * .15, stT(1) + 1.6 + r * .15, makeStroke(sample((t) => { const x = lerp(1880, 3880, t), w = Math.sin(t * 14 + r); return { x, y: y0 + w * amp * (.6 + .4 * Math.sin(t * 3 + r)) }; }, (t) => (22 - r * 2) * taper(t, .03, .1), 420), { bristles: 26, seed: 20 + r, dry: .8 + r * .1, thin: .13 }), `rgba(20,20,20,${.9 - r * .11})`); }
  // estação 3/4: molduras pinceladas e sublinhados
  add(stT(2) + 1.4, stT(2) + 2.2, makeStroke(sample((t) => ({ x: lerp(4960, 5520, t), y: 610 + Math.sin(t * 5) * 6 }), (t) => 12 * taper(t, .05, .4), 80), { bristles: 14, seed: 31, dry: .8, thin: .2 }), RED);
  add(stT(3) + 1.6, stT(3) + 2.4, makeStroke(sample((t) => ({ x: lerp(6880, 7440, t), y: 560 + Math.sin(t * 5) * 6 }), (t) => 12 * taper(t, .05, .4), 80), { bristles: 14, seed: 33, dry: .8, thin: .2 }), RED);
  // estação 5: o cometa sobre o nome
  add(stT(4) + 1.2, stT(4) + 2.4, makeStroke(sample((t) => ({ x: lerp(7760, 8640, t), y: 300 - Math.sin(t * Math.PI) * 120 + t * 60 }), (t) => 20 * (.2 + .8 * Math.pow(t, 1.4)) * taper(t, .02, .05), 240), { bristles: 22, seed: 41, dry: 1.4, thin: .12 }), RED);
  return L;
})();
function histCam(t) {
  // segura em cada estação e viaja no último tempo do segundo compasso
  const lt = t - S.hist[0], i = Math.min(5, Math.floor(lt / (BAR * 2))), local = lt - i * BAR * 2;
  const mv = i < 5 ? eio(seg(local, BAR * 2 - .9, BAR * 2)) : 0;
  const x = lerp(ST[i], ST[Math.min(5, i + 1)], mv) + (local - BAR) * 18 * (1 - mv);
  const z = 1.04 - .03 * Math.sin(mv * Math.PI) - local * .006;
  return { x, z, i };
}
function drawHist(t) {
  const { x: camX, z } = histCam(t);
  drawPaper(ctx, -camX * .15);
  ctx.setTransform(z, 0, 0, z, 960 - camX * z, 540 - 540 * z);
  // sol vermelho (estação 1) e sol da manhã sobre a feira
  const sun = eo(seg(t, stT(0) + .2, stT(0) + .8));
  if (sun > 0) { ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(1520, 330, 140 * sun, 0, 7); ctx.fill(); }
  for (const s of histStrokes) if (t >= s.t0) drawStroke(ctx, s.s, eio(seg(t, s.t0, s.t1)), s.color);
  // cometa da travessia (cabeça vermelha)
  const cp = eio(seg(t, stT(1) + .6, stT(1) + 3.2));
  if (cp > 0 && cp < 1) { const hx = lerp(2000, 3760, cp), hy = lerp(250, 380, cp) - Math.sin(cp * Math.PI) * 60; ctx.strokeStyle = 'rgba(188,22,33,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lerp(2000, 3760, Math.max(0, cp - .25)), lerp(250, 380, Math.max(0, cp - .25)) - Math.sin(Math.max(0, cp - .25) * Math.PI) * 60); ctx.quadraticCurveTo((hx + lerp(2000, 3760, Math.max(0, cp - .25))) / 2, hy - 30, hx, hy); ctx.stroke(); ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(hx, hy, 12, 0, 7); ctx.fill(); }
  // fotos reveladas a pincel (arquivo em tom de nanquim; hoje em cor)
  histPhotos.forEach(([f, px, py, w, h], i) => {
    const t0 = [stT(0) + .3, stT(2) + .3, stT(3) + .3, stT(4) + .9, stT(5) + .3][i];
    if (t < t0) return;
    const color = i === 4, zoom = 1.08 - .08 * seg(t, t0, t0 + 4.8);
    reveals[i].draw(ctx, px, py, eio(seg(t, t0, t0 + 1.1)), (o, ww, hh) => cover(o, imgs[f], ww, hh, color ? 'contrast(1.05) saturate(.9)' : 'grayscale(1) sepia(.35) contrast(1.15) brightness(1.02)', zoom), { op: color ? 'source-over' : 'multiply' });
  });
  // kanji 彗星 pintado (estação 5)
  const kt = stT(4) + .3; if (t >= kt) kanjiRev.draw(ctx, 7780, 300, eio(seg(t, kt, kt + 1.2)), (o, w, h) => { o.fillStyle = INK; o.font = '900 380px "Noto Serif JP"'; o.textBaseline = 'middle'; o.fillText('彗星', 40, h / 2 + 10); });
  // textos de cada estação
  const T = (i, d) => seg(t, stT(i) + d, stT(i) + d + 1.1);
  textIn(ctx, '日本 · JAPÃO', 140, 820, T(0, 1.2), { font: '700 22px Barlow', ls: 9, color: RED });
  textIn(ctx, 'A origem', 140, 905, T(0, 1.4), { font: '400 96px Kalnia' });
  textIn(ctx, 'Uma família, uma travessia.', 146, 970, T(0, 2), { font: '300 40px Kalnia', color: 'rgba(20,20,20,.75)' });
  textIn(ctx, 'O PACÍFICO', 2060, 190, T(1, .6), { font: '700 22px Barlow', ls: 9, color: RED });
  textIn(ctx, 'A travessia', 2060, 290, T(1, .8), { font: '400 110px Kalnia' });
  textIn(ctx, 'Como um cometa que cruza o céu escuro.', 2066, 360, T(1, 1.4), { font: '300 40px Kalnia', color: 'rgba(20,20,20,.75)' });
  textIn(ctx, '1974', 4950, 470, T(2, .8), { font: '300 230px Kalnia', color: RED });
  textIn(ctx, 'BRASIL · SÃO PAULO', 4960, 540, T(2, 1.1), { font: '700 22px Barlow', ls: 9, color: INK });
  textIn(ctx, 'Uma feira. Um casal.', 4960, 690, T(2, 1.4), { font: '400 64px Kalnia' });
  textIn(ctx, 'Cozinhando com as próprias mãos.', 4960, 750, T(2, 1.9), { font: '300 38px Kalnia', color: 'rgba(20,20,20,.75)' });
  textIn(ctx, 'O TAKE AWAY', 6880, 380, T(3, .9), { font: '700 22px Barlow', ls: 9, color: RED });
  textIn(ctx, 'Sushi para todos.', 6880, 500, T(3, 1.1), { font: '400 72px Kalnia' });
  textIn(ctx, 'O hábito da família vira negócio.', 6884, 640, T(3, 1.7), { font: '300 40px Kalnia', color: 'rgba(20,20,20,.75)' });
  textIn(ctx, 'O NOME', 8720, 760, T(4, 1.4), { font: '700 22px Barlow', ls: 9, color: RED });
  textIn(ctx, 'Suysei significa cometa.', 8720, 840, T(4, 1.6), { font: '400 60px Kalnia' });
  textIn(ctx, 'Direção, luz e determinação.', 8724, 900, T(4, 2.1), { font: '300 38px Kalnia', color: 'rgba(20,20,20,.75)' });
  textIn(ctx, 'HOJE', 10790, 330, T(5, .7), { font: '700 22px Barlow', ls: 9, color: RED });
  textIn(ctx, '30 anos', 10780, 500, T(5, .9), { font: '400 150px Kalnia', color: RED });
  textIn(ctx, 'Original, não gourmet.', 10790, 590, T(5, 1.5), { font: '300 44px Kalnia' });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  histCap.style.opacity = sm(seg(t, 36, 36.7)) * (1 - sm(seg(t, 37.9, 38.3)));
}

// ------------------------------------------------------------------ 3. a lenda da carpa (rolo vertical)
const LH = 3240, LIP = 900, POOL = 2560, GAP = [800, 1120];
const legendArt = (() => {
  const c = cvs(W, LH), x = c.getContext('2d'), R = rng(51);
  // penhascos em nanquim
  const nz = (y, k) => Math.sin(y * .006 + k) * 44 + Math.sin(y * .017 + k * 2) * 20 + Math.sin(y * .041 + k) * 8;
  for (const [side, seed] of [[-1, 3], [1, 7]]) {
    const edge = (y) => (side < 0 ? GAP[0] - 20 : GAP[1] + 20) + nz(y, seed);
    x.beginPath(); x.moveTo(side < 0 ? -40 : W + 40, LIP - 60);
    for (let y = LIP - 60; y <= POOL + 40; y += 20) x.lineTo(edge(y), y);
    x.lineTo(side < 0 ? -40 : W + 40, POOL + 40); x.closePath();
    const g = x.createLinearGradient(side < 0 ? 0 : W, 0, side < 0 ? GAP[0] : GAP[1], 0); g.addColorStop(0, 'rgba(20,20,20,.15)'); g.addColorStop(1, 'rgba(20,20,20,.55)'); x.fillStyle = g; x.fill();
    drawStroke(x, makeStroke(sample((t) => ({ x: edge(lerp(LIP - 60, POOL + 40, t)), y: lerp(LIP - 60, POOL + 40, t) }), (t) => 30 * taper(t, .02, .1), 300), { bristles: 30, seed, dry: 1.1, thin: .1 }), 1, INK);
    for (let i = 0; i < 70; i++) { const yy = LIP + R() * (POOL - LIP), ex = edge(yy) + side * (30 + R() * 500), L = 60 + R() * 200; drawStroke(x, makeStroke(sample((t) => ({ x: ex + Math.sin(t * 2 + i) * 8, y: yy + t * L }), (t) => 14 * taper(t, .1, .5), 30), { bristles: 10, seed: 90 + i, dry: 1.4, thin: .2 }), 1, `rgba(20,20,20,${.12 + R() * .2})`); }
  }
  // pinheiros no topo
  const pine = (px, py, s, seed) => { const RR = rng(seed); drawStroke(x, makeStroke(sample((t) => ({ x: px + Math.sin(t * 3) * 4 * s, y: py + t * 120 * s }), (t) => 8 * s * taper(t, .1, .2), 30), { bristles: 8, seed, dry: .6, thin: .3 }), 1, INK); for (let b = 0; b < 5; b++) { const y = py + b * 20 * s, w = (40 + b * 20 + RR() * 12) * s; drawStroke(x, makeStroke(sample((t) => ({ x: px - w / 2 + t * w, y: y + Math.sin(t * Math.PI) * -8 * s }), (t) => 12 * s * taper(t, .2, .35), 30), { bristles: 10, seed: seed + b, dry: .7, thin: .26 }), 1, INK); } };
  pine(GAP[0] - 300, LIP - 240, 1.3, 61); pine(GAP[1] + 260, LIP - 260, 1.5, 67); pine(200, LIP - 120, 1, 71); pine(W - 180, LIP - 150, 1.1, 73);
  // água da cachoeira: traços verticais cinzentos no vão
  for (let i = 0; i < 60; i++) { const xx = GAP[0] + 10 + R() * (GAP[1] - GAP[0] - 20), y0 = LIP + R() * (POOL - LIP - 300), Ls = 200 + R() * 500; drawStroke(x, makeStroke(sample((t) => ({ x: xx + Math.sin(t * 2 + i) * 3, y: y0 + t * Ls }), (t) => (4 + R() * 8) * taper(t, .15, .4), 60), { bristles: 7, seed: 200 + i, dry: .9, thin: .28 }), 1, `rgba(40,40,40,${.08 + R() * .16})`); }
  // rio
  for (let i = 0; i < 26; i++) { const y = POOL + 60 + i * 24, x0 = R() * W * .5, Lw = W * (.3 + R() * .5); drawStroke(x, makeStroke(sample((t) => ({ x: x0 + t * Lw, y: y + Math.sin(t * 8 + i) * 5 }), (t) => 7 * taper(t, .2, .4), 120), { bristles: 9, seed: 300 + i, dry: .9, thin: .25 }), 1, `rgba(30,30,30,${.12 + R() * .18})`); }
  return c;
})();
const legFlow = (() => { const R = rng(9); return Array.from({ length: 90 }, () => ({ x0: R() * W, y: POOL + 80 + R() * 560, L: 80 + R() * 260, sp: 120 + R() * 200, a: .1 + R() * .25 })); })();
const legFall = (() => { const R = rng(12); return Array.from({ length: 70 }, () => ({ x: GAP[0] + 10 + R() * (GAP[1] - GAP[0] - 20), L: 160 + R() * 360, sp: 900 + R() * 700, ph: R() * 3000, a: .12 + R() * .3, w: 1 + R() * 2.5 })); })();
const enso = makeStroke(sample((t) => { const a = lerp(-1.9, 4.1, t); return { x: 960 + Math.cos(a) * 300, y: 440 + Math.sin(a) * 300 }; }, (t) => 34 * taper(t, .03, .3), 360), { bristles: 46, seed: 91, dry: .9, thin: .08 });
const climbKeys = [[5.4, 0], [7.4, .34], [8, .27], [9.8, .63], [10.4, .56], [11.6, .97], [12, 1]];
const climbAt = (lt) => { if (lt <= climbKeys[0][0]) return 0; let i = 0; while (i < climbKeys.length - 2 && lt > climbKeys[i + 1][0]) i++; const [a, va] = climbKeys[i], [b, vb] = climbKeys[i + 1]; return lerp(va, vb, sm(seg(lt, a, b))); };
let koiLeftImg = null; const koiLeftTint = cvs(1200, 1200);
function drawLegend(t) {
  const lt = t - S.leg[0];
  const climb = climbAt(lt), koiY = lerp(POOL - 30, LIP - 20, climb);
  let off = Math.max(-(LH - H), Math.min(0, 640 - koiY)); // deslocamento do mundo (câmera)
  if (lt < 5.4) off = -(LH - H) + 0;
  off = lerp(off, 0, sm(seg(lt, 11.6, 12.6)));
  drawPaper(ctx, 0, off * .2);
  ctx.setTransform(1, 0, 0, 1, 0, off);
  // sol vermelho (some para dar lugar ao símbolo)
  const sa = 1 - .88 * sm(seg(lt, 12.6, 14.4));
  ctx.globalAlpha = sa; ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(960, 440, 230, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  ctx.drawImage(legendArt, 0, 0);
  // fluxo do rio e queda d'água
  ctx.lineCap = 'round';
  for (const s of legFlow) { const x = mod(s.x0 - lt * s.sp, W + 400) - 200; ctx.strokeStyle = `rgba(30,30,30,${s.a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, s.y); ctx.quadraticCurveTo(x + s.L / 2, s.y + 6, x + s.L, s.y); ctx.stroke(); }
  for (const s of legFall) { const fh = POOL - LIP, y = LIP + mod(s.ph + lt * s.sp, fh + s.L) - s.L, y0 = Math.max(LIP, y), y1 = Math.min(POOL, y + s.L); if (y1 <= y0) continue; ctx.strokeStyle = `rgba(30,30,30,${s.a})`; ctx.lineWidth = s.w; ctx.beginPath(); ctx.moveTo(s.x, y0); ctx.lineTo(s.x, y1); ctx.stroke(); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // a carpa
  const k0 = .26;
  let pose;
  if (lt < 5.4) { // nada no rio rumo à cachoeira
    const hx = lerp(-150, 940, eio(seg(lt, 0, 4.8))) ;
    fish.wave(fish.follow(PA, (u) => ({ x: u * 100, y: POOL + 250 + off + Math.sin(u * 100 / 220) * 40 }), hx / 100, k0), lt, .07, 1.25, 9);
    pose = PA;
  }
  const fighting = climb > 0 && climb < 1, fight = Math.sin(lt * 2.7) * .5 + Math.sin(lt * 4.3) * .3;
  const hy = koiY + off + fight * 14 * (fighting ? 1 : .3), hx = 960 + Math.sin(lt * 1.3) * 14;
  fish.wave(fish.line(PB, hx, hy, -Math.PI / 2 + Math.sin(lt * 1.9) * .09, k0), lt, fighting ? .09 : .06, 1.25, 11);
  const turn = sm(seg(lt, 4.6, 5.6));
  if (lt < 5.4) pose = turn > 0 ? fish.mix(PA, PB, turn) : PA; else pose = PB;
  // salto até a pose do logotipo (cabeça primeiro)
  const q = seg(lt, 12.2, 14.4);
  fish.logo(PL, 960, 440, .4);
  if (q >= 1) pose = PL;
  else if (q > 0) { const O = fish.mix(pose, PL, (s) => sm(clamp01(q * 1.6 - (1 - s) * .6))); const lift = Math.sin(sm(q) * Math.PI) * 160; for (let i = 0; i < O.y.length; i++) O.y[i] -= lift * (.4 + .6 * i / (O.y.length - 1)); pose = O; }
  fish.draw(pose, 1);
  // segunda carpa pintada de cima para baixo, ensō e palavras
  fx.clearRect(0, 0, W, H);
  const kl = eio(seg(lt, 14.5, 15.7));
  if (kl > 0 && koiLeftImg) { fx.save(); fx.beginPath(); fx.rect(0, 0, W, 200 + kl * 500); fx.clip(); fx.drawImage(koiLeftTint, 720, 200, 480, 480); fx.restore(); }
  drawStroke(fx, enso, eio(seg(lt, 15, 16.4)), INK);
  caps.forEach(({ a, b, el }) => { el.style.opacity = sm(seg(t, a, a + .5)) * (1 - sm(seg(t, b - .4, b))); el.style.transform = `translateY(${(1 - sm(seg(t, a, a + .7))) * 14}px)`; });
  legKw.forEach(({ a, el }) => { const k = seg(t, a, a + 1.2); el.style.opacity = k > 0 && k < 1 ? Math.sin(k * Math.PI) * .95 : 0; el.style.letterSpacing = `${lerp(.5, .18, eo(k))}em`; el.style.filter = `blur(${(1 - Math.sin(k * Math.PI)) * 6}px)`; });
}

// ------------------------------------------------------------------ 4. sistema
const patStrokes = [...Array(11)].map((_, i) => { const y = 160 + i * 76 + (i % 2) * 16, ph = i * 1.3, amp = 26 + (i % 3) * 10; return makeStroke(sample((t) => ({ x: lerp(-80, W + 80, t), y: y + Math.sin(t * 9 + ph) * amp + Math.sin(t * 3.1 + ph) * 18 }), (t) => (i === 5 ? 30 : 18 + (i % 3) * 6) * (.55 + .45 * taper(t, .05, .2)), 320), { bristles: 22, seed: 700 + i, dry: .8, thin: .18 }); });
function drawPattern(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0d0d0d'; ctx.fillRect(0, 0, W, H);
  const fade = 1 - sm(seg(t, 71.2, 72));
  if (fade > 0) { ctx.globalAlpha = fade; patStrokes.forEach((s, i) => { const o = Math.abs(i - 5); drawStroke(ctx, s, eio(seg(t, 69.7 + (i === 5 ? 0 : .5 + o * .1), 70.5 + (i === 5 ? 0 : .5 + o * .1))), i === 5 ? 'rgba(240,240,240,.95)' : 'rgba(240,240,240,.5)'); }); ctx.globalAlpha = 1; }
  const bp = `${-t * 80}px ${t * 18}px`; $$('.pat', Lpat).forEach((p) => { p.style.backgroundPosition = bp; p.style.webkitMaskPosition = bp; p.style.maskPosition = bp; });
  $('#pt-red').style.visibility = t >= 72.6 && t < 73.2 ? 'visible' : 'hidden';
  $('#pt-paper').style.visibility = t >= 73.2 && t < 73.8 ? 'visible' : 'hidden';
  $('#pt-black').style.visibility = t >= 73.8 ? 'visible' : 'hidden';
}
function drawMock(t) {
  let cur = -1; shots.forEach((s, i) => { if (t >= s.a && t < s.a + s.d) cur = i; });
  shotEls.forEach((el, i) => {
    el.style.visibility = i === cur ? 'visible' : 'hidden';
    if (i !== cur) return; const s = shots[i], k = seg(t, s.a, s.a + s.d + .3), im = $('img', el), v = i % 4;
    im.style.transform = v === 0 ? `scale(${1 + .12 * k})` : v === 1 ? `scale(${1.15 - .12 * k})` : v === 2 ? `scale(1.12) translateX(${lerp(3, -3, k)}%)` : `scale(1.12) translateX(${lerp(-3, 3, k)}%)`;
  });
  const s = shots[Math.max(0, cur)]; $('#mk-k').textContent = s.k;
}

// ------------------------------------------------------------------ quadro
const layers = { logo: Llogo, kw: null, type: Ltype, pal: Lpal, pat: Lpat, mock: Lmock, fin: Lfin, cred: Lcred };
const grain = $('#grain');
let lastT = -1;
function frame(t) {
  if (t === lastT) return; lastT = t;
  fx.clearRect(0, 0, W, H);
  Llogo.style.visibility = inS(t, 'logo') ? 'visible' : 'hidden';
  Lleg.style.visibility = inS(t, 'leg') ? 'visible' : 'hidden';
  Lkw.forEach((L, i) => { L.style.visibility = t >= S.kw[0] + i * B && t < S.kw[0] + (i + 1) * B ? 'visible' : 'hidden'; });
  for (const k of ['type', 'pal', 'pat', 'mock', 'fin', 'cred']) layers[k].style.visibility = inS(t, k) ? 'visible' : 'hidden';
  histCap.style.visibility = inS(t, 'hist') ? 'visible' : 'hidden';
  let fishUsed = false;
  if (inS(t, 'logo')) drawLogo(t);
  else if (inS(t, 'hist')) drawHist(t);
  else if (inS(t, 'leg')) { drawLegend(t); fishUsed = true; }
  else if (inS(t, 'pat')) drawPattern(t);
  else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0d0d0d'; ctx.fillRect(0, 0, W, H); }
  if (!fishUsed) fish.clear();
  if (inS(t, 'mock')) drawMock(t);
  if (inS(t, 'fin')) { finKoi.render(eio(seg(t, 86.4, 87.4))); const fl = Math.max(0, 1 - (t - 86.4) / .35); if (fl > 0) { fx.fillStyle = `rgba(255,255,255,${fl * .6})`; fx.fillRect(0, 0, W, H); } }
  // flashes nos cortes do sistema
  for (const c of [57.6, 60, 62.4, 64.8, 69.6, 72.6, 74.4]) { const fl = Math.max(0, 1 - (t - c) / .18); if (t >= c && fl > 0) { fx.fillStyle = `rgba(255,255,255,${fl * .35})`; fx.fillRect(0, 0, W, H); } }
  wipe.clearRect(0, 0, W, H); for (const [m, col] of WIPES) drawWipe(wipe, t, m, col);
  const f = Math.floor(t * 24), r = rng(f + 1); grain.style.transform = `translate(${(r() - .5) * 200}px, ${(r() - .5) * 200}px)`;
  tl.seek(t, false);
}

// ------------------------------------------------------------------ carregar
const ready = (async () => {
  await Promise.all(['h-primeiros', 'h-1974', 'h-takeaway', 'h-nome', 'h-hoje'].map(async (f) => { imgs[f] = await loadImg(`assets/img/story/${f}.webp`); }));
  koiLeftImg = await loadImg('assets/img/brand/koi-left.png');
  if (koiLeftImg) { const x = koiLeftTint.getContext('2d'); x.drawImage(koiLeftImg, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = RED; x.fillRect(0, 0, 1200, 1200); }
  await Promise.all([fish.ready, logoKoi.ready, finKoi.ready, document.fonts.ready, document.fonts.load('900 380px "Noto Serif JP"', '彗星'), document.fonts.load('400 60px Kalnia'), document.fonts.load('700 22px Barlow')]);
  await Promise.all($$('img').map((im) => (im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; }))));
  lastT = -1; frame(0);
})();
window.__motion = { duration: DURATION, ready, seek(t) { lastT = -1; frame(t); } };

const stage = $('#stage');
const fit = () => { const k = RENDER ? 1 : Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `scale(${k})`; };
addEventListener('resize', fit); fit();
if (!RENDER) {
  const play = $('#play'), scrub = $('#scrub'), time = $('#time'), audio = $('#audio');
  let playing = false, t0 = 0, base = 0;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const loop = (now) => { if (!playing) return; const t = Math.min(DURATION, base + (now - t0) / 1000); frame(t); scrub.value = t / DURATION * 1000; time.textContent = fmt(t); if (t >= DURATION) { playing = false; play.textContent = '↺'; audio.pause(); return; } requestAnimationFrame(loop); };
  const start = (from) => { base = from >= DURATION ? 0 : from; t0 = performance.now(); playing = true; play.textContent = '❚❚'; audio.currentTime = base; audio.play().catch(() => {}); requestAnimationFrame(loop); };
  play.addEventListener('click', () => { if (playing) { playing = false; audio.pause(); base = scrub.value / 1000 * DURATION; play.textContent = '▶'; } else start(scrub.value / 1000 * DURATION); });
  scrub.addEventListener('input', () => { playing = false; audio.pause(); play.textContent = '▶'; const t = scrub.value / 1000 * DURATION; frame(t); time.textContent = fmt(t); });
  ready.then(() => { play.textContent = '▶'; });
}
