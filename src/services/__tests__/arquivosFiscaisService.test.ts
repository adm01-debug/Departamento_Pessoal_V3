import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  formatarBytes,
  listarGeracoesAej,
  listarGeracoesAfd,
  listarImportacoesAfdt,
  tomDoStatus,
  LIMITE_HISTORICO,
} from '../relogio/arquivosFiscaisService';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => mockFrom(...a) },
}));

/** Encadeamento real usado pelo service: from().select().eq().order().limit(). */
function setupLista(data: unknown, error: { message: string } | null = null) {
  const limit = vi.fn().mockResolvedValue({ data, error });
  const order = vi.fn().mockReturnValue({ limit });
  const eq = vi.fn().mockReturnValue({ order });
  const select = vi.fn().mockReturnValue({ eq });
  mockFrom.mockReturnValue({ select });
  return { select, eq, order, limit };
}

describe('arquivosFiscaisService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lista AFD da empresa, do mais recente para o mais antigo', async () => {
    const linha = { id: 'a1', empresa_id: 'e1', status: 'gerado' };
    const { eq, order, limit } = setupLista([linha]);

    await expect(listarGeracoesAfd('e1')).resolves.toEqual([linha]);

    expect(mockFrom).toHaveBeenCalledWith('afd_geracoes');
    expect(eq).toHaveBeenCalledWith('empresa_id', 'e1');
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(limit).toHaveBeenCalledWith(LIMITE_HISTORICO);
  });

  it('lista AEJ da empresa', async () => {
    setupLista([]);
    await expect(listarGeracoesAej('e1')).resolves.toEqual([]);
    expect(mockFrom).toHaveBeenCalledWith('aej_geracoes');
  });

  it('lista importações do relógio', async () => {
    setupLista([]);
    await expect(listarImportacoesAfdt('e1')).resolves.toEqual([]);
    expect(mockFrom).toHaveBeenCalledWith('afdt_importacoes');
  });

  // Erro de leitura não pode virar lista vazia: a tela mostraria "nenhum AFD
  // emitido" para uma empresa que tem AFD emitido.
  it('propaga erro do PostgREST em vez de devolver lista vazia', async () => {
    setupLista(null, { message: 'permission denied' });
    await expect(listarGeracoesAfd('e1')).rejects.toMatchObject({ message: 'permission denied' });
  });

  describe('tomDoStatus', () => {
    it('mapeia o domínio real das três tabelas', () => {
      expect(tomDoStatus('gerado')).toBe('ok');
      expect(tomDoStatus('concluido')).toBe('ok');
      expect(tomDoStatus('erro')).toBe('erro');
      expect(tomDoStatus('parcial')).toBe('parcial');
      expect(tomDoStatus('gerando')).toBe('andamento');
      expect(tomDoStatus('processando')).toBe('andamento');
      expect(tomDoStatus(null)).toBe('andamento');
    });
  });

  describe('formatarBytes', () => {
    it('não inventa tamanho quando a coluna é nula', () => {
      expect(formatarBytes(null)).toBe('—');
    });

    it('escala B, KB e MB', () => {
      expect(formatarBytes(512)).toBe('512 B');
      expect(formatarBytes(2048)).toBe('2.0 KB');
      expect(formatarBytes(3 * 1024 * 1024)).toBe('3.0 MB');
    });
  });
});
