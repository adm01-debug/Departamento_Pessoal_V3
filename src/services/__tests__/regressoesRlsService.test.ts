import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/integrations/supabase/client';
import {
  LIMITE_REGRESSOES,
  chaveRegressao,
  gerarCsvRegressoes,
  listarRegressoesRls,
  montarPanorama,
  type RegressaoRls,
} from '../seguranca/regressoesRlsService';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn() },
}));

function linha(over: Partial<RegressaoRls> & { id: string; scan_at: string }): RegressaoRls {
  return {
    cmd: 'SELECT',
    created_at: over.scan_at,
    motivo: 'USING (true) - unrestricted',
    policy_name: 'paises_read',
    tabela: 'paises',
    ...over,
  };
}

function mockSelect(resposta: { data: unknown; error: unknown }) {
  const limit = vi.fn().mockResolvedValue(resposta);
  const order2 = vi.fn().mockReturnValue({ limit });
  const order1 = vi.fn().mockReturnValue({ order: order2 });
  const select = vi.fn().mockReturnValue({ order: order1 });
  vi.mocked(supabase.from).mockReturnValue({ select } as never);
  return { select, order1, order2, limit };
}

describe('regressoesRlsService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lê a varredura mais recente primeiro, respeitando o teto de linhas', async () => {
    const { select, order1, limit } = mockSelect({ data: [], error: null });

    await listarRegressoesRls();

    expect(supabase.from).toHaveBeenCalledWith('sec_policy_regressions');
    expect(select).toHaveBeenCalledWith('*');
    expect(order1).toHaveBeenCalledWith('scan_at', { ascending: false });
    expect(limit).toHaveBeenCalledWith(LIMITE_REGRESSOES);
  });

  it('propaga o erro em vez de devolver lista vazia', async () => {
    mockSelect({ data: null, error: { message: 'permission denied' } });
    await expect(listarRegressoesRls()).rejects.toMatchObject({ message: 'permission denied' });
  });

  it('separa a varredura atual, as novas e as corrigidas', () => {
    const hoje = '2026-12-06T04:00:00.000Z';
    const ontem = '2026-12-05T04:00:00.000Z';
    const dados = [
      linha({ id: '1', scan_at: hoje, tabela: 'paises' }),
      linha({ id: '2', scan_at: hoje, tabela: 'cargos', policy_name: 'cargos_read' }),
      linha({ id: '3', scan_at: ontem, tabela: 'paises' }),
      linha({ id: '4', scan_at: ontem, tabela: 'bancos', policy_name: 'bancos_read' }),
    ];

    const p = montarPanorama(dados);

    expect(p.ultimoScan).toBe(hoje);
    expect(p.scanAnterior).toBe(ontem);
    expect(p.achados.map((l) => l.id)).toEqual(['1', '2']);
    expect(p.novas.map((l) => l.tabela)).toEqual(['cargos']);
    expect(p.corrigidas.map((l) => l.tabela)).toEqual(['bancos']);
    expect(p.historico).toEqual([
      { scan_at: hoje, total: 2 },
      { scan_at: ontem, total: 2 },
    ]);
    expect(p.janelaCompleta).toBe(true);
  });

  it('não inventa comparação quando só existe uma varredura', () => {
    const p = montarPanorama([linha({ id: '1', scan_at: '2026-12-06T04:00:00.000Z' })]);
    expect(p.scanAnterior).toBeNull();
    expect(p.novas).toEqual([]);
    expect(p.corrigidas).toEqual([]);
  });

  it('marca a janela como incompleta quando o teto de linhas é atingido', () => {
    const dados = Array.from({ length: 3 }, (_, i) => linha({ id: String(i), scan_at: '2026-12-06T04:00:00.000Z' }));
    expect(montarPanorama(dados, 3).janelaCompleta).toBe(false);
  });

  it('devolve panorama vazio sem varredura alguma', () => {
    const p = montarPanorama([]);
    expect(p.ultimoScan).toBeNull();
    expect(p.achados).toEqual([]);
    expect(p.historico).toEqual([]);
  });

  it('distingue políticas pela combinação tabela/política/operação/motivo', () => {
    const base = linha({ id: '1', scan_at: '2026-12-06T04:00:00.000Z' });
    expect(chaveRegressao(base)).toBe('paises|paises_read|SELECT|USING (true) - unrestricted');
    expect(chaveRegressao({ ...base, cmd: null })).toBe('paises|paises_read||USING (true) - unrestricted');
  });

  it('exporta CSV com cabeçalho e ponto e vírgula', () => {
    const csv = gerarCsvRegressoes([linha({ id: '1', scan_at: '2026-12-06T04:00:00.000Z' })]);
    const [cabecalho, primeira] = csv.split('\n');
    expect(cabecalho).toBe('scan_at;tabela;policy_name;cmd;motivo');
    expect(primeira).toBe('2026-12-06T04:00:00.000Z;paises;paises_read;SELECT;USING (true) - unrestricted');
  });
});
