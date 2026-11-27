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


## 4. PDFs enviados pelo cliente (Ana Raquel)
- PGR, página de assinaturas: a sobreposição entre responsável técnico e responsável legal já foi corrigida depois que esse PDF foi gerado (19/11). Vou gerar de novo o PGR dessa empresa e conferir a página visualmente; se algo ainda sobrepor (ART, registros longos), ajusto.
- PGR Psicossocial HSE-IT, página 6: os nomes das dimensões nos gráficos saem cortados ("Apoio da Che.", "Relacionamen."). Passam a aparecer completos, quebrando em duas linhas quando precisar.
- Revisão geral dos dois PDFs (margens, quebras de página, tabelas cortadas) e correção do que for encontrado.

## 5. Avaliação psicossocial aproveita os setores já cadastrados
- Ao criar HSE-IT, COPSOQ ou Burnout, botão "Importar setores da empresa" que traz os setores e quantidades de trabalhadores já cadastrados (GHEs do PGR da empresa).
- Os setores importados aparecem numa lista para conferir, editar ou remover antes de salvar o questionário.

## 6. COPSOQ II (pendência do cliente ACEAM)
- Ocultar o nome das dimensões para quem responde; a estrutura e o cálculo continuam iguais.
- Questão 36: "De modo geral, como você avalia sua saúde?" com a escala Excelente / Muito boa / Boa / Razoável / Deficitária.

## 7. Nova nomenclatura da CIPA (NR-5)
- Trocar para "Comissão Interna de Prevenção de Acidentes e de Assédio (CIPA)" em telas, campos e PDFs, mencionando a prevenção e combate ao assédio.

## Detalhes técnicos
- `src/components/ltcat/LTCATReportPDF.ts`: unir seções 3 e 4 em um laço por GHE; helper `gheBox()` desenhado com `rect` preenchido; usar `formatPdfSector` existente.
- Migração: inserir em `occupational_agents` o registro `FIS_AUSENCIA_ANEXO_IV` (category PHYSICAL), espelhando os campos dos registros QUIM/BIO existentes.
- `src/components/ltcat/LtcatExposuresPanel.tsx`: `saveNoExposure` insere 3 linhas; `absenceTextFor` cobre PHYSICAL; rótulos atualizados.
- `src/components/pgr/RiskInventory.tsx`: estado `gheFilter`, `visibleRisks` memoizado usado na tabela e na matriz.
- Verificação: gerar um LTCAT de teste e conferir visualmente as páginas; abrir o Inventário e trocar o filtro.
- Gráficos HSE-IT: remover o corte dos rótulos em `src/components/hseit/HSEITPGRReportPDF.tsx` (e relatórios irmãos), usando `splitTextToSize`.
- Importação de setores: nos formulários de `HSEITManagement`, `COPSOQManagement` e `BurnoutManagement`, ler `pgr_ghe` (nome/setor/worker_count) do PGR mais recente da empresa e preencher a lista de departamentos editável.
- COPSOQ: ajustar o questionário do respondente (cabeçalhos de dimensão) e texto/escala da questão 36 sem mudar o mapeamento de pontuação.
- CIPA: `PGRReportPDF.ts` e demais ocorrências encontradas por busca.
