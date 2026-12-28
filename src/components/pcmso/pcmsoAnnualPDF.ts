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
  const content = input.content ?? {};
  const suppressed = content.status === 'suprimido' || !content.totals;
  const threshold = content.threshold ?? 5;
  const simulation = content.simulation !== false;
  const ink = '#163346';
  const muted = '#526778';
  const teal = '#087F8C';
  const width = 174;
  let y = 77;

  const text = (value: string, x: number, top: number, size = 10, bold = false, color = ink) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    pdf.setTextColor(color);
    pdf.text(value, x, top);
  };
  const header = (continuation = false) => {
    pdf.setFillColor(ink);
    pdf.rect(0, 0, 210, continuation ? 34 : 57, 'F');
    pdf.setFillColor(teal);
    pdf.rect(0, 0, 4, continuation ? 34 : 57, 'F');
    text('PCMSO / SAÚDE OCUPACIONAL', 18, 16, 9, true, '#FFFFFF');
    text('Relatório anual', 18, continuation ? 27 : 31, continuation ? 16 : 25, true, '#FFFFFF');
    if (!continuation) text('Resumo operacional do período', 18, 43, 11, false, '#D5E8EE');
  };
  const room = (height: number) => {
    if (y + height > 263) {
      pdf.addPage();
      header(true);
      y = 47;
    }
  };
  const paragraph = (value: string, bold = false, color = muted) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(10);
    const lines: string[] = pdf.splitTextToSize(value, width);
    for (const line of lines) {
      room(6);
      text(line, 18, y, 10, bold, color);
      y += 5.5;
    }
    y += 5;
  };
  const section = (number: string, title: string) => {
    room(22);
    text(number, 18, y, 10, true, teal);
    text(title, 28, y, 12, true);
    pdf.setDrawColor('#DBE5EB');
    pdf.line(18, y + 4, 192, y + 4);
    y += 14;
  };

  header();
  pdf.setFillColor(simulation ? '#FFF4DD' : '#EAF5F6');
  pdf.roundedRect(18, 62, width, 10, 2, 2, 'F');
  text(simulation ? 'SIMULAÇÃO SEM VALIDADE CLÍNICA' : 'RESUMO OPERACIONAL', 22, 68.5, 9, true, simulation ? '#805514' : teal);
  y = 83;
  paragraph(`Ano ${input.year} | Revisão ${input.revision}`, true);
  paragraph(suppressed ? 'Dados ocultos por anonimato' : 'INCOMPLETO — indicadores clínicos não consolidados', true, suppressed ? muted : '#805514');

  section('01', 'Totais operacionais do período');
  if (suppressed) {
    paragraph(`Grupo abaixo de ${threshold} trabalhadores distintos: totais ocultos para preservar o anonimato.`);
  } else {
    const totals = content.totals!;
    const indicators = [
      ['Solicitações de exames', totals.requests],
      ['Com ASO emitido', totals.with_aso],
      ['Sem ASO emitido', totals.without_aso],
    ] as const;
    room(43);
    indicators.forEach(([label, value], index) => {
      const x = 18 + index * 60;
      pdf.setFillColor('#F0F6F8');
      pdf.roundedRect(x, y - 3, 54, 34, 2, 2, 'F');
      text(value == null ? 'Não informado' : String(value), x + 5, y + 11, value == null ? 10 : 24, true, teal);
      text(label, x + 5, y + 23, 8, false, muted);
    });
    y += 44;
  }

  section('02', 'Indicadores clínicos');
  paragraph(content.clinical_data_status || 'Não coletado: doenças ocupacionais, CAT e resultados agregados.');

  section('03', 'Escopo e limitações');
  paragraph('Este resumo anual é incompleto e não substitui o relatório analítico integral da NR-7. Ausência de dado não significa zero.', true);
  if (simulation) paragraph('Documento demonstrativo. Os dados simulados não devem ser utilizados para decisões clínicas ou comprovação ocupacional.');

  section('04', 'Integridade da revisão');
  paragraph('Código de integridade do conteúdo registrado:');
  paragraph(input.hash, false, ink);

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setDrawColor('#DBE5EB');
    pdf.line(18, 277, 192, 277);
    text(simulation ? 'PCMSO · Relatório anual simulado' : 'PCMSO · Resumo operacional anual', 18, 284, 8, false, muted);
    text(`Página ${page} de ${pages}`, 165, 284, 8, false, muted);
  }
  return pdf;
}
