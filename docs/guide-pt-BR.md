# Vileborn 1.0.0 — guia rápido

Sistema não oficial para Foundry VTT v14 (alvo: 14.371). Não contém o livro, campanha ou tema avançado. Nenhum módulo é obrigatório.

## Instalação

1. Feche o Foundry e faça backup do Data, especialmente mundos existentes.
2. Extraia o ZIP de distribuição em `Data/systems/vileborn/`, de modo que `system.json`, `vileborn.mjs` e `vileborn.css` estejam diretamente nessa pasta. Não sobreponha arquivos de um build antigo; preserve o backup. Em uma instalação por junction, atualize o diretório de destino em vez de apagar a junction.
3. Abra o Foundry, crie um mundo usando Vileborn ou abra o mundo de teste existente. A interface usa o idioma selecionado no Foundry (EN/PT-BR).

## Preparação sem módulos

- Como GM, crie Items de Origem, Herança Sombria, Habilidade e Dom. Use slugs estáveis e referências recíprocas entre antecedentes e poderes. Cada antecedente inicial deve oferecer dois aprimoramentos distintos; configure o impulso da Herança.
- Configure o acesso das definições. Para compartilhar um Item de mundo sem conceder propriedade, dê Observador e ative `flags.vileborn.shareDefinition` (veja `modularization.md`). Compêndios autorizados também são fontes válidas.
- Crie um Actor Maculado novo e conceda propriedade ao jogador. Abra o assistente de criação e escolha os antecedentes, poderes e traços; revise antes de confirmar. Alternativamente, use os controles de cópia e aplicação da ficha. Não reaplique benefícios em personagens já estabelecidos.

## Durante a sessão

Escolha uma abordagem e um teste, reação ou teste sombrio. O GM define dificuldade e consequências; confirme traços e modificadores. O cartão registra os dados naturais e os resultados efetivos. O GM pode apoiar uma rolagem com o Vínculo de outro Maculado, respeitando as condições e a marcação. Use as seções da ficha para Dons, Herança, impulso, condições, feridas, motivações e recursos. O GM administra atos, sessões, aprimoramentos e Devaneio.

Para desafios, crie um Actor Desafio privado, defina a meta, modificadores, gatilhos e eventual tabela do d12. Role contra o desafio e registre o resultado no cartão do chat. Se um Vínculo alterar o resultado, registre novamente para atualizar a contribuição. Resolva consequências e gatilhos narrativos manualmente.

## Módulos e limites

O Livro Básico, Codex Crepuscular e Apocrypha são projetos opcionais. Desativar um módulo não apaga Items incorporados. Não distribua conteúdo dos livros sem autorização. O núcleo não automatiza todas as exceções narrativas. Rolagens cegas usam a visibilidade nativa; dados avaliados no cliente não são sigilosos contra ferramentas de desenvolvedor. Use um GM responsável pelas operações simultâneas. Consulte `../README.md`, `modularization.md` e `qa-v0.12.0.md` para detalhes.
