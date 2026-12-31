import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

const {
  mockListarFaltasColaborador,
  mockListarMedidasColaborador,
  mockAtualizarMedida,
  mockAtualizarEpi,
  mockListarEntregasColaborador,
  mockListarHorarios,
  mockSalvarGrade,
  mockBuscarBancoHoras,
  mockGetSaldoBancoHoras,
  mockBuscarRegistrosSemana,
  mockToastSuccess,
  mockToastError,
} = vi.hoisted(() => ({
  mockListarFaltasColaborador: vi.fn(),
  mockListarMedidasColaborador: vi.fn(),
  mockAtualizarMedida: vi.fn(),
  mockAtualizarEpi: vi.fn(),
  mockListarEntregasColaborador: vi.fn(),
  mockListarHorarios: vi.fn(),
  mockSalvarGrade: vi.fn(),
  mockBuscarBancoHoras: vi.fn(),
  mockGetSaldoBancoHoras: vi.fn(),
  mockBuscarRegistrosSemana: vi.fn(),
  mockToastSuccess: vi.fn(),
  mockToastError: vi.fn(),
}));

vi.mock('@/services/faltasService', () => ({
  faltasService: {
    buscarPorColaborador: mockListarFaltasColaborador,
  },
}));

vi.mock('@/services/medidasDisciplinaresService', () => ({
  medidasDisciplinaresService: {
    buscarPorColaborador: mockListarMedidasColaborador,
    atualizar: mockAtualizarMedida,
  },
}));

vi.mock('@/services/episService', () => ({
  episService: {
    atualizar: mockAtualizarEpi,
  },
  episEntregasService: {
    buscarPorColaborador: mockListarEntregasColaborador,
  },
}));

vi.mock('@/services/jornadaHorariosService', () => ({
  jornadaHorariosService: {
    listar: mockListarHorarios,
    salvarGrade: mockSalvarGrade,
  },
}));

vi.mock('@/services/bancoHorasConfigService', () => ({
  bancoHorasConfigService: {
    buscar: mockBuscarBancoHoras,
  },
}));

vi.mock('@/services/bancoHorasService', () => ({
  bancoHorasService: { getSaldo: mockGetSaldoBancoHoras },
}));

vi.mock('@/services/pontoService', () => ({
  pontoService: { buscarRegistrosSemana: mockBuscarRegistrosSemana },
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

vi.mock('sonner', () => ({
  toast: { success: mockToastSuccess, error: mockToastError },
}));

import {
  useFaltasColaborador,
  useMedidasDisciplinaresColaborador,
  useAtualizarMedidaDisciplinar,
  useAtualizarEpi,
  useEpisEntregasColaborador,
  useJornadaHorarios,
  useSalvarGradeHorarios,
  useBancoHorasConfig,
  useSaldoBancoHoras,
  useRegistrosPontoSemana,
} from '../useNovasTabelas';

import { wrapper, createWrapper } from '@/test/queryWrapper';

describe('useFaltasColaborador', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListarFaltasColaborador.mockResolvedValue([]);
  });

  it('calls faltasService.buscarPorColaborador with colaboradorId', async () => {
    const { result } = renderHook(() => useFaltasColaborador('col-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockListarFaltasColaborador).toHaveBeenCalledWith('col-1', 'emp-1');
  });

  it('is disabled when no colaboradorId', () => {
    renderHook(() => useFaltasColaborador(''), { wrapper });
    expect(mockListarFaltasColaborador).not.toHaveBeenCalled();
  });
});

describe('useMedidasDisciplinaresColaborador', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListarMedidasColaborador.mockResolvedValue([]);
  });

  it('calls buscarPorColaborador with colaboradorId and empresaId', async () => {
    const { result } = renderHook(() => useMedidasDisciplinaresColaborador('col-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockListarMedidasColaborador).toHaveBeenCalledWith('col-1', 'emp-1');
  });

  it('is disabled when no colaboradorId', () => {
    renderHook(() => useMedidasDisciplinaresColaborador(''), { wrapper });
    expect(mockListarMedidasColaborador).not.toHaveBeenCalled();
  });
});

describe('useAtualizarMedidaDisciplinar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAtualizarMedida.mockResolvedValue({ id: 'm1' });
  });

  it('calls atualizar with id, dados and empresaId', async () => {
    const { wrapper: w, invalidateSpy } = createWrapper();
    const { result } = renderHook(() => useAtualizarMedidaDisciplinar(), { wrapper: w });

    await act(async () => {
      await result.current.mutateAsync({ id: 'm1', status: 'aplicada' });
    });

    expect(mockAtualizarMedida).toHaveBeenCalledWith('m1', { status: 'aplicada' }, 'emp-1');
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['medidas-disciplinares'] });
    expect(mockToastSuccess).toHaveBeenCalledWith('Medida atualizada');
  });

  it('calls toast.error on failure', async () => {
    mockAtualizarMedida.mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useAtualizarMedidaDisciplinar(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync({ id: 'm1' })).rejects.toThrow();
    });
    expect(mockToastError).toHaveBeenCalled();
  });
});

describe('useAtualizarEpi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAtualizarEpi.mockResolvedValue({ id: 'e1' });
  });

  it('calls episService.atualizar with id, dados and empresaId', async () => {
    const { wrapper: w, invalidateSpy } = createWrapper();
    const { result } = renderHook(() => useAtualizarEpi(), { wrapper: w });

    await act(async () => {
      await result.current.mutateAsync({ id: 'e1', nome: 'Capacete novo' });
    });

    expect(mockAtualizarEpi).toHaveBeenCalledWith('e1', { nome: 'Capacete novo' }, 'emp-1');
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['epis'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['epis-entregas'] });
    expect(mockToastSuccess).toHaveBeenCalledWith('EPI atualizado');
  });

  it('calls toast.error on failure', async () => {
    mockAtualizarEpi.mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useAtualizarEpi(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync({ id: 'e1' })).rejects.toThrow();
    });
    expect(mockToastError).toHaveBeenCalled();
  });
});

describe('useEpisEntregasColaborador', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListarEntregasColaborador.mockResolvedValue([]);
  });

  it('calls buscarPorColaborador with colaboradorId and empresaId', async () => {
    const { result } = renderHook(() => useEpisEntregasColaborador('col-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockListarEntregasColaborador).toHaveBeenCalledWith('col-1', 'emp-1');
  });

  it('is disabled when no colaboradorId', () => {
    renderHook(() => useEpisEntregasColaborador(''), { wrapper });
    expect(mockListarEntregasColaborador).not.toHaveBeenCalled();
  });
});

describe('useJornadaHorarios', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListarHorarios.mockResolvedValue([]);
  });

  it('calls jornadaHorariosService.listar with jornadaId', async () => {
    const { result } = renderHook(() => useJornadaHorarios('jor-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockListarHorarios).toHaveBeenCalledWith('jor-1');
  });

  it('is disabled when no jornadaId', () => {
    renderHook(() => useJornadaHorarios(''), { wrapper });
    expect(mockListarHorarios).not.toHaveBeenCalled();
  });
});

describe('useSalvarGradeHorarios', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSalvarGrade.mockResolvedValue([]);
  });

  it('calls salvarGrade with jornadaId and horarios', async () => {
    const { wrapper: w, invalidateSpy } = createWrapper();
    const { result } = renderHook(() => useSalvarGradeHorarios(), { wrapper: w });
    const horarios = [{ jornada_id: 'jor-1', dia_semana: 1, entrada: '08:00', saida: '17:00' }];

    await act(async () => {
      await result.current.mutateAsync({ jornadaId: 'jor-1', horarios });
    });

    expect(mockSalvarGrade).toHaveBeenCalledWith('jor-1', horarios);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['jornada-horarios'] });
    expect(mockToastSuccess).toHaveBeenCalledWith('Grade horária salva');
  });

  it('calls toast.error on failure', async () => {
    mockSalvarGrade.mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useSalvarGradeHorarios(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync({ jornadaId: 'jor-1', horarios: [] })).rejects.toThrow();
    });
    expect(mockToastError).toHaveBeenCalled();
  });
});

describe('useBancoHorasConfig', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBuscarBancoHoras.mockResolvedValue({ limite_horas: 40 });
  });

  it('calls bancoHorasConfigService.buscar with empresaId', async () => {
    const { result } = renderHook(() => useBancoHorasConfig(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockBuscarBancoHoras).toHaveBeenCalledWith('emp-1');
    expect(result.current.data).toEqual({ limite_horas: 40 });
  });
});

describe('useSaldoBancoHoras', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSaldoBancoHoras.mockResolvedValue(4.5);
  });

  it('calls bancoHorasService.getSaldo with colaboradorId and empresaId', async () => {
    const { result } = renderHook(() => useSaldoBancoHoras('col-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockGetSaldoBancoHoras).toHaveBeenCalledWith('col-1', 'emp-1');
    expect(result.current.data).toBe(4.5);
  });

  it('is disabled when no colaboradorId', () => {
    renderHook(() => useSaldoBancoHoras(''), { wrapper });
    expect(mockGetSaldoBancoHoras).not.toHaveBeenCalled();
  });
});

describe('useRegistrosPontoSemana', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBuscarRegistrosSemana.mockResolvedValue([]);
  });

  it('calls pontoService.buscarRegistrosSemana with colaboradorId', async () => {
    const { result } = renderHook(() => useRegistrosPontoSemana('col-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockBuscarRegistrosSemana).toHaveBeenCalledWith('col-1');
  });

  it('is disabled when no colaboradorId', () => {
    renderHook(() => useRegistrosPontoSemana(''), { wrapper });
    expect(mockBuscarRegistrosSemana).not.toHaveBeenCalled();
  });
});
