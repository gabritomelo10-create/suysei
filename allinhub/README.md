# All In Hub — apresentação interativa da marca

Site estático (HTML + CSS + módulos ES), na mesma base técnica da apresentação Suysei.
Usa as bibliotecas de `../assets/vendor` (Three.js, GSAP + ScrollTrigger, Lenis).

- `index.html` — seções: hero 3D, o que é, manifesto, pilares, problema × solução, a casa (A • I • H),
  versões, o verde, tipografia, pattern, tom de voz, ecossistema, aplicações (4 categorias com 3D) e síntese.
- `assets/js/brand-paths.js` — vetores do símbolo e da assinatura, extraídos dos PNGs oficiais (pastas LOGO/ e SÍMBOLO/).
- `assets/js/flight.js` — abertura em voo de drone: globo com a Região Norte acesa, mergulho até Manaus, descida sobre a fachada 3D e zoom na placa (bloom via postprocessing de ../assets/vendor/jsm).
- `assets/img/brand/earth-mask.png` — máscara equirretangular (R = terra, G = Brasil, B = Região Norte), gerada a partir do Natural Earth (world-atlas).
- `assets/js/stage3d.js` — peças 3D das aplicações (fachada, sinalização, pulseiras, mesa de pôquer, backdrop, celular, totem).
- `assets/js/pattern.js` — a trama inclinada interativa e o monograma.
- `assets/fonts/` — família Duplet (ITF), convertida para WOFF2 a partir dos arquivos da marca.
  A exibição na web exige licença web da Indian Type Foundry.

Publicação no claude.ai: `python3 tools/build-allinhub.py <saida.html>` e publicar com `root=allinhub`.
