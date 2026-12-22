import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockInvoke, mockBuscarCbo, mockBuscarCnae } = vi.hoisted(() => ({
  mockInvoke: vi.fn(),
  mockBuscarCbo: vi.fn(),
  mockBuscarCnae: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: (...a: unknown[]) => mockInvoke(...a) } },
}));

vi.mock('../catalogoReferenciaService', () => ({
  buscarCbo: (...a: unknown[]) => mockBuscarCbo(...a),
  buscarCnae: (...a: unknown[]) => mockBuscarCnae(...a),
}));

import { getIRRFTable, getINSSTable, buscarCBO, buscarCNAE, invalidateDomainCache } from '../dominioService';

describe('dominioService — faixas por exercício', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidateDomainCache();
  });

  it('getINSSTable devolve só as faixas do ano pedido', async () => {
    mockInvoke.mockResolvedValue({
      data: {
        data: [
          { ano: 2025, faixa: '1ª faixa', limite: 1518.0, aliquota: 0.075, teto: null },
          { ano: 2026, faixa: '1ª faixa', limite: 1621.0, aliquota: 0.075, teto: null },
        ],
      },
      error: null,
    });

    const faixas = await getINSSTable(2026);

    expect(faixas).toEqual([{ ano: 2026, faixa: '1ª faixa', limite: 1621.0, aliquota: 0.075, teto: null }]);
  });

  it('getIRRFTable sem ano usa o ano corrente', async () => {
    const anoAtual = new Date().getFullYear();
    mockInvoke.mockResolvedValue({
      data: { data: [{ ano: anoAtual, faixa: '1ª faixa', limite: 2428.8, aliquota: 0, deducao: 0 }] },
      error: null,
    });

    const faixas = await getIRRFTable();

    expect(faixas[0].ano).toBe(anoAtual);
  });

  it('tabela cacheada não repete a chamada à edge dentro do TTL', async () => {
    mockInvoke.mockResolvedValue({ data: { data: [] }, error: null });

    await getINSSTable(2026);
    await getINSSTable(2026);

    expect(mockInvoke).toHaveBeenCalledTimes(1);
  });

  it('buscarCBO filtra na tabela em vez de baixar o catálogo pela edge', async () => {
    mockBuscarCbo.mockResolvedValue([
      { codigo: '2524-05', descricao: 'Analista de recursos humanos', complemento: 'PROFISSIONAIS' },
    ]);

    const linhas = await buscarCBO('2524');

    expect(mockBuscarCbo).toHaveBeenCalledWith('2524', 20);
    expect(mockInvoke).not.toHaveBeenCalled();
    expect(linhas[0]).toEqual({ codigo: '2524-05', descricao: 'Analista de recursos humanos', grupo: 'PROFISSIONAIS' });
  });

  it('buscarCNAE mapeia subclasse e não dispara com menos de 2 caracteres', async () => {
    mockBuscarCnae.mockResolvedValue([{ codigo: '4929-9/02', descricao: 'Transporte', complemento: '4929902' }]);

    expect(await buscarCNAE('4')).toEqual([]);
    expect(mockBuscarCnae).not.toHaveBeenCalled();

    const linhas = await buscarCNAE('4929');
    expect(linhas[0].subclasse).toBe('4929902');
  });

  it('exercícios diferentes não compartilham a mesma entrada de cache', async () => {
    mockInvoke.mockResolvedValue({ data: { data: [] }, error: null });

    await getINSSTable(2025);
    await getINSSTable(2026);

    expect(mockInvoke).toHaveBeenCalledTimes(2);
    expect(mockInvoke.mock.calls[1][1]).toEqual({ body: { type: 'inss', ano: 2026 } });
  });

  it('invalidar o tipo limpa também as faixas em cache por exercício', async () => {
    mockInvoke.mockResolvedValue({ data: { data: [] }, error: null });

    await getINSSTable(2026);
    invalidateDomainCache('inss');
    await getINSSTable(2026);

    expect(mockInvoke).toHaveBeenCalledTimes(2);
  });
});
