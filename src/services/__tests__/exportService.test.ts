import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockPapaUnparse, mockCreateObjectURL, mockAppendChild, mockRemoveChild, MockJsPDF, mockSave } = vi.hoisted(
  () => {
    const mockSave = vi.fn();
    const MockJsPDF = vi.fn();
    return {
      mockPapaUnparse: vi.fn().mockReturnValue('col1,col2\nval1,val2'),
      mockCreateObjectURL: vi.fn().mockReturnValue('blob:url'),
      mockAppendChild: vi.fn(),
      mockRemoveChild: vi.fn(),
      MockJsPDF,
      mockSave,
    };
  }
);

vi.mock('jspdf', () => ({ jsPDF: MockJsPDF }));
vi.mock('jspdf-autotable', () => ({ default: vi.fn() }));
vi.mock('papaparse', () => ({ default: { unparse: mockPapaUnparse } }));

import { validateExportData, exportPontoCSV, exportPontoPDF } from '../exportService';

const sampleData = [
  {
    colaborador: 'Alice',
    data: '2024-01-15',
    hora_entrada: '08:00',
    hora_saida: '17:00',
    total_horas: '09:00',
    status: 'ok',
  },
  {
    colaborador: 'Bob',
    data: '2024-01-15',
    hora_entrada: '09:00',
    hora_saida: '18:00',
    total_horas: '09:00',
    status: 'ok',
  },
];

describe('validateExportData', () => {
  it('returns true for valid data with required fields', () => {
    expect(validateExportData(sampleData)).toBe(true);
  });

  it('throws when data is empty array', () => {
    expect(() => validateExportData([])).toThrow('Nenhum dado disponível');
  });

  it('throws when data is null/undefined', () => {
    expect(() => validateExportData(null as never)).toThrow('Nenhum dado disponível');
  });

  it('returns true even when fields are missing (warns only)', () => {
    const partial = [{ nome: 'Alice' }];
    expect(validateExportData(partial)).toBe(true);
  });
});

describe('exportPontoCSV', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPapaUnparse.mockReturnValue('col,col2\nval1,val2');
    const mockLink = { setAttribute: vi.fn(), click: vi.fn(), style: { visibility: '' } };
    vi.spyOn(document, 'createElement').mockReturnValue(mockLink as never);
    vi.spyOn(document.body, 'appendChild').mockImplementation(mockAppendChild);
    vi.spyOn(document.body, 'removeChild').mockImplementation(mockRemoveChild);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:url');
  });

  it('calls Papa.unparse with the data', () => {
    exportPontoCSV(sampleData);
    // escapeFormulae neutraliza célula que o Excel leria como fórmula (injeção de CSV).
    expect(mockPapaUnparse).toHaveBeenCalledWith(sampleData, { escapeFormulae: true });
  });

  it('creates a download link and clicks it', () => {
    exportPontoCSV(sampleData);
    expect(mockAppendChild).toHaveBeenCalled();
    expect(mockRemoveChild).toHaveBeenCalled();
  });

  it('returns true on success', () => {
    expect(exportPontoCSV(sampleData)).toBe(true);
  });

  it('throws when data is empty', () => {
    expect(() => exportPontoCSV([])).toThrow('Nenhum dado disponível');
  });
});

describe('exportPontoPDF — sem selo fabricado (ponto-jorn-0454)', () => {
  it('não imprime "CONFORME (MTP 671)" nem alega assinatura digital quando o chamador não declara nada', () => {
    const textos: string[] = [];
    const docMock = {
      setFontSize: vi.fn(),
      setTextColor: vi.fn(),
      setFont: vi.fn(),
      setFillColor: vi.fn(),
      rect: vi.fn(),
      text: vi.fn((t: unknown) => textos.push(String(t))),
      line: vi.fn(),
      setPage: vi.fn(),
      save: mockSave,
      roundedRect: vi.fn(),
      internal: {
        pageSize: { getWidth: () => 210, getHeight: () => 297 },
        getNumberOfPages: () => 1,
      },
      lastAutoTable: { finalY: 100 },
      autoTable: vi.fn(),
    };
    MockJsPDF.mockImplementation(function () {
      return docMock;
    });

    exportPontoPDF(sampleData, 'Relatório de Ponto', ['colaborador', 'data']);

    expect(textos.join(' | ')).not.toContain('MTP 671');
    expect(textos.join(' | ')).not.toContain('assinado digitalmente');
  });
});

describe('exportPontoPDF', () => {
  let lastDocMock: { text: ReturnType<typeof vi.fn> } | undefined;
  beforeEach(() => {
    vi.clearAllMocks();
    const autoTableFn = vi.fn().mockImplementation(function (this: Record<string, unknown>) {
      this.lastAutoTable = { finalY: 100 };
    });
    const docMock = {
      setFontSize: vi.fn(),
      setTextColor: vi.fn(),
      setFont: vi.fn(),
      setFillColor: vi.fn(),
      rect: vi.fn(),
      text: vi.fn(),
      line: vi.fn(),
      setPage: vi.fn(),
      save: mockSave,
      roundedRect: vi.fn(),
      internal: {
        pageSize: { getWidth: () => 210, getHeight: () => 297 },
        getNumberOfPages: () => 1,
      },
      lastAutoTable: { finalY: 100 },
      autoTable: autoTableFn,
    };
    MockJsPDF.mockImplementation(function () {
      return docMock;
    });
    lastDocMock = docMock;
  });

  it('creates jsPDF and saves a file', () => {
    exportPontoPDF(sampleData, 'Relatório', ['colaborador', 'data']);
    expect(MockJsPDF).toHaveBeenCalled();
    expect(mockSave).toHaveBeenCalledWith(expect.stringContaining('.pdf'));
  });

  it('returns true on success', () => {
    expect(exportPontoPDF(sampleData, 'Relatório', ['colaborador', 'data'])).toBe(true);
  });

  it('throws when data is empty', () => {
    expect(() => exportPontoPDF([], 'Relatório', ['colaborador'])).toThrow('Nenhum dado disponível');
  });

  it('usa rótulo padrão de sistema quando labels não são passados', () => {
    exportPontoPDF(sampleData, 'Relatório', ['colaborador', 'data']);
    const texts = lastDocMock!.text.mock.calls.map((c) => String(c[0]));
    expect(texts).toContain('SISTEMA DE PONTO ELETRÔNICO v2.0');
  });

  it('imprime o selo MTP 671 só quando o chamador declara conformidade (ponto-jorn-0454)', () => {
    exportPontoPDF(sampleData, 'Relatório', ['colaborador', 'data'], { statusGeral: 'CONFORME (MTP 671)' });
    const texts = lastDocMock!.text.mock.calls.map((c) => String(c[0]));
    expect(texts).toContain('CONFORME (MTP 671)');
  });

  it('usa rótulos customizados e omite selos de ponto', () => {
    exportPontoPDF(sampleData, 'Relatório de Premiações', ['colaborador'], {
      seloSistema: 'DEPARTAMENTO PESSOAL v2.0',
      statusGeral: 'EXPORTADO',
      notaRodape: 'Documento gerado automaticamente',
    });
    const texts = lastDocMock!.text.mock.calls.map((c) => String(c[0]));
    expect(texts).toContain('DEPARTAMENTO PESSOAL v2.0');
    expect(texts).toContain('EXPORTADO');
    expect(texts.some((t) => t.includes('PONTO ELETRÔNICO'))).toBe(false);
    expect(texts.some((t) => t.includes('MTP 671'))).toBe(false);
    expect(texts.some((t) => t.includes('MP 2.200-2/2001'))).toBe(false);
  });
});
