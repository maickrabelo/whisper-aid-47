import { jsPDF } from 'jspdf';
import { installPdfTextSafety } from '@/lib/pdfTextSafety';

export interface PcmsoAnnualReportInput {
  year: number;
  revision: number;
  hash: string;
  content: {
    simulation?: boolean;
    status?: string;
    threshold?: number;
    totals?: {
      requests?: number | null;
      with_aso?: number | null;
      without_aso?: number | null;
    } | null;
    clinical_data_status?: string | null;
  };
}

export function createAnnualReportPDF(input: PcmsoAnnualReportInput) {
  const pdf = new jsPDF();
  installPdfTextSafety(pdf);
  let y = 20;
  const line = (text: string, bold = false) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(10);
    for (const part of pdf.splitTextToSize(text, 172)) {
      if (y > 275) {
        pdf.addPage();
        y = 20;
      }
      pdf.text(part, 19, y);
      y += 5;
    }
    y += 3;
  };

  const content = input.content ?? {};
  const suppressed = content.status === 'suprimido' || !content.totals;
  const threshold = content.threshold ?? 5;
  const simulation = content.simulation !== false;

  line(
    simulation
      ? 'RELATÓRIO ANUAL PCMSO - SIMULAÇÃO SEM VALIDADE CLÍNICA'
      : 'RELATÓRIO ANUAL PCMSO - RESUMO OPERACIONAL',
    true,
  );
  line(
    `Ano ${input.year} | Revisão ${input.revision} | ${suppressed ? 'Dados ocultos por anonimato' : 'INCOMPLETO'}`,
    true,
  );

  if (suppressed) {
    line(
      `Grupo abaixo de ${threshold} trabalhadores distintos: totais ocultos para preservar o anonimato.`,
    );
  } else {
    const totals = content.totals!;
    line('Totais operacionais do período', true);
    line(`Solicitações de exames: ${totals.requests ?? 'Não informado'}`);
    line(`Com ASO emitido: ${totals.with_aso ?? 'Não informado'}`);
    line(`Sem ASO emitido: ${totals.without_aso ?? 'Não informado'}`);
  }

  line('Indicadores clínicos', true);
  line(
    content.clinical_data_status ||
      'Não coletado: doenças ocupacionais, CAT e resultados agregados.',
  );
  line(
    'Este resumo anual é incompleto e não substitui o relatório analítico integral da NR-7. Ausência de dado não significa zero.',
    true,
  );
  line(`Integridade da revisão: ${input.hash}`);
  return pdf;
}