# Codex Crepuscular — Roadmap visual

As tarefas ART são independentes dos commits de implementação ITEM, mas os caminhos e IDs devem ser coordenados. Não bloquear a implementação funcional por falta de ilustração individual: usar emblemas genéricos como fallback.

| Tarefa  | Entrega                        | Dependência técnica | Estado                                                                                      |
| ------- | ------------------------------ | ------------------- | ------------------------------------------------------------------------------------------- |
| ART-001 | Fundação do Codex Crepuscular  | —                   | Documentação entregue; revisão local pendente                                               |
| ART-002 | Emblemas de categoria          | ITEM-001            | Emblemas selecionados e exportados; integridade verificada; homologação no Foundry pendente |
| ART-003 | Glifos de categoria            | ITEM-001            | Planejado                                                                                   |
| ART-004 | Molduras e versos              | ART-001             | Planejado                                                                                   |
| ART-005 | 7 cartas de Origem             | ITEM-002            | Planejado                                                                                   |
| ART-006 | 7 ícones de Origem             | ITEM-002            | Planejado                                                                                   |
| ART-007 | 7 cartas de Herança            | ITEM-003            | Planejado                                                                                   |
| ART-008 | 7 ícones e 7 glifos de Herança | ITEM-003            | Planejado                                                                                   |
| ART-009 | 28 ícones de Habilidade        | ITEM-004            | Planejado                                                                                   |
| ART-010 | 63 ícones de Dom               | ITEM-005            | Planejado                                                                                   |
| ART-011 | Elementos das fichas           | ITEM-006            | Planejado                                                                                   |
| ART-012 | 6 glifos de abordagem          | ITEM-007            | Planejado                                                                                   |
| ART-013 | Estados e slots                | ITEM-008            | Planejado                                                                                   |
| ART-014 | Otimização e homologação       | ITEM-010            | Planejado                                                                                   |
| ART-015 | Pacote visual v0.4.0           | ITEM-011            | Planejado                                                                                   |

## Ordem de produção

1. Selecionar e exportar os quatro emblemas aprovados (ART-002), criar os quatro glifos (ART-003).
2. Molduras e versos reutilizáveis (ART-004).
3. Piloto Nobre, piloto Sanguíneo, uma Habilidade e um Dom. Validar no Foundry antes de ampliar a série.
4. Completar Origens e Heranças; depois Habilidades e Dons em lotes por família.
5. Integrar nas fichas, testar contraste e desempenho, fechar inventário da release.

## Dimensionamento

105 Items individuais é a estimativa de planejamento (7+7+28+63), a conferir com o conteúdo definitivo. Não é uma contagem homologada do livro. Para cada um dos quatro emblemas: 1 matriz, 1 WebP 512, 1 WebP 128 e 1 SVG (16 arquivos). Cartas e ícones são assets distintos. Não multiplicar imagens por idioma ou estado.

## Fluxo Git

Usar a frente visual já estabelecida; não presumir o nome de uma branch Git local. Commits pequenos por tarefa ART. Manter matrizes fora de public e não incluir PDFs protegidos no pacote distribuído. Revisar paths com a frente técnica antes do merge.
