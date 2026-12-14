import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/hooks/useEmpresas', async () => (await import('@/test/empresaMock')).useEmpresasMockModule());

const {
  mockListarEventos,
  mockObterEstatisticas,
  mockEnviarEvento,
  mockReenviarEvento,
  mockGerarEventosPeriodo,
  mockGerarEventosSST,
  mockGetConfig,
  mockListarCertificados,
  mockListarTransmissaoLogs,
  mockToastSuccess,
  mockToastError,
  mockToastInfo,
  mockToastWarning,
  mockHandleServerError,
} = vi.hoisted(() => ({
  mockListarEventos: vi.fn(),
  mockObterEstatisticas: vi.fn(),
  mockEnviarEvento: vi.fn(),
  mockReenviarEvento: vi.fn(),
  mockGerarEventosPeriodo: vi.fn(),
  mockGerarEventosSST: vi.fn(),
  mockGetConfig: vi.fn(),
  mockListarCertificados: vi.fn(),
  mockListarTransmissaoLogs: vi.fn(),
  mockToastSuccess: vi.fn(),
  mockToastError: vi.fn(),
  mockToastInfo: vi.fn(),
  mockToastWarning: vi.fn(),
  mockHandleServerError: vi.fn(),
}));

vi.mock('@/services/esocialService', () => ({
  listarEventos: mockListarEventos,
  obterEstatisticas: mockObterEstatisticas,
  enviarEvento: mockEnviarEvento,
  reenviarEvento: mockReenviarEvento,
  gerarEventosPeriodo: mockGerarEventosPeriodo,
  getConfig: mockGetConfig,
  listarCertificados: mockListarCertificados,
  listarTransmissaoLogs: mockListarTransmissaoLogs,
  criarEvento: vi.fn(),
  salvarConfig: vi.fn(),
  adicionarCertificado: vi.fn(),
}));

vi.mock('@/utils/esocialEventosSST', () => ({ gerarEventosSSTDaCompetencia: mockGerarEventosSST }));

vi.mock('./useServerValidation', () => ({
  useServerValidation: () => ({ handleServerError: mockHandleServerError }),
}));

vi.mock('@/hooks/useServerValidation', () => ({
  useServerValidation: () => ({ handleServerError: mockHandleServerError }),
}));

vi.mock('../useServerValidation', () => ({
  useServerValidation: () => ({ handleServerError: mockHandleServerError }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: mockToastSuccess,
    error: mockToastError,
    info: mockToastInfo,
    warning: mockToastWarning,
  },
}));

import { useESocial } from '../useESocial';

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useESocial', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListarEventos.mockResolvedValue([]);
    mockObterEstatisticas.mockResolvedValue({ enviados: 0, pendentes: 0, erros: 0, conformidade: 100 });
    mockGetConfig.mockResolvedValue({});
    mockListarCertificados.mockResolvedValue([]);
    mockListarTransmissaoLogs.mockResolvedValue([]);
  });

  it('returns empty eventos initially', async () => {
    const { result } = renderHook(() => useESocial(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.eventos).toEqual([]);
  });

  it('returns default stats when empty', async () => {
    const { result } = renderHook(() => useESocial(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.stats).toMatchObject({ enviados: 0, pendentes: 0, erros: 0 });
  });

  it('calls listarEventos', async () => {
    const { result } = renderHook(() => useESocial(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockListarEventos).toHaveBeenCalled();
  });

  it('returns eventos from service', async () => {
    mockListarEventos.mockResolvedValue([{ id: 'e1', tipo: 'S-2200' }]);
    const { result } = renderHook(() => useESocial(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.eventos).toHaveLength(1);
  });

  it('exposes enviarEvento function', async () => {
    const { result } = renderHook(() => useESocial(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(typeof result.current.enviarEvento).toBe('function');
  });

  it('isSending is false initially', async () => {
    const { result } = renderHook(() => useESocial(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isSending).toBe(false);
  });

  // Item esocial-fi-0387: só a linha clicada deve reagir, e o lote precisa
  // entrar em algum flag (antes não entrava em nenhum).
  it('expoe o id do evento em envio e nao confunde com a geracao', async () => {
    let resolver: (v: unknown) => void = () => {};
    mockEnviarEvento.mockReturnValue(
      new Promise((r) => {
        resolver = r;
      })
    );
    const { result } = renderHook(() => useESocial(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.enviarEvento({ eventoId: 'e-42', empresaId: 'empresa-1' }));

    await waitFor(() => expect(result.current.eventoEmEnvio).toBe('e-42'));
    expect(result.current.enviandoLote).toBe(false);

    await act(async () => {
      resolver({ success: true, simulated: true, protocolo: 'SIM-9' });
    });
    await waitFor(() => expect(result.current.eventoEmEnvio).toBe(null));
  });

  it('enviandoLote fica verdadeiro durante o lote', async () => {
    let resolver: (v: unknown) => void = () => {};
    mockEnviarEvento.mockReturnValue(
      new Promise((r) => {
        resolver = r;
      })
    );
    const { result } = renderHook(() => useESocial(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.enviarLote({ eventoIds: ['e1'], empresaId: 'empresa-1' }));
    await waitFor(() => expect(result.current.enviandoLote).toBe(true));

    await act(async () => {
      resolver({ success: true, simulated: true, protocolo: 'SIM-10' });
    });
    await waitFor(() => expect(result.current.enviandoLote).toBe(false));
  });

  it('does not claim a simulated batch was sent to the Government', async () => {
    mockEnviarEvento.mockResolvedValue({ success: true, simulated: true, protocolo: 'SIM-1' });
    const { result } = renderHook(() => useESocial(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.enviarLote({ eventoIds: ['e1', 'e2'], empresaId: 'empresa-1' }));

    await waitFor(() => expect(mockToastInfo).toHaveBeenCalledWith(expect.stringContaining('sem transmissão')));
    expect(mockToastSuccess).not.toHaveBeenCalledWith('Lote enviado com sucesso');
  });

  it('reports mixed real and simulated batch outcomes explicitly', async () => {
    mockEnviarEvento
      .mockResolvedValueOnce({ success: true, protocolo: 'REAL-1' })
      .mockResolvedValueOnce({ success: true, simulated: true, protocolo: 'SIM-1' });
    const { result } = renderHook(() => useESocial(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.enviarLote({ eventoIds: ['e1', 'e2'], empresaId: 'empresa-1' }));

    await waitFor(() => expect(mockToastWarning).toHaveBeenCalledWith(expect.stringContaining('1 transmitido')));
    expect(mockToastSuccess).not.toHaveBeenCalledWith('Lote enviado com sucesso');
  });

  it('gerarEventosSST chama o gerador de SST da competência e avisa o resultado', async () => {
    mockGerarEventosSST.mockResolvedValue({ criados: 2, pulados: 1, invalidos: 0, erros: 0 });
    const { result } = renderHook(() => useESocial(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      result.current.gerarEventosSST({ empresaId: 'emp-1', competencia: '2026-12' });
    });

    await waitFor(() => expect(mockGerarEventosSST).toHaveBeenCalledWith('emp-1', '2026-12'));
    await waitFor(() => expect(mockToastSuccess).toHaveBeenCalledWith('SST: 2 criados, 1 já existentes'));
  });

  it('gerarEventosSST avisa quando a competência não tem acidente nem ASO', async () => {
    mockGerarEventosSST.mockResolvedValue({ criados: 0, pulados: 0, invalidos: 0, erros: 0 });
    const { result } = renderHook(() => useESocial(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      result.current.gerarEventosSST({ empresaId: 'emp-1', competencia: '2026-12' });
    });

    await waitFor(() =>
      expect(mockToastInfo).toHaveBeenCalledWith('Nenhum acidente ou ASO registrado nesta competência.')
    );
  });

  it('gerarEventosSST encaminha a falha para handleServerError', async () => {
    mockGerarEventosSST.mockRejectedValue(new Error('falhou'));
    const { result } = renderHook(() => useESocial(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      result.current.gerarEventosSST({ empresaId: 'emp-1', competencia: '2026-12' });
    });

    await waitFor(() => expect(mockHandleServerError).toHaveBeenCalled());
  });
});
