// Mundos pintados em sumi-ê para o motion: rio visto de cima, cachoeira em camadas, pinceladas de transição.
// As pinturas estáticas são feitas uma vez; o que se move é desenhado por quadro, como função do tempo.
import { makeStroke, drawStroke, sample, taper, rng } from '../assets/js/sumi.js';

export const W = 1920, H = 1080;
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const seg = (t, a, b) => clamp01((t - a) / (b - a));
export const smooth = (x) => x * x * (3 - 2 * x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const mod = (a, n) => ((a % n) + n) % n;
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export { makeStroke, drawStroke, sample, taper, rng };

// ---------------------------------------------------------------- rio (visto de cima)
export const RIVER_W = 3840;
const bankT = (x) => 250 + 40 * Math.sin(x / 380) + 18 * Math.sin(x / 97 + 1);
const bankB = (x) => 835 + 40 * Math.sin(x / 420 + 2) + 16 * Math.sin(x / 113);
export function paintRiver() {
  const c = cv(RIVER_W, H), x = c.getContext('2d');
  x.fillStyle = '#060608'; x.fillRect(0, 0, RIVER_W, H);
  // água
  x.beginPath(); x.moveTo(0, bankT(0));
  for (let i = 0; i <= 400; i++) x.lineTo(i / 400 * RIVER_W, bankT(i / 400 * RIVER_W));
  for (let i = 400; i >= 0; i--) x.lineTo(i / 400 * RIVER_W, bankB(i / 400 * RIVER_W));
  x.closePath();
  const g = x.createLinearGradient(0, 200, 0, 880); g.addColorStop(0, '#0d0f14'); g.addColorStop(.5, '#13151c'); g.addColorStop(1, '#0c0d12');
  x.fillStyle = g; x.fill();
  x.save(); x.clip();
  for (const [cx, cy, r] of [[900, 560, 520], [2500, 520, 640], [3500, 600, 480]]) {
    const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, 'rgba(188,22,33,.13)'); rg.addColorStop(1, 'rgba(188,22,33,0)');
    x.fillStyle = rg; x.fillRect(0, 0, RIVER_W, H);
  }
  const R = rng(5);
  for (let i = 0; i < 700; i++) { // seixos no leito
    const px = R() * RIVER_W, py = 260 + R() * 580, rr = 4 + R() * 22;
    x.fillStyle = `rgba(200,205,220,${.015 + R() * .045})`; x.beginPath(); x.ellipse(px, py, rr, rr * (.5 + R() * .4), R() * 3, 0, 7); x.fill();
  }
  x.restore();
  // margens: borda molhada iluminada, pedras e juncos
  for (const [edge, dir, seed] of [[bankT, -1, 11], [bankB, 1, 23]]) {
    for (let k = 0; k < 4; k++) {
      const x0 = k * RIVER_W / 4 - 60, x1 = (k + 1) * RIVER_W / 4 + 60;
      const s = makeStroke(sample((t) => ({ x: lerp(x0, x1, t), y: edge(lerp(x0, x1, t)) + dir * 4 }), (t) => 16 * taper(t, .05, .1), 260), { bristles: 22, seed: seed + k, dry: .9, thin: .14 });
      drawStroke(x, s, 1, 'rgba(210,214,228,.2)');
    }
    const RR = rng(seed);
    for (let i = 0; i < 26; i++) { // pedras na beira, poucas e baixas
      const px = RR() * RIVER_W, py = edge(px) + dir * (2 + RR() * 10), rr = 6 + RR() * 14;
      x.fillStyle = '#0a0a0c'; x.beginPath(); x.ellipse(px, py, rr * 1.6, rr * .8, RR() * .4, 0, 7); x.fill();
      x.strokeStyle = 'rgba(200,205,220,.12)'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(px, py, rr * 1.6, rr * .8, RR() * .4, Math.PI * (dir > 0 ? 1.1 : .1), Math.PI * (dir > 0 ? 1.9 : .9)); x.stroke();
    }
    for (let i = 0; i < 160; i++) { // textura de margem: pinceladas secas paralelas ao rio
      const px = RR() * RIVER_W, py = edge(px) + dir * (20 + RR() * 200), L = 80 + RR() * 260;
      drawStroke(x, makeStroke(sample((t) => ({ x: px + t * L, y: py + Math.sin(t * 2 + i) * 6 }), (t) => (8 + RR() * 10) * taper(t, .15, .5), 30), { bristles: 10, seed: 400 + i, dry: 1.4, thin: .25 }), 1, `rgba(150,156,170,${.03 + RR() * .05})`);
    }
    for (let i = 0; i < 220; i++) { // juncos
      const px = RR() * RIVER_W, py = edge(px) + dir * (30 + RR() * 120), L = 30 + RR() * 110, a = dir * (Math.PI / 2) + (RR() - .5) * .9;
      drawStroke(x, makeStroke(sample((t) => ({ x: px + Math.cos(a) * L * t + Math.sin(t * 3) * 6, y: py + Math.sin(a) * L * t }), (t) => 7 * taper(t, .1, .6), 24), { bristles: 6, seed: 100 + i, dry: .8, thin: .3 }), 1, `rgba(170,176,190,${.06 + RR() * .1})`);
    }
  }
  return c;
}
export const riverStreaks = (() => { const R = rng(31); return Array.from({ length: 190 }, () => ({ x0: R() * RIVER_W, y: 280 + R() * 520, L: 70 + R() * 240, sp: 150 + R() * 260, a: .04 + R() * .16, w: .8 + R() * 2.2, ph: R() * 6 })); })();
export const petals = (() => { const R = rng(41); return Array.from({ length: 22 }, () => ({ x0: R() * RIVER_W, y: 300 + R() * 480, sp: 60 + R() * 90, ph: R() * 6, rs: (R() - .5) * 2, s: .7 + R() * .7 })); })();
export function drawRiverFx(x, lt, camX) {
  for (const s of riverStreaks) {
    const wx = mod(s.x0 - lt * s.sp, RIVER_W + 400) - 200 - camX;
    if (wx < -s.L - 50 || wx > W + 50) continue;
    const y = s.y + Math.sin(lt * 1.3 + s.ph) * 6;
    x.strokeStyle = `rgba(225,230,240,${s.a})`; x.lineWidth = s.w; x.lineCap = 'round';
    x.beginPath(); x.moveTo(wx, y); x.quadraticCurveTo(wx + s.L / 2, y + Math.sin(s.ph) * 10, wx + s.L, y); x.stroke();
  }
  for (const p of petals) {
    const wx = mod(p.x0 - lt * p.sp, RIVER_W + 200) - 100 - camX; if (wx < -30 || wx > W + 30) continue;
    const y = p.y + Math.sin(lt * .9 + p.ph) * 18;
    x.save(); x.translate(wx, y); x.rotate(lt * p.rs + p.ph); x.scale(p.s, p.s);
    x.fillStyle = 'rgba(200,32,43,.9)'; x.beginPath(); x.ellipse(0, 0, 11, 6, 0, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,120,120,.35)'; x.beginPath(); x.ellipse(-3, -1, 5, 2.5, 0, 0, 7); x.fill();
    x.restore();
  }
}
export const riverY = (wx) => 560 + 110 * Math.sin(wx / 300);

// ---------------------------------------------------------------- cachoeira (frente, em camadas)
export const FALL = { mainH: 2808, backH: 1728, fgH: 3400, lip: 600, pool: 2470, gapL: 800, gapR: 1120, moon: { x: 960, y: 420, r: 220 } };
function ridge(x, y0, amp, seed, col, a, fadeH) {
  const R = rng(seed), k = [R() * 6, R() * 6, R() * 6];
  const f = (t) => y0 - amp * (.5 * Math.abs(Math.sin(t * 2.6 + k[0])) + .35 * Math.sin(t * 5.3 + k[1]) * .5 + .17 + .12 * Math.sin(t * 14 + k[2]));
  x.beginPath(); x.moveTo(0, y0 + fadeH);
  for (let i = 0; i <= 140; i++) { const t = i / 140; x.lineTo(t * W, f(t)); }
  x.lineTo(W, y0 + fadeH); x.closePath();
  const g = x.createLinearGradient(0, y0 - amp, 0, y0 + fadeH);
  g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(.45, `rgba(${col},${a * .5})`); g.addColorStop(1, `rgba(${col},0)`);
  x.fillStyle = g; x.fill();
  drawStroke(x, makeStroke(sample((t) => ({ x: t * W, y: f(t) }), (t) => 9 * taper(t, .04, .15), 280), { bristles: 16, seed, dry: .9, thin: .14 }), 1, `rgba(${col},${Math.min(1, a * 2.2)})`);
}
function pine(x, px, py, s, seed, col) {
  const R = rng(seed);
  drawStroke(x, makeStroke(sample((t) => ({ x: px + Math.sin(t * 3) * 4 * s, y: py + t * 90 * s }), (t) => 6 * s * taper(t, .1, .2), 30), { bristles: 8, seed, dry: .6, thin: .3 }), 1, col);
  for (let b = 0; b < 5; b++) {
    const y = py + b * 16 * s, w = (34 + b * 16 + R() * 10) * s;
    drawStroke(x, makeStroke(sample((t) => ({ x: px - w / 2 + t * w, y: y + Math.sin(t * Math.PI) * -7 * s }), (t) => 10 * s * taper(t, .2, .35), 30), { bristles: 10, seed: seed + b, dry: .7, thin: .26 }), 1, col);
  }
}
function rock(x, edge, side, y0, y1, seed) {
  const N = 70, P = [];
  for (let i = 0; i <= N; i++) { const y = y0 + (y1 - y0) * i / N; P.push({ x: edge(y), y }); }
  const outer = side < 0 ? -40 : W + 40;
  const path = () => {
    x.beginPath(); x.moveTo(outer, y0 - 60); x.lineTo(P[0].x, P[0].y);
    for (let i = 1; i < P.length - 1; i++) { const mx = (P[i].x + P[i + 1].x) / 2, my = (P[i].y + P[i + 1].y) / 2; x.quadraticCurveTo(P[i].x, P[i].y, mx, my); }
    x.lineTo(P[P.length - 1].x, P[P.length - 1].y); x.lineTo(outer, y1 + 40); x.closePath();
  };
  path();
  const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#121216'); g.addColorStop(1, '#060607');
  x.fillStyle = g; x.fill();
  x.save(); path(); x.clip();
  x.filter = 'blur(18px)'; x.lineWidth = 50; x.strokeStyle = 'rgba(205,212,228,.14)';
  x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.stroke();
  x.filter = 'none';
  const R = rng(seed);
  for (let i = 0; i < 40; i++) {
    const yy = y0 + R() * (y1 - y0), ex = edge(yy), cx = ex + side * (20 + R() * W * .2), L = 50 + R() * 160;
    drawStroke(x, makeStroke(sample((t) => ({ x: cx + Math.sin(t * 2 + i) * 6, y: yy + t * L }), (t) => 7 * taper(t, .1, .5), 40), { bristles: 8, seed: seed + i, dry: 1.3, thin: .22 }), 1, 'rgba(170,175,190,.08)');
  }
  x.restore();
}
export function paintFall() {
  const F = FALL;
  // fundo: céu, estrelas, serras (a lua é desenhada por quadro)
  const back = cv(W, F.backH); let x = back.getContext('2d');
  let g = x.createLinearGradient(0, 0, 0, F.backH); g.addColorStop(0, '#050508'); g.addColorStop(.5, '#0d0a0c'); g.addColorStop(1, '#170a0d');
  x.fillStyle = g; x.fillRect(0, 0, W, F.backH);
  const R = rng(4);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(255,${225 + R() * 30 | 0},${215 + R() * 40 | 0},${.12 + R() * .5})`; x.beginPath(); x.arc(R() * W, R() * F.backH * .7, R() * 1.3 + .2, 0, 7); x.fill(); }
  ridge(x, 1150, 260, 11, '150,160,180', .12, 600);
  ridge(x, 1320, 200, 17, '150,160,180', .16, 500);
  ridge(x, 1520, 220, 23, '120,125,140', .22, 400);
  for (let i = 0; i < 8; i++) pine(x, W * (.05 + i * .13), 1500 + (i % 3) * 50, .6 + (i % 2) * .2, 50 + i, 'rgba(10,10,12,.85)');
  // mundo principal: penhascos, vão da cachoeira, lago
  const main = cv(W, F.mainH); x = main.getContext('2d');
  const nz = (y, k) => Math.sin(y * .006 + k) * 44 + Math.sin(y * .017 + k * 2) * 20 + Math.sin(y * .041 + k) * 8;
  const bw = x.createLinearGradient(0, F.lip, 0, F.pool); bw.addColorStop(0, '#0c0c0f'); bw.addColorStop(1, '#08080a');
  x.fillStyle = bw; x.fillRect(F.gapL - 100, F.lip - 30, F.gapR - F.gapL + 200, F.pool - F.lip + 120);
  rock(x, (y) => F.gapL - 20 + nz(y, 1.3), -1, F.lip - 60, F.mainH + 20, 31);
  rock(x, (y) => F.gapR + 20 + nz(y, 4.1), 1, F.lip - 90, F.mainH + 20, 37);
  pine(x, F.gapL - 260, F.lip - 210, 1.2, 61, 'rgba(6,6,8,.95)');
  pine(x, F.gapR + 210, F.lip - 230, 1.4, 67, 'rgba(6,6,8,.95)');
  pine(x, 170, F.lip - 110, .9, 71, 'rgba(6,6,8,.95)');
  pine(x, W - 160, F.lip - 140, 1, 73, 'rgba(6,6,8,.95)');
  const pg = x.createLinearGradient(0, F.pool, 0, F.mainH); pg.addColorStop(0, '#0f0d0f'); pg.addColorStop(1, '#060506');
  x.fillStyle = pg; x.fillRect(0, F.pool - 6, W, F.mainH - F.pool + 6);
  const RR = rng(77);
  for (let i = 0; i < 18; i++) {
    const y = F.pool + 24 + i * 18, x0 = W * (.08 + RR() * .45), Lw = W * (.2 + RR() * .4);
    drawStroke(x, makeStroke(sample((t) => ({ x: x0 + t * Lw, y: y + Math.sin(t * 8 + i) * 3 }), (t) => 5 * taper(t, .2, .4), 80), { bristles: 8, seed: 200 + i, dry: .9, thin: .25 }), 1, 'rgba(233,233,233,.14)');
  }
  // primeiro plano: folhas de bambu nas bordas
  const fg = cv(W, F.fgH); x = fg.getContext('2d');
  const RF = rng(9);
  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? 1 : -1, bx = side < 0 ? RF() * W * .12 : W - RF() * W * .12, by = RF() * F.fgH, a = (side < 0 ? -.6 : -2.5) + (RF() - .5) * .9, Lw = 140 + RF() * 180;
    drawStroke(x, makeStroke(sample((t) => ({ x: bx + Math.cos(a) * t * Lw, y: by + Math.sin(a) * t * Lw + Math.sin(t * 3) * 10 }), (t) => 30 * taper(t, .25, .6), 40), { bristles: 14, seed: 300 + i, dry: .4, thin: .25 }), 1, 'rgba(3,3,4,.95)');
  }
  // contorno pincelado da lua
  const m = F.moon;
  const moonRim = makeStroke(sample((t) => ({ x: m.x + Math.cos(t * 6.283) * m.r, y: m.y + Math.sin(t * 6.283) * m.r }), () => m.r * .14, 300), { bristles: 22, seed: 3, dry: 2.4, thin: .08, ink: .6 });
  return { back, main, fg, moonRim };
}
export const fallSheets = (() => { const R = rng(14); return Array.from({ length: 36 }, () => ({ x: FALL.gapL + R() * (FALL.gapR - FALL.gapL), L: 300 + R() * 500, sp: 700 + R() * 500, ph: R() * 4000, a: .025 + R() * .05, w: 14 + R() * 30 })); })();
export const fallStreaks = (() => { const R = rng(12); return Array.from({ length: 150 }, () => ({ x: FALL.gapL - 10 + R() * (FALL.gapR - FALL.gapL + 20), L: 120 + R() * 380, sp: 1100 + R() * 900, ph: R() * 4000, a: .05 + R() * .24, w: 1 + R() * 3.4 })); })();
export const foam = (() => { const R = rng(13); return Array.from({ length: 40 }, () => ({ x: FALL.gapL - 120 + R() * (FALL.gapR - FALL.gapL + 240), y: FALL.pool - 40 + R() * 90, r: 40 + R() * 120, ph: R() * 6, sp: .8 + R() * 1.6 })); })();

// ---------------------------------------------------------------- pinceladas recorrentes
// transição: sete pinceladas largas cobrem a tela e, já do outro lado, se apagam deixando rastro seco
export const wipeStrokes = [...Array(7)].map((_, i) => {
  const y = -30 + i * 185, d = i % 2 ? -1 : 1, tilt = (i % 3 - 1) * 40;
  return makeStroke(sample((t) => ({ x: d > 0 ? lerp(-260, W + 260, t) : lerp(W + 260, -260, t), y: y + tilt * (t - .5) + Math.sin(t * 5 + i) * 14 }), (t) => 300 * (.75 + .25 * taper(t, .08, .2)), 160), { bristles: 70, seed: 500 + i, dry: .25, thin: .07 });
});
export function drawWipe(x, t, m, color) {
  const a = m - .55, b = m + .6;
  if (t < a || t > b) return;
  x.save();
  if (t <= m) {
    wipeStrokes.forEach((s, i) => drawStroke(x, s, seg(t, a + i * .035, m - .08), color));
    x.globalAlpha = seg(t, m - .16, m); x.fillStyle = color; x.fillRect(0, 0, W, H);
  } else {
    x.fillStyle = color; x.globalAlpha = 1; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'destination-out';
    wipeStrokes.forEach((s, i) => drawStroke(x, s, seg(t, m + .02 + i * .035, b - .12), '#000'));
    x.globalAlpha = seg(t, m, m + .18); x.fillRect(0, 0, W, H); // os vãos entre as cerdas somem depressa
    x.globalAlpha = 1;
  }
  x.restore();
}
// "30" pintado a pincel
export const thirty = [
  makeStroke(sample((t) => { const a = lerp(-2.6, 1.45, t); return { x: 610 + Math.cos(a) * 150, y: 380 + Math.sin(a) * 125 }; }, (t) => 64 * taper(t, .06, .25), 200), { bristles: 48, seed: 71, dry: .55, thin: .07 }),
  makeStroke(sample((t) => { const a = lerp(-1.5, 2.5, t); return { x: 625 + Math.cos(a) * 175, y: 650 + Math.sin(a) * 150 }; }, (t) => 70 * taper(t, .05, .3), 220), { bristles: 48, seed: 73, dry: .6, thin: .07 }),
  makeStroke(sample((t) => { const a = lerp(-1.75, 4.3, t); return { x: 1080 + Math.cos(a) * 175, y: 520 + Math.sin(a) * 300 }; }, (t) => 72 * taper(t, .04, .22), 300), { bristles: 54, seed: 77, dry: .7, thin: .07 }),
];
// gota de tinta que floresce (abertura)
export const bloom = (() => { const R = rng(88); return Array.from({ length: 30 }, (_, i) => { const a = i / 30 * 6.283 + R() * .2, L = 70 + R() * 230; return makeStroke(sample((t) => ({ x: 960 + Math.cos(a) * (20 + t * L), y: 470 + Math.sin(a) * (20 + t * L) + Math.sin(t * 4 + i) * 6 }), (t) => (34 + R() * 10) * taper(t, .05, .7), 50), { bristles: 18, seed: 600 + i, dry: .9, thin: .14 }); }); })();
export const bloomDots = (() => { const R = rng(89); return Array.from({ length: 80 }, () => { const a = R() * 6.283, d = 120 + R() * 280; return { x: 960 + Math.cos(a) * d, y: 470 + Math.sin(a) * d, r: 2 + R() * 9, at: R() * .5 }; }); })();
// ensō (círculo zen) e sublinhados da cena sumi-ê
export const enso = makeStroke(sample((t) => { const a = lerp(-1.9, 4.05, t); return { x: 1330 + Math.cos(a) * 300, y: 520 + Math.sin(a) * 300 }; }, (t) => 58 * taper(t, .03, .3), 360), { bristles: 60, seed: 91, dry: .9, thin: .07 });
export const ensoDots = (() => { const R = rng(92); return Array.from({ length: 46 }, () => { const a = -1.9 + R() * .9, d = 300 + (R() - .5) * 120; return { x: 1330 + Math.cos(a) * d + (R() - .5) * 60, y: 520 + Math.sin(a) * d + (R() - .5) * 60, r: 1.5 + R() * 6 }; }); })();
export const underlines = [0, 1, 2].map((i) => makeStroke(sample((t) => ({ x: 160 + t * 420, y: 696 + i * 120 + Math.sin(t * 3 + i) * 4 }), (t) => 12 * taper(t, .05, .5), 80), { bristles: 14, seed: 120 + i, dry: .8, thin: .2 }));
// órbita do cometa ao redor do símbolo
export const orbit = makeStroke(sample((t) => { const a = (-90 + t * 340) * Math.PI / 180; return { x: 960 + Math.cos(a) * 300, y: 420 + Math.sin(a) * 300 }; }, (t) => 14 * (.35 + .65 * taper(t, .02, .25)), 360), { bristles: 14, seed: 5, dry: 1, thin: .2 });
// pattern: uma pincelada de água, depois a correnteza inteira
export const waveStrokes = [...Array(12)].map((_, i) => {
  const y = 140 + i * 72 + (i % 2) * 18, ph = i * 1.3, amp = 26 + (i % 3) * 10;
  return makeStroke(sample((t) => ({ x: lerp(-80, W + 80, t), y: y + Math.sin(t * 9 + ph) * amp + Math.sin(t * 3.1 + ph) * 18 }), (t) => (i === 5 ? 30 : 18 + (i % 3) * 6) * (.55 + .45 * taper(t, .05, .2)), 320), { bristles: 22, seed: 700 + i, dry: .8, thin: .18 });
});
