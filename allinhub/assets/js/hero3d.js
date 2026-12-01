// Hero: "antes de existir um prédio, existe um projeto".
// O grid inclinado é o chão; o contorno do símbolo é traçado como planta e, em seguida, o volume
// sobe do chão como uma obra (plano de corte + linha de varredura). O scroll gira e aprofunda o volume.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { symbolShapes, symbolHeight, outlinePoints } from './symbol-geo.js';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const ease = (x) => 1 - Math.pow(1 - x, 3);
const lerp = (a, b, t) => a + (b - a) * t;

export function initHero(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#101314', 9, 26);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), .04).texture;
  scene.environmentIntensity = .55;
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 80);

  // ---------- chão: o grid da marca ----------
  const S = .42, N = 46, slope = .4, pts = [];
  for (let i = -N; i <= N; i++) { pts.push(-N * S, 0, i * S, N * S, 0, i * S); }                   // linhas horizontais
  for (let i = -N * 2; i <= N * 2; i++) { const x = i * S; pts.push(x - slope * N * S, 0, N * S, x + slope * N * S, 0, -N * S); } // inclinadas
  const gridGeo = new THREE.BufferGeometry(); gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const gridMat = new THREE.LineBasicMaterial({ color: '#2f7d42', transparent: true, opacity: 0 });
  const grid = new THREE.LineSegments(gridGeo, gridMat); scene.add(grid);

  // ---------- o símbolo ----------
  const W = 4, Hs = symbolHeight(W), D = .7;
  const group = new THREE.Group(); scene.add(group);
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const geo = new THREE.ExtrudeGeometry(symbolShapes(W), { depth: D, bevelEnabled: true, bevelThickness: .03, bevelSize: .025, bevelSegments: 3, curveSegments: 6 });
  geo.translate(0, 0, -D / 2);
  const mat = new THREE.MeshPhysicalMaterial({ color: '#0b6a35', metalness: .35, roughness: .32, clearcoat: .7, clearcoatRoughness: .25, clippingPlanes: [clip], side: THREE.DoubleSide, emissive: '#0a3a1e', emissiveIntensity: .25 });
  const solid = new THREE.Mesh(geo, mat); group.add(solid);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), new THREE.LineBasicMaterial({ color: '#7be07a', transparent: true, opacity: .55, clippingPlanes: [clip] }));
  group.add(edges);
  // planta: contorno desenhado no chão e na fachada
  const outlines = outlinePoints(W).map((p) => {
    const g = new THREE.BufferGeometry().setFromPoints(p.map((v) => new THREE.Vector3(v.x, v.y, D / 2 + .035)));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#8cf08a', transparent: true, opacity: 1 }));
    l.userData.n = p.length; g.setDrawRange(0, 0); group.add(l); return l;
  });
  const planGeo = new THREE.BufferGeometry().setFromPoints(outlinePoints(W)[0].map((v) => new THREE.Vector3(v.x, .002, -v.y * .55)));
  const plan = new THREE.Line(planGeo, new THREE.LineBasicMaterial({ color: '#67c465', transparent: true, opacity: 0 }));
  scene.add(plan);
  // linha de varredura da obra
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.25, .03), new THREE.MeshBasicMaterial({ color: '#b6ffb3', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  group.add(scan);
  const scanGlow = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.6, .7), new THREE.MeshBasicMaterial({ color: '#67c465', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    map: (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 4, 64); return new THREE.CanvasTexture(c); })() }));
  group.add(scanGlow);

  // poeira de obra / partículas que sobem
  const dustN = 420, dp = new Float32Array(dustN * 3), ds = new Float32Array(dustN);
  for (let i = 0; i < dustN; i++) { dp[i * 3] = (Math.random() - .5) * 14; dp[i * 3 + 1] = Math.random() * 6; dp[i * 3 + 2] = (Math.random() - .5) * 10; ds[i] = .2 + Math.random() * .8; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#8cf08a', size: .028, transparent: true, opacity: .7, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // ---------- luz ----------
  const key = new THREE.DirectionalLight('#ffffff', 1.6); key.position.set(-4, 6, 6); scene.add(key);
  const warm = new THREE.PointLight('#e5c798', 14, 14, 2); warm.position.set(-3, 1.2, 3.2); scene.add(warm);
  const rim = new THREE.PointLight('#67c465', 40, 16, 2); rim.position.set(2.5, 3.5, -3); scene.add(rim);
  const under = new THREE.PointLight('#67c465', 0, 6, 2); under.position.set(0, .2, 1.2); scene.add(under);

  // ---------- estado ----------
  const st = { intro: 0, p: 0, mx: 0, my: 0, rx: 0, ry: 0 };
  let narrow = false;
  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; narrow = w / h < 1;
    camera.fov = narrow ? 52 : 34; camera.updateProjectionMatrix();
  }
  new ResizeObserver(layout).observe(canvas); layout();
  addEventListener('pointermove', (e) => { st.mx = e.clientX / innerWidth - .5; st.my = e.clientY / innerHeight - .5; }, { passive: true });

  function frame(t) {
    const it = st.intro, p = st.p;
    // 1. o grid acende; 2. a planta é traçada; 3. a obra sobe
    gridMat.opacity = .55 * ease(seg(it, 0, .35));
    const draw = ease(seg(it, .12, .55));
    outlines.forEach((l) => l.geometry.setDrawRange(0, Math.floor(l.userData.n * draw) + (draw > 0 ? 1 : 0)));
    plan.material.opacity = .8 * seg(it, .1, .3) * (1 - seg(it, .7, 1));
    planGeo.setDrawRange(0, Math.floor(planGeo.attributes.position.count * draw) + 1);
    const rise = ease(seg(it, .45, 1));
    const level = rise * (Hs + .1);
    const scanOn = rise > 0 && rise < 1 ? 1 : 0;
    scan.position.set(0, level, D / 2 + .05); scanGlow.position.copy(scan.position);
    scan.material.opacity = scanOn * .95; scanGlow.material.opacity = scanOn * .45;
    outlines.forEach((l) => { l.material.opacity = 1 - .7 * seg(it, .85, 1) + .25 * seg(p, .3, .7); });
    // scroll: o volume ganha profundidade (vira prédio) e a câmera contorna
    const deep = ease(seg(p, 0, .55));
    group.scale.z = lerp(1, 4.2, deep);
    const orbit = lerp(-.32, .62, ease(seg(p, 0, .8)));
    st.rx += ((-st.my * .12) - st.rx) * .05; st.ry += ((st.mx * .3) - st.ry) * .05;
    group.rotation.set(st.rx, orbit + st.ry, 0);
    const baseX = narrow ? 0 : 2.35, baseY = narrow ? 2.1 : 0;
    group.position.set(lerp(baseX, narrow ? 0 : 1.2, ease(seg(p, .45, 1))), baseY, 0);
    // o plano de corte é em coordenadas de mundo: acompanha a altura do grupo
    clip.constant = level + group.position.y;
    edges.material.opacity = .35 + .5 * seg(p, .2, .7);
    under.intensity = 10 * seg(p, .3, .8) + 4 * scanOn;
    mat.emissiveIntensity = .25 + .9 * seg(p, .35, .9);
    // câmera
    // a câmera sobe e recua junto com o olhar: o volume continua inteiro no quadro
    const dist = narrow ? 14 : 12;
    const up = ease(seg(p, .35, 1));
    camera.position.set(narrow ? 0 : .3, lerp(2.2, 5.2, up) + (narrow ? 1 : 0), lerp(dist, dist + 3, up));
    camera.lookAt(narrow ? 0 : .9, Hs * .42 + (narrow ? 1.2 : 0) + up * .6, 0);
    // poeira subindo
    const a = dustGeo.attributes.position.array;
    for (let i = 0; i < dustN; i++) { a[i * 3 + 1] += ds[i] * .004; if (a[i * 3 + 1] > 6) a[i * 3 + 1] = 0; }
    dustGeo.attributes.position.needsUpdate = true;
    dust.material.opacity = .6 * seg(it, .3, .8);
  }
  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(canvas);
  (function loop(t) { requestAnimationFrame(loop); if (!visible) return; frame(t); renderer.render(scene, camera); })(0);
  return {
    setIntro(v) { st.intro = v; },
    setProgress(v) { st.p = v; },
  };
}
