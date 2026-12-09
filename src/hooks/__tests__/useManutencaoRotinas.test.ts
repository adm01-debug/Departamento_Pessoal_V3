import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * As regras provadas aqui são de negócio, não de encanamento:
 *  1. executar rotina exige papel admin — sem admin a edge nem é chamada;
 *  2. nada executa sozinho: montar o hook não dispara rotina nenhuma;
 *  3. o resultado informa quantas linhas foram afetadas, e rotina `void` nunca
 *     vira "0 linhas";
 *  4. o painel separa a execução automática (cron do banco) da manual.
 */

const { estadoMock, executarMock, authState, toastSuccess, toastError } = vi.hoisted(() => ({
  estadoMock: vi.fn(),
  executarMock: vi.fn(),
  authState: { value: { isAdmin: true, isReady: true } },
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/services/edgeFunctionsService', () => ({
  edgeFunctionsService: {
    estadoManutencao: estadoMock,
    executarRotinaManutencao: executarMock,
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => authState.value }));
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));

import { useManutencaoRotinas } from '../useManutencaoRotinas';
import { ERRO_EXECUTAR_EXIGE_ADMIN } from '@/schemas/manutencaoObservabilidade';

const ESTADO = {
  rotinas: [
    {
      id: 'purgar_ferias_reconciliacao_logs_antigos',
      job_cron: 'purgar_ferias_reconciliacao_logs_diario',
      cron_ativo: true,
      cron_schedule: '15 7 * * *',
      cron_ultima_execucao: '2026-12-09T07:15:00Z',
      cron_ultimo_status: 'succeeded',
      cron_ultimo_erro: null,
      ultima_execucao_manual: { quando: '2026-12-08T18:00:00Z', por: 'admin-1', linhas_afetadas: 7 },
    },
    {
      id: 'cleanup_ciencia_rate_limits',
      job_cron: 'cleanup-ciencia-rate-limits',
      cron_ativo: true,
      cron_schedule: '0 7 * * *',
      cron_ultima_execucao: '2026-12-09T07:00:00Z',
      cron_ultimo_status: 'succeeded',
      cron_ultimo_erro: null,
      ultima_execucao_manual: null,
    },
  ],
  acesso_bancario_total: 0,
  ninebox_total: 1,
};

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return React.createElement(QueryClientProvider, { client }, children);
}

beforeEach(() => {
  vi.clearAllMocks();
  authState.value = { isAdmin: true, isReady: true };
  estadoMock.mockResolvedValue(ESTADO);
});

describe('useManutencaoRotinas — leitura do estado', () => {
  it('não executa rotina nenhuma ao montar: só lê o estado', async () => {
    const { result } = renderHook(() => useManutencaoRotinas(), { wrapper });
    await waitFor(() => expect(result.current.rotinas[0].estado).not.toBeNull());
    expect(estadoMock).toHaveBeenCalledTimes(1);
    expect(executarMock).not.toHaveBeenCalled();
  });

  it('separa a última execução do cron da última execução pelo painel', async () => {
    const { result } = renderHook(() => useManutencaoRotinas(), { wrapper });
    await waitFor(() => expect(result.current.rotinas[0].estado).not.toBeNull());

    const purga = result.current.rotinas[0];
    expect(purga.estado?.cron_ultima_execucao).toBe('2026-12-09T07:15:00Z');
    expect(purga.estado?.ultima_execucao_manual?.linhas_afetadas).toBe(7);
    expect(result.current.rotinas[1].estado?.ultima_execucao_manual).toBeNull();
  });

  it('contagem indisponível fica null, nunca zero', async () => {
    estadoMock.mockResolvedValue({ ...ESTADO, acesso_bancario_total: null });
    const { result } = renderHook(() => useManutencaoRotinas(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.acessoBancarioTotal).toBeNull();
  });
});

describe('useManutencaoRotinas — executar exige admin', () => {
  it('sem papel admin o botão é bloqueado e a edge não é chamada', async () => {
    authState.value = { isAdmin: false, isReady: true };
    const { result } = renderHook(() => useManutencaoRotinas(), { wrapper });

    expect(result.current.podeExecutar).toBe(false);
    expect(result.current.motivoBloqueio).toBe(ERRO_EXECUTAR_EXIGE_ADMIN);

    await act(async () => {
      await result.current.executarRotina('purgar_ferias_reconciliacao_logs_antigos').catch(() => undefined);
    });

    expect(executarMock).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('administrador'));
    // Sem admin nem o estado é consultado: a edge responderia 403.
    expect(estadoMock).not.toHaveBeenCalled();
  });
});

describe('useManutencaoRotinas — resultado da execução', () => {
  it('mostra quantas linhas foram apagadas no expurgo', async () => {
    executarMock.mockResolvedValue({
      rotina: 'purgar_ferias_reconciliacao_logs_antigos',
      devolve_contagem: true,
      linhas_afetadas: 42,
      executado_em: '2026-12-09T12:00:00Z',
    });
    const { result } = renderHook(() => useManutencaoRotinas(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.executarRotina('purgar_ferias_reconciliacao_logs_antigos');
    });

    expect(executarMock).toHaveBeenCalledWith({ rotina: 'purgar_ferias_reconciliacao_logs_antigos' });
    expect(result.current.ultimoResultado?.linhasAfetadas).toBe(42);
    expect(result.current.ultimoResultado?.mensagem).toContain('42 linhas');
    expect(toastSuccess).toHaveBeenCalledWith(expect.stringContaining('42 linhas'));
  });

  it('rotina void não é apresentada como "0 linhas"', async () => {
    executarMock.mockResolvedValue({
      rotina: 'cleanup_ciencia_rate_limits',
      devolve_contagem: false,
      linhas_afetadas: null,
      executado_em: '2026-12-09T12:00:00Z',
    });
    const { result } = renderHook(() => useManutencaoRotinas(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.executarRotina('cleanup_ciencia_rate_limits');
    });

    expect(result.current.ultimoResultado?.linhasAfetadas).toBeNull();
    expect(result.current.ultimoResultado?.mensagem).toMatch(/não devolve contagem/);
  });

  it('falha da edge não inventa resultado', async () => {
    executarMock.mockRejectedValue(new Error('A rotina de expurgo falhou e nada foi apagado'));
    const { result } = renderHook(() => useManutencaoRotinas(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.executarRotina('purgar_ferias_reconciliacao_logs_antigos').catch(() => undefined);
    });

    expect(result.current.ultimoResultado).toBeNull();
    expect(toastError).toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
  });
});
