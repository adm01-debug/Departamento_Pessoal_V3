import { describe, it, expect, vi, beforeEach } from 'vitest';
import { telemetriaService, TETO_LINHAS_TELEMETRIA } from '../telemetriaService';

const { mockFrom, mockRpc } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...a: unknown[]) => mockFrom(...a),
    rpc: (...a: unknown[]) => mockRpc(...a),
  },
}));

const DE = '2026-12-08T00:00:00.000Z';
const ATE = '2026-12-09T00:00:00.000Z';

describe('telemetriaService.listar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: [], error: null });
  });

  it('chama a RPC dp_telemetria_listar e NUNCA a tabela query_telemetry', async () => {
    await telemetriaService.listar({ de: DE, ate: ATE });

    expect(mockRpc).toHaveBeenCalledWith('dp_telemetria_listar', {
      _de: DE,
      _ate: ATE,
      _severidade: null,
      _limite: 500,
    });
    // A tabela é service-role (migration 20260912209000): ler direto devolve 42501.
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('repassa a severidade quando a tela filtra', async () => {
    await telemetriaService.listar({ de: DE, ate: ATE, severidade: 'very_slow' });
    expect(mockRpc.mock.calls[0][1]).toMatchObject({ _severidade: 'very_slow' });
  });

  it('nunca pede mais linhas que o teto que o servidor aplica', async () => {
    await telemetriaService.listar({ de: DE, ate: ATE, limite: 999_999 });
    expect(mockRpc.mock.calls[0][1]).toMatchObject({ _limite: TETO_LINHAS_TELEMETRIA });
  });

  it('devolve as linhas da RPC', async () => {
    mockRpc.mockResolvedValue({
      data: [{ id: 'a', operation: 'select', duration_ms: 1200, severity: 'slow', created_at: DE }],
      error: null,
    });
    const linhas = await telemetriaService.listar({ de: DE, ate: ATE });
    expect(linhas).toHaveLength(1);
    expect(linhas[0].id).toBe('a');
  });

  it('propaga o erro da RPC em vez de devolver lista vazia', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'telemetria: somente admin' } });
    await expect(telemetriaService.listar({ de: DE, ate: ATE })).rejects.toMatchObject({
      message: 'telemetria: somente admin',
    });
  });

  it('trata data nula como lista vazia', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    await expect(telemetriaService.listar({ de: DE, ate: ATE })).resolves.toEqual([]);
  });
});

describe('telemetriaService.purgar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('chama dp_telemetria_purgar com o corte e devolve o número removido', async () => {
    mockRpc.mockResolvedValue({ data: 7, error: null });
    const removidas = await telemetriaService.purgar(DE);

    expect(mockRpc).toHaveBeenCalledWith('dp_telemetria_purgar', { _antes: DE });
    expect(removidas).toBe(7);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('propaga a recusa do servidor (corte recente ou não-admin)', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'telemetria: o corte da purga precisa ser anterior a 24h' },
    });
    await expect(telemetriaService.purgar(DE)).rejects.toMatchObject({
      message: 'telemetria: o corte da purga precisa ser anterior a 24h',
    });
  });

  it('devolve 0 quando o servidor não manda número', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    await expect(telemetriaService.purgar(DE)).resolves.toBe(0);
  });
});
