import jsPDF from 'jspdf';
import { renderReportLogos, renderCoverBackground } from '@/lib/pdfLogos';
import fundoPsico from '@/assets/fundo-psico-v2.jpg.asset.json';
import { installPdfTextSafety } from '@/lib/pdfTextSafety';
import { formatPdfAddress, formatPdfSector } from '@/lib/pdfDisplayFormat';
import {
  RISK_LEVEL_LABELS,
} from '@/data/copsoqQuestions';
import { getCOPSOQVersionData } from '@/lib/copsoqVersion';
import { drawPdfSignatureText, layoutPdfSignature } from '@/lib/pdfSignatureLayout';

interface Answer { questionNumber: number; value: number; }
interface Response {
  id: string;
  department: string | null;
  departments: string[];
  completedAt: string | null;
  answers: Answer[];
}

export interface COPSOQReportInput {
  assessment: { id: string; title: string; description: string | null; createdAt: string; };
  companyName: string;
  responses: Response[];
  selectedDepartment: string;
  departments: string[];
  sstLogoUrl?: string | null;
  sstName?: string | null;
  companyLogoUrl?: string | null;
  executiveSummary?: string;
  actionItems?: { id?: string; category?: string; priority?: string; description?: string; recommendation?: string }[];
  scheduleItems?: { id?: string; action?: string; deadline?: string; responsible?: string; status?: string }[];
  recommendedPeriodicity?: string;
  companyInfo?: { cnpj?: string; address?: string; cnae?: string; riskGrade?: string };
  responsibleInfo?: { name?: string; cpf?: string; registration?: string };
  orgResponsible?: { name?: string; cpf?: string; role?: string };
  /** Versão do questionário da avaliação ('short' | 'medium'). Padrão: 'short'. */
  version?: string | null;
}

const COLORS = {
  primary: [30, 58, 138] as [number, number, number],
  accent: [59, 130, 246] as [number, number, number],
  text: [30, 41, 59] as [number, number, number],
  muted: [100, 116, 139] as [number, number, number],
  bg: [241, 245, 249] as [number, number, number],
  favorable: [34, 197, 94] as [number, number, number],
  intermediate: [234, 179, 8] as [number, number, number],
  risk: [239, 68, 68] as [number, number, number],
  neutral: [148, 163, 184] as [number, number, number],
};

type CopsoqRiskLevel = 'favorable' | 'intermediate' | 'risk';
type CellRisk = CopsoqRiskLevel | 'na';

const riskColor = (level: CellRisk) =>
  level === 'favorable' ? COLORS.favorable
  : level === 'intermediate' ? COLORS.intermediate
  : level === 'risk' ? COLORS.risk
  : COLORS.neutral;

// Recomendações por dimensão (23) — 3 níveis de intervenção
export const COPSOQ_RECOMMENDATIONS: Record<string, Record<CopsoqRiskLevel, string>> = {
  quantitativeDemands: {
    risk: 'Redistribuir carga, revisar prazos, dimensionar equipe adequadamente e monitorar horas extras.',
    intermediate: 'Monitorar volume de trabalho e ajustar cronogramas quando necessário.',
    favorable: 'Manter equilíbrio atual de demandas quantitativas.',
  },
  workPace: {
    risk: 'Reduzir picos de trabalho, planejar folgas entre ciclos intensos e revisar metas de produção.',
    intermediate: 'Acompanhar picos de ritmo e implementar pausas programadas.',
    favorable: 'Manter ritmo de trabalho sustentável.',
  },
  cognitiveDemands: {
    risk: 'Oferecer capacitação, simplificar processos decisórios e apoiar tarefas complexas.',
    intermediate: 'Revisar processos que exigem alta concentração e oferecer suporte técnico.',
    favorable: 'Manter estímulo cognitivo saudável.',
  },
  emotionalDemands: {
    risk: 'Implementar apoio psicológico, rotação em atividades emocionalmente intensas e supervisão clínica.',
    intermediate: 'Oferecer canais de apoio emocional e treinamento em manejo emocional.',
    favorable: 'Manter cuidados atuais com carga emocional.',
  },
  influence: {
    risk: 'Ampliar autonomia decisória, envolver equipe em decisões e delegar responsabilidades.',
    intermediate: 'Avaliar oportunidades de maior participação em decisões operacionais.',
    favorable: 'Manter práticas de autonomia e influência.',
  },
  developmentPossibilities: {
    risk: 'Criar plano de carreira, oferecer treinamentos e aproveitar as competências dos colaboradores.',
    intermediate: 'Ampliar oportunidades de aprendizado e uso de habilidades.',
    favorable: 'Manter cultura de desenvolvimento profissional.',
  },
  meaningOfWork: {
    risk: 'Comunicar propósito da organização, alinhar valores e demonstrar impacto do trabalho.',
    intermediate: 'Reforçar comunicação sobre a importância das atividades realizadas.',
    favorable: 'Manter cultura de significado no trabalho.',
  },
  commitment: {
    risk: 'Fortalecer identidade organizacional, ouvir colaboradores e agir em problemas do local de trabalho.',
    intermediate: 'Estimular pertencimento e participação em iniciativas internas.',
    favorable: 'Manter engajamento atual.',
  },
  predictability: {
    risk: 'Comunicar mudanças com antecedência, criar canais formais de informação e planejamento transparente.',
    intermediate: 'Melhorar comunicação sobre decisões e mudanças futuras.',
    favorable: 'Manter transparência atual.',
  },
  roleClarity: {
    risk: 'Revisar descrições de cargo, esclarecer responsabilidades e definir objetivos por colaborador.',
    intermediate: 'Reforçar clareza de papéis em reuniões periódicas.',
    favorable: 'Manter clareza atual de papéis.',
  },
  roleConflicts: {
    risk: 'Alinhar prioridades entre gestores, eliminar exigências contraditórias e padronizar processos.',
    intermediate: 'Monitorar conflitos de demandas e alinhar expectativas.',
    favorable: 'Manter alinhamento atual.',
  },
  leadershipQuality: {
    risk: 'Treinar lideranças, implementar feedback estruturado e avaliações 360°.',
    intermediate: 'Desenvolver competências de liderança em nível intermediário.',
    favorable: 'Manter práticas de liderança.',
  },
  socialSupport: {
    risk: 'Instituir reuniões 1:1 regulares, capacitar chefias em escuta ativa e apoio à equipe.',
    intermediate: 'Fortalecer disponibilidade e comunicação gestor-equipe.',
    favorable: 'Manter apoio da liderança.',
  },
  socialCommunity: {
    risk: 'Promover integração da equipe, atividades colaborativas e mediar conflitos entre pares.',
    intermediate: 'Incentivar cooperação e ambiente colaborativo.',
    favorable: 'Manter cultura de cooperação.',
  },
  jobInsecurity: {
    risk: 'Comunicar estabilidade, planos de contingência e transparência sobre o futuro da organização.',
    intermediate: 'Reforçar comunicação sobre estabilidade e perspectivas.',
    favorable: 'Manter percepção de segurança.',
  },
  jobSatisfaction: {
    risk: 'Investigar causas de insatisfação, revisar remuneração, benefícios e condições gerais.',
    intermediate: 'Levantar aspectos de melhoria na experiência do trabalho.',
    favorable: 'Manter fatores que geram satisfação.',
  },
  workFamilyConflict: {
    risk: 'Revisar jornada, implementar flexibilidade, políticas de desconexão e apoio à família.',
    intermediate: 'Monitorar equilíbrio trabalho-vida e ajustar demandas fora do horário.',
    favorable: 'Manter equilíbrio atual.',
  },
  burnout: {
    risk: 'Ação imediata: apoio psicológico, redução de carga, licenças e monitoramento clínico.',
    intermediate: 'Programa de bem-estar, pausas estruturadas e sinais de alerta acompanhados.',
    favorable: 'Manter cuidados preventivos de saúde mental.',
  },
  stress: {
    risk: 'Intervenção clínica e organizacional: reduzir gatilhos, treinar manejo de estresse, apoio profissional.',
    intermediate: 'Oferecer recursos de manejo de estresse e monitorar sintomas.',
    favorable: 'Manter fatores de proteção ao estresse.',
  },
  selfRatedHealth: {
    risk: 'Programas de saúde ocupacional, exames periódicos e acompanhamento clínico intensivo.',
    intermediate: 'Reforçar campanhas de saúde e prevenção.',
    favorable: 'Manter iniciativas de saúde no trabalho.',
  },
  trust: {
    risk: 'Reconstruir confiança com comunicação transparente, coerência entre discurso e prática, escuta ativa.',
    intermediate: 'Aumentar transparência e consistência das decisões da gestão.',
    favorable: 'Manter cultura de confiança.',
  },
  justice: {
    risk: 'Revisar processos de distribuição de tarefas e resolução de conflitos com critérios claros.',
    intermediate: 'Reforçar critérios objetivos e transparência em decisões.',
    favorable: 'Manter cultura de justiça organizacional.',
  },
  offensiveBehaviors: {
    risk: 'Ação urgente: canal de denúncia ativo, política antiassédio, investigação e responsabilização.',
    intermediate: 'Reforçar política antiassédio, capacitação e canais de denúncia.',
    favorable: 'Manter ambiente respeitoso.',
  },
  // Dimensões exclusivas da versão média (Silva et al., 2011)
  rewards: {
    risk: 'Implantar programa de reconhecimento (formal e informal), revisar critérios de recompensa e dar visibilidade às contribuições dos colaboradores.',
    intermediate: 'Reforçar práticas de reconhecimento e feedback positivo periódico.',
    favorable: 'Manter práticas de reconhecimento e recompensa.',
  },
  socialSupportColleagues: {
    risk: 'Estimular cooperação entre pares, trabalho em equipe e momentos estruturados de troca; mediar conflitos entre colegas.',
    intermediate: 'Promover atividades colaborativas e fortalecer o apoio mútuo entre colegas.',
    favorable: 'Manter clima de apoio entre colegas.',
  },
  trustHorizontal: {
    risk: 'Trabalhar a confiança entre colegas com atividades de integração, normas claras de colaboração e mediação de conflitos.',
    intermediate: 'Fortalecer a confiança mútua com rotinas de alinhamento entre pares.',
    favorable: 'Manter ambiente de confiança entre colegas.',
  },
  trustVertical: {
    risk: 'Reconstruir a confiança na chefia imediata com comunicação transparente, coerência entre discurso e prática e escuta ativa.',
    intermediate: 'Aumentar transparência e previsibilidade das decisões da chefia.',
    favorable: 'Manter relação de confiança com a liderança.',
  },
  selfEfficacy: {
    risk: 'Oferecer treinamento, mentorias e feedback construtivo para fortalecer a percepção de competência dos colaboradores.',
    intermediate: 'Incentivar autonomia progressiva e reconhecimento de conquistas.',
    favorable: 'Manter estímulo à autoconfiança e ao desenvolvimento.',
  },
  sleepProblems: {
    risk: 'Investigar vínculo com carga e jornada de trabalho, revisar escalas e oferecer apoio em saúde (bem-estar e encaminhamento clínico).',
    intermediate: 'Monitorar sinais de fadiga e promover educação em higiene do sono.',
    favorable: 'Manter ações preventivas de descanso e bem-estar.',
  },
  depressiveSymptoms: {
    risk: 'Ação prioritária: garantir canal de apoio psicológico, reduzir fatores de pressão, capacitar lideranças para acolhimento e encaminhar para avaliação profissional.',
    intermediate: 'Promover ações de saúde mental, rodas de conversa e monitoramento periódico.',
    favorable: 'Manter cuidados preventivos de saúde mental.',
  },
};

// Fallback para dimensões sem recomendação específica cadastrada
export const GENERIC_COPSOQ_RECOMMENDATION: Record<CopsoqRiskLevel, string> = {
  risk: 'Realizar diagnóstico aprofundado da dimensão com escuta dos trabalhadores e elaborar plano de ação específico com prazos e responsáveis.',
  intermediate: 'Monitorar a dimensão com indicadores periódicos e implementar melhorias incrementais.',
  favorable: 'Manter as práticas atuais e o monitoramento preventivo.',
};

export async function generateCOPSOQReport(input: COPSOQReportInput): Promise<void> {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  installPdfTextSafety(pdf);
  const pw = pdf.internal.pageSize.getWidth();
  const ph = pdf.internal.pageSize.getHeight();
  const margin = 15;
  let y = 0;

  // Dados específicos da versão do questionário (curta x média)
  const vd = getCOPSOQVersionData(input.version);
  const QUESTIONS = vd.questions;
  const LABELS: Record<string, string> = vd.categoryLabels;
  const CATS = vd.allCategories;
  const GROUPS = vd.categoryGroups;
  const calcCatAvg = vd.calculateCategoryAverage;
  const calcOverallAvg = vd.calculateOverallAverage;
  const riskOf = vd.getRiskLevel;
  const normScore = vd.normalizeScore;

  const setText = (size: number, bold = false, color: [number, number, number] = COLORS.text) => {
    pdf.setFontSize(size);
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setTextColor(color[0], color[1], color[2]);
  };

  const drawPageHeader = () => {
    setText(9, false, COLORS.muted);
    pdf.text(`Relatório COPSOQ II — ${input.companyName}`, margin, 10);
    pdf.setDrawColor(COLORS.accent[0], COLORS.accent[1], COLORS.accent[2]);
    pdf.setLineWidth(0.3);
    pdf.line(margin, 12, pw - margin, 12);
    y = 20;
  };

  const newPage = () => {
    pdf.addPage();
    y = margin;
    drawPageHeader();
  };

  const ensure = (needed: number) => {
    if (y + needed > ph - 20) newPage();
  };

  const drawSectionTitle = (title: string) => {
    ensure(14);
    setText(14, true, COLORS.primary);
    pdf.text(title, margin, y);
    pdf.setDrawColor(COLORS.accent[0], COLORS.accent[1], COLORS.accent[2]);
    pdf.setLineWidth(0.4);
    const w = pdf.getTextWidth(title);
    pdf.line(margin, y + 1.5, margin + w, y + 1.5);
    y += 8;
  };

  const drawSubTitle = (title: string) => {
    ensure(10);
    setText(11, true, COLORS.text);
    pdf.text(title, margin, y);
    y += 6;
  };

  const drawParagraph = (text: string, size = 10) => {
    setText(size, false, COLORS.text);
    const lines = pdf.splitTextToSize(text, pw - 2 * margin);
    lines.forEach((line: string) => {
      ensure(size * 0.5 + 1);
      pdf.text(line, margin, y);
      y += size * 0.45 + 1;
    });
    y += 2;
  };

  // Tabela com TODAS as perguntas e suas pontuações (geral ou por setor)
  const drawAllQuestionsTable = (answers: Answer[]) => {
    const tableW = pw - 2 * margin;
    const colNum = 9;
    const colAvg = 16;
    const colLevel = 28;
    const colText = tableW - colNum - colAvg - colLevel - 4;
    const xText = margin + colNum + 2;
    const xAvg = margin + colNum + colText + 4;
    const xLevel = xAvg + colAvg;

    const header = () => {
      ensure(12);
      pdf.setFillColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
      pdf.rect(margin, y, tableW, 7, 'F');
      setText(8, true, [255, 255, 255]);
      pdf.text('#', margin + 2, y + 4.8);
      pdf.text('Pergunta', xText, y + 4.8);
      pdf.text('Média', xAvg, y + 4.8);
      pdf.text('Nível', xLevel, y + 4.8);
      y += 9;
    };

    header();

    QUESTIONS.forEach((q, index) => {
      const vals = answers.filter(a => a.questionNumber === q.number)
        .map(a => normScore(a.value, q.isInverted));
      const avg = vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : NaN;
      const level: CellRisk = vals.length > 0 ? riskOf(avg) : 'na';

      setText(8, false, COLORS.text);
      const lines: string[] = pdf.splitTextToSize(q.text, colText - 2);
      const rowH = Math.max(7, lines.length * 3.8 + 3);

      if (y + rowH > ph - 20) {
        newPage();
        header();
      }

      const bg = index % 2 === 0 ? 250 : 242;
      pdf.setFillColor(bg, bg, bg);
      pdf.rect(margin, y, tableW, rowH, 'F');

      setText(8, false, COLORS.muted);
      pdf.text(String(q.number), margin + 2, y + 4.5);
      setText(8, false, COLORS.text);
      pdf.text(lines, xText, y + 4.5);

      const rc = riskColor(level);
      if (vals.length === 0) {
        setText(8, false, COLORS.neutral);
        pdf.text('-', xAvg, y + 4.5);
        pdf.text('sem dados', xLevel, y + 4.5);
      } else {
        setText(8, true, rc);
        pdf.text(avg.toFixed(2), xAvg, y + 4.5);
        pdf.text(RISK_LEVEL_LABELS[level as CopsoqRiskLevel], xLevel, y + 4.5);
      }

      y += rowH;
    });
    y += 4;
  };


  // ══════════════════════════════════════════
  // COVER
  // ══════════════════════════════════════════
  await renderCoverBackground(pdf, pw, ph, fundoPsico.url);
  await renderReportLogos(pdf, pw, {
    sstLogoUrl: input.sstLogoUrl,
    companyLogoUrl: input.companyLogoUrl,
    topY: 10,
    maxHeight: 30,
    maxWidth: 45,
  });

  y = 80;
  setText(22, true, COLORS.primary);
  pdf.text('Relatório de Avaliação', pw / 2, y, { align: 'center' });
  y += 10;
  setText(18, true, COLORS.accent);
  pdf.text('Riscos Psicossociais — COPSOQ II', pw / 2, y, { align: 'center' });
  y += 20;
  setText(11, false, COLORS.muted);
  pdf.text(vd.instrumentLabel, pw / 2, y, { align: 'center' });
  y += 30;

  // Company card
  pdf.setFillColor(COLORS.bg[0], COLORS.bg[1], COLORS.bg[2]);
  pdf.roundedRect(margin, y, pw - 2 * margin, 60, 3, 3, 'F');
  const cardX = margin + 8;
  let cardY = y + 12;
  setText(10, true, COLORS.muted); pdf.text('EMPRESA', cardX, cardY);
  cardY += 6; setText(14, true, COLORS.text); pdf.text(input.companyName, cardX, cardY);
  cardY += 10; setText(10, true, COLORS.muted); pdf.text('AVALIAÇÃO', cardX, cardY);
  cardY += 5; setText(11, false, COLORS.text); pdf.text(input.assessment.title, cardX, cardY);
  cardY += 8; setText(10, true, COLORS.muted); pdf.text('ESCOPO DO RELATÓRIO', cardX, cardY);
  cardY += 5; setText(11, false, COLORS.text);
  const scopeLabel = input.selectedDepartment === 'all'
    ? `Consolidado — ${input.departments.length || 1} setor(es)`
    : `Setor: ${formatPdfSector(input.selectedDepartment)}`;
  pdf.text(scopeLabel, cardX, cardY);

  y = ph - 25;
  setText(9, false, COLORS.muted);
  if (input.sstName) {
    pdf.text(`Elaborado por ${input.sstName}`, pw / 2, y, { align: 'center' });
  }

  // ══════════════════════════════════════════
  // Data
  // ══════════════════════════════════════════
  const filtered = input.selectedDepartment === 'all'
    ? input.responses
    : input.responses.filter(r => r.departments.includes(input.selectedDepartment));
  const allAnswers = filtered.flatMap(r => r.answers);
  const overallAverage = calcOverallAvg(allAnswers);
  const overallRisk = riskOf(overallAverage);

  // Per-category averages (with hasData flag)
  const catData: Record<string, { avg: number; hasData: boolean; level: CellRisk }> = {};
  CATS.forEach(cat => {
    const catQuestions = QUESTIONS.filter(q => q.category === cat).map(q => q.number);
    const catAnswers = allAnswers.filter(a => catQuestions.includes(a.questionNumber));
    const avg = calcCatAvg(allAnswers, cat);
    const hasData = catAnswers.length > 0;
    catData[cat] = { avg, hasData, level: hasData ? riskOf(avg) : 'na' };
  });

  const criticalCount = CATS.filter(c => catData[c].level === 'risk').length;
  const intermediateCount = CATS.filter(c => catData[c].level === 'intermediate').length;
  const favorableCount = CATS.filter(c => catData[c].level === 'favorable').length;

  // ─── Agregação setorizada (para consolidar riscos por setor no resumo) ───
  const isConsolidated = input.selectedDepartment === 'all' && input.departments.length > 0;
  const dimensionsAtRiskInAnySector = new Set<string>();
  let sectorRiskOccurrences = 0;
  let sectorAttentionOccurrences = 0;
  let sectorsWithRisk = 0;
  let sectorsWithAttention = 0;

  if (isConsolidated) {
    input.departments.forEach(dept => {
      const deptAnswers = input.responses
        .filter(r => r.departments.includes(dept))
        .flatMap(r => r.answers);
      let deptHasRisk = false;
      let deptHasAttention = false;
      CATS.forEach(cat => {
        const catQs = QUESTIONS.filter(q => q.category === cat).map(q => q.number);
        const catAns = deptAnswers.filter(a => catQs.includes(a.questionNumber));
        if (catAns.length === 0) return;
        const lvl = riskOf(calcCatAvg(deptAnswers, cat));
        if (lvl === 'risk') {
          sectorRiskOccurrences++;
          deptHasRisk = true;
          dimensionsAtRiskInAnySector.add(cat);
        } else if (lvl === 'intermediate') {
          sectorAttentionOccurrences++;
          deptHasAttention = true;
        }
      });
      if (deptHasRisk) sectorsWithRisk++;
      if (deptHasAttention) sectorsWithAttention++;
    });
    // União com riscos observados no consolidado geral
    CATS.forEach(c => {
      if (catData[c].level === 'risk') dimensionsAtRiskInAnySector.add(c);
    });
  }

  const unionRiskCount = isConsolidated ? dimensionsAtRiskInAnySector.size : criticalCount;

  const drawSignatureBlock = () => {
    const colW = (pw - 2 * margin) / 2;
    const signatureWidth = colW - 12;
    const leftX = margin;
    const rightX = margin + colW + 12;
    const signatureOptions = {
      detailFontSize: 8.5,
      nameColor: COLORS.text,
      detailColor: COLORS.muted,
    };
    const leftSignature = layoutPdfSignature(
      pdf,
      input.responsibleInfo?.name || input.sstName || 'Responsável Técnico',
      [
        input.responsibleInfo?.cpf ? `CPF: ${input.responsibleInfo.cpf}` : '',
        input.responsibleInfo?.registration ? `Registro profissional: ${input.responsibleInfo.registration}` : '',
      ],
      signatureWidth,
      signatureOptions,
    );
    const rightSignature = layoutPdfSignature(
      pdf,
      input.orgResponsible?.name || 'Representante Legal da Empresa',
      [
        input.orgResponsible?.role || '',
        input.orgResponsible?.cpf ? `CPF: ${input.orgResponsible.cpf}` : '',
        input.companyName,
      ],
      signatureWidth,
      signatureOptions,
    );
    const signatureHeight = Math.max(leftSignature.height, rightSignature.height);

    ensure(53 + signatureHeight);
    y += 12;
    drawSubTitle('Assinaturas');
    const lineY = y + 10;
    pdf.setDrawColor(0, 0, 0);
    pdf.line(leftX, lineY, leftX + signatureWidth, lineY);
    pdf.line(rightX, lineY, rightX + signatureWidth, lineY);

    const textY = lineY + 5;
    drawPdfSignatureText(pdf, leftSignature, leftX, textY, { ...signatureOptions, width: signatureWidth });
    drawPdfSignatureText(pdf, rightSignature, rightX, textY, { ...signatureOptions, width: signatureWidth });

    y = textY + signatureHeight + 4;
    setText(8.5, false, COLORS.muted);
    pdf.text(`Local e Data: _______________, ${new Date().toLocaleDateString('pt-BR')}`, leftX, y);
    y += 6;
  };

  const finalizeDocument = () => {
    drawSignatureBlock();
    const safeName = input.companyName.replace(/[^\w]+/g, '_').substring(0, 40);
    pdf.save(`Relatorio_COPSOQ_${safeName}_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const drawPeriodicity = () => {
    const lines = (input.recommendedPeriodicity || '')
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    ensure(12);
    drawSubTitle('Periodicidade Recomendada');
    lines.forEach(line => {
      drawParagraph(line.startsWith('•') ? line : `• ${line.replace(/^-\s*/, '')}`);
    });
  };

  // ══════════════════════════════════════════
  // PAGE 2 — Executive Summary
  // ══════════════════════════════════════════
  newPage();
  drawSectionTitle('1. Resumo Executivo');
  if (input.executiveSummary && input.executiveSummary.trim()) {
    input.executiveSummary.split(/\n{2,}/).forEach(par => {
      const t = par.trim();
      if (t) drawParagraph(t);
    });
  } else {
  drawParagraph(
    `Este relatório apresenta os resultados da avaliação de riscos psicossociais aplicada aos colaboradores da ${input.companyName} utilizando o instrumento COPSOQ II (Copenhagen Psychosocial Questionnaire), validado internacionalmente para identificação e mensuração de fatores psicossociais no ambiente de trabalho.`
  );
  drawParagraph(
    `A avaliação contou com ${filtered.length} respostas válidas, distribuídas em ${input.departments.length || 1} setor(es). A pontuação média geral foi de ${overallAverage.toFixed(2)} em escala normalizada de 1 a 5, classificada como "${RISK_LEVEL_LABELS[overallRisk]}". Das ${CATS.length} dimensões avaliadas, ${criticalCount} estão em Risco, ${intermediateCount} em nível Intermediário e ${favorableCount} em condição Favorável no consolidado geral da empresa.`
  );
  if (isConsolidated) {
    drawParagraph(
      `Considerando também a análise setorizada, ${dimensionsAtRiskInAnySector.size} dimensão(ões) apresentam Risco em pelo menos um setor — totalizando ${sectorRiskOccurrences} ocorrência(s) de risco em ${sectorsWithRisk} setor(es). Foram ainda identificadas ${sectorAttentionOccurrences} ocorrência(s) em nível Intermediário distribuídas em ${sectorsWithAttention} setor(es). Estas informações complementam a visão geral e evidenciam focos localizados de atenção mesmo quando o consolidado da empresa é favorável.`
    );
  }
  }

  if (input.companyInfo && (input.companyInfo.cnpj || input.companyInfo.address || input.companyInfo.cnae || input.companyInfo.riskGrade)) {
    drawSubTitle('Identificação da Empresa');
    if (input.companyInfo.cnpj) drawParagraph(`CNPJ: ${input.companyInfo.cnpj}`);
    if (input.companyInfo.address) drawParagraph(`Endereço: ${formatPdfAddress(input.companyInfo.address)}`);
    if (input.companyInfo.cnae) drawParagraph(`CNAE: ${input.companyInfo.cnae}`);
    if (input.companyInfo.riskGrade) drawParagraph(`Grau de risco: ${input.companyInfo.riskGrade}`);
  }

  drawSubTitle('Setores Avaliados');
  const evaluatedDepartments = input.selectedDepartment === 'all'
    ? input.departments
    : [input.selectedDepartment];
  (evaluatedDepartments.length > 0 ? evaluatedDepartments : ['Todos']).forEach(department => {
    drawParagraph(`• ${formatPdfSector(department)}`);
  });

  // KPI cards
  ensure(30);
  const kpiW = (pw - 2 * margin - 12) / 4;
  const kpiY = y;
  const kpiRiskLabel = isConsolidated ? 'Risco (Geral / Setores)' : 'Dimensões em Risco';
  const kpiRiskValue = isConsolidated
    ? `${criticalCount} / ${unionRiskCount}`
    : String(criticalCount);
  const kpis: Array<{ label: string; value: string; color: [number, number, number] }> = [
    { label: 'Respostas', value: String(filtered.length), color: COLORS.accent },
    { label: 'Média Geral', value: overallAverage.toFixed(2), color: COLORS.primary },
    { label: 'Classificação', value: RISK_LEVEL_LABELS[overallRisk], color: riskColor(overallRisk) },
    { label: kpiRiskLabel, value: kpiRiskValue, color: COLORS.risk },
  ];
  kpis.forEach((k, i) => {
    const x = margin + i * (kpiW + 4);
    pdf.setFillColor(COLORS.bg[0], COLORS.bg[1], COLORS.bg[2]);
    pdf.roundedRect(x, kpiY, kpiW, 22, 2, 2, 'F');
    pdf.setFillColor(k.color[0], k.color[1], k.color[2]);
    pdf.rect(x, kpiY, 2, 22, 'F');
    setText(8, true, COLORS.muted);
    pdf.text(k.label.toUpperCase(), x + 5, kpiY + 6);
    setText(11, true, k.color);
    pdf.text(k.value, x + 5, kpiY + 15);
  });
  y = kpiY + 28;

  // ══════════════════════════════════════════
  // 2 — Methodology
  // ══════════════════════════════════════════
  drawSectionTitle('2. Metodologia');
  drawParagraph(
    `O COPSOQ II (Copenhagen Psychosocial Questionnaire) é um instrumento internacionalmente validado, desenvolvido pelo National Research Centre for the Working Environment (Dinamarca). ${vd.version === 'medium'
      ? 'A versão média utilizada (Silva et al., 2011) compreende 76 questões distribuídas em 29 dimensões psicossociais, agrupadas em cinco domínios principais.'
      : 'A versão curta utilizada compreende 41 questões distribuídas em 23 dimensões psicossociais, agrupadas em seis domínios principais.'}`
  );
  drawParagraph(
    'A pontuação varia de 1 a 5 em escala Likert. Para dimensões que representam riscos (ex.: exigências quantitativas, conflitos, burnout, estresse), a pontuação é invertida — de forma que valores mais altos após normalização sempre representam condições mais favoráveis, e valores mais baixos indicam maior risco psicossocial.'
  );
  drawSubTitle('Classificação de Risco:');
  drawParagraph('• Favorável (3,67 ou mais): condição adequada — manter práticas atuais.');
  drawParagraph('• Intermediário (2,33 – 3,66): atenção necessária — planejar melhorias.');
  drawParagraph('• Risco (< 2,33): intervenção prioritária.');

  // ══════════════════════════════════════════
  // 3 — Results by Dimension (all 23, grouped)
  // ══════════════════════════════════════════
  drawSectionTitle('3. Resultados por Dimensão');

  Object.entries(GROUPS).forEach(([groupName, cats]) => {
    ensure(14);
    setText(11, true, COLORS.primary);
    pdf.text(groupName, margin, y);
    y += 5;

    (cats as string[]).forEach(cat => {
      const d = catData[cat];
      const rc = riskColor(d.level);
      ensure(9);
      pdf.setFillColor(248, 250, 252);
      pdf.roundedRect(margin, y - 4, pw - 2 * margin, 8, 1.5, 1.5, 'F');
      pdf.setFillColor(rc[0], rc[1], rc[2]);
      pdf.rect(margin, y - 4, 1.5, 8, 'F');
      setText(9.5, false, COLORS.text);
      pdf.text(LABELS[cat], margin + 4, y + 1);
      setText(9, true, rc);
      const label = d.hasData
        ? `${d.avg.toFixed(2)} — ${RISK_LEVEL_LABELS[d.level as CopsoqRiskLevel]}`
        : 'Sem dados';
      pdf.text(label, pw - margin - 2, y + 1, { align: 'right' });
      y += 9;
    });
    y += 3;
  });

  // ══════════════════════════════════════════
  // 4 — Results by Sector (per department)
  // ══════════════════════════════════════════
  if (input.departments.length > 0 && input.selectedDepartment === 'all') {
    newPage();
    drawSectionTitle('4. Resultados por Setor');
    drawParagraph(
      `Detalhamento das ${CATS.length} dimensões avaliadas em cada setor. Colaboradores que atuam em mais de um setor (avaliação multisetorial) são contabilizados em cada setor selecionado.`
    );

    input.departments.forEach(dept => {
      const deptResponses = input.responses.filter(r => r.departments.includes(dept));
      const deptAnswers = deptResponses.flatMap(r => r.answers);

      ensure(20);
      // Sector header block
      pdf.setFillColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
      pdf.roundedRect(margin, y, pw - 2 * margin, 10, 1.5, 1.5, 'F');
      setText(11, true, [255, 255, 255]);
      pdf.text(dept, margin + 4, y + 6.5);
      setText(9, false, [255, 255, 255]);
      pdf.text(`${deptResponses.length} respondente(s)`, pw - margin - 3, y + 6.5, { align: 'right' });
      y += 13;

      // Sector-level per-category
      const rows: Array<{ cat: string; avg: number; level: CellRisk; hasData: boolean }> = CATS.map(cat => {
        const catQs = QUESTIONS.filter(q => q.category === cat).map(q => q.number);
        const catAns = deptAnswers.filter(a => catQs.includes(a.questionNumber));
        const avg = calcCatAvg(deptAnswers, cat);
        const hasData = catAns.length > 0;
        return { cat, avg, hasData, level: hasData ? riskOf(avg) : 'na' };
      });

      // Sector overall
      const sectorOverall = calcOverallAvg(deptAnswers);
      const sectorLevel: CellRisk = deptAnswers.length > 0 ? riskOf(sectorOverall) : 'na';
      const sectorRc = riskColor(sectorLevel);
      const sCritical = rows.filter(r => r.level === 'risk').length;
      const sInter = rows.filter(r => r.level === 'intermediate').length;
      const sFav = rows.filter(r => r.level === 'favorable').length;

      ensure(14);
      pdf.setFillColor(COLORS.bg[0], COLORS.bg[1], COLORS.bg[2]);
      pdf.roundedRect(margin, y, pw - 2 * margin, 11, 1.5, 1.5, 'F');
      setText(9, true, COLORS.muted);
      pdf.text('MÉDIA GERAL DO SETOR', margin + 4, y + 5);
      setText(11, true, sectorRc);
      pdf.text(
        deptAnswers.length > 0
          ? `${sectorOverall.toFixed(2)} — ${RISK_LEVEL_LABELS[sectorLevel as CopsoqRiskLevel]}`
          : 'Sem dados',
        margin + 4, y + 9.5,
      );
      setText(9, false, COLORS.text);
      pdf.text(
        `Risco: ${sCritical}   Intermediário: ${sInter}   Favorável: ${sFav}`,
        pw - margin - 3, y + 7.5, { align: 'right' },
      );
      y += 14;

      // Per-category dot list (2 columns to save space)
      const colGap = 4;
      const colW = (pw - 2 * margin - colGap) / 2;
      const half = Math.ceil(rows.length / 2);
      const leftCol = rows.slice(0, half);
      const rightCol = rows.slice(half);
      const rowH = 5.5;
      const blockH = leftCol.length * rowH;
      ensure(blockH + 4);
      const startY = y;

      const drawRow = (r: typeof rows[number], x: number, yy: number) => {
        const rc = riskColor(r.level);
        pdf.setFillColor(rc[0], rc[1], rc[2]);
        pdf.circle(x + 1.5, yy - 1.4, 1.4, 'F');
        setText(8.5, false, COLORS.text);
        const label = LABELS[r.cat];
        const val = r.hasData
          ? `${r.avg.toFixed(2)} · ${RISK_LEVEL_LABELS[r.level as CopsoqRiskLevel]}`
          : 'sem dados';
        const maxLabelW = colW - 6 - pdf.getTextWidth(val) - 2;
        const clipped = pdf.splitTextToSize(label, Math.max(20, maxLabelW))[0];
        pdf.text(clipped, x + 5, yy);
        setText(8.5, true, rc);
        pdf.text(val, x + colW - 1, yy, { align: 'right' });
      };

      leftCol.forEach((r, i) => drawRow(r, margin, startY + i * rowH));
      rightCol.forEach((r, i) => drawRow(r, margin + colW + colGap, startY + i * rowH));
      y = startY + blockH + 4;

      ensure(16);
      setText(9.5, true, COLORS.primary);
      pdf.text(`Pontuação de todas as perguntas — ${dept}`, margin, y);
      y += 5;
      drawAllQuestionsTable(deptAnswers);
      y += 3;
    });
  }


  // ══════════════════════════════════════════
  // 5 — Todas as perguntas (consolidado)
  // ══════════════════════════════════════════
  newPage();
  drawSectionTitle('5. Detalhamento de Todas as Perguntas');
  drawParagraph(
    'Pontuação média consolidada de cada questão do instrumento, em escala normalizada de 1 a 5. Valores mais baixos indicam condição menos favorável e maior necessidade de intervenção.'
  );
  drawAllQuestionsTable(allAnswers);

  // ══════════════════════════════════════════
  // 6 — Top Critical Questions
  // ══════════════════════════════════════════
  newPage();

  const questionAverages = QUESTIONS.map(q => {
    const values = allAnswers.filter(a => a.questionNumber === q.number)
      .map(a => normScore(a.value, q.isInverted));
    const avg = values.length > 0 ? values.reduce((s, v) => s + v, 0) / values.length : NaN;
    return {
      number: q.number,
      text: q.text,
      category: LABELS[q.category],
      average: avg,
      level: !isNaN(avg) ? riskOf(avg) : null,
      responseCount: values.length,
    };
  })
    .filter(q => !isNaN(q.average))
    .sort((a, b) => a.average - b.average)
    .slice(0, 15);

  drawSectionTitle('6. Questões Mais Críticas');
  drawParagraph(
    'As 15 questões com menor pontuação normalizada (1-5). Valores mais baixos indicam maior necessidade de intervenção. Cada questão exibe também o número de respondentes considerados.'
  );

  questionAverages.forEach(q => {
    ensure(16);
    const rc = riskColor(q.level as CopsoqRiskLevel);
    pdf.setFillColor(250, 250, 252);
    pdf.roundedRect(margin, y - 3, pw - 2 * margin, 15, 1.5, 1.5, 'F');
    pdf.setFillColor(rc[0], rc[1], rc[2]);
    pdf.rect(margin, y - 3, 1.5, 15, 'F');
    setText(8.5, true, COLORS.muted);
    pdf.text(`#${q.number}`, margin + 4, y + 1);
    setText(8.5, true, rc);
    pdf.text(
      `${q.average.toFixed(2)} · ${RISK_LEVEL_LABELS[q.level as CopsoqRiskLevel]}`,
      pw - margin - 2, y + 1, { align: 'right' },
    );
    setText(9, false, COLORS.text);
    const lines = pdf.splitTextToSize(q.text, pw - 2 * margin - 8);
    pdf.text(lines[0] || '', margin + 4, y + 6);
    if (lines[1]) pdf.text(lines[1], margin + 4, y + 9.5);
    setText(7.5, false, COLORS.muted);
    pdf.text(`${q.category} · ${q.responseCount} resposta(s)`, margin + 4, y + (lines[1] ? 12.5 : 10));
    y += 17;
  });

  // ══════════════════════════════════════════
  // 6 — Action Plan
  // ══════════════════════════════════════════
  newPage();
  drawSectionTitle('7. Plano de Ação Recomendado');

  const customActions = (input.actionItems || []).filter(a => (a.description || a.recommendation));
  if (customActions.length > 0) {
    const PRIORITY_LABELS: Record<string, string> = {
      immediate: 'Imediato (até 30 dias)',
      short_term: 'Curto prazo (1-3 meses)',
      medium_term: 'Médio prazo (3-6 meses)',
    };
    customActions.forEach((item, i) => {
      ensure(20);
      const catLabel = item.category && (LABELS as any)[item.category]
        ? (LABELS as any)[item.category]
        : (item.category || '');
      setText(10, true, COLORS.primary);
      pdf.text(`${i + 1}. ${catLabel}${item.priority ? ` — ${PRIORITY_LABELS[item.priority] || item.priority}` : ''}`, margin, y);
      y += 5;
      if (item.description) {
        setText(9.5, false, COLORS.text);
        pdf.splitTextToSize(item.description, pw - 2 * margin - 5).forEach((line: string) => { ensure(5); pdf.text(line, margin + 5, y); y += 4.5; });
      }
      if (item.recommendation) {
        setText(9.5, false, COLORS.muted);
        pdf.splitTextToSize(`Ação: ${item.recommendation}`, pw - 2 * margin - 5).forEach((line: string) => { ensure(5); pdf.text(line, margin + 5, y); y += 4.5; });
      }
      y += 3;
    });

    ensure(10);
    drawSubTitle('Cronograma');
    const sched = (input.scheduleItems || []).filter(s => s.action);
    if (sched.length > 0) {
      const STATUS_LABELS: Record<string, string> = { pending: 'Pendente', in_progress: 'Em andamento', completed: 'Concluído' };
      sched.forEach(item => {
        drawParagraph(`• ${item.action} — Prazo: ${item.deadline || '-'} · Responsável: ${item.responsible || '-'} · ${STATUS_LABELS[item.status || 'pending'] || ''}`);
      });
    } else {
      drawParagraph('• Cronograma não informado.');
    }

    drawPeriodicity();
    finalizeDocument();
    return;
  }

  const criticalCats = CATS.filter(c => catData[c].level === 'risk');
  const intermediateCats = CATS.filter(c => catData[c].level === 'intermediate');

  if (criticalCats.length > 0) {
    drawSubTitle('Ações Imediatas — Dimensões em Risco');
    criticalCats.forEach((cat, i) => {
      ensure(14);
      setText(10, true, COLORS.risk);
      pdf.text(`${i + 1}. ${LABELS[cat]}`, margin, y);
      y += 5;
      const rec = (COPSOQ_RECOMMENDATIONS[cat] || GENERIC_COPSOQ_RECOMMENDATION).risk;
      setText(9.5, false, COLORS.text);
      const lines = pdf.splitTextToSize(rec, pw - 2 * margin - 5);
      lines.forEach((line: string) => { ensure(5); pdf.text(line, margin + 5, y); y += 4.5; });
      y += 2;
    });
    y += 3;
  }

  if (intermediateCats.length > 0) {
    drawSubTitle('Ações de Médio Prazo — Dimensões em Atenção');
    intermediateCats.forEach((cat, i) => {
      ensure(14);
      setText(10, true, COLORS.intermediate);
      pdf.text(`${i + 1}. ${LABELS[cat]}`, margin, y);
      y += 5;
      const rec = (COPSOQ_RECOMMENDATIONS[cat] || GENERIC_COPSOQ_RECOMMENDATION).intermediate;
      setText(9.5, false, COLORS.text);
      const lines = pdf.splitTextToSize(rec, pw - 2 * margin - 5);
      lines.forEach((line: string) => { ensure(5); pdf.text(line, margin + 5, y); y += 4.5; });
      y += 2;
    });
    y += 3;
  }

  if (criticalCats.length === 0 && intermediateCats.length === 0) {
    drawParagraph('Todas as dimensões avaliadas encontram-se em condição favorável. Recomenda-se manter as práticas atuais e reaplicar a avaliação em 6-12 meses para monitoramento.');
  }

  ensure(10);
  drawSubTitle('Cronograma Sugerido');
  drawParagraph('• Semanas 1-2: comunicar resultados à liderança e equipes.');
  drawParagraph('• Semanas 3-4: elaborar planos de ação específicos para as dimensões críticas.');
  drawParagraph('• Meses 2-3: implementar primeiras intervenções e apoio profissional quando indicado.');
  drawParagraph('• Meses 4-6: monitorar indicadores, ajustar ações e coletar feedback.');
  drawParagraph('• Mês 6: reaplicar avaliação para medir progresso.');

  drawPeriodicity();
  finalizeDocument();
}
