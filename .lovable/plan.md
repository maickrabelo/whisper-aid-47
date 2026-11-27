# Melhorias LTCAT e Inventário do PGR

## 1. LTCAT – PDF organizado por quadros de GHE
Hoje o PDF lista todos os GHEs na seção 3 e, separado, todas as exposições na seção 4. Passa a ser assim:

```text
3. GHEs, Exposições Ocupacionais e Conclusões
  ┌ Quadro GHE: Administrativo ───────────────┐
  │ Setor | Trabalhadores                      │
  │ Cargos / CBO / Atividades                  │
  └────────────────────────────────────────────┘
    Exposições deste GHE (Físico, Químico, Biológico)
    → agente, exposição, medidas, avaliações, conclusão
  ┌ Quadro GHE: Manutenção ... ┐
4. Encerramento
```
- Cabeçalho do GHE em quadro destacado, igual ao padrão visual do PGR (faixa colorida com nome, setor centralizado, trabalhadores).
- As exposições e conclusões aparecem logo abaixo do GHE correspondente.
- GHE sem nenhuma exposição mostra "Nenhuma exposição cadastrada para este GHE".
- Seções renumeradas (Encerramento passa a ser 4). Conteúdo não é removido.

## 2. LTCAT – Incluir Físico no botão "Sem exposição"
- O botão vira "Sem exposição (Físico, Químico e Biológico)" e cria os 3 registros de ausência para o GHE escolhido.
- Adicionar ao catálogo de agentes o item "Ausência de agentes físicos do Anexo IV" (categoria Físico), com o mesmo texto de ausência usado hoje.
- Também passa a ser possível marcar "Não" manualmente em exposição Física com o texto de ausência preenchido.

## 3. PGR – Filtro por GHE no Inventário de Riscos
- Seletor acima da tabela: "Todos os GHEs" ou um GHE específico (nome + setor).
- Ao escolher, a tabela e a contagem da matriz mostram só os riscos daquele GHE.
- Tabela ordenada por GHE, depois categoria, para facilitar a conferência.
- Só afeta a tela; o PDF do PGR não muda.

## Detalhes técnicos
- `src/components/ltcat/LTCATReportPDF.ts`: unir seções 3 e 4 em um laço por GHE; helper `gheBox()` desenhado com `rect` preenchido; usar `formatPdfSector` existente.
- Migração: inserir em `occupational_agents` o registro `FIS_AUSENCIA_ANEXO_IV` (category PHYSICAL), espelhando os campos dos registros QUIM/BIO existentes.
- `src/components/ltcat/LtcatExposuresPanel.tsx`: `saveNoExposure` insere 3 linhas; `absenceTextFor` cobre PHYSICAL; rótulos atualizados.
- `src/components/pgr/RiskInventory.tsx`: estado `gheFilter`, `visibleRisks` memoizado usado na tabela e na matriz.
- Verificação: gerar um LTCAT de teste e conferir visualmente as páginas; abrir o Inventário e trocar o filtro.
