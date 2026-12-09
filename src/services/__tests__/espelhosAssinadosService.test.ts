import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  competenciaBr,
  listarEspelhosAssinados,
  listarRevogacoes,
  revogarEspelho,
  situacaoDoEspelho,
  verificarEspelho,
  MOTIVO_REVOGACAO_MIN,
} from '../ponto/espelhosAssinadosService';

const { mockFrom, mockRpc } = vi.hoisted(() => ({ mockFrom: vi.fn(), mockRpc: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => mockFrom(...a), rpc: (...a: unknown[]) => mockRpc(...a) },
}));

function setupLista(data: unknown, error: { message: string } | null = null) {
  const chamadas: { metodo: string; args: unknown[] }[] = [];
  const builder: Record<string, unknown> = {};
  for (const m of ['eq', 'in']) {
    builder[m] = (...args: unknown[]) => {
      chamadas.push({ metodo: m, args });
      return builder;
    };
  }
  builder.order = (...args: unknown[]) => {
    chamadas.push({ metodo: 'order', args });
    return Promise.resolve({ data, error });
  };
  builder.select = (...args: unknown[]) => {
    chamadas.push({ metodo: 'select', args });
    return builder;
  };
  mockFrom.mockReturnValue(builder);
  return chamadas;
}

describe('espelhosAssinadosService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lista os espelhos da empresa, mais recentes primeiro', async () => {
    const chamadas = setupLista([{ id: 'esp-1' }]);
    await expect(listarEspelhosAssinados('empresa-1')).resolves.toEqual([{ id: 'esp-1' }]);
    expect(mockFrom).toHaveBeenCalledWith('ponto_espelhos_assinados');
    expect(chamadas).toContainEqual({ metodo: 'eq', args: ['empresa_id', 'empresa-1'] });
    expect(chamadas).toContainEqual({ metodo: 'order', args: ['created_at', { ascending: false }] });
  });

  // Sem isso, "permission denied" da RLS apareceria como "nenhum espelho".
  it('propaga erro de leitura em vez de devolver lista vazia', async () => {
    setupLista(null, { message: 'permission denied' });
    await expect(listarEspelhosAssinados('empresa-1')).rejects.toMatchObject({ message: 'permission denied' });
  });

  it('busca revogações só dos espelhos informados', async () => {
    const chamadas = setupLista([{ espelho_id: 'esp-1', motivo: 'batidas corrigidas' }]);
    await listarRevogacoes(['esp-1', 'esp-2']);
    expect(chamadas).toContainEqual({ metodo: 'in', args: ['espelho_id', ['esp-1', 'esp-2']] });
  });

  // `.in('espelho_id', [])` devolveria tudo o que a RLS permite.
  it('sem espelhos não consulta revogações', async () => {
    await expect(listarRevogacoes([])).resolves.toEqual([]);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('verificação devolve o comparativo de hash da RPC', async () => {
    mockRpc.mockResolvedValue({
      data: { espelho_id: 'esp-1', integro: false, total_batidas_original: 42, total_batidas_atual: 41 },
      error: null,
    });
    await expect(verificarEspelho('esp-1')).resolves.toMatchObject({ integro: false, total_batidas_atual: 41 });
    expect(mockRpc).toHaveBeenCalledWith('verificar_espelho_ponto', { _espelho_id: 'esp-1' });
  });

  it('verificação sem resultado falha explicitamente', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    await expect(verificarEspelho('esp-1')).rejects.toThrow(/não devolveu resultado/);
  });

  it('revoga enviando motivo aparado e o user agent', async () => {
    mockRpc.mockResolvedValue({ data: { success: true }, error: null });
    await revogarEspelho('esp-1', '  batidas corrigidas após acordo  ');
    expect(mockRpc).toHaveBeenCalledWith('revogar_espelho_ponto', {
      _espelho_id: 'esp-1',
      _motivo: 'batidas corrigidas após acordo',
      _user_agent: expect.any(String),
    });
  });

  // A RPC levanta exceção com menos de 5 caracteres; barrar antes evita o
  // round-trip e dá mensagem em PT-BR.
  it('motivo curto não chega ao banco', async () => {
    await expect(revogarEspelho('esp-1', 'ok')).rejects.toThrow(
      new RegExp(`pelo menos ${MOTIVO_REVOGACAO_MIN} caracteres`)
    );
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('erro da RPC de revogação sobe para a tela', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'Apenas administradores podem revogar assinaturas' } });
    await expect(revogarEspelho('esp-1', 'motivo suficiente')).rejects.toMatchObject({
      message: /Apenas administradores/,
    });
  });

  describe('situacaoDoEspelho', () => {
    it('revogado vence o hash', () => {
      expect(situacaoDoEspelho({ revogado_em: '2026-12-01T00:00:00Z', hash_sha256: 'abc' })).toBe('revogado');
    });
    it('com hash e sem revogação está assinado', () => {
      expect(situacaoDoEspelho({ revogado_em: null, hash_sha256: 'abc' })).toBe('assinado');
    });
    it('sem hash não é assinatura', () => {
      expect(situacaoDoEspelho({ revogado_em: null, hash_sha256: null })).toBe('pendente');
    });
  });

  describe('competenciaBr', () => {
    it('data de competência vira mês/ano', () => {
      expect(competenciaBr('2026-11-01')).toBe('11/2026');
      expect(competenciaBr('2026-11')).toBe('11/2026');
    });
    it('sem competência não inventa data', () => {
      expect(competenciaBr(null)).toBe('—');
      expect(competenciaBr('texto')).toBe('texto');
    });
  });
});
