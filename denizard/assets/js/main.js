import { initPaperPlane } from './paperplane.js';

const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));

/* ---------------- rolagem suave ---------------- */
let lenis = null;
if (!reduced && Lenis) {
  lenis = new Lenis({ lerp: .1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
window.__lenis = lenis;
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const t = $(a.getAttribute('href')); if (!t) return; e.preventDefault();
  lenis ? lenis.scrollTo(t, { duration: 1.6 }) : t.scrollIntoView({ behavior: 'smooth' });
}));

/* ---------------- abertura ---------------- */
gsap.to('#loader-bar', { scaleX: .9, duration: 1.6, ease: 'power1.out' });
const loads = [document.fonts.ready, new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r)))].map((p) => Promise.race([p, wait(4000)]));
Promise.all([...loads, wait(1200)]).then(() => {
  gsap.to('#loader-bar', { scaleX: 1, duration: .3 });
  setTimeout(() => { $('#loader').classList.add('is-done'); document.body.classList.remove('is-loading'); lenis?.start(); ScrollTrigger.refresh(); gsap.from('.hero__line[data-at="0"]', { y: 30, duration: 1, ease: 'expo.out' }); }, 350);
});

/* ---------------- hero: a folha vira avião e o voo revela a campanha ---------------- */
(() => {
  let flight = null;
  try { flight = initPaperPlane($('#plane-gl')); } catch (e) { console.warn('3D indisponível', e); }
  const final = $('#hero-final'), lines = $$('.hero__line'), hint = $('#hero-hint');
  const windows = [[0, .16], [.17, .33], [.34, .5]];
  const setP = (p) => {
    flight?.setProgress(p);
    lines.forEach((l, i) => { const [a, b] = windows[i], o = i === 0 ? 1 - seg(p, b - .04, b) : seg(p, a, a + .04) * (1 - seg(p, b - .04, b)); l.style.opacity = o; l.style.transform = `translateY(${(1 - o) * 24}px)`; });
    if (p < .02 && !flight) lines[0].style.opacity = 1;
    // a composição final abre como um círculo que segue o avião
    const r = flight ? lerp(0, 160, seg(p, .5, .84)) : 160;
    const sc = flight?.state.screen, s = sc && Number.isFinite(sc.x) ? sc : { x: .5, y: .5 };
    final.style.setProperty('--r', r + '%'); final.style.setProperty('--cx', s.x * 100 + '%'); final.style.setProperty('--cy', s.y * 100 + '%');
    hint.style.opacity = 1 - seg(p, 0, .06);
    gsap.set('.hero__copy > *', { y: (1 - seg(p, .8, .96)) * 30, opacity: seg(p, .8, .96) });
  };
  if (reduced || !flight) { setP(1); return; }
  setP(0);
  const prog = { v: 0 };
  ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: 'bottom bottom', onUpdate: (st) => gsap.to(prog, { v: st.progress, duration: .6, ease: 'power2.out', overwrite: true, onUpdate: () => setP(prog.v) }) });
  // mantém a revelação colada ao avião mesmo parado
  gsap.ticker.add(() => { if (prog.v > .5 && prog.v < .96) setP(prog.v); });
})();

/* ---------------- navegação ---------------- */
let lastY = 0;
ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (s) => { const y = s.scroll(), nav = $('#nav'); nav.classList.toggle('is-hidden', y > lastY && y > 600); nav.classList.toggle('is-solid', y > $('#hero').offsetHeight - innerHeight); lastY = y; } });
$$('.nav__links a').forEach((a) => { const sec = $(a.getAttribute('href')); if (sec) ScrollTrigger.create({ trigger: sec, start: 'top 50%', end: 'bottom 50%', onToggle: (s) => a.classList.toggle('is-active', s.isActive) }); });

/* ---------------- conceito: a folha ganha dobras até virar tsuru ---------------- */
(() => {
  const svg = $('#fold-svg'), items = $$('#folds li'), end = $('#concept-end');
  svg.innerHTML = `
    <defs><linearGradient id="kraft" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6c088"/><stop offset=".5" stop-color="#d4a660"/><stop offset="1" stop-color="#b9894a"/></linearGradient></defs>
    <g id="fold-sheet"><polygon class="sheet" points="0,0 400,0 400,400 0,400"/></g>
    <g id="fold-creases"></g><g id="fold-flaps"></g>
    <g id="fold-crane" opacity="0">
      <polygon class="crane" points="200,300 120,250 205,215"/>
      <polygon class="crane crane--d" points="200,300 205,215 290,252"/>
      <polygon class="crane" points="205,215 95,55 175,240"/>
      <polygon class="crane crane--l" points="205,215 330,70 238,240"/>
      <polygon class="crane crane--d" points="128,252 62,110 150,250"/>
      <polygon class="crane" points="62,110 36,132 74,122"/>
      <polygon class="crane crane--d" points="282,250 360,140 268,258"/>
    </g>`;
  const creases = [[0, 0, 400, 400], [400, 0, 0, 400], [0, 200, 400, 200], [200, 0, 200, 400]];
  const cg = $('#fold-creases', svg), fg = $('#fold-flaps', svg);
  cg.innerHTML = creases.map(([a, b, c, d]) => `<line class="crease" x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`).join('');
  // dobra "blintz": cada canto vai ao centro
  const corners = [[[400, 200], [400, 400], [200, 400]], [[0, 200], [0, 0], [200, 0]], [[200, 0], [400, 0], [400, 200]], [[0, 200], [0, 400], [200, 400]]];
  fg.innerHTML = corners.map(() => '<polygon class="flap"/>').join('');
  const flaps = $$('.flap', fg), lineEls = $$('.crease', cg), crane = $('#fold-crane', svg), sheetG = $('#fold-sheet', svg);
  lineEls.forEach((l) => { const L = Math.hypot(l.x2.baseVal.value - l.x1.baseVal.value, l.y2.baseVal.value - l.y1.baseVal.value); l.style.strokeDasharray = `6 7`; l.dataset.len = L; });
  const render = (p) => {
    const step = Math.min(5, Math.floor(p * 6.0001));
    items.forEach((li, i) => { li.classList.toggle('is-on', i <= step && p > .02); li.classList.toggle('is-next', i === step + 1); });
    // vincos aparecem um a um
    lineEls.forEach((l, i) => { l.style.opacity = seg(p, i * .1, i * .1 + .08) * (1 - seg(p, .78, .86)); });
    // cantos dobram ao centro (passos 2–5)
    flaps.forEach((f, i) => {
      const k = gsap.parseEase('power2.inOut')(seg(p, .2 + i * .12, .3 + i * .12));
      const [a, b, c] = corners[i];
      f.setAttribute('points', `${a} ${lerp(b[0], 200, k)},${lerp(b[1], 200, k)} ${c}`);
      f.style.opacity = (k > 0 ? 1 : 0) * (1 - seg(p, .8, .88));
    });
    // por fim, a folha vira tsuru
    const c = gsap.parseEase('back.out(1.6)')(seg(p, .82, .96));
    sheetG.style.opacity = 1 - seg(p, .8, .88);
    crane.setAttribute('opacity', seg(p, .82, .9));
    crane.setAttribute('transform', `translate(200 200) rotate(${(1 - c) * -25}) scale(${.6 + .4 * c}) translate(-200 -200)`);
    svg.style.transform = `rotate(${lerp(0, 45, seg(p, .66, .8)) * (1 - seg(p, .8, .9))}deg)`;
    end.classList.toggle('is-on', p > .86);
  };
  render(0);
  ScrollTrigger.create({ trigger: '.concept', start: 'top top', end: 'bottom bottom', onUpdate: (st) => render(st.progress) });
})();

/* ---------------- hoje / amanhã ---------------- */
(() => {
  const box = $('#future'), handle = $('#future-handle');
  let drag = false;
  const set = (x) => { const r = box.getBoundingClientRect(), v = Math.max(3, Math.min(97, (x - r.left) / r.width * 100)); box.style.setProperty('--x', v + '%'); handle.setAttribute('aria-valuenow', Math.round(v)); };
  box.addEventListener('pointerdown', (e) => { drag = true; box.setPointerCapture(e.pointerId); set(e.clientX); });
  box.addEventListener('pointermove', (e) => { if (drag) set(e.clientX); });
  box.addEventListener('pointerup', () => { drag = false; });
  handle.addEventListener('keydown', (e) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); const v = parseFloat(box.style.getPropertyValue('--x')) || 50; box.style.setProperty('--x', Math.max(3, Math.min(97, v + (e.key === 'ArrowLeft' ? -5 : 5))) + '%'); });
  // a cortina se abre sozinha uma vez, mostrando o "amanhã"
  const o = { v: 92 };
  ScrollTrigger.create({ trigger: box, start: 'top 70%', once: true, onEnter: () => gsap.fromTo(o, { v: 92 }, { v: 45, duration: 1.8, ease: 'expo.inOut', onUpdate: () => box.style.setProperty('--x', o.v + '%') }) });
})();

/* ---------------- segmentos ---------------- */
(() => {
  const data = [
    ['Educação Infantil', 'Onde cada criança descobre o tesouro que existe em si mesma.', ['A infância é o tempo das grandes descobertas. Aqui, a aprendizagem acontece pela imaginação, pelas brincadeiras, pela literatura, pela música, pelas vivências culturais e pela ciência do afeto.', 'O início da alfabetização respeita o desenvolvimento infantil e combina evidências científicas com práticas lúdicas: cada criança aprende no seu próprio ritmo, com alegria e encantamento.'], ['Baú Literário', 'Início da alfabetização', 'Feira do Empreendedorismo', 'Mostra Literária', 'Empatia e cooperação']],
    ['Fundamental · Anos Iniciais', 'Construindo bases sólidas com dedicação e carinho.', ['1º ao 5º ano. Consolidamos leitura, escrita, interpretação e produção textual, e fortalecemos o raciocínio lógico-matemático com as quatro operações e desafios que estimulam o pensamento crítico.', 'Cada turno começa com a Assembleia Escolar: reflexões sobre respeito, empatia, honestidade, gratidão e responsabilidade. Oração + reflexão = direção.'], ['Assembleia Escolar', 'Projeto Maker', 'Educação Financeira', 'Olimpíada Brasileira de Foguetes', 'Aulas práticas e externas']],
    ['Fundamental · Anos Finais', 'Pensar com autonomia, agir com propósito.', ['6º ao 9º ano. O estudante deixa de apenas adquirir informações e passa a analisar, argumentar, criar soluções e assumir responsabilidades.', 'Os projetos ganham complexidade e aproximam a aprendizagem de situações reais, preparando cada aluno tanto para liderar quanto para colaborar com empatia.'], ['Programa Socioemocional', 'Empreendedorismo', 'Educação Financeira', 'Cultura Olímpica', 'Jogos Interclasses', 'Passeios pedagógicos']],
    ['Ensino Médio', 'Transformar sonhos em planejamento e potencial em resultados.', ['Uma etapa decisiva, em que excelência acadêmica, desenvolvimento humano e preparação para o futuro caminham lado a lado. Aulões, simulados, monitorias e acompanhamento de desempenho preparam para os principais processos seletivos do país.', 'Tudo é norteado pelo Projeto Conquistar, programa exclusivo do IDR, com mentorias individuais e em grupo, testes de interesse profissional e devolutivas com a psicóloga institucional.'], ['Projeto Conquistar', 'Mentorias', 'Simulados e aulões', 'Olimpíadas do Conhecimento', 'Projeto de Vida']],
  ];
  const panel = $('#seg-panel'), tabs = $$('.seg');
  const show = (i, anim = true) => {
    const [t, tag, ps, chips] = data[i];
    tabs.forEach((b, k) => { b.classList.toggle('is-active', k === i); b.setAttribute('aria-selected', k === i); });
    panel.innerHTML = `<div class="seg__aside"><h3>${t}</h3><p>${tag}</p></div><div class="seg__body">${ps.map((p) => `<p>${p}</p>`).join('')}<ul class="chips">${chips.map((c) => `<li>${c}</li>`).join('')}</ul></div>`;
    if (anim) gsap.from(panel.querySelectorAll('.seg__aside > *, .seg__body > *'), { y: 24, opacity: 0, stagger: .05, duration: .7, ease: 'expo.out' });
  };
  tabs.forEach((b, i) => b.addEventListener('click', () => show(i)));
  show(0, false);
})();

/* ---------------- integral: dias por modalidade ---------------- */
(() => {
  const plans = [[0, 1, 2, 3, 4], [0, 2, 4], [1, 3]];
  const days = $$('#week .day'), btns = $$('.plan');
  const show = (i) => {
    btns.forEach((b, k) => { b.classList.toggle('is-active', k === i); b.setAttribute('aria-selected', k === i); });
    days.forEach((d, k) => { const on = plans[i].includes(k); d.classList.toggle('is-on', on); d.setAttribute('aria-label', `${d.textContent.trim()}: ${on ? 'atendido' : 'livre'}`); });
  };
  btns.forEach((b, i) => b.addEventListener('click', () => show(i)));
  show(0);
  // quando chega na seção, percorre os planos uma vez para mostrar a diferença
  ScrollTrigger.create({ trigger: '#week', start: 'top 75%', once: true, onEnter: () => { [1, 2, 0].forEach((k, n) => setTimeout(() => show(k), 900 * (n + 1))); } });
})();

/* ---------------- outdoors: percorrendo a avenida ---------------- */
(() => {
  const track = $('#od-track'), boards = $$('[data-od]'), bar = $('#od-bar'), sky = $('.outdoors__sky');
  const offset = (b) => { const r = b.getBoundingClientRect(); return (r.left + r.width / 2 - innerWidth / 2) / innerWidth; };
  const glare = () => boards.forEach((b) => b.style.setProperty('--glare', `${50 + offset(b) * 120}%`));
  const mm = gsap.matchMedia();
  mm.add('(min-width: 1001px)', () => {
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    ScrollTrigger.create({
      trigger: '.outdoors', start: 'top top', end: 'bottom bottom', invalidateOnRefresh: true,
      onUpdate: (self) => {
        const x = -dist() * self.progress;
        gsap.set(track, { x });
        sky.style.setProperty('--road', `${x * 1.6}px`);
        bar.style.transform = `scaleX(${self.progress})`;
        boards.forEach((b) => { const d = offset(b); gsap.set(b, { rotationY: Math.max(-28, Math.min(28, d * -34)), z: -Math.abs(d) * 160 }); });
        glare();
      },
    });
    return () => gsap.set([track, ...boards], { clearProps: 'transform' });
  });
  mm.add('(max-width: 1000px)', () => { track.addEventListener('scroll', glare, { passive: true }); glare(); return () => track.removeEventListener('scroll', glare); });
  if (!reduced) gsap.from('.outdoors__head > *', { y: 40, opacity: 0, stagger: .08, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.outdoors', start: 'top 70%' } });
})();

/* ---------------- revelações e tilt ---------------- */
if (!reduced) {
  ['.future__head', '.segs__head', '.integral__head', '.wins__head', '.news__head'].forEach((s) => gsap.from(`${s} > *`, { y: 40, opacity: 0, stagger: .08, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: s, start: 'top 85%' } }));
  gsap.from('.win', { y: 60, opacity: 0, rotateX: -20, stagger: .08, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.wins__grid', start: 'top 85%' } });
  gsap.from('.page', { y: 80, opacity: 0, stagger: .12, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.news__pages', start: 'top 85%' } });
  gsap.from('.cta__inner > *', { y: 40, opacity: 0, stagger: .07, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.cta', start: 'top 75%' } });
}
if (finePointer) $$('[data-tilt]').forEach((el) => {
  gsap.set(el, { transformPerspective: 900 });
  const rx = gsap.quickTo(el, 'rotationX', { duration: .7, ease: 'power3.out' }), ry = gsap.quickTo(el, 'rotationY', { duration: .7, ease: 'power3.out' });
  el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - .5) * 14); rx(-((e.clientY - r.top) / r.height - .5) * 14); });
  el.addEventListener('pointerleave', () => { rx(0); ry(0); });
});

/* ---------------- telefone e lightbox ---------------- */
const toast = $('#toast'); let tt;
$('#copy-phone').addEventListener('click', async (e) => {
  const v = e.currentTarget.dataset.copy;
  try { await navigator.clipboard.writeText(v); toast.textContent = `${v} copiado`; } catch { toast.textContent = v; }
  toast.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('is-on'), 1800);
});
(() => {
  const lb = $('#lightbox'), img = $('img', lb);
  const open = (f) => { const im = $('img', f); img.src = im.currentSrc || im.src; img.alt = im.alt; lb.classList.add('is-open'); lb.setAttribute('aria-hidden', 'false'); lenis?.stop(); };
  const close = () => { lb.classList.remove('is-open'); lb.setAttribute('aria-hidden', 'true'); lenis?.start(); };
  $$('[data-lightbox]').forEach((f) => { f.addEventListener('click', () => open(f)); f.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(f); }); });
  lb.addEventListener('click', (e) => { if (e.target !== img) close(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
})();

addEventListener('load', () => ScrollTrigger.refresh());
