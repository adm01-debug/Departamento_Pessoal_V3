import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockRemove, mockUpload, mockError } = vi.hoisted(() => ({
  mockRemove: vi.fn(),
  mockUpload: vi.fn(),
  mockError: vi.fn(),
}));

vi.mock('@/services/documentUploadService', () => ({
  uploadDocumentFile: mockUpload,
  removeDocumentFile: mockRemove,
  getDocumentSignedUrl: vi.fn(),
}));
vi.mock('@/services/loggerService', () => ({ loggerService: { error: mockError } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));

import { anexarDigitalizacao } from '../espelhosPapelService';

describe('espelhosPapelService — rollback do upload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('HK-23: registra o órfão de Storage quando o rollback falha, sem esconder o erro original', async () => {
    mockUpload.mockResolvedValue({ storage_path: 'e1/c1/2026-01.pdf', publicUrl: 'x' });
    mockRemove.mockRejectedValue(new Error('storage fora do ar'));

    await expect(anexarDigitalizacao('e1', 'c1', '2026-01', new File(['x'], 'a.pdf'))).rejects.toThrow();

    expect(mockRemove).toHaveBeenCalledWith(expect.any(String), 'e1/c1/2026-01.pdf');
    expect(mockError).toHaveBeenCalledTimes(1);
    const [mensagem, contexto] = mockError.mock.calls[0];
    expect(mensagem).toMatch(/STORAGE_ORFAO/);
    expect(contexto).toMatchObject({ path: 'e1/c1/2026-01.pdf' });
    expect(String(contexto.erro)).toMatch(/storage fora do ar/);
  });
});
