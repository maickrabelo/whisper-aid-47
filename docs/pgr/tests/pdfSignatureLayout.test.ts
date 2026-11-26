import { describe, expect, test } from 'bun:test';
import jsPDF from 'jspdf';
import { layoutPdfSignature } from '../../../src/lib/pdfSignatureLayout';

const screenshotRegistration = 'CPF: [A PREENCHER]  •  Reg.: CREA-AM 30325-D/AM — Engenheiro de Segurança do Trabalho';

function expectLinesFit(pdf: jsPDF, lines: string[], width: number) {
  expect(lines.length).toBeGreaterThan(0);
  lines.forEach(line => expect(pdf.getTextWidth(line)).toBeLessThanOrEqual(width + 0.01));
}

describe('PDF signature columns', () => {
  test('wraps the long PGR registration inside the 76 mm signature column', () => {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const layout = layoutPdfSignature(
      pdf,
      'George Augusto da Silva',
      [screenshotRegistration, 'Responsável Técnico — Segurança do Trabalho'],
      76,
    );

    expect(layout.detailLines.length).toBeGreaterThan(2);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    expectLinesFit(pdf, layout.detailLines, 76);
  });

  test('keeps two independent signature columns from overlapping horizontally', () => {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const leftX = 22;
    const rightX = 112;
    const width = 76;
    const left = layoutPdfSignature(pdf, 'George Augusto da Silva', [screenshotRegistration], width);
    const right = layoutPdfSignature(
      pdf,
      'Dalmo Dilson Pereira',
      ['CPF: 123.456.789-00 • Tesoureiro Assistente — Responsável Legal'],
      width,
    );

    expect(leftX + width).toBeLessThan(rightX);
    expect(rightX + width).toBeLessThanOrEqual(192);
    expect(left.height).toBeGreaterThan(10);
    expect(right.height).toBeGreaterThan(10);
  });

  test('increases the reserved height for long names and roles', () => {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const short = layoutPdfSignature(pdf, 'Dalmo Dilson Pereira', ['Tesoureiro'], 55);
    const long = layoutPdfSignature(
      pdf,
      'Dalmo Dilson Pereira com Nome Completo Bastante Extenso',
      ['Tesoureiro Assistente — Responsável Legal pela Organização e Implementação do PGR'],
      55,
    );

    expect(long.height).toBeGreaterThan(short.height);
    expect(long.nameLines.length).toBeGreaterThan(1);
  });
});
