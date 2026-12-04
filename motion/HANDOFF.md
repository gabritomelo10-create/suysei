# Suysei — vídeo de rebranding: estado e próximos passos

Documento de passagem para continuar o trabalho em outra sessão (Claude Desktop com Remote Control).

## Onde estamos
- Versões já feitas (todas recusadas pelo cliente): gravação do site, motion 2D (v1/v2), motion 3D (Three.js), rebranding sumi-ê com trilha sintetizada (`motion/rebrand.js`, `tools/score.py`, publicado em `video/`).
- Diagnóstico: animação programada sem direção de arte aprovada, trilha sintetizada e falta de material "filmado". Decisão: **opção 2** — continuar aqui, mas com insumos profissionais e aprovação por etapas.

## Base narrativa (fonte oficial)
Google Drive → **"Roteiro de apresentação - Suysei"** (doc). Frases-chave aprovadas:
- "Suysei. A força que cruza o universo. A perseverança que vence as correntezas."
- Lenda: milhares de carpas tentam subir a cachoeira; a que persiste vira dragão. Coragem · Perseverança · Disciplina · Prosperidade.
- "Suysei (彗星) significa cometa." Cruza o vazio, rompe fronteiras, encontra um novo lugar para brilhar.
- Família Takeno: deixou o Japão, começou nas feiras, popularizou a culinária, **chegou a Manaus**, "quase cinco décadas".
- "Quando o céu encontra o rio, nasce a alma do Suysei." · "Duas carpas. Um cometa. Um único legado."
- Carpa que sobe = coragem/superação; carpa que desce = gratidão às raízes.
- Sumi-ê: traços manuais, nanquim, alto contraste, sem excessos.
- Fechamento: "Uma história que atravessou gerações. Uma marca preparada para atravessar o tempo."

**Pendente com o cliente:** usar "30 anos" (pedido dele) ou "quase cinco décadas" (roteiro oficial)? Confirmar Manaus x São Paulo.

## Roteiro v1 (~1:30)
| Tempo | Cena | Fonte da imagem |
|---|---|---|
| 0:00–0:08 | Logo reveal | animação: carpas vetoriais oficiais (Drive: `Suysei-Artes-Vetoriais-Uniformes.zip/00-Matrizes-e-Fontes`) |
| 0:08–0:24 | A lenda | Veo: carpa no rio, cachoeira, salto + tinta sumi-ê |
| 0:24–0:36 | O cometa | Veo: cometa sobre o mar + 彗星 pintado |
| 0:36–0:52 | A família | Higgsfield: fotos históricas animadas (`assets/img/story/h-*.webp`) |
| 0:52–1:04 | O símbolo | animação: carpa + cometa → símbolo (MorphSVG/DrawSVG) |
| 1:04–1:22 | Sistema | cortes no ritmo: sumi-ê, tipografia, paleta, pattern, mockups animados no Higgsfield |
| 1:22–1:30 | Fechamento | assinatura + "Um projeto BRITTO* GROUP" |

## Insumos a gerar pelo navegador do cliente (Remote Control)
- **ElevenLabs:** narração pt-BR (Multilingual v2, voz masculina madura e calma; Stability ~45, Similarity 80, Style 15–20), um arquivo por bloco; SFX (ink drop, brush, whoosh, water, waterfall, taiko hit, riser).
- **Envato Elements:** trilha "cinematic japanese / taiko epic / koto shakuhachi", 90–110 BPM, 1:30–2:00, com stems se houver.
- **Google Flow (Veo), 16:9, 8 s:**
  1. Macro cinematic shot of a single red-orange koi swimming against the current in a dark river at night, moonlight rays through the water, floating particles, shallow depth of field, slow motion, 35mm film grain
  2. Low-angle shot of a powerful waterfall at night in a Japanese mountain forest, mist and spray backlit by a red moon, slow motion, cinematic, anamorphic
  3. A koi fish leaping out of the waterfall towards the red moon, water droplets frozen in the air, slow motion 240fps, dramatic backlight, dark background
  4. A comet crossing a starry night sky over a dark ocean, long luminous tail reflected on the water, cinematic wide shot, slow camera tilt
  5. Black sumi ink dropping into clear water in slow motion, swirling clouds of ink, macro, black background, high contrast
- **Higgsfield (image-to-video):** 5 fotos históricas + 6 mockups (fachada, noren, pratos, sacola-preta, dolma-black, cardapio-display), movimento sutil de câmera.

## Processo combinado
1. Roteiro/storyboard aprovado → 2. styleframes das cenas animadas → 3. animatic 540p com trilha → 4. render final em paralelo + checagem de batida (librosa).

## Ferramentas testadas nesta sessão (instalar de novo em máquina nova)
- `pip install bpy==5.3.0 pedalboard librosa soundfile mido` (Blender 5.3 como módulo: Cycles + denoiser, ~30 s/quadro 1080p em CPU; EEVEE sem GPU é lento).
- apt: `fluidsynth fluid-soundfont-gm inkscape sox` (instrumentos sampleados GM).
- GSAP 3.15 (SplitText, DrawSVG, MorphSVG, CustomEase gratuitos) via npm.
- Render de quadros: `tools/render-motion.js` (Playwright + ffmpeg); trilha sintetizada antiga: `tools/score.py`.
