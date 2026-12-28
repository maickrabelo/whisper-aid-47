import { describe, expect, test } from 'bun:test';
import { createAnnualReportPDF, type PcmsoAnnualReportInput } from '../../../src/components/pcmso/pcmsoAnnualPDF';

describe('PCMSO annual report PDF export', () => {
  test('suppressed report hides totals and keeps the input immutable', () => {
    const input: PcmsoAnnualReportInput = {
      year: 2026,
      revision: 1,
      hash: 'hash-suprimido-001',
      content: {
        simulation: true,
        status: 'suprimido',
        threshold: 5,
        totals: null,
        clinical_data_status: 'Não coletado: doenças ocupacionais, CAT e resultados agregados',
      },
    };
    const original = JSON.stringify(input);
    const output = createAnnualReportPDF(input).output();
    expect(JSON.stringify(input)).toBe(original);
    expect(output).toContain('Dados ocultos por anonimato');
    expect(output).toContain('abaixo de 5');
    expect(output).not.toContain('Com ASO emitido');
    expect(output).toContain('hash-suprimido-001');
  });

  test('incomplete report above threshold renders totals and notices without mutating input', () => {
    const input: PcmsoAnnualReportInput = {
      year: 2026,
      revision: 2,
      hash: 'hash-incompleto-002',
      content: {
        simulation: true,
        status: 'incompleto',
        threshold: 5,
        totals: { requests: 12, with_aso: 8, without_aso: 4 },
        clinical_data_status: 'Não coletado: doenças ocupacionais, CAT e resultados agregados',
      },
    };
    const original = JSON.stringify(input);
    const output = createAnnualReportPDF(input).output();
    expect(JSON.stringify(input)).toBe(original);
    expect(output).toContain('Ano 2026 | Revis');
    expect(output).toContain('12');
    expect(output).toContain('8');
    expect(output).toContain('4');
    expect(output).toContain('INCOMPLETO');
    expect(output).toContain('hash-incompleto-002');
  });
});