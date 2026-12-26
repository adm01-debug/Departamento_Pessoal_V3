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

