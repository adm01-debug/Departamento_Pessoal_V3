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




