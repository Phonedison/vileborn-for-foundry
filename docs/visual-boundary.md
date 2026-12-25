# Limite visual — sistema v0.11.1

## Núcleo

- Templates Handlebars de fichas, chat e diálogos permanecem exatamente como na v0.11.0. A organização, classes, ações, atributos de dados e acessibilidade não são movidos para um módulo.
- `src/styles/vileborn.scss` mantém grids, flex, dimensões, espaçamento, responsividade, foco e indicadores funcionais. Não contém fontes, texturas ou ilustrações do Codex Crepuscular.
- A validação de tipos de Item usa `isVilebornItemType`, independentemente de imagens. Novos Items sem imagem explícita usam o padrão nativo do Foundry. Imagens personalizadas continuam aceitas.
- Os 12 caminhos históricos de categorias permanecem como pictogramas neutros, não como arte temática. Isso evita imagens quebradas em Items existentes, tokens que referenciem esses arquivos e catálogos antigos. O patch não altera nenhum documento persistido. A aparência de referências aos antigos emblemas passa a ser neutra.

## Pacote visual opcional

Os 8 WebPs e 4 SVGs originais e os 7 documentos de design foram extraídos para `vileborn-theme` (base de assets v0.1.0). `reference-layout/` é uma fotografia de referência dos templates e SCSS da v0.11.0, não código executado pelo módulo. O tema futuro deve estilizar as classes do núcleo e preservar seus contratos. O pacote inicial não substitui fichas, não injeta CSS e não modifica dados; não é um tema visual completo.

Caminhos de arte no módulo: `modules/vileborn-theme/assets/...`. Os caminhos `systems/vileborn/assets/...` devem continuar resolvendo mesmo com o tema desativado. Não substituir em massa os campos `img`; imagens vinculadas a um módulo podem deixar de existir se ele for desinstalado. O módulo Livro Básico atual pode continuar usando os caminhos neutros antigos sem atualização obrigatória.

Pontos de extensão CSS: classes `vileborn-*` nos templates e `--vileborn-state-alert`, `--vileborn-track-fill`, `--vileborn-track-text`. Mantenha o contraste dos pares de cores. As classes de estado continuam sendo definidas pelo sistema, não pelo tema.

## Atualização e homologação

1. Faça backup do mundo e guarde o arquivo visual separado antes de aplicar o patch.
2. Execute `npm run build`, reinicie o Foundry e abra um mundo sem módulos.
3. Crie Items dos quatro tipos, confirme imagem padrão nativa e escolha uma imagem personalizada. Confira antigos Items com caminhos de categoria, inclusive no Livro Básico.
4. Confira a ficha do Maculado e do Desafio, a ficha de Item, o assistente de criação, diálogos e cards de chat, em tema claro e escuro. Verifique controles e estados marcados.
5. Confira que nenhum dado ou imagem personalizada foi regravado, e que o módulo visual é opcional. O catálogo antigo continua utilizável.
6. Regenere `docs/filetree.md` via FileTree Pro. Não editar manualmente.

Os originais PNG masters não estavam presentes no RAR recebido; se mantidos localmente em `artwork/`, transfira-os manualmente ao repositório visual antes de remover a pasta do sistema.
