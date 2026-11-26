import type jsPDF from 'jspdf';

export interface PdfSignatureLayout {
  nameLines: string[];
  detailLines: string[];
  height: number;
}

interface PdfSignatureLayoutOptions {
  nameFontSize?: number;
  detailFontSize?: number;
  nameLineHeight?: number;
  detailLineHeight?: number;
}

interface DrawPdfSignatureOptions extends PdfSignatureLayoutOptions {
  width: number;
  align?: 'left' | 'center';
  nameColor?: [number, number, number];
  detailColor?: [number, number, number];
}

const NAME_FONT_SIZE = 10;
const DETAIL_FONT_SIZE = 8;
const NAME_LINE_HEIGHT = 5;
const DETAIL_LINE_HEIGHT = 4.5;

/**
 * Wraps every signature field to its own column and calculates the real height.
 * This keeps long names, registrations and roles from entering the next column.
 */
export function layoutPdfSignature(
  pdf: jsPDF,
  name: string,
  details: string[],
  width: number,
  options: PdfSignatureLayoutOptions = {},
): PdfSignatureLayout {
  const nameFontSize = options.nameFontSize ?? NAME_FONT_SIZE;
  const detailFontSize = options.detailFontSize ?? DETAIL_FONT_SIZE;
  const nameLineHeight = options.nameLineHeight ?? NAME_LINE_HEIGHT;
  const detailLineHeight = options.detailLineHeight ?? DETAIL_LINE_HEIGHT;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(nameFontSize);
  const nameLines = pdf.splitTextToSize(name || ' ', width) as string[];

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(detailFontSize);
  const detailLines = details
    .filter(detail => detail.trim().length > 0)
    .flatMap(detail => pdf.splitTextToSize(detail, width) as string[]);

  return {
    nameLines,
    detailLines,
    height: nameLines.length * nameLineHeight + detailLines.length * detailLineHeight,
  };
}

export function drawPdfSignatureText(
  pdf: jsPDF,
  layout: PdfSignatureLayout,
  x: number,
  y: number,
  options: DrawPdfSignatureOptions,
): number {
  const align = options.align ?? 'left';
  const textX = align === 'center' ? x + options.width / 2 : x;
  const nameFontSize = options.nameFontSize ?? NAME_FONT_SIZE;
  const detailFontSize = options.detailFontSize ?? DETAIL_FONT_SIZE;
  const nameLineHeight = options.nameLineHeight ?? NAME_LINE_HEIGHT;
  const detailLineHeight = options.detailLineHeight ?? DETAIL_LINE_HEIGHT;
  let currentY = y;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(nameFontSize);
  pdf.setTextColor(...(options.nameColor ?? [30, 30, 30]));
  layout.nameLines.forEach(line => {
    pdf.text(line, textX, currentY, { align });
    currentY += nameLineHeight;
  });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(detailFontSize);
  pdf.setTextColor(...(options.detailColor ?? [80, 80, 80]));
  layout.detailLines.forEach(line => {
    pdf.text(line, textX, currentY, { align });
    currentY += detailLineHeight;
  });

  return currentY;
}
