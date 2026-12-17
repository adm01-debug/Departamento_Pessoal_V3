import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const { mockUseQuery } = vi.hoisted(() => ({ mockUseQuery: vi.fn() }));

vi.mock('@tanstack/react-query', () => ({ useQuery: mockUseQuery }));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));

import {
  useElegibilidadeAdiantamento13,
  elegibilidadeAdiantamento13,
  type ElegibilidadeAdiant13Row,
} from '../useElegibilidadeAdiantamento13';

function linha(over: Partial<ElegibilidadeAdiant13Row> = {}): ElegibilidadeAdiant13Row {
  return {
    ferias_id: 'f-1',
    empresa_id: 'emp-1',
    colaborador_id: 'c-1',
    data_inicio: '2026-07-01',
    ano_exercicio: 2026,
    ja_solicitado: false,
    dentro_do_prazo: true,
    sem_duplicidade: true,
    ...over,
  };
}

const HOJE = new Date('2026-06-01T12:00:00Z');

describe('elegibilidadeAdiantamento13', () => {
  it('permite quando dentro do prazo, sem duplicidade e sem solicitação', () => {
    const r = elegibilidadeAdiantamento13({
      linha: linha(),
      enviadoContabilidade: false,
      hoje: HOJE,
    });
    expect(r.permitido).toBe(true);
    expect(r.motivo).toBeNull();
  });

  it('bloqueia quando já enviado à contabilidade, antes de olhar a view', () => {
    const r = elegibilidadeAdiantamento13({
      linha: undefined,
      enviadoContabilidade: true,
      hoje: HOJE,
    });
    expect(r).toMatchObject({ permitido: false, motivo: 'enviado_contabilidade' });
  });

  it('bloqueia quando a view ainda não respondeu', () => {
    const r = elegibilidadeAdiantamento13({
      linha: undefined,
      enviadoContabilidade: false,
      hoje: HOJE,
    });
    expect(r.motivo).toBe('sem_dados');
  });

  it('bloqueia quando já solicitado', () => {
    const r = elegibilidadeAdiantamento13({
      linha: linha({ ja_solicitado: true }),
      enviadoContabilidade: false,
      hoje: HOJE,
    });
    expect(r.motivo).toBe('ja_solicitado');
  });

  it('bloqueia quando há duplicidade no ano-exercício', () => {
    const r = elegibilidadeAdiantamento13({
      linha: linha({ sem_duplicidade: false }),
      enviadoContabilidade: false,
      hoje: HOJE,
    });
    expect(r.motivo).toBe('duplicidade_no_ano');
    expect(r.explicacao).toMatch(/já recebeu o adiantamento/i);
  });

  it('bloqueia por prazo quando passou de 31/jan e as férias ainda não começaram', () => {
    const r = elegibilidadeAdiantamento13({
      linha: linha({ dentro_do_prazo: false, data_inicio: '2026-07-01' }),
      enviadoContabilidade: false,
      hoje: HOJE,
    });
    expect(r.motivo).toBe('prazo_expirado');
  });

  it('NÃO bloqueia por prazo quando as férias já começaram — espelha a RPC', () => {
    const r = elegibilidadeAdiantamento13({
      linha: linha({ dentro_do_prazo: false, data_inicio: '2026-05-01' }),
      enviadoContabilidade: false,
      hoje: HOJE,
    });
    expect(r.permitido).toBe(true);
  });

  it('trata férias que começam hoje como já iniciadas', () => {
    const r = elegibilidadeAdiantamento13({
      linha: linha({ dentro_do_prazo: false, data_inicio: '2026-06-01' }),
      enviadoContabilidade: false,
      hoje: HOJE,
    });
    expect(r.permitido).toBe(true);
  });

  it('não bloqueia quando a data de início é nula — a RPC também não bloqueia', () => {
    const r = elegibilidadeAdiantamento13({
      linha: linha({ dentro_do_prazo: false, data_inicio: null }),
      enviadoContabilidade: false,
      hoje: HOJE,
    });
    expect(r.permitido).toBe(true);
  });
});

describe('useElegibilidadeAdiantamento13', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseQuery.mockReturnValue({ data: {}, isLoading: false });
  });

  it('usa a queryKey de elegibilidade por empresa', () => {
    renderHook(() => useElegibilidadeAdiantamento13());
    expect(mockUseQuery).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: ['ferias', 'elegibilidade-adiant13', 'emp-1'] })
    );
  });

  it('habilita a query quando há empresa', () => {
    renderHook(() => useElegibilidadeAdiantamento13());
    expect(mockUseQuery).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
  });
});
