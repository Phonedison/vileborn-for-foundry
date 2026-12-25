# Release 1.0.0 — encerramento do núcleo

A versão consolida a arquitetura funcional homologada na v0.12.0. Não altera código de execução, modelos de dados, regras, templates ou contrato público v1. O sistema continua autossuficiente sem compêndios editoriais, campanha ou módulo visual. O manifesto mantém compatibilidade declarada com Foundry v14, verificada em 14.371 conforme a base do projeto.

## Build oficial e pacote

Use Node 24.14.1 (ou versão 24.x compatível), o lockfile e o ambiente de desenvolvimento:

```powershell
npm ci
npm audit
npm run build
npm run release:check
```

Esperado: 181 testes, 327 traduções por idioma, manifesto e package em 1.0.0. Revise a auditoria de dependências; não aplique correções forçadas sem avaliar impacto. O verificador compara arquivos públicos e manifesto com `dist`, exige os dois bundles e rejeita arquivos extras. Não comprova que os bundles foram compilados a partir da fonte; o build anterior é obrigatório para a publicação oficial.

```powershell
Compress-Archive -Path .\dist\* -DestinationPath .\vileborn-v1.0.0.zip -Force
Get-FileHash .\vileborn-v1.0.0.zip -Algorithm SHA256
```

O ZIP deve conter o manifesto na raiz, sem uma pasta `dist` externa. O pacote de instalação não inclui código-fonte, dependências, testes ou arquivos editoriais. Em uma instalação local, extraia para `Data/systems/vileborn/` e reinicie o Foundry. Não apague mundos.

## Publicação GitHub

O workflow `.github/workflows/release.yml` compila com a versão de Node de `.nvmrc`, valida e disponibiliza um artefato em execuções manuais ou tags `v*`. Não publica releases automaticamente e possui acesso somente de leitura. A publicação exige repositório e autorização do mantenedor. Após homologar o ZIP em um mundo novo e outro existente, regenere `docs/filetree.md` via FileTree Pro, faça commit e crie a tag `v1.0.0`. Baixe o artefato do Actions, publique manualmente o ZIP e o manifesto da versão na release se tiver direito de distribuição.

O manifesto de origem não inventa URLs de repositório, download ou atualização. Para instalação remota, configure `url`, `manifest` e `download` com URLs reais do seu repositório/release, antes de reconstruir e validar o pacote. O manifesto remoto precisa apontar para o ZIP correto. Não use dados privados nem publique conteúdo editorial ou artes sem licença. Nenhuma licença de redistribuição é presumida.

## Homologação e limites

- Confirmar build no ambiente alvo, revisar `npm audit` e instalar o ZIP final em Foundry 14.371.
- Testar mundo novo sem módulos e mundo existente; conferir Maculados, desafios, rolagens, Vínculos, progressão, privacidade e persistência.
- Conferir API `game.system.api` (v1) e compatibilidade opcional com o Livro Básico.
- A documentação histórica de auditoria está em `qa-v0.12.0.md`; a declaração do usuário de aprovação dos testes da v0.12.0 é a base para esta consolidação, não uma nova certificação.
- A entrega local preparada a partir do RAR reaproveita os bundles compilados da v0.12.0 sem alteração, pois não houve mudança de código de execução. É um pacote para teste de instalação, não evidência de novo build com Node 24. A compilação completa, teste real do ZIP e auditoria de dependências devem ser feitos antes da publicação oficial.

## Roadmap encerrado

O escopo funcional do núcleo termina na v1.0.0, condicionado à homologação do pacote. Manutenção futura inclui correções, segurança, compatibilidade e evolução da API quando necessária. `vileborn-core`, `vileborn-theme` e `vileborn-apocrypha` têm ciclos independentes; não são requisitos da release. O tema utiliza classes CSS do núcleo e não altera regras. Consulte `modularization.md` para a API e `visual-boundary.md` para a fronteira visual.
