# Denizard Rivail — Matrículas 2027

Página interativa da campanha "Formar pessoas. Transformar futuros." (conceito do origami), que serve de apresentação e de landing de matrícula.
Mesma base técnica das outras apresentações: HTML + CSS + módulos ES, com as libs de `../assets/vendor` (Three.js, GSAP + ScrollTrigger, Lenis).

- `index.html`: abertura (folha → avião de papel em 3D, conduzido pelo scroll), o conceito (a folha dobra até virar tsuru), hoje × amanhã, segmentos, Integral IDR 2027, conquistas, IDR News, outdoors e central de matrículas.
- `assets/js/paperplane.js`: a folha que se dobra em avião e voa deixando um rastro dourado.
- `assets/js/main.js`: rolagem, revelações, dobra em SVG, comparador, abas e planos do Integral.
- `assets/img/`: recortes da arte da campanha e páginas do IDR News (Drive da BRITTO).

Publicação no claude.ai: `python3 tools/build-denizard.py <saida.html>` e publicar com `root=denizard`.
