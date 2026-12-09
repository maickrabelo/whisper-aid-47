# Corrigir pendência "declare explicitamente os agentes" no S-2240

## Problema
Na tela Exportar → S-2240, só aparecem para escolha os riscos físicos, químicos ou biológicos do inventário. O GHE "Atendimento — Açougueiro" da Niedja não tem nenhum risco desse tipo (só ergonômico, de acidente ou nenhum), então não aparece nenhum campo para ela marcar "09.01.001 — Ausência de agente nocivo". A pendência fica impossível de resolver por essa tela.

## O que muda
- Na tela S-2240, cada GHE sem risco físico, químico ou biológico ganha um quadro próprio: "Sem agentes nocivos da Tabela 24" com a opção "09.01.001 — Ausência de agente nocivo" e um aviso para incluir o risco no inventário caso exista exposição.
- Ao marcar essa opção, a pendência some e o arquivo do GHE sai com a declaração de ausência.
- Se não marcar, a mensagem passa a explicar o caminho: marcar a ausência ali ou cadastrar o risco no inventário do PGR.

## Detalhes técnicos
- `src/lib/esocial/s2240.ts`: novo mapa `gheAbsence: Record<gheId, boolean>`; na validação, GHE sem `relevant` passa se `gheAbsence[g.id]`; no `buildS2240Files`, gerar `agNoc` com `codAgNoc=09.01.001` para esses GHEs.
- `src/components/pgr/S2240ExportPanel.tsx`: estado `gheAbsence` e quadro com checkbox para cada GHE sem riscos relevantes.
- Atualizar `docs/esocial/tests/s2240.test.ts` (GHE sem riscos: falha sem marcação, passa e gera 09.01.001 com marcação) e conferir o XML contra o XSD.
- Publicar depois para a Niedja testar.
