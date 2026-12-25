# Vileborn 0.11.0 — arquitetura modular

## Limites de responsabilidade

- `vileborn` (sistema): modelos Actor/Item, regras, rolagens, criação, progressão, desafios, permissões, ferramentas do GM, traduções e interface funcional. Não requer módulos, não carrega catálogos nem realiza instalações de conteúdo ao iniciar.
- `vileborn-core` (módulo opcional): conteúdo do Livro Básico, instalador e seus testes. O catálogo privado não deve entrar no Data servido do Foundry. A v0.1.0 mantém os seis compêndios de mundo anteriores, não cria bancos de dados de módulo empacotados.
- `vileborn-theme` (módulo futuro): identidade visual Codex Crepuscular, CSS/arte decorativa e variantes de interface. Sem alterações das regras ou dos documentos.
- `vileborn-apocrypha` (módulo futuro): campanha, cenas, mapas, encontros, criaturas e diários; dependerá do sistema, não do tema. A meta é que também possa ser utilizado sem o Livro Básico instalado.

Desde a v0.11.1, os emblemas artísticos e `docs/design/` pertencem ao pacote visual. Os caminhos antigos em `public/assets/` servem apenas pictogramas neutros de compatibilidade, sem dependência do módulo ou migração de documentos. As artes específicas do conteúdo serão propriedade dos módulos correspondentes, não uma dependência do núcleo. Consulte `docs/visual-boundary.md`.

## Contrato público v1

Disponível após o hook nativo `ready` em `game.system.api` (objeto somente leitura). Módulos devem validar `game.system.id === "vileborn"` e `game.system.api?.apiVersion === 1` antes de chamar.

```js
const api = game.system.api;
const sources = await api.items.discover();
const id = api.items.sourceId(sources[0]); // se houver uma definição
// Selecione uma definição visível e um Actor character de sua propriedade:
await api.items.copyToCharacter(actor, source);
```

- `items.discover(): Promise<Item[]>`: somente tipos suportados, sem Items incorporados. Items de mundo acessíveis primeiro; duplicatas por tipo/slug (ou nome se não houver slug) são suprimidas. Consulta os compêndios de Item visíveis e com acesso Observador ou superior. Uma falha em um compêndio não bloqueia definições disponíveis de outras fontes.
- `items.canUse(item): boolean`: verifica se uma definição pode ser utilizada. Items do mundo requerem propriedade ou compartilhamento explícito + Observador. Compêndios requerem permissão tanto do pack quanto do documento.
- `items.sourceId(item): string`: ID de mundo para documentos do mundo; UUID completo para compêndios, evitando colisão de IDs entre packs. Identificador apenas para seleção, não para guardar o poder aprendido.
- `items.copyToCharacter(actor, item): Promise<void>`: serviço de cópia independente, com fila local, validação de propriedade, tipo e duplicatas. A cópia contém nome, tipo, imagem e dados de sistema; não leva flags, pasta, propriedade ou efeitos da origem.

O GM pode disponibilizar uma definição de mundo personalizada sem dar propriedade a jogadores: configure o acesso Observador e use `await item.setFlag("vileborn", "shareDefinition", true)` no documento autorizado. Remover esse flag ou o acesso Observador impede novas cópias. A flag antiga `catalogKey` com prefixo `core-pt-br-v1:` continua aceita para preservar o comportamento de mundos anteriores. Não há dependência de arquivos ou módulos específicos. Não compartilhe documentos com spoilers. O servidor Foundry continua responsável pelas permissões nativas; a interface não é uma barreira de segurança contra clientes modificados.

A criação de personagem usa as fontes descobertas e revalida as escolhas e o snapshot das definições selecionadas na confirmação. Os IDs gravados em `system.backgrounds` são os novos IDs dos Items incorporados, não os UUIDs dos compêndios. Desativar um módulo não retira benefícios ou Dons já copiados.

## Extensão visual

Use as classes existentes `.vileborn`, `.sheet`, `.actor.character`, `.actor.challenge`, `.item` e as classes específicas `vileborn-*` nos templates e cards. Use CSS escopado ao sistema e hooks nativos ApplicationV2. Nenhum tema deve sobrescrever permissões, funções de rolagem ou DataModels. Os seletores podem evoluir antes da v1.0.0; a API v1 de Items não oferece substituição de templates ou motor de regras.

## Atualização 0.10.0 -> 0.11.0

1. Feche o Foundry, faça backup de todos os mundos relevantes e confirme `git status`.
2. Guarde o ZIP do módulo Livro Básico antes de aplicar o patch, pois ele contém o catálogo transferido.
3. Aplique o patch, compile (`npm run build` com Node 24.x) e reinicie. A pasta dist é reconstruída pelo Vite. Em instalações sem junction, substitua o build antigo completamente para não manter o instalador obsoleto.
4. Não há migração destrutiva: Actors, Items do mundo, Items incorporados, flags, compêndios `world.vileborn-core-*`, IDs, histórico de chat e progresso permanecem. Não exclua compêndios antigos para instalar o módulo.
5. Opcionalmente instale e ative o módulo Livro Básico seguindo seu README. Ele reutiliza os nomes e identidades existentes e cria apenas documentos ausentes.

## Homologação local

- Build com as dependências exatas e revisão do console.
- Mundo novo, sem módulos: criar as quatro definições manualmente, criar Maculado pelo assistente e pela ficha, rolar testes/reação/Escuridão, usar Dons, Vínculos, progressão e desafios.
- Mundo existente 0.10.0 sem módulos: personagens e compêndios instalados preservados, sem duplicações ou novas gravações automáticas.
- Compêndio de Item acessível sem cópias de mundo: criar Maculado e copiar Dom adicional com UUIDs distintos. Testar com GM, jogador Observador e jogador sem acesso; revogar acesso antes de confirmar. Confirmar que compêndios privados não são consultados.
- Módulo opcional: ativar, instalar em mundo novo, verificar seis compêndios e 135 documentos, executar novamente (nenhuma duplicação), desativar e testar novamente os personagens. Testar arquivo local selecionado e cancelamento.
- Conferir API em `game.system.api` após ready, EN/PT-BR e persistência após reiniciar.

A suíte automatizada usa mocks para APIs de Foundry. É necessário homologar as chamadas em Foundry VTT 14.371 e executar a compilação integral com TypeScript 7 antes de marcar o release como aprovado.
