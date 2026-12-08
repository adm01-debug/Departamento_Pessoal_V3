import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockWriteBuffer, mockAddWorksheet, mockAddRow, MockWorkbook } = vi.hoisted(() => {
  const mockAddRow = vi.fn();
  const mockWs = {
    columns: [] as never[],
    addRow: mockAddRow,
  };
  const mockWriteBuffer = vi.fn().mockResolvedValue(new ArrayBuffer(8));
  const mockAddWorksheet = vi.fn().mockReturnValue(mockWs);
  // Vitest 4 requires 'function' or 'class' (not arrow) for constructor mocks
  const MockWorkbook = vi.fn().mockImplementation(function (this: Record<string, unknown>) {
    this.addWorksheet = mockAddWorksheet;
    this.xlsx = { writeBuffer: mockWriteBuffer };
  });
  return { mockWriteBuffer, mockAddWorksheet, mockAddRow, MockWorkbook };
});

vi.mock('exceljs', () => ({ default: { Workbook: MockWorkbook } }));

const mockCreateObjectURL = vi.fn().mockReturnValue('blob:url');
const mockRevokeObjectURL = vi.fn();
const mockAppendChild = vi.fn();
const mockRemoveChild = vi.fn();
const mockClick = vi.fn();

import { downloadWorkbook, buildTabularWorkbook, XLSX_MIME } from '../excelDownload';

describe('XLSX_MIME', () => {
  it('is the correct OOXML MIME type', () => {
    expect(XLSX_MIME).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  });
});

describe('downloadWorkbook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWriteBuffer.mockResolvedValue(new ArrayBuffer(8));
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:url');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(mockRevokeObjectURL);
    const anchor = { href: '', download: '', click: mockClick };
    vi.spyOn(document, 'createElement').mockReturnValue(anchor as never);
  });

  it('calls writeBuffer and creates object URL', async () => {
    const wb = new MockWorkbook() as never;
    await downloadWorkbook(wb, 'test.xlsx');
    expect(mockWriteBuffer).toHaveBeenCalled();
    expect(URL.createObjectURL).toHaveBeenCalled();
  });

  it('sets download filename on anchor and clicks it', async () => {
    const anchor = { href: '', download: '', click: mockClick };
    vi.spyOn(document, 'createElement').mockReturnValue(anchor as never);
    const wb = new MockWorkbook() as never;
    await downloadWorkbook(wb, 'relatorio.xlsx');
    expect(anchor.download).toBe('relatorio.xlsx');
    expect(mockClick).toHaveBeenCalled();
  });

  it('revokes object URL after click', async () => {
    const wb = new MockWorkbook() as never;
    await downloadWorkbook(wb, 'file.xlsx');
    expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:url');
  });
});

describe('buildTabularWorkbook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const mockWs = { columns: [] as never[], addRow: mockAddRow };
    mockAddWorksheet.mockReturnValue(mockWs);
    MockWorkbook.mockImplementation(function (this: Record<string, unknown>) {
      this.addWorksheet = mockAddWorksheet;
      this.xlsx = { writeBuffer: mockWriteBuffer };
    });
  });

  it('creates a Workbook and adds a worksheet', async () => {
    await buildTabularWorkbook('Sheet1', ['Col A', 'Col B'], []);
    expect(MockWorkbook).toHaveBeenCalled();
    expect(mockAddWorksheet).toHaveBeenCalledWith('Sheet1');
  });

  it('adds rows for each data row', async () => {
    await buildTabularWorkbook(
      'Data',
      ['Name', 'Age'],
      [
        ['Alice', 30],
        ['Bob', 25],
      ]
    );
    expect(mockAddRow).toHaveBeenCalledTimes(2);
    expect(mockAddRow).toHaveBeenCalledWith(['Alice', 30]);
    expect(mockAddRow).toHaveBeenCalledWith(['Bob', 25]);
  });

  it('truncates sheet name at 31 characters', async () => {
    await buildTabularWorkbook('A'.repeat(40), ['Col'], []);
    expect(mockAddWorksheet).toHaveBeenCalledWith('A'.repeat(31));
  });

  it('uses Sheet1 when name is empty', async () => {
    await buildTabularWorkbook('', ['Col'], []);
    expect(mockAddWorksheet).toHaveBeenCalledWith('Sheet1');
  });

  // Item outros-0431: a largura era calculada com `headers.indexOf(h)` para
  // cada celula (O(n*m*h)). Agora usa o indice da coluna do proprio map.
  it('calcula a largura pelo indice da coluna, sem indexOf por celula', async () => {
    const ws = { columns: [] as never[], addRow: mockAddRow };
    mockAddWorksheet.mockReturnValue(ws);
    const spy = vi.spyOn(Array.prototype, 'indexOf');

    await buildTabularWorkbook(
      'S',
      ['Nome', 'Cargo'],
      [
        ['Ana Beatriz Silva', 'Analista'],
        ['Bruno', 'Gerente de Projetos Senior'],
      ]
    );

    const buscaPorNome = spy.mock.calls.filter(([alvo]) => alvo === 'Nome' || alvo === 'Cargo');
    spy.mockRestore();

    expect(buscaPorNome).toHaveLength(0);
    // 'Ana Beatriz Silva' (17) vence o header 'Nome' (4); +2 de padding.
    expect(ws.columns[0]).toMatchObject({ width: 17 + 2 });
    // 'Gerente de Projetos Senior' (26) vence 'Cargo' (5); +2.
    expect(ws.columns[1]).toMatchObject({ width: 26 + 2 });
  });

  it('sets columns with correct headers', async () => {
    const ws = { columns: [] as never[], addRow: mockAddRow };
    mockAddWorksheet.mockReturnValue(ws);
    await buildTabularWorkbook('S', ['Name', 'Age'], []);
    expect(ws.columns[0]).toMatchObject({ header: 'Name', key: 'Name' });
    expect(ws.columns[1]).toMatchObject({ header: 'Age', key: 'Age' });
  });
});
