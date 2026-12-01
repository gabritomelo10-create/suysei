// Pattern interativo: a trama inclinada da marca, que se deforma sob o cursor como uma lente
// e, no modo monograma, desenha o símbolo com a própria trama (como na mesa de pôquer).
import { SYMBOL } from './brand-paths.js';

const MODES = {
  dark: { line: 'rgba(103,196,101,.22)', hot: 'rgba(140,240,138,.95)', glow: 'rgba(103,196,101,.35)' },
  green: { line: 'rgba(255,255,255,.14)', hot: 'rgba(255,255,255,.95)', glow: 'rgba(185,240,182,.35)' },
  light: { line: 'rgba(42,46,49,.16)', hot: 'rgba(0,96,46,.95)', glow: 'rgba(0,96,46,.2)' },
};

export function initPattern(canvas) {
  const ctx = canvas.getContext('2d');
  const sym = new Path2D(SYMBOL.d);
  const st = { mode: 'dark', mono: 0, monoT: 0, mx: -9999, my: -9999, tx: -9999, ty: -9999, lens: 0, lensT: 0, build: 0 };
  let W = 0, H = 0, PR = 1, visible = false;
  const resize = () => { PR = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * PR; canvas.height = H * PR; };
  new ResizeObserver(resize).observe(canvas); resize();
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(canvas);
  const move = (e) => { const r = canvas.getBoundingClientRect(); st.tx = e.clientX - r.left; st.ty = e.clientY - r.top; st.lensT = 1; };
  canvas.parentElement.addEventListener('pointermove', move, { passive: true });
  canvas.parentElement.addEventListener('pointerdown', move, { passive: true });
  canvas.parentElement.addEventListener('pointerleave', () => { st.lensT = 0; });

  // deformação: lente que empurra a trama para fora do ponto, como uma bolha de vidro
  const R = () => Math.min(W, H) * .22;
  function warp(x, y) {
    if (st.lens < .01) return [x, y];
    const dx = x - st.mx, dy = y - st.my, d2 = dx * dx + dy * dy, r = R();
    const f = st.lens * (r * r) / (d2 + r * r) * .55;
    return [x + dx * f, y + dy * f];
  }
  function strokeLine(x0, y0, x1, y1, steps) {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) { const t = i / steps; const [x, y] = warp(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  }
  function draw(time) {
    st.lens += (st.lensT - st.lens) * .08; st.mono += (st.monoT - st.mono) * .06;
    st.mx += (st.tx - st.mx) * .18; st.my += (st.ty - st.my) * .18;
    if (st.build < 1) st.build = Math.min(1, st.build + .012);
    const m = MODES[st.mode];
    ctx.setTransform(PR, 0, 0, PR, 0, 0); ctx.clearRect(0, 0, W, H);
    const s = Math.max(30, Math.min(W, H) / 20), slope = .4, b = st.build;
    // o símbolo do monograma, à direita, ocupando boa parte da altura
    const sw = Math.min(W * (W < 760 ? .9 : .52), H * 1.25), sh = sw * SYMBOL.h / SYMBOL.w;
    const sx = W < 760 ? (W - sw) / 2 : W - sw - W * .06, sy = W < 760 ? H - sh - H * .08 : (H - sh) / 2;
    const pass = (inside) => {
      ctx.lineWidth = inside ? 1.6 : 1;
      ctx.strokeStyle = inside ? m.hot : m.line;
      // horizontais: crescem da esquerda conforme "build"
      for (let y = (time * .006) % s - s; y < H + s; y += s) strokeLine(-20, y, -20 + (W + 40) * b, y, 18);
      // inclinadas: deslizam devagar (movimento e evolução)
      const off = (time * .012) % s;
      for (let x = -H * slope - s; x < W + s; x += s) { const xx = x + off; strokeLine(xx, H + 20, xx + (H + 40) * slope * b, H + 20 - (H + 40) * b, 18); }
    };
    pass(false);
    if (st.mono > .01) {
      ctx.save();
      ctx.translate(sx, sy); ctx.scale(sw / SYMBOL.w, sw / SYMBOL.w);
      ctx.globalAlpha = st.mono * .18; ctx.fillStyle = m.glow; ctx.fill(sym);
      ctx.clip(sym);
      ctx.setTransform(PR, 0, 0, PR, 0, 0); ctx.globalAlpha = st.mono;
      pass(true);
      ctx.restore();
    }
    // brilho do cursor
    if (st.lens > .02) {
      const g = ctx.createRadialGradient(st.mx, st.my, 0, st.mx, st.my, R());
      g.addColorStop(0, m.glow); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = st.lens * .6; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    }
  }
  (function loop(t) { requestAnimationFrame(loop); if (visible && W) draw(t); })(0);
  return {
    setMode(mode) { st.mode = mode; },
    setMono(on) { st.monoT = on ? 1 : 0; },
    rebuild() { st.build = 0; },
  };
}
