# Codex Crepuscular — Especificação de assets

| Classe | Matriz | Distribuição | Proporção |
|---|---|---|---|
| Emblema | PNG RGBA, preferencialmente ≥1024 px | WebP 512×512 + 128×128 | 1:1 |
| Carta | PNG, preferencialmente ≥1024×1536 | WebP 800×1200 | 2:3 |
| Ícone pictórico | PNG, preferencialmente ≥1024 px | WebP 256×256 | 1:1 |
| Glifo | SVG vetorial | SVG viewBox 0 0 64 64 | 1:1 |
| Navegação | SVG | SVG viewBox 0 0 24 24 | 1:1 |
| Moldura de carta | SVG | SVG viewBox 0 0 800 1200 | 2:3 |
| Moldura de ícone | SVG | SVG viewBox 0 0 256 256 | 1:1 |
| Verso de carta | PNG | WebP 800×1200 | 2:3 |
| Textura repetível | PNG | WebP 512×512 | 1:1 |

## Exportação
- Preservar originais em artwork/masters, fora do build. Distribuir somente arquivos aprovados em public/assets.
- Raster em sRGB; preservar transparência quando aplicável; não esticar a arte; ajustar por recorte deliberado ou margens. Não ampliar artificialmente matrizes menores sem registrar.
- WebP: ponto de partida qualidade 85–90, ajustar após comparação visual; usar lossless quando necessário. Alvos indicativos: ícone 50 KiB, miniatura 25 KiB, emblema 150 KiB, carta 350 KiB. Exceções justificadas pela qualidade.
- SVG real, sem raster incorporado, scripts, links externos ou fontes dependentes de rede. Usar currentColor quando o componente for inline ou máscara CSS; SVG externo via img não herda a cor do texto automaticamente.
- Sem texto embutido nas artes. Usar kebab-case em inglês, sem acentos, com identificadores alinhados à branch técnica antes de integração.
- Separar molduras, marcas de estado e pintura. Não gerar variantes raster para hover/seleção/bloqueio quando CSS e glifos bastarem.

## Aceitação
Conferir motivo, paleta, recorte, alpha, contraste, peso, nome e dimensões. Avaliar em fundos claros/escuros e no Foundry a 24, 32, 48 e 64 px. Testar cartas em escala de ficha e assistente. Registrar origem do arquivo, revisão, status e caminho no catálogo. Não marcar exportado ou homologado sem arquivo e teste correspondentes.

## Caminhos
- artwork/masters/categories/<id>.png
- public/assets/items/categories/<id>.webp e <id>-thumb.webp
- public/assets/icons/categories/category-<id>.svg
- public/assets/cards/origins/origin-<id>-card.webp
- public/assets/cards/heritages/heritage-<id>-card.webp
- public/assets/items/origins/origin-<id>-icon.webp
- public/assets/items/heritages/heritage-<id>-icon.webp
- public/assets/items/abilities/ability-<id>.webp
- public/assets/items/gifts/gift-<id>.webp
- public/assets/ui/frames/, ornaments/, textures/

Caminhos de execução no Foundry: prefixo systems/vileborn/ seguido de assets/..., sem public/. Verificar a existência dos arquivos no dist após o build. Atribuir imagem padrão sem substituir imagens personalizadas de Items existentes. Não modificar código nesta fase.
