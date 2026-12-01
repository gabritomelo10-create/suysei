// A folha vira avião: uma folha de papel branca se dobra (morph entre a folha aberta e o avião) e,
// já em papel kraft dourado, decola deixando um rastro de luz. Tudo conduzido pelo progresso do scroll (0–1).
import * as THREE from 'three';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const ease = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// avião (nariz em +x) e a folha aberta (retângulo no plano XZ); cada face tem os vértices nas duas formas
const N = V(1.7, 0, 0), T = V(-1.15, 0, 0), WL = V(-1.15, .1, 1.05), WR = V(-1.15, .1, -1.05), K = V(-1.15, -.45, 0);
const FACES = [
  // [forma do avião, forma da folha, quando dobra (início, fim)]
  { plane: [N, T, WL], sheet: [V(1.7, 0, 0), V(-1.15, 0, 0), V(-1.15, 0, 1.45)], t: [.25, 1] },     // asa esquerda
  { plane: [N, WR, T], sheet: [V(1.7, 0, 0), V(-1.15, 0, -1.45), V(-1.15, 0, 0)], t: [.25, 1] },    // asa direita
  { plane: [N, K, T], sheet: [V(1.7, 0, 1.45), V(-1.15, 0, 1.45), V(1.7, 0, 0)], t: [0, .7] },      // quilha esquerda (aba)
  { plane: [N, T, K], sheet: [V(1.7, 0, 0), V(1.7, 0, -1.45), V(-1.15, 0, -1.45)], t: [0, .7] },    // quilha direita (aba)
];

export function initPaperPlane(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 100);
  camera.position.set(0, 0, 9);
  scene.add(new THREE.HemisphereLight('#fff6e6', '#26335f', 1.3));
  const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(3, 5, 6); scene.add(key);
  const rim = new THREE.PointLight('#f0d49d', 30, 20, 2); rim.position.set(-4, 2, 3); scene.add(rim);

  // malha: cada face com seus 3 vértices (sem compartilhar), para dobrar de forma independente
  const pos = new Float32Array(FACES.length * 9);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // linhas de caderno na folha (textura) que somem quando vira kraft
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); x.strokeStyle = 'rgba(70,110,190,.25)'; x.lineWidth = 2; for (let y = 24; y < 256; y += 22) { x.beginPath(); x.moveTo(0, y); x.lineTo(256, y); x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const uv = new Float32Array(FACES.length * 6);
  FACES.forEach((f, i) => f.sheet.forEach((v, j) => { uv[i * 6 + j * 2] = (v.x + 1.15) / 2.85; uv[i * 6 + j * 2 + 1] = (v.z + 1.45) / 2.9; }));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: tex, side: THREE.DoubleSide, roughness: .75, metalness: .05, flatShading: true });
  const plane = new THREE.Mesh(geo, mat);
  const holder = new THREE.Group(); holder.add(plane); scene.add(holder);
  const white = new THREE.Color('#ffffff'), kraft = new THREE.Color('#d8a95f');

  // rastro dourado
  const TN = 700, tp = new Float32Array(TN * 3), tc = new Float32Array(TN * 3), tAge = new Float32Array(TN).fill(1);
  const tgeo = new THREE.BufferGeometry(); tgeo.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tgeo.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  const trail = new THREE.Points(tgeo, new THREE.PointsMaterial({ size: .07, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(trail);
  let tHead = 0;

  // rota do voo: mergulha à esquerda, sobe em curva e sai pelo alto à direita
  const path = new THREE.CatmullRomCurve3([V(0, 0, 0), V(-2.6, -1.3, 1.2), V(-3.2, 1.2, -.5), V(-.4, 2.3, 1.6), V(2.6, .6, 2.2), V(5.5, 2.6, .5), V(9, 5, -2)], false, 'catmullrom', .5);

  const st = { p: 0, screen: { x: .5, y: .5 } };
  let narrow = false;
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; narrow = w / h < 1; camera.fov = narrow ? 62 : 38; camera.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(canvas); resize();

  const q = new THREE.Quaternion(), qb = new THREE.Quaternion(), X = V(1, 0, 0), tmp = new THREE.Vector3(), prevTan = new THREE.Vector3(1, 0, 0);
  function frame(now) {
    const p = st.p, t = now * .001;
    // 1. dobra
    const fold = ease(seg(p, .06, .42));
    FACES.forEach((f, i) => {
      const k = ease(seg(fold, f.t[0], f.t[1]));
      for (let j = 0; j < 3; j++) {
        const a = f.sheet[j], b = f.plane[j], o = i * 9 + j * 3;
        // um leve arco durante a dobra: o papel não atravessa em linha reta
        const lift = Math.sin(k * Math.PI) * .35 * (i > 1 ? -1 : 1);
        pos[o] = a.x + (b.x - a.x) * k; pos[o + 1] = a.y + (b.y - a.y) * k + lift * Math.abs(a.z) * .5; pos[o + 2] = a.z + (b.z - a.z) * k;
      }
    });
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    mat.color.copy(white).lerp(kraft, ease(seg(p, .2, .45)));
    tex.offset.set(0, 0); mat.map = seg(p, .3, .45) >= 1 ? null : tex; mat.needsUpdate = true;
    // 2. voo
    const fly = ease(seg(p, .45, .88));
    const sc = narrow ? .7 : 1;
    if (fly <= 0) {
      // folha flutuando de frente para a câmera, girando para a pose do avião enquanto dobra
      holder.position.set(Math.sin(t * .8) * .08, Math.sin(t * 1.1) * .12, 0);
      holder.quaternion.setFromEuler(new THREE.Euler(THREE.MathUtils.lerp(1.3, .35, fold) + Math.sin(t) * .05, THREE.MathUtils.lerp(.15, -.5, fold), THREE.MathUtils.lerp(-.1, .12, fold)));
      holder.scale.setScalar(sc * THREE.MathUtils.lerp(1.05, .9, fold));
    } else {
      const P = path.getPointAt(Math.min(fly, .999)), tan = path.getTangentAt(Math.min(fly, .999));
      holder.position.copy(P).multiplyScalar(sc);
      q.setFromUnitVectors(X, tan);
      // inclinação nas curvas
      const bank = THREE.MathUtils.clamp((tan.x * prevTan.z - tan.z * prevTan.x) * 60 + (tan.y - prevTan.y) * -8, -.9, .9);
      qb.setFromAxisAngle(tan, bank); holder.quaternion.copy(qb.multiply(q));
      holder.scale.setScalar(sc * THREE.MathUtils.lerp(.9, .6, fly));
      prevTan.lerp(tan, .2);
      // emite rastro pela cauda
      for (let k = 0; k < 3; k++) {
        tmp.copy(T).applyQuaternion(holder.quaternion).multiplyScalar(holder.scale.x).add(holder.position);
        tp[tHead * 3] = tmp.x + (Math.random() - .5) * .08; tp[tHead * 3 + 1] = tmp.y + (Math.random() - .5) * .08; tp[tHead * 3 + 2] = tmp.z;
        tAge[tHead] = 0; tHead = (tHead + 1) % TN;
      }
    }
    for (let i = 0; i < TN; i++) {
      tAge[i] = Math.min(1, tAge[i] + .006);
      const a = (1 - tAge[i]) * (fly > 0 ? 1 : .5);
      tc[i * 3] = a * 1; tc[i * 3 + 1] = a * .82; tc[i * 3 + 2] = a * .5;
    }
    tgeo.attributes.position.needsUpdate = true; tgeo.attributes.color.needsUpdate = true;
    holder.visible = p < .9;
    // posição do avião na tela, para a revelação acompanhar o voo
    tmp.copy(holder.position).project(camera);
    if (Number.isFinite(tmp.x) && Number.isFinite(tmp.y)) { st.screen.x = (tmp.x + 1) / 2; st.screen.y = (1 - tmp.y) / 2; }
  }
  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(canvas);
  (function loop(now) { requestAnimationFrame(loop); if (!visible) return; frame(now); renderer.render(scene, camera); })(0);
  return { state: st, setProgress(v) { st.p = v; } };
}
