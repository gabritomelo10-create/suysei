// Palcos 3D das aplicações. Cada objeto é recriado com as texturas da marca desenhadas em canvas
// (logos vetoriais oficiais, Duplet, grid inclinado e paleta) e tem uma ação ao toque.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { logo } from './brand.js';
import { symbolShapes, symbolHeight } from './symbol-geo.js';
import { SYMBOL } from './brand-paths.js';

const C = { deep: '#00602E', energy: '#67C465', gold: '#CCA950', wood: '#E5C798', arch: '#2A2E31', graphite: '#6A7076', concrete: '#E5E5E5' };
const FONT = '"Duplet", system-ui, sans-serif';

// ---------- utilidades de textura ----------
// rasteriza em alta resolução: sem width/height explícitos o SVG viraria 300 × 150
const svgImg = (svg) => new Promise((res) => {
  const [, , vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number), w = 2048, h = Math.round(w * vh / vw);
  const i = new Image(); i.onload = () => res(i);
  i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', `<svg width="${w}" height="${h}" `));
});
let IMG = null;
async function images() {
  if (IMG) return IMG;
  await Promise.all(['200', '300', '400', '700', '800'].map((w) => document.fonts.load(`${w} 40px Duplet`).catch(() => {})));
  const kinds = ['horizontal-dark', 'horizontal', 'horizontal-white', 'vertical-dark', 'symbol', 'symbol-white', 'symbol-gold', 'symbol-deep'];
  const list = await Promise.all(kinds.map((k) => svgImg(logo(k))));
  IMG = Object.fromEntries(kinds.map((k, i) => [k, list[i]]));
  return IMG;
}
function canvasTex(w, h, draw, renderer) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer?.capabilities.getMaxAnisotropy?.() || 4;
  t.userData = { canvas: c, ctx: x }; return t;
}
// grid inclinado da marca
function gridLines(x, w, h, s, color, lw = 1, offset = 0) {
  x.save(); x.strokeStyle = color; x.lineWidth = lw;
  for (let y = 0; y < h + s; y += s) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }
  for (let k = -h * .4 - s; k < w + s; k += s) { const xx = k + offset % s; x.beginPath(); x.moveTo(xx, h); x.lineTo(xx + h * .4, 0); x.stroke(); }
  x.restore();
}
// símbolo gigante "vazado" ao fundo (como nos pôsteres e no backdrop)
function bigSymbol(x, cx, cy, width, fill) {
  x.save(); const k = width / SYMBOL.w; x.translate(cx - width / 2, cy - SYMBOL.h * k / 2); x.scale(k, k); x.fillStyle = fill; x.fill(new Path2D(SYMBOL.d)); x.restore();
}
const drawImg = (x, img, cx, cy, w) => { const h = w * img.height / img.width; x.drawImage(img, cx - w / 2, cy - h / 2, w, h); };
// só a palavra "ALL iN HUB" da assinatura horizontal (o símbolo ocupa os primeiros 49,4% da largura)
const drawWord = (x, img, dx, dy, dw) => { const sx = img.width * .494, sw = img.width - sx, dh = dw * img.height / sw; x.drawImage(img, sx, 0, sw, img.height, dx, dy, dw, dh); };

// ---------- objetos ----------
const OBJECTS = {
  // FACHADA: bloco de vidro escuro, marquise, faixa de LED quente e o letreiro verde iluminado
  fachada({ I, r }) {
    const g = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#7a6a55'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${200 + Math.random() * 40},${170 + Math.random() * 40},${130 + Math.random() * 30},${Math.random() * .25})`; x.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 60, 3 + Math.random() * 5); } }, r), roughness: .9 });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#15191b', metalness: .6, roughness: .18, clearcoat: 1 });
    const panels = new THREE.MeshStandardMaterial({ color: '#1c2124', metalness: .5, roughness: .4, map: canvasTex(1024, 512, (x, w, h) => { x.fillStyle = '#1d2226'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * w / 8, 0); x.lineTo(i * w / 8, h); x.stroke(); } for (let j = 0; j <= 4; j++) { x.beginPath(); x.moveTo(0, j * h / 4); x.lineTo(w, j * h / 4); x.stroke(); } }, r) });
    const left = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 1.6), stone); left.position.set(-2.4, 1.6, -.2); g.add(left);
    const main = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.6, 2), panels); main.position.set(.9, 1.8, -.4); g.add(main);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.2, .18, 1.6), new THREE.MeshStandardMaterial({ color: '#141617', roughness: .6 })); canopy.position.set(1, 1.3, .95); g.add(canopy);
    const front = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.2, .05), glass); front.position.set(1, .62, .55); g.add(front);
    const led = new THREE.Mesh(new THREE.BoxGeometry(4.66, .04, .04), new THREE.MeshBasicMaterial({ color: '#ffd59a' })); led.position.set(.9, 3.62, .62); g.add(led);
    const led2 = led.clone(); led2.scale.x = .47; led2.position.set(-2.4, 3.22, .62); g.add(led2);
    // letreiro: símbolo extrudado + texto
    const symW = 1.25, sMat = new THREE.MeshStandardMaterial({ color: C.energy, emissive: C.energy, emissiveIntensity: 1.6, roughness: .4 });
    const sym = new THREE.Mesh(new THREE.ExtrudeGeometry(symbolShapes(symW), { depth: .12, bevelEnabled: false }), sMat); sym.position.set(-.35, 2.05, .6); g.add(sym);
    const txt = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .84), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(1024, 574, (x, w) => drawWord(x, I['horizontal-dark'], 0, 0, w), r) }));
    txt.position.set(1.2, 2.41, .63); g.add(txt);
    const glow = new THREE.PointLight(C.energy, 9, 4, 2); glow.position.set(.2, 2.4, 1.6); g.add(glow);
    const spot = new THREE.PointLight('#ffcf8a', 6, 4, 2); spot.position.set(-2.4, .4, 1.2); g.add(spot);
    // arbustos
    for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.26 + Math.random() * .1, 12, 10), new THREE.MeshStandardMaterial({ color: '#1d3a1f', roughness: 1 })); b.position.set(-3.3 + i * .32, .24, .75); b.scale.y = .8; g.add(b); }
    const floor = new THREE.Mesh(new THREE.BoxGeometry(8, .06, 3.4), new THREE.MeshStandardMaterial({ color: '#2a2724', roughness: .85 })); floor.position.set(.2, -.03, .5); g.add(floor);
    let on = true;
    g.userData = { cam: [1.2, 2.6, 9.6], target: 1.7, tip: 'Toque no letreiro para apagar e acender',
      action() { on = !on; gsap.to(sMat, { emissiveIntensity: on ? 1.6 : 0, duration: .5 }); gsap.to(glow, { intensity: on ? 9 : 0, duration: .5 }); txt.material.opacity = on ? 1 : .35; } };
    return g;
  },

  // PLACA DE SINALIZAÇÃO: caixa com seta no quadrado verde e o nome da sala; o toque troca a sala
  placa({ I, r }) {
    const g = new THREE.Group();
    const rooms = [['AUDITÓRIO 01', 'AUDITORIUM 01', 1], ['ESTÚDIO', 'PODCAST STUDIO', 0], ['LOUNGE', 'BUSINESS LOUNGE', 2], ['SALA 03', 'MEETING ROOM 03', 1]];
    let ri = 0;
    const tex = canvasTex(1600, 400, () => {}, r);
    const paint = () => {
      const x = tex.userData.ctx, w = 1600, h = 400, [t1, t2, dir] = rooms[ri];
      const gg = x.createLinearGradient(0, 0, 400, 400); gg.addColorStop(0, '#0d8a43'); gg.addColorStop(1, '#00552a');
      x.fillStyle = '#dcdcdc'; x.fillRect(0, 0, w, h);
      bigSymbol(x, 1100, 230, 900, 'rgba(255,255,255,.35)');
      x.fillStyle = gg; x.fillRect(0, 0, 400, 400); gridLines(x, 400, 400, 40, 'rgba(255,255,255,.12)');
      // seta (diagonal, como na placa original)
      x.save(); x.translate(200, 200); x.rotate([Math.PI / 4, -Math.PI / 4 * 0, Math.PI * .75][dir]); x.strokeStyle = '#e6e6e6'; x.lineWidth = 34; x.lineCap = 'butt';
      x.beginPath(); x.moveTo(-90, 0); x.lineTo(90, 0); x.stroke(); x.beginPath(); x.moveTo(30, -62); x.lineTo(92, 0); x.lineTo(30, 62); x.stroke(); x.restore();
      x.fillStyle = '#1b1d1f'; x.textAlign = 'right'; x.font = `800 112px ${FONT}`; x.fillText(t1, w - 90, 225);
      x.fillStyle = '#3a3e42'; x.font = `300 52px ${FONT}`; x.fillText(t2.split('').join(String.fromCharCode(8202)), w - 90, 300);
      tex.needsUpdate = true;
    };
    paint();
    const side = new THREE.MeshStandardMaterial({ color: '#d8d8d8', metalness: .2, roughness: .5 });
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: .35, metalness: .05 });
    const box = new THREE.Mesh(new RoundedBoxGeometry(4, 1, .3, 3, .03), [side, side, side, side, face, face]); box.position.y = 1.6; g.add(box);
    const greenSide = new THREE.Mesh(new THREE.BoxGeometry(.02, .98, .28), new THREE.MeshStandardMaterial({ color: '#0d7a3c' })); greenSide.position.set(-2.005, 1.6, 0); g.add(greenSide);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(.5, .6, .2), new THREE.MeshStandardMaterial({ color: '#9aa0a5', metalness: .9, roughness: .25 })); bracket.position.set(2.2, 1.6, 0); g.add(bracket);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(.2, 3.4, 3), new THREE.MeshStandardMaterial({ color: '#e9e9e9', roughness: .9 })); wall.position.set(2.55, 1.6, 0); g.add(wall);
    g.userData = { cam: [-2.6, 2.4, 6.4], target: 1.5, tip: 'Toque na placa para trocar a sala', action() { ri = (ri + 1) % rooms.length; gsap.fromTo(box.rotation, { x: 0 }, { x: Math.PI * 2, duration: .9, ease: 'expo.inOut', onUpdate() { if (box.rotation.x > Math.PI && !box.userData.sw) { box.userData.sw = 1; paint(); } }, onComplete() { box.rotation.x = 0; box.userData.sw = 0; } }); } };
    return g;
  },

  // PULSEIRAS: quatro credenciais em anel, cada uma com seu degradê
  pulseira({ I, r }) {
    const g = new THREE.Group();
    const kinds = [
      ['PALESTRANTE', ['#67C465', '#00602E', '#2A2E31'], '#e9e9e9', 'symbol-white'],
      ['ACESSO VIP', ['#2f8a45', '#0d4a28', '#5a4a24'], '#E5C798', 'symbol-gold'],
      ['VISITANTE', ['#67C465', '#2a9a48', '#0d6a35'], '#f2f2f2', 'symbol-white'],
      ['STAFF', ['#2A2E31', '#202426', '#0d6a35'], '#f2f2f2', 'symbol-deep'],
    ];
    const bands = kinds.map(([label, cols, tc, sym], i) => {
      const tex = canvasTex(2048, 160, (x, w, h) => {
        const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, cols[0]); gr.addColorStop(.5, cols[1]); gr.addColorStop(1, cols[2]);
        x.fillStyle = gr; x.fillRect(0, 0, w, h); gridLines(x, w, h, 36, 'rgba(255,255,255,.08)');
        x.fillStyle = '#efefef'; x.fillRect(0, 0, 160, h); x.fillRect(w - 140, 0, 140, h);
        drawImg(x, I[sym], 420, h / 2, 230);
        x.fillStyle = tc; x.font = `800 92px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, 1150, h / 2 + 4);
      }, r);
      tex.wrapS = THREE.RepeatWrapping;
      const geo = new THREE.CylinderGeometry(1, 1, .32, 96, 1, true);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .55 }));
      m.scale.set(1, 1, .82); m.rotation.set(Math.PI / 2, 0, 0);
      const holder = new THREE.Group(); holder.add(m);
      holder.position.set((i - 1.5) * 1.05, 1.1 + Math.sin(i) * .15, (i % 2) * .4 - .2);
      holder.rotation.set(.35 + i * .12, -.5 + i * .32, .25 - i * .14);
      g.add(holder); return holder;
    });
    let t = 0, hop = -1;
    g.userData = { cam: [0, 2.4, 7.4], target: 1.1, tip: 'Toque para destacar cada credencial',
      tick(dt) { t += dt; bands.forEach((b, i) => { b.position.y = 1.1 + Math.sin(t * 1.2 + i) * .08; }); },
      action() { hop = (hop + 1) % bands.length; bands.forEach((b, i) => gsap.to(b.scale, { x: i === hop ? 1.22 : .9, y: i === hop ? 1.22 : .9, z: i === hop ? 1.22 : .9, duration: .7, ease: 'elastic.out(1,.6)' })); } };
    return g;
  },

  // MESA DE PÔQUER: couro preto, porta-copos e o monograma desenhado pela trama verde
  mesa({ I, r }) {
    const g = new THREE.Group();
    const ova = (a, b, n = 64) => { const s = new THREE.Shape(); for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t); const x = Math.sign(c) * Math.pow(Math.abs(c), .6) * a, y = Math.sign(sn) * Math.pow(Math.abs(sn), .9) * b; i ? s.lineTo(x, y) : s.moveTo(x, y); } return s; };
    let style = 0;
    const felt = canvasTex(2048, 1024, () => {}, r);
    const paintFelt = () => {
      const x = felt.userData.ctx, w = 2048, h = 1024;
      x.fillStyle = '#0c0f0e'; x.fillRect(0, 0, w, h); gridLines(x, w, h, 34, 'rgba(103,196,101,.07)');
      x.save(); const sw = 1150, k = sw / SYMBOL.w; x.translate(w / 2 - sw / 2, h / 2 - SYMBOL.h * k / 2); x.scale(k, k); x.clip(new Path2D(SYMBOL.d)); x.setTransform(1, 0, 0, 1, 0, 0);
      // trama em losango dentro do símbolo
      const gr = x.createLinearGradient(0, 0, w, h); if (style) { gr.addColorStop(0, '#0d5a2c'); gr.addColorStop(1, '#67C465'); } else { gr.addColorStop(0, '#45c255'); gr.addColorStop(1, '#45c255'); }
      x.strokeStyle = gr; x.lineWidth = 4;
      for (let i = -h; i < w + h; i += 30) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h * .55, h); x.stroke(); x.beginPath(); x.moveTo(i, h); x.lineTo(i + h * .55, 0); x.stroke(); }
      x.restore(); felt.needsUpdate = true;
    };
    paintFelt();
    const top = new THREE.Mesh(new THREE.ShapeGeometry(ova(2.55, 1.15)), new THREE.MeshStandardMaterial({ map: felt, roughness: .9 }));
    // UVs do feltro: mapear x/y do formato para 0..1
    const uv = top.geometry.attributes.uv, pos = top.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 5.6 + .5, pos.getY(i) / 2.8 + .5);
    top.rotation.x = -Math.PI / 2; top.position.y = 1.02; g.add(top);
    const ringShape = ova(3, 1.6); ringShape.holes.push(new THREE.Path(ova(2.55, 1.15).getPoints(64).reverse()));
    const leather = new THREE.MeshPhysicalMaterial({ color: '#141414', roughness: .55, clearcoat: .4, clearcoatRoughness: .5 });
    const rail = new THREE.Mesh(new THREE.ExtrudeGeometry(ringShape, { depth: .16, bevelEnabled: true, bevelThickness: .08, bevelSize: .08, bevelSegments: 6, curveSegments: 48 }), leather);
    rail.rotation.x = -Math.PI / 2; rail.position.y = 1.0; g.add(rail);
    const steel = new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 1, roughness: .2 });
    for (let i = 0; i < 10; i++) { const t = i / 10 * Math.PI * 2 + .3, c = Math.cos(t), s = Math.sin(t); const cup = new THREE.Mesh(new THREE.CylinderGeometry(.11, .09, .1, 24, 1, true), steel); cup.position.set(Math.sign(c) * Math.pow(Math.abs(c), .6) * 2.8, 1.2, -Math.sign(s) * Math.pow(Math.abs(s), .9) * 1.38); g.add(cup); }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.25, .95, 48), new THREE.MeshStandardMaterial({ color: '#111', roughness: .5 })); base.scale.z = .45; base.position.y = .48; g.add(base);
    const warm = new THREE.PointLight('#ff9a3c', 14, 7, 2); warm.position.set(-3, 2.2, 1.5); g.add(warm);
    const green = new THREE.PointLight(C.energy, 12, 7, 2); green.position.set(3, 2.5, -2); g.add(green);
    g.userData = { cam: [0, 4.8, 6.2], target: .8, tip: 'Toque na mesa para trocar o acabamento', action() { style = 1 - style; paintFelt(); } };
    return g;
  },

  // BACKDROP: lona verde com grid, logotipo e os três pilares sobre estrutura de treliça
  backdrop({ I, r }) {
    const g = new THREE.Group();
    const tex = canvasTex(2048, 1152, (x, w, h) => {
      const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1e5a30'); gr.addColorStop(.6, '#15301f'); gr.addColorStop(1, '#1a1e20');
      x.fillStyle = gr; x.fillRect(0, 0, w, h); bigSymbol(x, w * .55, h * .55, w * 1.1, 'rgba(255,255,255,.03)'); gridLines(x, w, h, 64, 'rgba(103,196,101,.14)', 2);
      drawImg(x, I['horizontal-dark'], w / 2, h * .44, w * .52);
      x.font = `800 62px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      const words = ['EXPERIÊNCIA', 'EFICIÊNCIA', 'POTENCIALIZAÇÃO']; const ws = words.map((t) => x.measureText(t).width); const gap = 120; const tot = ws.reduce((a, b) => a + b) + gap * 2; let cx = w / 2 - tot / 2;
      words.forEach((t, i) => { x.fillStyle = '#ececec'; x.fillText(t, cx + ws[i] / 2, h * .74); cx += ws[i]; if (i < 2) { x.fillStyle = C.energy; x.font = `800 80px ${FONT}`; x.fillText('/', cx + gap / 2, h * .74); x.font = `800 62px ${FONT}`; cx += gap; } });
    }, r);
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: .8, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .15 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.92, .08), [new THREE.MeshStandardMaterial({ color: '#173a22' }), new THREE.MeshStandardMaterial({ color: '#173a22' }), new THREE.MeshStandardMaterial({ color: '#173a22' }), new THREE.MeshStandardMaterial({ color: '#173a22' }), face, new THREE.MeshStandardMaterial({ color: '#111' })]);
    board.position.y = 1.6; g.add(board);
    const tube = new THREE.MeshStandardMaterial({ color: '#202224', metalness: .8, roughness: .4 });
    for (const sx of [-2.5, 0, 2.5]) for (const [a, b] of [[.15, 3.05], [3.05, .15]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 3.2, 8), tube); c.position.set(sx + (a > b ? .6 : -.6) * 0, 1.6, -.3); c.rotation.z = a > b ? .38 : -.38; c.scale.y = .98; if (sx !== 0 || a > b) g.add(c); }
    const spot = new THREE.SpotLight('#ffffff', 0, 12, .5, .6, 1.5); spot.position.set(0, 5, 5); spot.target = board; g.add(spot);
    g.userData = { cam: [1.6, 2.2, 7.6], target: 1.5, tip: 'Toque para acender o refletor', action() { gsap.fromTo(spot, { intensity: 80 }, { intensity: 0, duration: 1.8, ease: 'power2.out' }); gsap.fromTo(face, { emissiveIntensity: .6 }, { emissiveIntensity: .15, duration: 1.8 }); } };
    return g;
  },

  // CELULAR: ícone do app na tela inicial; o toque abre o perfil @allin.hub
  phone({ I, r }) {
    const g = new THREE.Group();
    let screen = 0;
    const tex = canvasTex(720, 1480, () => {}, r);
    const paint = () => {
      const x = tex.userData.ctx, w = 720, h = 1480;
      x.clearRect(0, 0, w, h);
      const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#0a0c0c'); gr.addColorStop(.6, '#0a0c0c'); gr.addColorStop(1, '#14522c'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
      x.fillStyle = '#fff'; x.font = `600 40px ${FONT}`; x.fillText('9:41', 70, 92);
      if (!screen) {
        // ícone do app
        const ix = 90, iy = 190, is = 170; x.fillStyle = '#1d2124'; x.beginPath(); x.roundRect(ix, iy, is, is, 40); x.fill();
        const ig = x.createLinearGradient(ix, iy, ix + is, iy + is); ig.addColorStop(0, '#2a2f33'); ig.addColorStop(1, '#141618'); x.fillStyle = ig; x.beginPath(); x.roundRect(ix + 4, iy + 4, is - 8, is - 8, 36); x.fill();
        drawImg(x, I.symbol, ix + is / 2, iy + is / 2, is * .66);
        x.fillStyle = '#fff'; x.font = `500 30px ${FONT}`; x.textAlign = 'center'; x.fillText('ALL IN HUB', ix + is / 2, iy + is + 46); x.textAlign = 'left';
        for (let i = 1; i < 4; i++) { x.fillStyle = 'rgba(255,255,255,.07)'; x.beginPath(); x.roundRect(90 + i * 190, 190, 170, 170, 40); x.fill(); }
        x.fillStyle = 'rgba(255,255,255,.6)'; x.font = `300 34px ${FONT}`; x.textAlign = 'center'; x.fillText('Toque para abrir', w / 2, h - 120); x.textAlign = 'left';
      } else {
        x.fillStyle = '#fff'; x.fillRect(0, 130, w, h - 130);
        x.fillStyle = '#111'; x.font = `700 40px ${FONT}`; x.textAlign = 'center'; x.fillText('allin.hub', w / 2, 210); x.textAlign = 'left';
        x.fillStyle = '#2A2E31'; x.beginPath(); x.arc(160, 380, 100, 0, 7); x.fill(); drawImg(x, I.symbol, 160, 380, 140);
        [['450', 'Posts'], ['200K', 'Seguidores'], ['5', 'Seguindo']].forEach(([n, l], i) => { x.textAlign = 'center'; x.fillStyle = '#111'; x.font = `700 40px ${FONT}`; x.fillText(n, 360 + i * 130, 370); x.font = `400 26px ${FONT}`; x.fillText(l, 360 + i * 130, 410); });
        x.textAlign = 'left'; x.fillStyle = '#111'; x.font = `800 44px ${FONT}`; x.fillText('ALL IN HUB', 60, 560);
        x.font = `400 28px ${FONT}`; ['A Plataforma de Alta Performance', 'Empresarial do Norte do Brasil.', 'Manaus · AM'].forEach((l, i) => x.fillText(l, 60, 612 + i * 40));
        x.fillStyle = '#00602E'; x.beginPath(); x.roundRect(60, 760, 290, 80, 40); x.fill(); x.fillStyle = '#67C465'; x.beginPath(); x.roundRect(370, 760, 290, 80, 40); x.fill();
        x.fillStyle = '#fff'; x.font = `600 30px ${FONT}`; x.textAlign = 'center'; x.fillText('Seguir', 205, 810); x.fillText('Mensagem', 515, 810); x.textAlign = 'left';
        for (let i = 0; i < 6; i++) { const cx = (i % 3) * 240, cy = 880 + Math.floor(i / 3) * 240; const gg = x.createLinearGradient(cx, cy, cx + 240, cy + 240); gg.addColorStop(0, ['#00602E', '#2A2E31', '#67C465'][i % 3]); gg.addColorStop(1, '#111'); x.fillStyle = gg; x.fillRect(cx + 2, cy + 2, 236, 236); drawImg(x, I[i % 2 ? 'symbol-white' : 'symbol'], cx + 120, cy + 120, 110); }
      }
      tex.needsUpdate = true;
    };
    paint();
    const body = new THREE.Mesh(new RoundedBoxGeometry(1.5, 3.05, .16, 6, .2), new THREE.MeshPhysicalMaterial({ color: '#3a3d40', metalness: .9, roughness: .3, clearcoat: .6 })); body.position.y = 1.7; g.add(body);
    const glass = new THREE.Mesh(new RoundedBoxGeometry(1.42, 2.97, .02, 4, .17), new THREE.MeshBasicMaterial({ color: '#000' })); glass.position.set(0, 1.7, .075); g.add(glass);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 2.76), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(0, 1.7, .088); g.add(scr);
    const island = new THREE.Mesh(new RoundedBoxGeometry(.42, .11, .01, 2, .05), new THREE.MeshBasicMaterial({ color: '#000' })); island.position.set(0, 3.02, .092); g.add(island);
    g.rotation.y = -.35;
    g.userData = { cam: [0, 2, 6.2], target: 1.7, tip: 'Toque na tela para abrir o perfil', action() { screen = 1 - screen; gsap.fromTo(scr.material.color, { r: 0, g: 0, b: 0 }, { r: 1, g: 1, b: 1, duration: .5 }); paint(); } };
    return g;
  },

  // TOTEM DE LED: roda em loop o motion da marca (o grid varre, o símbolo se constrói, a assinatura entra)
  totem({ I, r }) {
    const g = new THREE.Group();
    const tex = canvasTex(512, 1536, () => {}, r);
    let t = 0;
    const paint = () => {
      const x = tex.userData.ctx, w = 512, h = 1536, cyc = (t % 9) / 9;
      x.fillStyle = '#050806'; x.fillRect(0, 0, w, h);
      // faixas diagonais em degradê (como o encerramento oficial)
      for (let i = -4; i < 14; i++) { const y0 = i * 150 - (t * 40) % 150; const gr = x.createLinearGradient(0, y0, w, y0 + 300); gr.addColorStop(0, 'rgba(0,96,46,.0)'); gr.addColorStop(.5, `rgba(20,120,50,${.12 + .08 * Math.sin(i + t)})`); gr.addColorStop(1, 'rgba(0,96,46,0)'); x.fillStyle = gr; x.beginPath(); x.moveTo(0, y0 + 260); x.lineTo(w, y0); x.lineTo(w, y0 + 120); x.lineTo(0, y0 + 380); x.fill(); }
      gridLines(x, w, h, 32, 'rgba(103,196,101,.08)');
      // o símbolo é traçado (pontos de luz) e preenchido
      const build = Math.min(1, cyc / .45), fill = Math.max(0, Math.min(1, (cyc - .35) / .2)), out = Math.max(0, (cyc - .9) / .1);
      x.save(); x.globalAlpha = 1 - out;
      const sw = 380, k = sw / SYMBOL.w, sx = (w - sw) / 2, sy = 520;
      x.translate(sx, sy); x.scale(k, k);
      const p = new Path2D(SYMBOL.d);
      x.setLineDash([3000 * build, 3000]); x.lineWidth = 6 / k; x.strokeStyle = '#8cf08a'; x.shadowColor = '#67C465'; x.shadowBlur = 30; x.stroke(p);
      x.shadowBlur = 0; x.setLineDash([]);
      const gg = x.createLinearGradient(0, 0, SYMBOL.w, SYMBOL.h); gg.addColorStop(0, '#9be57f'); gg.addColorStop(1, '#0d6a35'); x.globalAlpha = (1 - out) * fill; x.fillStyle = gg; x.fill(p);
      x.restore();
      const word = Math.max(0, Math.min(1, (cyc - .5) / .15)) * (1 - out);
      if (word > 0) { x.save(); x.globalAlpha = word; drawWord(x, I['horizontal-dark'], 70, 840 + (1 - word) * 40, w - 140); x.restore(); }
      tex.needsUpdate = true;
    };
    const frame = new THREE.Mesh(new RoundedBoxGeometry(1.32, 3.86, .22, 4, .04), new THREE.MeshStandardMaterial({ color: '#141617', metalness: .7, roughness: .35 })); frame.position.y = 2.15; g.add(frame);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.6), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(0, 2.15, .115); g.add(scr);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, .2, .9), new THREE.MeshStandardMaterial({ color: '#0f1112', metalness: .6, roughness: .4 })); base.position.y = .1; g.add(base);
    const light = new THREE.PointLight(C.energy, 8, 4, 2); light.position.set(0, 2.2, 1.2); g.add(light);
    g.userData = { cam: [1.8, 2.4, 7.2], target: 2.1, tip: 'Toque para reiniciar o motion', tick(dt) { t += dt; paint(); light.intensity = 5 + 4 * Math.sin(t * 2); }, action() { t = 0; } };
    paint();
    return g;
  },
};

export async function createStage(canvas, names, ui = {}) {
  const I = await images();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), .04).texture;
  scene.environmentIntensity = .6;
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 100);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, enableZoom: false, enablePan: false, autoRotate: true, autoRotateSpeed: .6, minPolarAngle: .35, maxPolarAngle: 1.52 });
  const key = new THREE.DirectionalLight('#ffffff', 1.5); key.position.set(3, 7, 5);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -.0005;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -4, near: 1, far: 24 });
  scene.add(key);
  const rim = new THREE.PointLight(C.energy, 22, 14, 2); rim.position.set(-3.5, 2.5, -3); scene.add(rim);
  const fill = new THREE.PointLight('#e5c798', 8, 12, 2); fill.position.set(3, 1.5, 3.5); scene.add(fill);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(10, 64), new THREE.ShadowMaterial({ opacity: .45 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const objs = names.map((n) => { const o = OBJECTS[n]({ I, r: renderer }); o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); o.visible = false; scene.add(o); return o; });
  let active = null;
  function show(i, instant = false) {
    const next = objs[i]; if (!next || next === active) return;
    const prev = active; active = next;
    if (prev) gsap.to(prev.scale, { x: .001, y: .001, z: .001, duration: .45, ease: 'expo.in', onComplete: () => { prev.visible = false; prev.scale.set(1, 1, 1); } });
    next.visible = true;
    if (!instant) { next.scale.set(.001, .001, .001); gsap.to(next.scale, { x: 1, y: 1, z: 1, duration: 1.1, delay: prev ? .4 : 0, ease: 'elastic.out(1,.75)' }); }
    const c = next.userData.cam || [4.6, 3.2, 6.4];
    gsap.to(camera.position, { x: c[0], y: c[1], z: c[2], duration: instant ? 0 : 1.2, ease: 'expo.inOut' });
    gsap.to(controls.target, { x: 0, y: next.userData.target ?? .8, z: 0, duration: instant ? 0 : 1.2, ease: 'expo.inOut' });
    if (ui.tip) ui.tip.textContent = next.userData.tip;
  }
  const c0 = objs[0].userData.cam; camera.position.set(...c0); controls.target.set(0, objs[0].userData.target ?? .8, 0);
  show(0, true);

  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let downAt = 0, downX = 0;
  const hit = (e) => { const rc = canvas.getBoundingClientRect(); v2.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1); ray.setFromCamera(v2, camera); return ray.intersectObject(active, true).length > 0; };
  canvas.addEventListener('pointerdown', (e) => { downAt = performance.now(); downX = e.clientX; });
  canvas.addEventListener('pointerup', (e) => { if (performance.now() - downAt < 300 && Math.abs(e.clientX - downX) < 6 && hit(e)) active.userData.action?.(); });
  canvas.addEventListener('pointermove', (e) => { canvas.style.cursor = hit(e) ? 'pointer' : ''; });
  controls.addEventListener('start', () => { controls.autoRotate = false; });
  controls.addEventListener('end', () => { setTimeout(() => { controls.autoRotate = true; }, 2500); });

  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 1 ? 46 : 32; camera.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(canvas); resize();
  let visible = false;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { rootMargin: '100px' }).observe(canvas);
  const clock = new THREE.Clock();
  (function loop() { requestAnimationFrame(loop); const dt = Math.min(clock.getDelta(), .05); if (!visible) return; active.userData.tick?.(dt); controls.update(); renderer.render(scene, camera); })();
  return { show };
}
