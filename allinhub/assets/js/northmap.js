// O verde e o Norte: o Brasil desenhado em pontos (máscara do Natural Earth), conduzido pelo scroll.
// 1. as rotas saem do Norte rumo ao Sudeste; 2. a Região Norte acende a partir de Manaus;
// 3. as rotas se invertem e convergem para Manaus.
const MANAUS = [-3.1, -60.02];
const CITIES = [['São Paulo', -23.55, -46.63], ['Rio de Janeiro', -22.9, -43.2], ['Brasília', -15.8, -47.9], ['Belo Horizonte', -19.92, -43.94], ['Recife', -8.05, -34.9], ['Porto Alegre', -30.03, -51.23]];
const BOX = { lon0: -74.5, lon1: -33.8, lat0: 5.9, lat1: -34 };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const ease = (x) => 1 - Math.pow(1 - x, 3);

export function initNorthMap(canvas, src = 'assets/img/brand/earth-mask.png') {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, PR = 1, dots = [], ready = false, P = 0, shown = 0, visible = false;
  const mask = new Image();
  let px = null, mw = 0, mh = 0;
  mask.onload = () => {
    const c = document.createElement('canvas'); mw = c.width = mask.width; mh = c.height = mask.height;
    const x = c.getContext('2d'); x.drawImage(mask, 0, 0); px = x.getImageData(0, 0, mw, mh).data;
    ready = true; layout();
  };
  mask.src = src;
  const sample = (lat, lon) => { const i = (Math.floor((90 - lat) / 180 * mh) * mw + Math.floor((lon + 180) / 360 * mw)) * 4; return [px[i], px[i + 1], px[i + 2]]; };
  // projeção: equirretangular com correção de cosseno da latitude média, encaixada no canvas
  let proj = () => [0, 0];
  function layout() {
    PR = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = W * PR; canvas.height = H * PR;
    const kx = Math.cos(14 * Math.PI / 180), bw = (BOX.lon1 - BOX.lon0) * kx, bh = BOX.lat0 - BOX.lat1;
    const s = Math.min(W / bw, H / bh) * .97, ox = (W - bw * s) / 2, oy = (H - bh * s) / 2;
    proj = (lat, lon) => [ox + (lon - BOX.lon0) * kx * s, oy + (BOX.lat0 - lat) * s];
    if (!ready) return;
    // grade de pontos com espaçamento fixo em pixels
    dots = [];
    const step = Math.max(6, Math.min(W, H) / 70);
    const [mx, my] = proj(...MANAUS), far = Math.hypot(W, H) * .55;
    for (let y = oy; y < H - oy; y += step) for (let x = ox; x < W - ox; x += step) {
      const lat = BOX.lat0 - (y - oy) / s, lon = BOX.lon0 + (x - ox) / (kx * s);
      const [r, g, b] = sample(lat, lon);
      if (r < 128) continue;
      dots.push({ x, y, kind: b > 128 ? 2 : g > 128 ? 1 : 0, d: Math.hypot(x - mx, y - my) / far, j: Math.random() });
    }
  }
  new ResizeObserver(layout).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

  // arco entre dois pontos, desenhado até a fração f (do início ao fim)
  function arc(a, b, f, color, width, dash) {
    const [x0, y0] = a, [x1, y1] = b, cx = (x0 + x1) / 2 + (y1 - y0) * .25, cy = (y0 + y1) / 2 - (x1 - x0) * .25;
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x0, y0);
    const N = 40; for (let i = 1; i <= N * f; i++) { const t = i / N, u = 1 - t; ctx.lineTo(u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1); }
    ctx.stroke(); ctx.restore();
    const t = f, u = 1 - t; return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
  }
  function draw(now) {
    shown += (P - shown) * .12;
    const p = shown;
    ctx.setTransform(PR, 0, 0, PR, 0, 0); ctx.clearRect(0, 0, W, H);
    if (!ready) return;
    const out = seg(p, .05, .3) * (1 - seg(p, .36, .46));   // rotas de saída
    const lit = ease(seg(p, .34, .62));                      // o Norte acende de Manaus para fora
    const back = ease(seg(p, .62, .9));                       // rotas convergindo
    const r = Math.max(1.2, Math.min(W, H) / 260);
    for (const d of dots) {
      let c;
      if (d.kind === 2) {
        const on = clamp01((lit * 1.25 - d.d) * 4);
        const tw = .75 + .25 * Math.sin(now * .002 + d.j * 9);
        c = on > 0 ? `rgba(${Math.round(70 + 60 * on)},${Math.round(90 + 120 * on)},${Math.round(80 + 20 * on)},${.35 + .65 * on * tw})` : 'rgba(106,112,118,.5)';
      } else if (d.kind === 1) c = 'rgba(106,112,118,.5)';
      else c = 'rgba(106,112,118,.16)';
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(d.x, d.y, d.kind === 2 && lit > 0 ? r * 1.15 : r, 0, 7); ctx.fill();
    }
    const m = proj(...MANAUS);
    // 1. saída: do Norte para o Sudeste, tracejado frio
    if (out > 0) CITIES.forEach(([, la, lo], i) => { const e = arc(m, proj(la, lo), seg(out, i * .06, .7 + i * .05), 'rgba(205,210,214,.55)', 1.4, [4, 6]); });
    // 3. convergência: de todo o país para Manaus, em verde
    if (back > 0) CITIES.forEach(([, la, lo], i) => {
      const f = seg(back, i * .05, .75 + i * .04);
      if (!f) return;
      const head = arc(proj(la, lo), m, f, 'rgba(103,196,101,.85)', 2);
      ctx.fillStyle = '#c9ffc6'; ctx.beginPath(); ctx.arc(head[0], head[1], 2.6, 0, 7); ctx.fill();
    });
    // cidades
    ctx.font = `600 ${Math.max(10, Math.min(15, W / 52))}px Duplet, system-ui, sans-serif`;
    CITIES.forEach(([n, la, lo]) => { const [x, y] = proj(la, lo), dy = n === 'Rio de Janeiro' ? 16 : n === 'São Paulo' ? -6 : 4; ctx.fillStyle = 'rgba(236,237,238,.75)'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); if (W > 420) { const label = n.toUpperCase(), tw = ctx.measureText(label).width, left = n === 'São Paulo' || x + 8 + tw > W - 4; ctx.fillStyle = 'rgba(236,237,238,.6)'; ctx.fillText(label, left ? x - 8 - tw : x + 8, left && n !== 'São Paulo' ? y - 10 : y + dy); } });
    // Manaus pulsando
    const pulse = (now * .0009) % 1, glow = .35 + .65 * Math.max(lit, back);
    const g = ctx.createRadialGradient(m[0], m[1], 0, m[0], m[1], 40 + 120 * back);
    g.addColorStop(0, `rgba(140,240,138,${.35 * glow})`); g.addColorStop(1, 'rgba(103,196,101,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(m[0], m[1], 40 + 120 * back, 0, 7); ctx.fill();
    ctx.strokeStyle = `rgba(140,240,138,${(1 - pulse) * glow})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(m[0], m[1], 6 + pulse * 30, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(m[0], m[1], 4.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `800 ${Math.max(12, Math.min(19, W / 38))}px Duplet, system-ui, sans-serif`; ctx.fillText('MANAUS', m[0] + 12, m[1] - 10);
  }
  (function loop(t) { requestAnimationFrame(loop); if (visible) draw(t); })(0);
  return { setProgress(v) { P = v; } };
}
