import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const { mockUseQuery } = vi.hoisted(() => ({ mockUseQuery: vi.fn() }));

vi.mock('@tanstack/react-query', () => ({ useQuery: mockUseQuery }));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn() },
}));

import {
  useAlertasCriticosFerias,
  ordenarAlertasCriticos,
  resumirAlertasCriticos,
  type AlertaCriticoFerias,
} from '../useAlertasCriticosFerias';

function alerta(over: Partial<AlertaCriticoFerias>): AlertaCriticoFerias {
  return {
    periodo_aquisitivo_id: 'pa-1',
    colaborador_id: 'c-1',
    empresa_id: 'emp-1',
    colaborador: 'Fulano',
    aquisitivo_inicio: '2023-01-01',
    aquisitivo_fim: '2023-12-31',
    data_limite_concessao: '2024-12-31',
    dias_direito: 30,
    em_dobra: false,
    perdeu_direito: false,
    dias_para_limite: 10,
    severidade: 'DOBRA_IMINENTE_30',
    ...over,
  };
}

describe('useAlertasCriticosFerias', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseQuery.mockReturnValue({ data: [], isLoading: false, error: null });
  });

  it('habilita a query quando há empresa selecionada', () => {
    renderHook(() => useAlertasCriticosFerias());
    expect(mockUseQuery).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
  });

  it('usa a queryKey de alertas críticos por empresa', () => {
    renderHook(() => useAlertasCriticosFerias());
    expect(mockUseQuery).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: ['ferias', 'alertas-criticos', 'emp-1'] })
    );
  });

  it('devolve as linhas da query', () => {
    const linhas = [alerta({})];
    mockUseQuery.mockReturnValue({ data: linhas, isLoading: false, error: null });
    const { result } = renderHook(() => useAlertasCriticosFerias());
    expect(result.current.data).toEqual(linhas);
  });
});

describe('ordenarAlertasCriticos', () => {
  it('põe dobra vencida antes de iminente e ordena por dias', () => {
    const entrada = [
      alerta({ severidade: 'DOBRA_IMINENTE_60', dias_para_limite: 50, periodo_aquisitivo_id: 'b' }),
      alerta({ severidade: 'DOBRA_VENCIDA', dias_para_limite: -100, periodo_aquisitivo_id: 'c' }),
      alerta({ severidade: 'DOBRA_VENCIDA', dias_para_limite: -800, periodo_aquisitivo_id: 'd' }),
      alerta({ severidade: 'DOBRA_IMINENTE_30', dias_para_limite: 14, periodo_aquisitivo_id: 'e' }),
    ];
    const saida = ordenarAlertasCriticos(entrada);
    expect(saida.map((l) => l.periodo_aquisitivo_id)).toEqual(['d', 'c', 'e', 'b']);
  });

  it('não muta o array de entrada', () => {
    const entrada = [
      alerta({ severidade: 'DOBRA_IMINENTE_30', periodo_aquisitivo_id: 'x' }),
      alerta({ severidade: 'DOBRA_VENCIDA', periodo_aquisitivo_id: 'y' }),
    ];
    ordenarAlertasCriticos(entrada);
    expect(entrada[0].periodo_aquisitivo_id).toBe('x');
  });
});

describe('resumirAlertasCriticos', () => {
  it('conta cada severidade separadamente', () => {
    const resumo = resumirAlertasCriticos([
      alerta({ severidade: 'DOBRA_VENCIDA' }),
      alerta({ severidade: 'DOBRA_VENCIDA' }),
      alerta({ severidade: 'DOBRA_IMINENTE_30' }),
      alerta({ severidade: 'DOBRA_IMINENTE_60' }),
      alerta({ severidade: 'PAGAMENTO_ATRASADO_ART_145' }),
    ]);
    expect(resumo).toEqual({ total: 5, emDobra: 2, iminentes: 2, pagamentoAtrasado: 1 });
  });

  it('devolve zeros para lista vazia', () => {
    expect(resumirAlertasCriticos([])).toEqual({
      total: 0,
      emDobra: 0,
      iminentes: 0,
      pagamentoAtrasado: 0,
    });
  });
});
