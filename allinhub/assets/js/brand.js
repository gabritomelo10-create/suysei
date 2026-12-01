// Monta as assinaturas da marca em SVG a partir dos vetores oficiais.
// [data-logo="horizontal | horizontal-dark | horizontal-white | vertical | vertical-dark | symbol | symbol-deep | symbol-gold"]
import { HORIZONTAL as H, SYMBOL } from './brand-paths.js';

const C = { deep: '#00602E', energy: '#67C465', arch: '#2A2E31', white: '#FFFFFF', concrete: '#E5E5E5' };
let uid = 0;

// cores por variante: [símbolo, ALL iN, HUB]
const SCHEMES = {
  positive: [C.deep, C.arch, C.deep],
  dark: [C.energy, C.white, C.energy],
  white: [C.white, C.white, C.white],
  gold: ['url(#GOLD)', C.white, 'url(#GOLD)'],
  mono: [C.arch, C.arch, C.arch],
};
const gold = (id) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E5C798"/><stop offset="1" stop-color="#CCA950"/></linearGradient>`;

export function horizontal(scheme = 'positive') {
  const [s, t, h] = SCHEMES[scheme], id = `g${uid++}`;
  const f = (c) => c.replace('GOLD', id);
  return `<svg viewBox="0 0 ${H.w} ${H.h}" xmlns="http://www.w3.org/2000/svg"><defs>${gold(id)}</defs>
    <path class="l-sym" d="${H.symbol}" fill="${f(s)}" fill-rule="evenodd"/>
    <path class="l-txt" d="${H.allin}" fill="${f(t)}" fill-rule="evenodd"/>
    <path class="l-hub" d="${H.hub}" fill="${f(h)}" fill-rule="evenodd"/></svg>`;
}
// vertical: o mesmo desenho recomposto nas proporções do arquivo oficial "vertical 1"
export function vertical(scheme = 'positive') {
  const [s, t, h] = SCHEMES[scheme], id = `g${uid++}`;
  const f = (c) => c.replace('GOLD', id);
  return `<svg viewBox="0 0 1295 1390" xmlns="http://www.w3.org/2000/svg"><defs>${gold(id)}</defs>
    <path class="l-sym" d="${H.symbol}" fill="${f(s)}" fill-rule="evenodd" transform="translate(93 0) scale(2.427)"/>
    <path class="l-txt" d="${H.allin}" fill="${f(t)}" fill-rule="evenodd" transform="translate(${-494 * 2.555} ${795 - 35.1 * 2.555}) scale(2.555)"/>
    <path class="l-hub" d="${H.hub}" fill="${f(h)}" fill-rule="evenodd" transform="translate(${787 - 802 * 2.54} ${1203 - 195.7 * 2.54}) scale(2.54)"/></svg>`;
}
export function symbol(fill = C.energy) {
  const id = `g${uid++}`;
  return `<svg viewBox="0 0 ${SYMBOL.w} ${SYMBOL.h}" xmlns="http://www.w3.org/2000/svg"><defs>${gold(id)}</defs><path d="${SYMBOL.d}" fill="${fill === 'gold' ? `url(#${id})` : fill}" fill-rule="evenodd"/></svg>`;
}

export function logo(kind) {
  switch (kind) {
    case 'horizontal': return horizontal('positive');
    case 'horizontal-dark': return horizontal('dark');
    case 'horizontal-white': return horizontal('white');
    case 'horizontal-gold': return horizontal('gold');
    case 'vertical': return vertical('positive');
    case 'vertical-dark': return vertical('dark');
    case 'vertical-white': return vertical('white');
    case 'vertical-gold': return vertical('gold');
    case 'symbol': return symbol(C.energy);
    case 'symbol-deep': return symbol(C.deep);
    case 'symbol-white': return symbol(C.white);
    case 'symbol-gold': return symbol('gold');
    default: return '';
  }
}
export function mountBrand(root = document) {
  root.querySelectorAll('[data-logo]').forEach((el) => { el.innerHTML = logo(el.dataset.logo); });
}
