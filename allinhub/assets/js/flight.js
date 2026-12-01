// Abertura em voo de drone: o globo noturno com a Região Norte acesa, o mergulho até Manaus,
// a descida sobre a fachada do All In Hub e a aproximação da placa iluminada.
// Uma única cena por vez (globo → fachada) num só renderer, com bloom para o neon verde.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { symbolShapes, symbolHeight } from './symbol-geo.js';
import { logo } from './brand.js';

const DEG = Math.PI / 180;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const ease = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const MANAUS = { lat: -3.1, lon: -60.0 };
// linha do tempo do voo (segundos)
export const T = { globe: 3.7, cut: 3.55, site: 3.7, end: 8.2 };

const latLon = (lat, lon, r = 1) => { const p = lat * DEG, l = lon * DEG; return new THREE.Vector3(r * Math.cos(p) * Math.sin(l), r * Math.sin(p), r * Math.cos(p) * Math.cos(l)); };
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; setTimeout(() => rej(new Error('timeout ' + src)), 8000); i.src = src; });
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// ---------------- o globo ----------------
async function buildGlobe() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05080a');
  const earth = new THREE.Group(); earth.rotation.order = 'XYZ'; scene.add(earth);
  earth.add(new THREE.Mesh(new THREE.SphereGeometry(.994, 96, 64), new THREE.MeshBasicMaterial({ color: '#0a1210' })));
  // continentes em pontos, a partir da máscara (R = terra, G = Brasil, B = Região Norte)
  const img = await loadImg('assets/img/brand/earth-mask.png');
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0); const px = x.getImageData(0, 0, c.width, c.height).data;
  const at = (lat, lon) => { const i = (Math.floor((90 - lat) / 180 * c.height) * c.width + Math.floor((lon + 180) / 360 * c.width)) * 4; return [px[i], px[i + 1], px[i + 2]]; };
  const land = [], landC = [], norte = [];
  const cLand = new THREE.Color('#3d4a45'), cBr = new THREE.Color('#2f8a45');
  for (let lat = -84; lat <= 84; lat += .7) {
    const n = Math.max(1, Math.round(360 / .7 * Math.cos(lat * DEG)));
    for (let k = 0; k < n; k++) {
      const lon = -180 + (k + (lat * 7 % 1)) * 360 / n, [r, g, b] = at(lat, lon);
      if (r < 128) continue;
      if (b > 128) { norte.push(...latLon(lat, lon, 1.002).toArray()); continue; }
      land.push(...latLon(lat, lon, 1.001).toArray()); (g > 128 ? cBr : cLand).toArray(landC, landC.length);
    }
  }
  // a Região Norte é desenhada mais densa e luminosa
  for (let lat = 5.5; lat >= -14; lat -= .32) for (let lon = -74; lon <= -45.5; lon += .32 / Math.cos(lat * DEG)) { const [, , b] = at(lat, lon); if (b > 128) norte.push(...latLon(lat, lon, 1.003).toArray()); }
  const dots = (arr, size, color, colors) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ size, color, vertexColors: !!colors, sizeAttenuation: false, transparent: true, depthWrite: false }));
  };
  earth.add(dots(land, 2.2 * Math.min(devicePixelRatio, 1.5), '#ffffff', landC));
  const norteDots = dots(norte, 2.4 * Math.min(devicePixelRatio, 1.5), '#8cf58a'); norteDots.material.color.multiplyScalar(1.1); earth.add(norteDots);
  // grade de latitude e longitude: o grid da marca envolvendo o planeta
  const grat = [];
  for (let lat = -75; lat <= 75; lat += 15) for (let lon = -180; lon < 180; lon += 2) grat.push(...latLon(lat, lon, 1.004).toArray(), ...latLon(lat, lon + 2, 1.004).toArray());
  for (let lon = -180; lon < 180; lon += 15) for (let lat = -80; lat < 80; lat += 2) grat.push(...latLon(lat, lon, 1.004).toArray(), ...latLon(lat + 2, lon, 1.004).toArray());
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(grat, 3));
  earth.add(new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: '#1f5a33', transparent: true, opacity: .35 })));
  // atmosfera
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.16, 64, 48), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position,1.); vP = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vP; void main(){ float f = pow(clamp(dot(vN, normalize(-vP)), 0., 1.), 2.6); gl_FragColor = vec4(vec3(.25,.85,.35) * f * 1.4, f); }',
  }));
  scene.add(atmo);
  // farol em Manaus
  const mp = latLon(MANAUS.lat, MANAUS.lon, 1.003);
  const beacon = new THREE.Group(); beacon.position.copy(mp); beacon.lookAt(mp.clone().multiplyScalar(2)); earth.add(beacon);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.0016, .0035, .22, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#c8ffc6', transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }));
  beam.rotation.x = Math.PI / 2; beam.position.z = .11; beacon.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.012, .016, 48), new THREE.MeshBasicMaterial({ color: '#9cff9a', transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  beacon.add(ring);
  const core = new THREE.Mesh(new THREE.SphereGeometry(.006, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' })); beacon.add(core);
  // estrelas
  const st = []; for (let i = 0; i < 2500; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(30 + Math.random() * 20); st.push(...v.toArray()); }
  scene.add(dots(st, 1.4, '#8aa39a'));

  const camera = new THREE.PerspectiveCamera(36, 1, .001, 200);
  return {
    scene, camera,
    update(t, now, narrow) {
      const k = ease(seg(t, 0, T.globe));
      // o planeta gira até Manaus ficar de frente; a câmera mergulha e se inclina como um drone
      // parado no topo da página, o planeta gira devagar sozinho
      earth.rotation.y = -MANAUS.lon * DEG + (1 - k) * ((narrow ? .2 : 1.5) + Math.sin(now * .00012) * (narrow ? .15 : .35));
      earth.rotation.x = MANAUS.lat * DEG + (1 - k) * .35;
      const dist = THREE.MathUtils.lerp(4.4, 1.32, Math.pow(k, 1.4));
      camera.position.set(0, (1 - k) * .3 + k * .04, dist);
      camera.lookAt(0, k * -.02, 0);
      camera.rotation.z = (1 - k) * .12;
      ring.scale.setScalar(1 + ((now * .0012) % 1) * 2.4); ring.material.opacity = 1 - ((now * .0012) % 1);
    },
  };
}

// ---------------- a fachada à noite ----------------
function buildSite() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b1219');
  scene.fog = new THREE.FogExp2('#0b1219', .014);
  scene.add(new THREE.HemisphereLight('#4a6382', '#14110d', .75));
  const moon = new THREE.DirectionalLight('#9fb4d6', .55); moon.position.set(-20, 30, 25); scene.add(moon);
  // piso em paver
  const paver = canvasTex(1024, 1024, (x, w, h) => {
    x.fillStyle = '#4a4036'; x.fillRect(0, 0, w, h);
    for (let j = 0; j < 32; j++) for (let i = 0; i < 16; i++) { const o = j % 2 ? 32 : 0; const v = 58 + Math.random() * 24; x.fillStyle = `rgb(${v + 12},${v + 4},${v - 6})`; x.fillRect(i * 64 + o + 2, j * 32 + 2, 60, 28); }
  });
  paver.wrapS = paver.wrapT = THREE.RepeatWrapping; paver.repeat.set(10, 10);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: paver, roughness: .78, metalness: .05 }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  for (let i = -3; i <= 3; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(.12, 5), new THREE.MeshBasicMaterial({ color: '#8d8679' })); l.rotation.x = -Math.PI / 2; l.position.set(i * 4.5 + 1, .01, 12); l.rotation.z = .5; scene.add(l); }

  const stone = canvasTex(1024, 1024, (x, w, h) => {
    x.fillStyle = '#6d5c48'; x.fillRect(0, 0, w, h);
    for (let j = 0; j < 90; j++) for (let i = 0; i < 9; i++) { const v = Math.random(); x.fillStyle = `rgba(${150 + v * 60},${125 + v * 50},${95 + v * 40},.55)`; x.fillRect(i * 120 + (j % 2) * 50 + Math.random() * 10, j * 11.4, 90 + Math.random() * 40, 9); }
  });
  stone.wrapS = stone.wrapT = THREE.RepeatWrapping; stone.repeat.set(2, 2);
  const panels = canvasTex(1024, 1024, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#20272c'); g.addColorStop(1, '#151a1e'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(160,180,190,.14)'; x.lineWidth = 4;
    for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * w / 8, 0); x.lineTo(i * w / 8, h); x.stroke(); }
    for (let j = 0; j <= 5; j++) { x.beginPath(); x.moveTo(0, j * h / 5); x.lineTo(w, j * h / 5); x.stroke(); }
  });
  // ala de pedra à esquerda, com fitas de LED quentes e luzes de baixo para cima
  const stoneMat = new THREE.MeshStandardMaterial({ map: stone, roughness: .92 });
  const left = new THREE.Mesh(new THREE.BoxGeometry(9, 7.2, 5), stoneMat); left.position.set(-8.6, 3.6, -1.2); scene.add(left);
  const main = new THREE.Mesh(new THREE.BoxGeometry(13, 9.4, 7), new THREE.MeshPhysicalMaterial({ map: panels, metalness: .55, roughness: .28, clearcoat: .8 }));
  main.position.set(2.5, 4.7, -2); scene.add(main);
  const right = new THREE.Mesh(new THREE.BoxGeometry(10, 5.6, 6), new THREE.MeshStandardMaterial({ color: '#cbbfa8', roughness: .85 })); right.position.set(14.2, 2.8, -2.6); scene.add(right);
  const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc98a').multiplyScalar(2.2), toneMapped: false });
  const strip = (w, x0, y, z) => { const s = new THREE.Mesh(new THREE.BoxGeometry(w, .07, .07), warm); s.position.set(x0, y, z); scene.add(s); };
  strip(9, -8.6, 7.22, 1.33); strip(13, 2.5, 9.42, 1.53); strip(.07, 9.0, 4.7, 1.53);
  for (let i = 0; i < 5; i++) { const u = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), warm); u.position.set(-11.6 + i * 1.5, 2.9, 1.35); scene.add(u);
    const l = new THREE.SpotLight('#ffbf7a', 14, 6, .55, .8, 1.4); l.position.set(-11.6 + i * 1.5, 2.8, 1.6); l.target.position.set(-11.6 + i * 1.5, 7, 1.2); scene.add(l, l.target); }
  for (let i = 0; i < 4; i++) { const l = new THREE.SpotLight('#ffd7a0', 10, 7, .6, .9, 1.3); l.position.set(10.5 + i * 2.6, .3, .6); l.target.position.set(10.5 + i * 2.6, 6, .2); scene.add(l, l.target); }
  // marquise com spots e a vitrine iluminada por dentro
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(16, .55, 4.6), new THREE.MeshStandardMaterial({ color: '#15171a', roughness: .5 })); canopy.position.set(4.2, 3.95, 2.6); scene.add(canopy);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(15, .25, 5), new THREE.MeshStandardMaterial({ color: '#5a5048', roughness: .8 })); deck.position.set(4.2, .12, 2.4); scene.add(deck);
  for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(.1, 16), warm); d.rotation.x = Math.PI / 2; d.position.set(-2.2 + i * 2.6, 3.66, 3.8); scene.add(d);
    const l = new THREE.SpotLight('#ffcf90', 9, 5, .7, .8, 1.2); l.position.set(-2.2 + i * 2.6, 3.6, 3.8); l.target.position.set(-2.2 + i * 2.6, 0, 3.8); scene.add(l, l.target); }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(13, 3.4), new THREE.MeshPhysicalMaterial({ color: '#0c1114', metalness: .9, roughness: .08, emissive: '#2b2116', emissiveIntensity: .35 }));
  glass.position.set(3.4, 1.95, 1.0); scene.add(glass);
  // jardim
  for (let i = 0; i < 16; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.55 + Math.random() * .25, 12, 10), new THREE.MeshStandardMaterial({ color: '#1c3a1f', roughness: 1 })); b.position.set(-12.6 + i * .52, .5 + Math.random() * .3, 1.9 + Math.random() * .3); b.scale.y = 1.4; scene.add(b); }
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight('#b9ff8a', 3, 3, 2); l.position.set(-11.8 + i * 2.2, .4, 2.6); scene.add(l); }

  // a placa: símbolo extrudado em neon verde + ALL iN branco + HUB verde
  const sign = new THREE.Group(); sign.position.set(-1.0, 6.05, 1.56); scene.add(sign);
  const symW = 3.1, symH = symbolHeight(symW);
  const neon = new THREE.MeshStandardMaterial({ color: '#67c465', emissive: new THREE.Color('#67c465'), emissiveIntensity: 1.9, roughness: .4, toneMapped: false });
  const sym = new THREE.Mesh(new THREE.ExtrudeGeometry(symbolShapes(symW), { depth: .22, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 2 }), [neon, new THREE.MeshStandardMaterial({ color: '#1d5a2c', roughness: .5 })]);
  sym.position.set(symW / 2, 0, 0); sign.add(sym);
  const word = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4 * 283.7 / 506), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
  word.position.set(symW + .25 + 1.7, symH * .45, .12); sign.add(word);
  (async () => {
    const svg = logo('horizontal-dark'), [, , vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
    const img = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', `<svg width="${2400}" height="${Math.round(2400 * vh / vw)}" `)));
    word.material.map = canvasTex(1400, 784, (x, w, h) => { const sx = img.width * .494; x.drawImage(img, sx, 0, img.width - sx, img.height, 0, 0, w, h); });
    word.material.color.setScalar(1.0); word.material.needsUpdate = true;
  })();
  const glow = new THREE.PointLight('#67c465', 22, 9, 1.8); glow.position.set(0, 1, 2.2); sign.add(glow);
  const signCenter = new THREE.Vector3(sign.position.x + (symW + 3.65) / 2, sign.position.y + symH * .5, sign.position.z);

  const camera = new THREE.PerspectiveCamera(38, 1, .05, 300);
  // trajeto do drone: alto no céu → descendo de frente para o prédio → encostando na placa
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(6, 46, 30), new THREE.Vector3(5, 20, 34), new THREE.Vector3(3, 9, 24), new THREE.Vector3(1.4, 7, 13), signCenter.clone().add(new THREE.Vector3(0, .1, 6.6))]);
  const look = new THREE.CatmullRomCurve3([new THREE.Vector3(2, 0, -4), new THREE.Vector3(2, 3, -2), new THREE.Vector3(1.6, 5.4, 0), signCenter.clone(), signCenter.clone()]);
  return {
    scene, camera, signCenter,
    update(t, now, narrow) {
      const k = ease(seg(t, T.site, T.end));
      const p = path.getPoint(k), l = look.getPoint(Math.min(1, k * 1.05));
      if (narrow) { p.z += (1 - k) * 8 + 9 * k; p.x += (l.x - p.x) * k; }
      camera.position.copy(p); camera.lookAt(l);
      camera.rotation.z += Math.sin(now * .0011) * .004 * (1 - k); // leve balanço do drone
      neon.emissiveIntensity = 1.6 + Math.sin(now * .004) * .1;
    },
  };
}

export async function initFlight(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const globe = await buildGlobe(), site = buildSite();
  const composer = new EffectComposer(renderer);
  const pass = new RenderPass(globe.scene, globe.camera); composer.addPass(pass);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .7, .45, .7); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let narrow = false;
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    narrow = w / h < 1;
    renderer.setSize(w, h, false); composer.setSize(w, h);
    for (const c of [globe.camera, site.camera]) { c.aspect = w / h; c.fov = narrow ? (c === globe.camera ? 52 : 62) : (c === globe.camera ? 36 : 40); c.updateProjectionMatrix(); }
  };
  new ResizeObserver(resize).observe(canvas); resize();
  const state = { t: 0 };
  let running = true, visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(canvas);
  (function loop(now) {
    requestAnimationFrame(loop);
    if (!running || !visible) return;
    const onGlobe = state.t < T.cut;
    const v = onGlobe ? globe : site;
    v.update(state.t, now, narrow);
    pass.scene = v.scene; pass.camera = v.camera;
    bloom.strength = onGlobe ? .75 : .5; bloom.threshold = onGlobe ? .55 : .86;
    composer.render();
  })(0);
  return { state, setRunning(v) { running = v; } };
}
