// O símbolo como geometria Three.js: polígonos dos vetores oficiais, centralizados e em unidades de cena.
import * as THREE from 'three';
import { SYMBOL } from './brand-paths.js';

// "M x y L x y ... Z" → listas de pontos
export function polygons(d = SYMBOL.d) {
  return d.split('Z').filter((s) => s.trim()).map((s) => s.replace(/[ML]/g, ' ').trim().split(/\s+/).map(Number))
    .map((n) => { const pts = []; for (let i = 0; i < n.length; i += 2) pts.push([n[i], n[i + 1]]); return pts; });
}
const area = (p) => p.reduce((a, [x, y], i) => { const [x2, y2] = p[(i + 1) % p.length]; return a + x * y2 - x2 * y; }, 0) / 2;

// formas em unidades: largura total = width, origem no centro da base
export function symbolShapes(width = 4) {
  const k = width / SYMBOL.w, polys = polygons();
  const toV = ([x, y]) => new THREE.Vector2((x - SYMBOL.w / 2) * k, (SYMBOL.h - y) * k);
  // furo = polígono cujo primeiro ponto está dentro de outro maior
  const inside = ([x, y], p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const sorted = polys.slice().sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
  const outers = [], holeOf = new Map();
  sorted.forEach((p) => { const host = outers.find((o) => inside(p[0], o)); if (host) holeOf.get(host).push(p); else { outers.push(p); holeOf.set(p, []); } });
  return outers.map((p) => {
    const s = new THREE.Shape(p.map(toV));
    holeOf.get(p).forEach((h) => s.holes.push(new THREE.Path(h.map(toV))));
    return s;
  });
}
export const symbolHeight = (width = 4) => SYMBOL.h * width / SYMBOL.w;

// contorno como pontos 3D (para desenhar a "planta")
export function outlinePoints(width = 4) {
  const k = width / SYMBOL.w;
  return polygons().map((p) => p.concat([p[0]]).map(([x, y]) => new THREE.Vector3((x - SYMBOL.w / 2) * k, (SYMBOL.h - y) * k, 0)));
}
