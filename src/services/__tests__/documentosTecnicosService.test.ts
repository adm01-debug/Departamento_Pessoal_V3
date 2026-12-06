import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  listarLaudosLtcat,
  listarOrdensServico,
  medidasDoTexto,
  riscoParaAgenteNocivo,
  riscoParaItemOs,
  tipoAgenteDaCategoria,
  urlDocumentoSst,
  BUCKET_SST,
} from '../sst/documentosTecnicosService';

const { mockFrom, mockStorageFrom, createSignedUrl } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockStorageFrom: vi.fn(),
  createSignedUrl: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...a: unknown[]) => mockFrom(...a),
    storage: { from: (...a: unknown[]) => mockStorageFrom(...a) },
  },
}));

function setupLista(data: unknown, error: { message: string } | null = null) {
  const order = vi.fn().mockResolvedValue({ data, error });
  const eq = vi.fn().mockReturnValue({ order });
  const select = vi.fn().mockReturnValue({ eq });
  mockFrom.mockReturnValue({ select });
  return { select, eq, order };
}

const RISCO = {
  id: 'r1',
  empresa_id: 'e1',
  local_id: null,
  categoria: 'Ergonômico',
  agente: 'Levantamento manual de carga',
  intensidade_concentracao: '18 kg',
  limite_tolerancia: '23 kg',
  tecnica_utilizada: 'NIOSH',
  created_at: '2026-11-01T00:00:00.000Z',
};

describe('documentosTecnicosService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStorageFrom.mockReturnValue({ createSignedUrl });
  });

  it('lista OS da empresa, mais recentes primeiro', async () => {
    const { eq, order } = setupLista([{ id: 'os1' }]);
    await expect(listarOrdensServico('e1')).resolves.toEqual([{ id: 'os1' }]);
    expect(mockFrom).toHaveBeenCalledWith('sst_ordens_servico');
    expect(eq).toHaveBeenCalledWith('empresa_id', 'e1');
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('lista LTCAT da empresa', async () => {
    setupLista([]);
    await expect(listarLaudosLtcat('e1')).resolves.toEqual([]);
    expect(mockFrom).toHaveBeenCalledWith('sst_ltcat_laudos');
  });

  it('propaga erro de leitura em vez de devolver lista vazia', async () => {
    setupLista(null, { message: 'permission denied' });
    await expect(listarOrdensServico('e1')).rejects.toMatchObject({ message: 'permission denied' });
  });

  it('assina URL do PDF no bucket privado por 5 minutos', async () => {
    createSignedUrl.mockResolvedValue({ data: { signedUrl: 'https://x/y.pdf' }, error: null });
    await expect(urlDocumentoSst('e1/os/1.pdf')).resolves.toBe('https://x/y.pdf');
    expect(mockStorageFrom).toHaveBeenCalledWith(BUCKET_SST);
    expect(createSignedUrl).toHaveBeenCalledWith('e1/os/1.pdf', 300);
  });

  it('falha explícita quando o storage não devolve URL', async () => {
    createSignedUrl.mockResolvedValue({ data: null, error: null });
    await expect(urlDocumentoSst('e1/os/1.pdf')).rejects.toThrow(/link do documento/);
  });

  describe('mapeamento do inventário de riscos', () => {
    it('tira o acento da categoria para o enum da edge', () => {
      expect(tipoAgenteDaCategoria('Físico')).toBe('fisico');
      expect(tipoAgenteDaCategoria('Químico')).toBe('quimico');
      expect(tipoAgenteDaCategoria('Biológico')).toBe('biologico');
      expect(tipoAgenteDaCategoria('Ergonômico')).toBe('ergonomico');
    });

    // 'Acidente' existe no cadastro e não existe no enum do LTCAT: vai sem
    // tipo em vez de ser classificado como outra coisa.
    it('não classifica "Acidente" como agente do LTCAT', () => {
      expect(tipoAgenteDaCategoria('Acidente')).toBeUndefined();
      expect(riscoParaAgenteNocivo({ ...RISCO, categoria: 'Acidente' })).not.toHaveProperty('tipo');
    });

    it('risco vira item de OS com categoria, agente e nível', () => {
      expect(riscoParaItemOs(RISCO)).toEqual({
        tipo: 'Ergonômico',
        descricao: 'Levantamento manual de carga',
        nivel: '18 kg',
      });
    });

    it('risco vira agente nocivo com medição, limite e técnica', () => {
      expect(riscoParaAgenteNocivo(RISCO)).toEqual({
        agente: 'Levantamento manual de carga',
        tipo: 'ergonomico',
        limite_tolerancia: '23 kg',
        medicao: '18 kg',
        tecnica_medicao: 'NIOSH',
      });
    });

    it('campos vazios do cadastro não entram no payload', () => {
      expect(riscoParaAgenteNocivo({ ...RISCO, limite_tolerancia: null, tecnica_utilizada: null })).toEqual({
        agente: 'Levantamento manual de carga',
        tipo: 'ergonomico',
        medicao: '18 kg',
      });
      expect(riscoParaItemOs({ ...RISCO, intensidade_concentracao: null })).not.toHaveProperty('nivel');
    });
  });

  describe('medidasDoTexto', () => {
    it('uma medida por linha, sem linhas vazias', () => {
      expect(medidasDoTexto('Cinto NR-35\n\n  Treinamento anual  \n')).toEqual(['Cinto NR-35', 'Treinamento anual']);
    });

    it('texto vazio não gera medida', () => {
      expect(medidasDoTexto('   \n  ')).toEqual([]);
    });
  });
});
