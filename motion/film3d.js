// Suysei · 30 anos — brand announcement em 3D (Three.js). Um projeto BRITTO* GROUP.
// Um único mundo contínuo; a câmera conduz a narrativa: lagoa → cachoeira → a carpa vira símbolo sob a lua →
// o logotipo emerge do espelho d'água → galeria da marca sobre a água → pattern em relevo → cores → assinatura.
// Tudo é função do tempo t (window.__motion.seek(t)), para renderizar quadro a quadro sem variação.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import BP from '../assets/js/brand-paths.js';

const RENDER = /[?&]render/.test(location.search);
if (RENDER) document.body.classList.add('is-render');
const W = 1920, H = 1080, DURATION = 68;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const sm = (x) => x * x * (3 - 2 * x);
const ease = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const vl = (a, b, t) => a.clone().lerp(b, t);
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

// ------------------------------------------------------------------ renderer
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030304);
scene.fog = new THREE.FogExp2(0x050507, .016);
const pmrem = new THREE.PMREMGenerator(renderer);
{ // céu noturno para reflexos: gradiente escuro, horizonte quente e a lua vermelha
  const env = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 vP; void main(){ float y = vP.y; vec3 c = mix(vec3(.012,.012,.016), vec3(.03,.04,.07), smoothstep(-.1,.9,y));
      c += vec3(.22,.05,.05) * exp(-abs(y)*9.) * .6; float m = smoothstep(.985,.995, dot(vP, normalize(vec3(0.,.12,-1.)))); c += vec3(1.6,.12,.16)*m;
      c += vec3(.5,.04,.06) * pow(max(0., dot(vP, normalize(vec3(0.,.12,-1.)))), 40.); gl_FragColor = vec4(c,1.); }` }));
  env.add(sky);
  scene.environment = pmrem.fromScene(env, .02).texture;
}
const camera = new THREE.PerspectiveCamera(36, W / H, .1, 400);

// ------------------------------------------------------------------ luz
scene.add(new THREE.HemisphereLight(0x2a3550, 0x050505, .9));
const moonLight = new THREE.DirectionalLight(0xc9a0a8, .8); moonLight.position.set(0, 60, -120); scene.add(moonLight);
const koiKey = new THREE.PointLight(0xfff0dd, 60, 9, 2); scene.add(koiKey);
const redGlow = new THREE.PointLight(0xff2a37, 0, 30, 2); redGlow.position.set(0, 37, -31); scene.add(redGlow);
const spot = new THREE.SpotLight(0xfff4e6, 0, 60, .5, .6, 1.4);
spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -.0004; spot.shadow.radius = 4;
scene.add(spot, spot.target);
const roam = new THREE.PointLight(0xffe7cc, 0, 26, 2); scene.add(roam);

// ------------------------------------------------------------------ texturas utilitárias
const canvasTex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function rippleNormal() { // mapa normal de ondulação (água)
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), img = x.createImageData(N, N), R = rng(3);
  const waves = Array.from({ length: 14 }, () => ({ kx: Math.round((R() - .5) * 16), ky: Math.round((R() - .5) * 16), ph: R() * 6.3, a: .3 + R() * .7 }));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let dx = 0, dy = 0;
    for (const w of waves) { const p = (w.kx * i + w.ky * j) / N * 6.283 + w.ph, c2 = Math.cos(p) * w.a; dx += c2 * w.kx; dy += c2 * w.ky; }
    const k = (j * N + i) * 4; img.data[k] = 128 + dx * 2.2; img.data[k + 1] = 128 + dy * 2.2; img.data[k + 2] = 255; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); const t = canvasTex(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const softDot = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return canvasTex(c); })();

// ------------------------------------------------------------------ partículas (bokeh falso: crescem e esmaecem fora de foco)
const U = { time: { value: 0 }, focus: { value: 10 }, ap: { value: .09 } };
function dust(n, box, seed, size, color, opacity) {
  const R = rng(seed), p = new Float32Array(n * 3), r = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i * 3] = box[0] + R() * (box[3] - box[0]); p[i * 3 + 1] = box[1] + R() * (box[4] - box[1]); p[i * 3 + 2] = box[2] + R() * (box[5] - box[2]); r[i] = R(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('rnd', new THREE.BufferAttribute(r, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: softDot }, col: { value: new THREE.Color(color) }, size: { value: size }, op: { value: opacity } },
    vertexShader: `uniform float time, focus, ap, size; attribute float rnd; varying float vA;
      void main(){ vec3 q = position + vec3(sin(time*.21+rnd*40.)*.6, sin(time*.17+rnd*23.)*.45 + time*.05*(rnd-.3), cos(time*.19+rnd*31.)*.6);
        vec4 mv = modelViewMatrix * vec4(q,1.); float d = -mv.z; float b = clamp(abs(d-focus)*ap, 0., 1.);
        gl_PointSize = size*(1.+b*7.)*(300./d); vA = (.35+.65*fract(rnd*7.3)) / (1.+b*b*14.) * smoothstep(.5,3.,d);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 col; uniform float op; varying float vA;
      void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(col, t.a*vA*op); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m); pts.userData.noDepth = true; pts.frustumCulled = false; scene.add(pts); return pts;
}

// ------------------------------------------------------------------ cenário: lagoa, cachoeira, platô espelhado
const ripple = rippleNormal();
const LIP = 31, FALLZ = -30;
// lagoa de baixo
const caustic = (() => { // rede de luz sob a água
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), img = x.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N * 6.283, v = j / N * 6.283;
    let a = 0; for (let o = 0; o < 3; o++) { const f = [5, 9, 14][o]; a += Math.sin(u * f + Math.sin(v * (f - 2) + o) * 1.7) * Math.sin(v * (f + 1) + Math.sin(u * (f - 1) + o * 2) * 1.5) / (o + 1); }
    const l = Math.pow(Math.max(0, 1 - Math.abs(a) * 1.6), 5) * 255, k = (j * N + i) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = l; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); const t = canvasTex(c); return t;
})();
const bed = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x2a2c32, roughness: .95 }));
bed.receiveShadow = true;
const cSpot = new THREE.SpotLight(0xb8c8e6, 900, 60, .55, .35, 1.2); cSpot.map = caustic; cSpot.castShadow = true; cSpot.shadow.mapSize.set(1024, 1024); cSpot.shadow.bias = -.0005; cSpot.shadow.radius = 6; scene.add(cSpot, cSpot.target);
bed.rotation.x = -Math.PI / 2; bed.position.set(0, -1.4, -8); scene.add(bed);
{ // seixos no leito
  const R = rng(8), geo = new THREE.SphereGeometry(1, 10, 8), mat = new THREE.MeshStandardMaterial({ color: 0x17171b, roughness: .8 });
  const inst = new THREE.InstancedMesh(geo, mat, 260), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  for (let i = 0; i < 260; i++) { const r = .1 + R() * .28; q.setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3)); s.set(r * 1.4, r * .5, r); m.compose(V3((R() - .5) * 30, -1.4, 12 - R() * 44), q, s); inst.setMatrixAt(i, m); }
  inst.receiveShadow = true; scene.add(inst);
}
const lowWater = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshPhysicalMaterial({ color: 0x0a0d12, roughness: .32, metalness: 0, transmission: 0, transparent: true, opacity: .42, normalMap: ripple, normalScale: new THREE.Vector2(.3, .3), envMapIntensity: 1, clearcoat: .15, clearcoatRoughness: .5 }));
lowWater.rotation.x = -Math.PI / 2; lowWater.position.set(0, 0, -8); ripple.repeat.set(10, 10); scene.add(lowWater);
// paredes de pedra da cachoeira
function rockWall(side) {
  const g = new THREE.BoxGeometry(14, 36, 16, 40, 90, 24), p = g.attributes.position, R = rng(side > 0 ? 7 : 11), k = [R() * 9, R() * 9, R() * 9];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(y * .7 + k[0]) * .45 + Math.sin(y * 2.1 + z * .9 + k[1]) * .2 + Math.sin(z * 1.3 + y * .4 + k[2]) * .35 + Math.sin(y * 5.3 + z * 3.1) * .06;
    p.setX(i, x + n * (Math.abs(x) > 6.9 ? 1.4 : .5)); p.setZ(i, z + n * .4);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x0f0f12, roughness: .88, metalness: .08 }));
  m.position.set(side * (2.6 + 7), LIP - 18, FALLZ - 6); m.receiveShadow = true; scene.add(m); return m;
}
rockWall(-1); rockWall(1);
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(6, 36), new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 1 }));
backWall.position.set(0, LIP - 18, FALLZ - 1.2); scene.add(backWall);
// véu d'água
const fallMat = new THREE.ShaderMaterial({
  uniforms: { time: U.time },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform float time; varying vec2 vUv;
    float h(float n){ return fract(sin(n)*43758.5453); }
    float n1(float x){ float i=floor(x), f=fract(x); return mix(h(i), h(i+1.), f*f*(3.-2.*f)); }
    void main(){
      float a = 0.;
      for (int k=0;k<3;k++){ float fk = float(k); float col = floor(vUv.x*(70.+fk*40.)); float sp = 1.2 + h(col+fk*17.)*1.6;
        float y = vUv.y*(5.+fk*3.) + time*sp + h(col*3.1+fk)*10.; a += smoothstep(.55,1.,n1(y*3.)) * (.35+h(col)*.65) * (.6-fk*.15); }
      float edge = smoothstep(0.,.12,vUv.x)*smoothstep(1.,.88,vUv.x);
      float lipGlow = smoothstep(.93,1.,vUv.y)*.6;
      gl_FragColor = vec4(vec3(.85,.9,1.)*(a*.55+lipGlow), (a*.5+.06+lipGlow)*edge); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
const fall = new THREE.Mesh(new THREE.PlaneGeometry(5.6, LIP + 1), fallMat); fall.position.set(0, (LIP - 1) / 2, FALLZ - .6); scene.add(fall);
dust(1400, [-2.6, -.5, FALLZ - .8, 2.6, LIP, FALLZ + .4], 21, .05, 0xe8f0ff, .9); // gotas no véu
dust(300, [-5, -.2, FALLZ - 1, 5, 3, FALLZ + 4], 22, .55, 0xdfe6f2, .12); // névoa na base
dust(900, [-12, -.2, -36, 12, 7, 14], 23, .06, 0xffe9d0, .8); // poeira sobre a lagoa
// platô: espelho d'água
const mirror = new Reflector(new THREE.PlaneGeometry(140, 180), { textureWidth: 1280, textureHeight: 720, color: 0x6a6a6a, clipBias: .003 });
mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, LIP, FALLZ - .5 - 90); scene.add(mirror);
const sheen = new THREE.Mesh(new THREE.PlaneGeometry(140, 180), new THREE.MeshStandardMaterial({ color: 0x000000, roughness: .34, metalness: 0, transparent: true, opacity: .5, normalMap: ripple, normalScale: new THREE.Vector2(.18, .18) }));
sheen.rotation.x = -Math.PI / 2; sheen.position.set(0, LIP + .01, FALLZ - .5 - 90); sheen.material.normalMap = ripple.clone(); sheen.material.normalMap.repeat.set(30, 40); sheen.material.normalMap.needsUpdate = true; scene.add(sheen);
dust(1600, [-16, LIP + .2, -150, 16, LIP + 9, -32], 24, .05, 0xffe9d0, .7); // poeira dourada no platô
// céu: lua vermelha e estrelas
const moon = new THREE.Mesh(new THREE.CircleGeometry(15, 96), new THREE.ShaderMaterial({
  uniforms: { a: { value: 1 } }, fog: false, transparent: true,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform float a; varying vec2 vUv; void main(){ float r = length(vUv-.5)*2.; vec3 c = mix(vec3(.85,.07,.11), vec3(.42,.02,.05), smoothstep(.2,1.,r)); gl_FragColor = vec4(c*1.15, a*smoothstep(1.,.985,r)); }`,
}));
moon.position.set(0, 38.6, -110); scene.add(moon);
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot, color: 0xff1e2d, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
halo.scale.set(70, 70, 1); halo.position.copy(moon.position).add(V3(0, 0, -1)); scene.add(halo);
{ const R = rng(5), n = 1800, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = R() * Math.PI - Math.PI / 2, b = R() * .9 + .05, r = 250; p.set([Math.sin(a) * r * Math.cos(b * .9), 20 + Math.sin(b) * r * .7, -Math.cos(a) * r * Math.cos(b)], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, sizeAttenuation: false, color: 0xffeedd, transparent: true, opacity: .7, fog: false }))); }
// cometa
const comet = new THREE.Group();
{ const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot, color: 0xfff1e0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); head.scale.set(2.2, 2.2, 1);
  const tg = new THREE.PlaneGeometry(24, .5); tg.translate(-12, 0, 0);
  const tail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec2 vUv; void main(){ float a = pow(vUv.x,3.)*(1.-abs(vUv.y-.5)*2.); gl_FragColor = vec4(mix(vec3(1.,.15,.2), vec3(1.,.95,.85), vUv.x), a); }' }));
  comet.add(tail, head); comet.visible = false; scene.add(comet); }

// ------------------------------------------------------------------ a carpa em malha 3D (a ilustração oficial deformada ao longo da espinha)
const DEG = Math.PI / 180, IMG = 1200, A0 = 84 * DEG, A1 = -114 * DEG, R_IN = 84, R_OUT = 588, RM = (R_IN + R_OUT) / 2, BODY = RM * Math.abs(A1 - A0);
const COLS = 140, ROWS = 8, K = 8 / IMG; // símbolo com 8 unidades de diâmetro
const C = V3(0, 36, -34); // centro do símbolo
async function koiTexture(name) {
  const [mask, ink] = await Promise.all([loadImg(`assets/img/brand/${name}.png`), loadImg('assets/img/brand/koi-ink.png')]);
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
  x.drawImage(mask, 0, 0, 1024, 1024); x.globalCompositeOperation = 'source-in';
  const g = x.createRadialGradient(512, 400, 50, 512, 512, 620); g.addColorStop(0, '#e2253a'); g.addColorStop(1, '#a50f1c'); x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
  x.globalCompositeOperation = 'multiply'; x.globalAlpha = .28; x.drawImage(ink, 0, 0, 1024, 1024); x.globalAlpha = 1;
  x.globalCompositeOperation = 'destination-in'; x.drawImage(mask, 0, 0, 1024, 1024);
  return canvasTex(c);
}
const koiGeo = new THREE.BufferGeometry();
const NV = (COLS + 1) * (ROWS + 1), kpos = new Float32Array(NV * 3), kuv = new Float32Array(NV * 2), idx = [];
for (let i = 0; i <= COLS; i++) { const a = A0 + (A1 - A0) * i / COLS; for (let j = 0; j <= ROWS; j++) { const r = R_IN + (R_OUT - R_IN) * j / ROWS, v = i * (ROWS + 1) + j; kuv[v * 2] = (IMG / 2 + Math.cos(a) * r) / IMG; kuv[v * 2 + 1] = 1 - (IMG / 2 + Math.sin(a) * r) / IMG; } }
for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) { const a = i * (ROWS + 1) + j, b = a + ROWS + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
koiGeo.setAttribute('position', new THREE.BufferAttribute(kpos, 3)); koiGeo.setAttribute('uv', new THREE.BufferAttribute(kuv, 2)); koiGeo.setIndex(idx);
const koiMat = new THREE.MeshPhysicalMaterial({ transparent: false, alphaTest: .4, side: THREE.DoubleSide, roughness: .32, metalness: .05, clearcoat: .8, clearcoatRoughness: .15, emissive: 0xff1428, emissiveIntensity: .1 });
koiMat.alphaToCoverage = true;
const koi = new THREE.Mesh(koiGeo, koiMat); koi.frustumCulled = false; koi.castShadow = true; koi.receiveShadow = true; scene.add(koi);
// poses: espinha (pontos 3D, i = 0 cauda … COLS cabeça) + normal do plano do corpo → vértices
const spine = Array.from({ length: COLS + 1 }, () => V3(0, 0, 0)), tmpA = new Float32Array(NV * 3), tmpB = new Float32Array(NV * 3);
const _t = V3(0, 0, 0), _s = V3(0, 0, 0);
function skin(out, nrm, bulge = .22) {
  for (let i = 0; i <= COLS; i++) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(COLS, i + 1)];
    _t.subVectors(b, a).normalize(); _s.crossVectors(_t, nrm).normalize();
    for (let j = 0; j <= ROWS; j++) {
      const off = (R_IN + (R_OUT - R_IN) * j / ROWS - RM) * K, ac = (j / ROWS - .5) * 2, bz = bulge * (1 - ac * ac) * Math.sin(Math.PI * clamp01(i / COLS * 1.15));
      const v = (i * (ROWS + 1) + j) * 3, P = spine[i];
      out[v] = P.x + _s.x * off + nrm.x * bz; out[v + 1] = P.y + _s.y * off + nrm.y * bz; out[v + 2] = P.z + _s.z * off + nrm.z * bz;
    }
  }
  return out;
}
const L = BODY * K;
// nadando: cabeça em h, seguindo um caminho f(s) (s = distância ao longo do caminho), ondulação lateral w(i)
function poseSwim(f, sHead, side, t, amp, freq = 1.3, speed = 7) {
  for (let i = 0; i <= COLS; i++) {
    const s = sHead - (1 - i / COLS) * L, u = i / COLS;
    const p = f(s), q = f(s + .02); _t.subVectors(q, p).normalize(); _s.crossVectors(_t, side).normalize();
    const w = amp * L * (.12 + .88 * Math.pow(1 - u, 1.6)) * Math.sin(u * freq * 6.283 + t * speed);
    spine[i].copy(p).addScaledVector(_s, w);
  }
}
// pose do logotipo (centro C, no plano XY, voltado para +z)
function poseLogo(c, scale = 1) {
  for (let i = 0; i <= COLS; i++) { const a = A0 + (A1 - A0) * i / COLS; spine[i].set(c.x + Math.cos(a) * RM * K * scale, c.y - Math.sin(a) * RM * K * scale, c.z); }
}
const Z = V3(0, 0, 1), Y = V3(0, 1, 0);

// segunda carpa (a que desce), revelada de cima para baixo por um plano de corte
const clipPlane = new THREE.Plane(V3(0, 1, 0), -100);
const koiLeftMat = new THREE.MeshPhysicalMaterial({ transparent: false, alphaTest: .4, side: THREE.DoubleSide, roughness: .32, clearcoat: .8, clearcoatRoughness: .15, emissive: 0xff1428, emissiveIntensity: .1, clippingPlanes: [clipPlane] });
koiLeftMat.alphaToCoverage = true;
const koiLeft = new THREE.Mesh(new THREE.PlaneGeometry(8, 8, 1, 1), koiLeftMat); koiLeft.position.copy(C); koiLeft.castShadow = true; scene.add(koiLeft);
// órbita (cauda do cometa ao redor do símbolo)
const orbitMat = new THREE.ShaderMaterial({ uniforms: { p: { value: 0 }, a: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform float p, a; varying vec2 vUv; void main(){ float ang = fract(.25 - atan(vUv.y-.5, vUv.x-.5)/6.2832); float on = step(ang, p) * smoothstep(p-.55, p, ang);
    gl_FragColor = vec4(vec3(1.,.82,.55), on * a * .9); }` });
const orbit = new THREE.Mesh(new THREE.RingGeometry(5.05, 5.17, 160), orbitMat); orbit.position.copy(C).add(V3(0, 0, .05)); scene.add(orbit);

// ------------------------------------------------------------------ logotipo extrudado
const brandMat = new THREE.MeshPhysicalMaterial({ color: 0xe9e4dc, roughness: .42, metalness: .0, clearcoat: .35, clearcoatRoughness: .3, envMapIntensity: .55 });
function extrude(paths, w, h, width, depth) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${paths.map((d) => `<path d="${d}"/>`).join('')}</svg>`;
  const data = new SVGLoader().parse(svg), s = width / w, shapes = [];
  for (const p of data.paths) shapes.push(...SVGLoader.createShapes(p));
  const g = new THREE.ExtrudeGeometry(shapes, { depth: depth / s, bevelEnabled: true, bevelThickness: 7, bevelSize: 5, bevelSegments: 3, curveSegments: 10 });
  g.scale(s, -s, s); g.translate(-width / 2, h * s / 2, 0); g.computeVertexNormals(); return g;
}
const wordGeo = extrude(BP.suysei.letters, BP.suysei.w, BP.suysei.h, 11.2, .42);
function flatSign(d, w, h, width, color = '#efeae2') { // kanji e "casa de refeição" como placas finas (textura nítida)
  const c = document.createElement('canvas'), sc = 2048 / w; c.width = 2048; c.height = Math.ceil(h * sc);
  const x = c.getContext('2d'); x.scale(sc, sc); x.fillStyle = color; for (const p of [].concat(d)) x.fill(new Path2D(p), 'evenodd');
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, width * h / w), new THREE.MeshStandardMaterial({ map: canvasTex(c), transparent: true, roughness: .4, emissive: 0xffffff, emissiveIntensity: .05 }));
  return m;
}
function kanjiRow(width) {
  const chars = BP.kanjiChars, gap = 150, total = chars.reduce((a, k) => a + k.w, 0) + gap * 4, Hh = Math.max(...chars.map((k) => k.h));
  const c = document.createElement('canvas'), sc = 2048 / total; c.width = 2048; c.height = Math.ceil(Hh * sc) + 4;
  const x = c.getContext('2d'); x.scale(sc, sc); x.fillStyle = '#efeae2'; let ox = 0;
  for (const k of chars) { x.save(); x.translate(ox, (Hh - k.h) / 2); x.fill(new Path2D(k.d), 'evenodd'); x.restore(); ox += k.w + gap; }
  return new THREE.Mesh(new THREE.PlaneGeometry(width, width * c.height / c.width), new THREE.MeshStandardMaterial({ map: canvasTex(c), transparent: true, roughness: .4 }));
}
function lockup() {
  const g = new THREE.Group();
  const word = new THREE.Mesh(wordGeo, brandMat); word.castShadow = true; word.receiveShadow = true; word.position.set(0, -.4, 1.4);
  const kj = kanjiRow(5.4); kj.position.set(0, -3.55, 1.2);
  const cs = flatSign(BP.casa.d, BP.casa.w, BP.casa.h, 4.4); cs.position.set(0, -4.55, 1.2);
  g.add(word, kj, cs); g.userData = { word, kj, cs }; return g;
}
const logo = lockup(); logo.position.copy(C); scene.add(logo);
// assinatura final (segunda cena da marca, ao fim da galeria)
const END = V3(0, 36, -170);
const logo2 = lockup(); logo2.position.copy(END); scene.add(logo2);
const sym2 = new THREE.Group(); sym2.position.copy(END); scene.add(sym2);

// ------------------------------------------------------------------ galeria sobre a água
const GALLERY = ['fachada', 'noren', 'pratos', 'sacola-preta', 'dolma-black', 'caixa-delivery', 'carta-drinks-capa', 'envelope-cartao'];
const texLoader = new THREE.TextureLoader();
const loadTex = (src) => new Promise((res) => texLoader.load(src, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }, undefined, () => res(null)));
const panels = [];
const frameMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: .35, metalness: .6 });
GALLERY.forEach((f, i) => {
  const side = i % 2 ? 1 : -1, z = -54 - i * 8.6;
  const g = new THREE.Group(); g.position.set(side * 6.6, LIP + 3.1, z); g.rotation.y = -side * .55;
  const frame = new RoundedBoxGeometry(7.1, 4.85, .22, 3, .05);
  const fm = new THREE.Mesh(frame, frameMat); fm.position.z = -.13; fm.castShadow = true;
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(6.9, 4.6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, emissive: 0xffffff, emissiveIntensity: .32 }));
  g.add(fm, pm); scene.add(g); panels.push({ g, pm, f, z, side });
});
// pattern em relevo
const patSlab = new THREE.Mesh(new THREE.BoxGeometry(16, 7.4, .4), new THREE.MeshStandardMaterial({ color: 0x141416, roughness: .5, metalness: .35 }));
patSlab.position.set(0, LIP + 4, -134); patSlab.receiveShadow = true; scene.add(patSlab);
const patLight = new THREE.SpotLight(0xffe2c4, 0, 40, .55, .5, 1.2); scene.add(patLight, patLight.target); patLight.target.position.set(0, LIP + 4, -134);
// cores como monólitos
const MONO = [[0xbc1621, .35, 0], [0x0d0d0d, .25, .2], [0xe9e9e9, .35, 0], [0xc9a45c, .28, .95]].map(([c, r, m], i) => {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(1.7, 6.2, 1.7, 4, .12), new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: m, clearcoat: 1, clearcoatRoughness: .1 }));
  mesh.position.set([-6.6, -2.6, 2.6, 6.6][i], LIP + 3.1, -148 - (i % 2) * 2.5); mesh.castShadow = true; scene.add(mesh); return mesh;
});

// ------------------------------------------------------------------ câmera: roteiro contínuo
const koiHeadAt = { v: V3(0, 0, 0) };
const basinPath = (s) => V3(Math.sin(s * .22) * 1.6 + Math.sin(s * .07) * 1.2, -.08, 12 - s);
const S_BASIN = 41.5; // ponto do caminho no pé da cachoeira (z = -29.5)
const climbKeys = [[13.4, 0], [15.6, .3], [16.3, .24], [18.6, .62], [19.3, .55], [21.6, .97], [22.4, 1]];
const climbAt = (t) => { if (t <= climbKeys[0][0]) return 0; let i = 0; while (i < climbKeys.length - 2 && t > climbKeys[i + 1][0]) i++; const [a, va] = climbKeys[i], [b, vb] = climbKeys[i + 1]; return lerp(va, vb, sm(seg(t, a, b))); };
const shots = [
  // [início, fim, função(t) → {p: posição, l: alvo, f: foco}]
  [0, 13.6, (t) => { const c = koiHeadAt.v.clone().add(V3(0, 0, 3.6)); const k = sm(seg(t, 0, 3.5)); return { p: vl(V3(12, 9, 16), c.clone().add(V3(9.5, 6.2, -1.2 + Math.sin(t * .3) * .6)), k), l: vl(V3(0, -.5, 9), c.clone().add(V3(0, -.4, -.8)), k) }; }],
  [13.4, 23, (t) => { const y = koiHeadAt.v.y, k = sm(seg(t, 13.4, 15.2)); return { p: V3(lerp(5.5, 3.2, k) + Math.sin(t * .4) * .4, lerp(3, y + 1.2, k), lerp(-14, -20.5, k)), l: V3(0, lerp(9, y - .5, k), FALLZ) }; }],
  [22.6, 31.5, (t) => { const k = ease(seg(t, 22.6, 27.5)); return { p: V3(lerp(3, 0, k) + Math.sin(t * .5) * .35, lerp(LIP + 1.8, 36.3, k), lerp(-20.5, -17.5, k)), l: V3(0, lerp(LIP + 2.5, 36, k), C.z) }; }],
  [31, 40.5, (t) => { const k = ease(seg(t, 31, 38)); return { p: V3(Math.sin(t * .25) * 1.2 * k, lerp(36.3, LIP + 2.1, k), lerp(-17.5, -14.5, k)), l: V3(0, lerp(36, 35.2, k), C.z) }; }],
  [40, 52.5, (t) => { // sobe sobre o logotipo e desce na galeria
    const z = lerp(-14.5, -118, ease(seg(t, 41.4, 52))), arc = Math.sin(sm(seg(t, 40, 45.6)) * Math.PI);
    const y = LIP + 2.4 + arc * 14;
    const ahead = panels.find((p) => p.z < z - 3) || panels[panels.length - 1], gaze = sm(seg(t, 45, 46.5)) * (1 - sm(seg(t, 50.5, 52)));
    const fwd = V3(0, LIP + 2.8 + arc * 6, z - 14), at = ahead.g.position.clone();
    return { p: V3(Math.sin(t * .35) * .5, y, z), l: vl(fwd, at, gaze * .55) };
  }],
  [52, 57.5, (t) => { const k = ease(seg(t, 52, 57.5)); return { p: V3(lerp(0, 0, k), LIP + lerp(2.5, 2.2, k), lerp(-118, -137, k)), l: V3(0, LIP + lerp(3.6, 3, k), lerp(-134, -170, k)) }; }],
  [57, 68, (t) => { const k = ease(seg(t, 57, 62)); return { p: V3(Math.sin(t * .2) * .6, lerp(LIP + 2.2, 35.2, k), lerp(-137, -150.5, k)), l: V3(0, lerp(LIP + 3, 35.1, k), END.z) }; }],
];
function cameraAt(t) {
  let acc = null, wsum = 0;
  for (const [a, b, f] of shots) {
    if (t < a - .001 || t > b + .001) continue;
    const w = Math.min(1, (t - a) / .9 + (a === 0 ? 1 : 0), (b - t) / .9 + (b === shots[shots.length - 1][1] ? 1 : 0));
    const s = f(t), ww = Math.max(.0001, sm(clamp01(w)));
    if (!acc) acc = { p: s.p.multiplyScalar(ww), l: s.l.multiplyScalar(ww) }; else { acc.p.addScaledVector(s.p, ww); acc.l.addScaledVector(s.l, ww); }
    wsum += ww;
  }
  return { p: acc.p.divideScalar(wsum), l: acc.l.divideScalar(wsum) };
}

// ------------------------------------------------------------------ pós-processamento
const msaa = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, msaa); composer.setPixelRatio(1); composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), .5, .55, .84); composer.addPass(bloom);
class DOF extends BokehPass { render(r, w, rb, d, m) { const hid = []; scene.traverse((o) => { if (o.userData.noDepth && o.visible) { o.visible = false; hid.push(o); } }); super.render(r, w, rb, d, m); hid.forEach((o) => { o.visible = true; }); } }
const dof = new DOF(scene, camera, { focus: 10, aperture: .0025, maxblur: .009 }); composer.addPass(dof);
composer.addPass(new OutputPass());
const finish = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, seed: { value: 0 }, fade: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float seed, fade; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + seed) * 43758.5453); }
    void main(){ vec2 d = (vUv-.5); float r2 = dot(d,d);
      vec3 c; c.r = texture2D(tDiffuse, vUv + d*.0035).r; c.g = texture2D(tDiffuse, vUv).g; c.b = texture2D(tDiffuse, vUv - d*.0035).b;
      c *= 1. - r2*1.15; c += (h(vUv*1000.)-.5)*.035; c *= 1. - fade; gl_FragColor = vec4(c, 1.); }`,
});
composer.addPass(finish);

// ------------------------------------------------------------------ quadro
const tx = { intro: document.getElementById('t-intro'), t1: document.getElementById('t-1'), t2: document.getElementById('t-2'), t3: document.getElementById('t-3'), t30: document.getElementById('t-30'), end: document.getElementById('t-end'), credit: document.getElementById('t-credit') };
const fadeEl = document.getElementById('fade');
const textIn = (el, t, a, b, rise = 18) => { const o = sm(seg(t, a, a + 1.1)) * (1 - sm(seg(t, b - .9, b))); el.style.opacity = o; el.style.transform = `translateY(${(1 - sm(seg(t, a, a + 1.4))) * rise}px)`; el.style.filter = `blur(${(1 - o) * 8}px)`; };
const _v = V3(0, 0, 0);
function frame(t) {
  U.time.value = t;
  ripple.offset.set(t * .012, t * .008);  sheen.material.normalMap.offset.set(-t * .004, t * .006);
  // --- a carpa
  let headFocus;
  const climb = climbAt(t);
  if (t < 13.4) { // lagoa
    const sH = lerp(0, S_BASIN, sm(seg(t, .5, 13.4)) * .2 + seg(t, .5, 13.4) * .8);
    poseSwim(basinPath, sH, Y, t, .07, 1.25, 8); skin(kpos, Y, .2);
    koiHeadAt.v.copy(basinPath(sH));
  } else {
    // sobe a cachoeira (corpo no plano XY, de frente para a câmera)
    const hy = lerp(-.2, LIP - .4, climb), lt = t - 13.4, fighting = climb > 0 && climb < 1;
    const fight = (Math.sin(lt * 2.7) * .5 + Math.sin(lt * 4.3) * .3) * (fighting ? .25 : .08);
    const vert = (s) => V3(Math.sin(s * .4 + lt) * .15, s, FALLZ + .1);
    poseSwim(vert, hy + fight, Z, t, fighting ? .1 : .06, 1.25, 11);
    // transição lagoa → subida (a carpa empina)
    const pitch = sm(seg(t, 13.4, 14.4));
    if (pitch < 1) { const tmp = Array.from(spine, (p) => p.clone()); const sH = S_BASIN + (t - 13.4) * 2; poseSwim(basinPath, sH, Y, t, .07, 1.25, 8); for (let i = 0; i <= COLS; i++) spine[i].lerp(tmp[i], pitch); }
    const nrm = vl(Y, Z, pitch).normalize();
    skin(tmpA, nrm, .2);
    // salto: contorce-se até a pose do logotipo (cabeça primeiro)
    const q = seg(t, 22.7, 25.3);
    if (q > 0) {
      const saved = Array.from(spine, (p) => p.clone());
      poseLogo(C); skin(tmpB, Z, .12);
      for (let i = 0; i <= COLS; i++) {
        const e = sm(clamp01(q * 1.6 - (1 - i / COLS) * .6)), lift = Math.sin(sm(q) * Math.PI) * 2.6 * (.4 + .6 * i / COLS);
        for (let j = 0; j <= ROWS; j++) { const v = (i * (ROWS + 1) + j) * 3; kpos[v] = lerp(tmpA[v], tmpB[v], e); kpos[v + 1] = lerp(tmpA[v + 1], tmpB[v + 1], e) + lift * (1 - e); kpos[v + 2] = lerp(tmpA[v + 2], tmpB[v + 2], e); }
      }
      spine.forEach((p, i) => p.copy(saved[i]));
    } else kpos.set(tmpA);
    koiHeadAt.v.copy(spine[COLS]);
  }
  koiMat.emissiveIntensity = lerp(.32, .1, sm(seg(t, 12, 15)));
  koiGeo.attributes.position.needsUpdate = true; koiGeo.computeVertexNormals();
  { const h = koiHeadAt.v; cSpot.position.set(h.x + Math.sin(t * .3) * .8, 16, h.z + 3 + Math.cos(t * .25) * .8); cSpot.target.position.set(h.x, -1.4, h.z + 3); cSpot.intensity = 620 * (1 - sm(seg(t, 12.5, 14.5))); }
  koiKey.position.copy(koiHeadAt.v).add(V3(.5, 3.2, 2.5)); koiKey.intensity = 0 * (1 - seg(t, 24, 27));
  // --- símbolo: segunda carpa, órbita, brilho
  const rev = sm(seg(t, 25, 26.6)); clipPlane.normal.set(0, 1, 0); clipPlane.constant = -lerp(C.y + 4.2, C.y - 4.4, rev); // visível onde y ≥ limiar
  koiLeft.visible = t > 24.9;
  orbitMat.uniforms.p.value = ease(seg(t, 25.6, 27.4)); orbitMat.uniforms.a.value = 1 - seg(t, 29.5, 31);
  redGlow.intensity = 70 * sm(seg(t, 23.5, 26.5));
  moon.material.uniforms.a.value = (1 - .55 * seg(t, 30, 34)) * (1 - .6 * sm(seg(t, 43, 46))) + .35 * sm(seg(t, 55, 58)); halo.material.opacity = .55 * (1 - .5 * seg(t, 30, 34)) * (1 - .7 * sm(seg(t, 43, 46)));
  const cp = seg(t, 24.2, 26.2); comet.visible = cp > 0 && cp < 1;
  if (comet.visible) { comet.position.set(lerp(-46, 40, cp), lerp(48, 40, cp), -80); comet.rotation.z = -Math.atan2(8, 86); }
  // --- logotipo emerge do espelho d'água
  const rise = ease(seg(t, 29.6, 32.6)), lk = logo.userData;
  lk.word.position.y = lerp(-6.2, -.4, rise); lk.word.visible = t > 29.5;
  lk.kj.material.opacity = sm(seg(t, 32.6, 33.8)); lk.cs.material.opacity = sm(seg(t, 33.2, 34.4));
  spot.intensity = 240 * sm(seg(t, 31, 32.5)) * (1 - sm(seg(t, 38.6, 40.4)));
  const sw = seg(t, 31.5, 37.5); spot.position.set(lerp(-14, 14, sw), C.y + 8, C.z + 12); spot.target.position.set(0, C.y - 1, C.z);
  // --- galeria: luz que acompanha a câmera; painéis respiram
  roam.intensity = 45 * sm(seg(t, 41, 43)) * (1 - sm(seg(t, 56, 58)));
  panels.forEach((pn, i) => { pn.g.position.y = LIP + 3.1 + Math.sin(t * .6 + i) * .08; pn.g.rotation.y = -pn.side * (.55 + Math.sin(t * .3 + i) * .03); });
  patLight.intensity = 320 * sm(seg(t, 50.5, 52)) * (1 - sm(seg(t, 56, 57.5)));
  const ps = seg(t, 50.5, 56.5); patLight.position.set(lerp(-12, 12, ps), LIP + 8, -126);
  // --- assinatura final
  const fin = seg(t, 57.5, 60.5), l2 = logo2.userData;
  l2.word.position.y = lerp(-6.2, -.4, ease(fin)); l2.kj.material.opacity = sm(seg(t, 60, 61.2)); l2.cs.material.opacity = sm(seg(t, 60.4, 61.6));
  sym2.scale.setScalar(lerp(.6, 1, ease(seg(t, 57.2, 60)))); sym2.rotation.z = lerp(-.6, 0, ease(seg(t, 57.2, 60)));
  sym2.children.forEach((m) => { if (m.material) m.material.opacity = sm(seg(t, 57.2, 58.6)); });
  // --- o que existe em cada trecho
  panels.forEach((pn) => { pn.g.visible = t > 44.8 && t < 57; });
  patSlab.visible = t > 47 && t < 58; MONO.forEach((m) => { m.visible = t > 50; });
  logo2.visible = sym2.visible = t > 54; logo.visible = koiLeft.visible && t < 50 || (t > 29.4 && t < 50);
  // --- câmera
  const cam = cameraAt(t);
  camera.position.copy(cam.p); camera.lookAt(cam.l);
  // foco: o que importa em cada trecho
  let fp = koiHeadAt.v;
  if (t > 28 && t < 40.5) fp = C;
  if (t >= 40.5 && t < 51) { const ahead = panels.find((p) => p.z < camera.position.z - 4) || panels[panels.length - 1]; fp = ahead.g.position; }
  if (t >= 51 && t < 56) fp = patSlab.position;
  if (t >= 56) fp = END;
  const fd = camera.position.distanceTo(fp);
  dof.uniforms.focus.value = fd; U.focus.value = fd;
  dof.uniforms.aperture.value = t > 40 && t < 52 ? .004 : .0028;
  // --- texto e cortinas
  textIn(tx.intro, t, 1.2, 4.6, 10); textIn(tx.t1, t, 6, 11); textIn(tx.t2, t, 16.6, 21.2); textIn(tx.t3, t, 26.4, 30.2);
  textIn(tx.t30, t, 34.8, 40.2); textIn(tx.end, t, 60.6, 63.6, 10);
  textIn(tx.credit, t, 64.4, 67.6, 12);
  finish.uniforms.seed.value = Math.floor(t * 24) * 1.37;
  finish.uniforms.fade.value = Math.max(1 - sm(seg(t, 0, 2.2)), sm(seg(t, 63.3, 64.2)));
  fadeEl.style.opacity = 0;
  composer.render();
}

// ------------------------------------------------------------------ carregar e expor
const ready = (async () => {
  const [kr, kl] = await Promise.all([koiTexture('koi-right'), koiTexture('koi-left')]);
  koiMat.map = kr; koiMat.emissiveMap = kr; koiMat.needsUpdate = true;
  koiLeftMat.map = kl; koiLeftMat.emissiveMap = kl; koiLeftMat.needsUpdate = true;
  // símbolo estático da assinatura final
  for (const tex of [kr, kl]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshPhysicalMaterial({ map: tex, emissiveMap: tex, emissive: 0xff1428, emissiveIntensity: .12, transparent: true, alphaTest: .4, roughness: .32, clearcoat: .8 })); sym2.add(m); }
  const pl = new THREE.PointLight(0xff2a37, 90, 26, 2); pl.position.set(0, 1, 3); sym2.add(pl);
  const fill = new THREE.PointLight(0xfff1e2, 70, 30, 2); fill.position.set(-4, 4, 10); logo2.add(fill);
  const texs = await Promise.all(panels.map((p) => loadTex(`assets/img/mockups/${p.f}.webp`)));
  panels.forEach((p, i) => { if (texs[i]) { p.pm.material.map = texs[i]; p.pm.material.emissiveMap = texs[i]; p.pm.material.needsUpdate = true; } });
  const pat = await loadTex('assets/img/brand/pattern.webp');
  if (pat) { const pc = document.createElement('canvas'); pc.width = pat.image.width; pc.height = pat.image.height; const px = pc.getContext('2d'); px.fillStyle = '#000'; px.fillRect(0, 0, pc.width, pc.height); px.drawImage(pat.image, 0, 0); const pt = canvasTex(pc, false); pt.wrapS = pt.wrapT = THREE.RepeatWrapping; pt.repeat.set(2.2, 1); patSlab.material.bumpMap = pt; patSlab.material.bumpScale = 8; patSlab.material.roughnessMap = pt; patSlab.material.color.set(0x222226); patSlab.material.needsUpdate = true; }
  if (false) { pat.wrapS = pat.wrapT = THREE.RepeatWrapping; pat.repeat.set(2.2, 1); pat.colorSpace = THREE.NoColorSpace; patSlab.material.bumpMap = pat; patSlab.material.bumpScale = 6; patSlab.material.roughnessMap = pat; patSlab.material.needsUpdate = true; }
  await document.fonts.ready;
  frame(0); frame(0);
})();
window.__motion = { duration: DURATION, ready, seek(t) { frame(t); }, scene, koiKey, lowWater };

// palco proporcional e controles
const stage = document.getElementById('stage');
const fit = () => { const k = RENDER ? 1 : Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `scale(${k})`; };
addEventListener('resize', fit); fit();
if (!RENDER) {
  const play = document.getElementById('play'), scrub = document.getElementById('scrub'), time = document.getElementById('time');
  let t0 = 0, playing = false, base = 0;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const loop = (now) => { if (!playing) return; const t = Math.min(DURATION, base + (now - t0) / 1000); frame(t); scrub.value = t / DURATION * 1000; time.textContent = fmt(t); if (t >= DURATION) { playing = false; play.textContent = '↺'; return; } requestAnimationFrame(loop); };
  const start = (from) => { base = from >= DURATION ? 0 : from; t0 = performance.now(); playing = true; play.textContent = '❚❚'; requestAnimationFrame(loop); };
  play.addEventListener('click', () => { if (playing) { playing = false; base = scrub.value / 1000 * DURATION; play.textContent = '▶'; } else start(scrub.value / 1000 * DURATION); });
  scrub.addEventListener('input', () => { playing = false; play.textContent = '▶'; const t = scrub.value / 1000 * DURATION; frame(t); time.textContent = fmt(t); });
  ready.then(() => start(0));
}
