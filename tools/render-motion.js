// Renderiza o motion da Suysei (motion/index.html) em MP4, quadro a quadro.
// Requer o repositório servido em http://localhost:8765/ (python3 -m http.server 8765) e ffmpeg.
// Uso: node tools/render-motion.js <saida.mp4> [fps] [inicio-s] [fim-s]
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const { spawn } = require('child_process');
const [out = 'suysei-motion.mp4', fpsArg, fromArg, toArg] = process.argv.slice(2);
const FPS = +fpsArg || 30;

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await p.goto('http://localhost:8765/motion/?render', { waitUntil: 'networkidle' });
  const dur = await p.evaluate(async () => { await window.__motion.ready; return window.__motion.duration; });
  const t0 = +fromArg || 0, t1 = Math.min(dur, +toArg || dur), n = Math.round((t1 - t0) * FPS);
  console.log(`quadros ${n} (${(t1 - t0).toFixed(1)}s)`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  ff.stderr.on('data', (d) => process.stderr.write(d));
  const start = Date.now();
  for (let i = 0; i < n; i++) {
    await p.evaluate((t) => window.__motion.seek(t), t0 + i / FPS);
    const buf = await p.screenshot({ type: 'jpeg', quality: 95 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % (FPS * 5) === 0) console.log(`${i}/${n} ${((Date.now() - start) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log('pronto', out);
  await b.close();
})();
