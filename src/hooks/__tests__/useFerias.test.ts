import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Insertable } from '@/integrations/supabase/database.types';

const feriasPayload: Insertable<'ferias'> = {
  colaborador_id: 'col-1',
  periodo_aquisitivo_id: 'pa-1',
  data_inicio: '2026-11-01',
  data_fim: '2026-11-30',
  dias_gozo: 30,
  salario_base: 3000,
  valor_ferias: 3000,
  valor_terco: 1000,
  valor_total: 4000,
  valor_liquido: 4000,
};

const {
  mockListSolicitacoes,
  mockCriar,
  mockAtualizar,
  mockExcluir,
  mockAprovarGestor,
  mockAprovarRH,
  mockToastSuccess,
  mockToastError,
} = vi.hoisted(() => ({
  mockListSolicitacoes: vi.fn(),
  mockCriar: vi.fn(),
  mockAtualizar: vi.fn(),
  mockExcluir: vi.fn(),
  mockAprovarGestor: vi.fn(),
  mockAprovarRH: vi.fn(),
  mockToastSuccess: vi.fn(),
  mockToastError: vi.fn(),
}));

vi.mock('@/services', () => ({
  feriasService: {
    listSolicitacoes: mockListSolicitacoes,
    criar: mockCriar,
    atualizar: mockAtualizar,
    excluir: mockExcluir,
    aprovarGestor: mockAprovarGestor,
    aprovarRH: mockAprovarRH,
  },
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

vi.mock('@/utils/auditLogger', () => ({
  auditLogger: { log: vi.fn() },
}));

const { mockCalcularFerias, mockToastWarning } = vi.hoisted(() => ({
  mockCalcularFerias: vi.fn().mockResolvedValue({}),
  mockToastWarning: vi.fn(),
}));
vi.mock('@/services/edgeFunctionsService', () => ({
  edgeFunctionsService: { calcularFerias: mockCalcularFerias },
}));

vi.mock('sonner', () => ({
  toast: { success: mockToastSuccess, error: mockToastError, warning: mockToastWarning },
}));

import { useFerias } from '../useFerias';

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useFerias', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListSolicitacoes.mockResolvedValue({ data: [], count: 0 });
  });

  it('returns empty ferias and zero count initially', async () => {
    const { result } = renderHook(() => useFerias(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.ferias).toEqual([]);
    expect(result.current.totalCount).toBe(0);
  });

  it('calls listSolicitacoes with empresaId', async () => {
    const { result } = renderHook(() => useFerias(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockListSolicitacoes).toHaveBeenCalledWith('emp-1', undefined);
  });

  it('returns ferias data from service', async () => {
    mockListSolicitacoes.mockResolvedValue({ data: [{ id: 'f1', status: 'pendente' }], count: 1 });
    const { result } = renderHook(() => useFerias(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.ferias).toEqual([{ id: 'f1', status: 'pendente' }]);
    expect(result.current.totalCount).toBe(1);
  });

  it('create injects empresa_id into payload', async () => {
    mockCriar.mockResolvedValue({ ...feriasPayload, id: 'f1', dias_abono: 0 });
    const { result } = renderHook(() => useFerias(), { wrapper });

    await act(async () => {
      await result.current.create(feriasPayload);
    });

    expect(mockCriar).toHaveBeenCalledWith(expect.objectContaining({ colaborador_id: 'col-1', empresa_id: 'emp-1' }));
  });

  it('create shows success toast', async () => {
    mockCriar.mockResolvedValue({ ...feriasPayload, id: 'f1', dias_abono: 0 });
    const { result } = renderHook(() => useFerias(), { wrapper });

    await act(async () => {
      await result.current.create(feriasPayload);
    });

    await waitFor(() => expect(mockToastSuccess).toHaveBeenCalledWith('Solicitação de férias criada com sucesso'));
  });

  it('o servidor refaz o recibo com a média de horas extras; se falhar, avisa', async () => {
    mockCriar.mockResolvedValue({ ...feriasPayload, id: 'f1', dias_abono: 0 });
    const { result } = renderHook(() => useFerias(), { wrapper });
    await act(async () => {
      await result.current.create(feriasPayload);
    });
    expect(mockCalcularFerias).toHaveBeenCalledWith({
      ferias_id: 'f1',
      colaborador_id: 'col-1',
      periodo_aquisitivo_id: 'pa-1',
      salario_base: 3000,
      dias_ferias: 30,
      dias_abono: 0,
      competencia: '2026-11',
    });

    mockCalcularFerias.mockRejectedValueOnce(new Error('sem permissão'));
    await act(async () => {
      await result.current.create(feriasPayload);
    });
    await waitFor(() =>
      expect(mockToastWarning).toHaveBeenCalledWith(expect.stringContaining('Falta o RH conferir a média'))
    );
  });

  it('update calls feriasService.atualizar with id and data', async () => {
    mockAtualizar.mockResolvedValue({ id: 'f1' });
    const { result } = renderHook(() => useFerias(), { wrapper });

    await act(async () => {
      await result.current.update({ id: 'f1', data: { status: 'aprovada' } });
    });

    expect(mockAtualizar).toHaveBeenCalledWith('f1', { status: 'aprovada' }, 'emp-1');
    await waitFor(() => expect(mockToastSuccess).toHaveBeenCalledWith('Solicitação de férias atualizada'));
  });

  it('remove calls feriasService.excluir with id', async () => {
    mockExcluir.mockResolvedValue(undefined);
    const { result } = renderHook(() => useFerias(), { wrapper });

    await act(async () => {
      await result.current.remove('f1');
    });

    expect(mockExcluir).toHaveBeenCalledWith('f1', 'emp-1');
    await waitFor(() => expect(mockToastSuccess).toHaveBeenCalledWith('Solicitação de férias excluída'));
  });

  it('shows error toast when create fails', async () => {
    mockCriar.mockRejectedValue(new Error('server error'));
    const { result } = renderHook(() => useFerias(), { wrapper });

    await act(async () => {
      await result.current.create(feriasPayload).catch(() => {});
    });

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith(expect.stringContaining('server error')));
  });
});
