// Requer o site servido em http://localhost:8765/ (python3 -m http.server 8765) e ffmpeg instalado.
// Grava a apresentação da Suysei como vídeo: relógio controlado (quadro a quadro, sem engasgos) e câmera
// percorrendo as seções por um roteiro. Uso: node record.js <saida.mp4> [fps] [segundos-max]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const [out, fpsArg, maxArg] = process.argv.slice(2);
const FPS = +fpsArg || 30, W = 1920, H = 1080, DT = 1000 / FPS;
const prevDir = out.replace(/\.mp4$/, '-prev'); fs.mkdirSync(prevDir, { recursive: true });

const ease = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
// roteiro: [seção, fração (0 = topo da seção no topo da tela, 1 = fim da seção no fim da tela), mover(s), modo, segurar(s), ação]
const SCRIPT = [
  ['hero', 0, 0, 'ease', 7.5],
  ['manifesto', 0, 2.4, 'ease', .4], ['manifesto', 1, 4.5, 'linear', .6],
  ['lenda', 0, 1.6, 'ease', 0], ['lenda', 1, 14, 'linear', .6],
  ['historia', 0, 1.6, 'ease', 0], ['historia', 1, 13, 'linear', .8],
  ['versoes', .5, 1.8, 'ease', 2.2, 'toggle'], ['versoes', .5, 0, 'ease', 2.4],
  ['uso', .5, 1.8, 'ease', 3],
  ['cores', .5, 1.8, 'ease', 3.2],
  ['tipografia', .5, 1.8, 'ease', 3.2],
  ['padronagem', 0, 1.8, 'ease', .3], ['padronagem', 1, 4, 'linear', .6],
  ['personalidade', 0, 1.6, 'ease', .3], ['personalidade', 1, 4, 'linear', .6],
  ['aplicacoes', .5, 1.6, 'ease', 2],
  ['ap-ambiente', 0, 1.6, 'ease', .2], ['ap-ambiente', 1, 3.6, 'linear', .4],
  ['ap-mesa', 0, 1.4, 'ease', .2], ['ap-mesa', 1, 3, 'linear', .4],
  ['ap-embalagens', 0, 1.4, 'ease', .2], ['ap-embalagens', 1, 3.6, 'linear', .4],
  ['ap-uniformes', 0, 1.4, 'ease', .2], ['ap-uniformes', 1, 4.4, 'linear', .4],
  ['ap-papelaria', 0, 1.4, 'ease', .2], ['ap-papelaria', 1, 3.6, 'linear', .4],
  ['fim', .5, 2, 'ease', 3.5],
  ['britto', 1, 2.2, 'ease', 4],
];

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars'] });
  const p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await p.clock.install({ time: new Date('2026-12-02T12:00:00') });
  await p.clock.pauseAt(new Date('2026-12-02T12:00:01'));
  await p.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style');
    s.textContent = '.cursor,.hero__replay,.hero__hint,.scroll-hint,.progress,#nav{display:none!important}html{scrollbar-width:none}';
    document.head.appendChild(s);
  }));
  await p.goto('http://localhost:8765/', { waitUntil: 'load' });
  // posições reais das seções
  const secs = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('main > section')].map((s) => [s.id, [s.getBoundingClientRect().top + scrollY, s.offsetHeight]])));
  const maxY = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const Y = (id, f) => { const [top, h] = secs[id]; return Math.max(0, Math.min(maxY, top + (h - H) * f)); };

  // linha do tempo quadro a quadro
  const frames = []; let y = 0;
  for (const [id, f, mv, mode, hold, act] of SCRIPT) {
    const to = Y(id, f), n = Math.round(mv * FPS);
    for (let i = 1; i <= n; i++) { const t = i / n; frames.push({ y: y + (to - y) * (mode === 'linear' ? t : ease(t)) }); }
    y = to;
    const m = Math.round(hold * FPS);
    for (let i = 0; i < m; i++) frames.push({ y, act: i === Math.round(m / 2) ? act : null });
  }
  const total = Math.min(frames.length, Math.round((+maxArg || 1e9) * FPS));
  console.log('quadros', total, 'duração', (total / FPS).toFixed(1) + 's');

  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-vf', `fade=t=in:st=0:d=0.8,fade=t=out:st=${(total / FPS - 1.2).toFixed(2)}:d=1.2`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  ff.stderr.on('data', (d) => process.stderr.write(d));
  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    const fr = frames[i];
    await p.evaluate(([y, act]) => {
      window.__lenis ? window.__lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y);
      if (act === 'toggle') document.querySelector('#mode-toggle')?.click();
      if (act === 'replay') document.querySelector('#hero-replay')?.click();
    }, [fr.y, fr.act || null]);
    await p.clock.runFor(DT);
    const buf = await p.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % (FPS * 2) === 0) { fs.writeFileSync(`${prevDir}/${String(i).padStart(5, '0')}.jpg`, buf); console.log(`${i}/${total} ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log('pronto', out, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  await b.close();
})();
