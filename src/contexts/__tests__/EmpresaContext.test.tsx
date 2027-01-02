import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const { mockTrocarEmpresa, mockInvalidateQueries, mockUseEmpresas } = vi.hoisted(() => ({
  mockTrocarEmpresa: vi.fn(),
  mockInvalidateQueries: vi.fn().mockResolvedValue(undefined),
  mockUseEmpresas: vi.fn(),
}));

const sampleEmpresa = {
  id: 'emp-1',
  razao_social: 'Teste Ltda',
  nome_fantasia: 'Teste',
  cnpj: '12.345.678/0001-99',
  ativa: true,
};

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => mockUseEmpresas(),
}));

beforeEach(() => {
  mockUseEmpresas.mockReturnValue({
    userEmpresas: [{ id: 'ue-1', user_id: 'u1', empresa_id: 'emp-1', is_default: true, empresa: sampleEmpresa }],
    todasEmpresas: [sampleEmpresa],
    empresaAtual: sampleEmpresa,
    loadingEmpresas: false,
    trocarEmpresa: mockTrocarEmpresa,
  });
});

import { EmpresaProvider, useEmpresa } from '../EmpresaContext';

function createWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.invalidateQueries = mockInvalidateQueries as never;
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(EmpresaProvider, null, children));
}

describe('useEmpresa', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws when used outside EmpresaProvider', () => {
    expect(() => renderHook(() => useEmpresa())).toThrow('useEmpresa must be used within EmpresaProvider');
  });

  it('provides empresaAtual from useEmpresas', () => {
    const { result } = renderHook(() => useEmpresa(), { wrapper: createWrapper() });
    expect(result.current.empresaAtual?.id).toBe('emp-1');
  });

  it('provides empresas array from userEmpresas', () => {
    const { result } = renderHook(() => useEmpresa(), { wrapper: createWrapper() });
    expect(result.current.empresas).toHaveLength(1);
    expect(result.current.empresas[0].id).toBe('emp-1');
  });

  it('loading mirrors loadingEmpresas', () => {
    const { result } = renderHook(() => useEmpresa(), { wrapper: createWrapper() });
    expect(result.current.loading).toBe(false);
  });

  it('setEmpresaAtual calls trocarEmpresa with empresa id', () => {
    const { result } = renderHook(() => useEmpresa(), { wrapper: createWrapper() });
    act(() => {
      result.current.setEmpresaAtual(sampleEmpresa as never);
    });
    expect(mockTrocarEmpresa).toHaveBeenCalledWith('emp-1');
  });

  it('setEmpresaAtual with null does not call trocarEmpresa', () => {
    const { result } = renderHook(() => useEmpresa(), { wrapper: createWrapper() });
    act(() => {
      result.current.setEmpresaAtual(null);
    });
    expect(mockTrocarEmpresa).not.toHaveBeenCalled();
  });

  it('com 2 vínculos (RPC só com ids) devolve 2 empresas com nome', () => {
    const outra = {
      id: 'emp-2',
      razao_social: 'Filial Norte LTDA',
      nome_fantasia: 'Filial Norte',
      cnpj: null,
      ativa: true,
    };
    mockUseEmpresas.mockReturnValue({
      userEmpresas: [
        { id: 'ue-1', user_id: 'u1', empresa_id: 'emp-1', is_default: true },
        { id: 'ue-2', user_id: 'u1', empresa_id: 'emp-2', is_default: false },
      ],
      todasEmpresas: [sampleEmpresa, outra],
      empresaAtual: sampleEmpresa,
      loadingEmpresas: false,
      trocarEmpresa: mockTrocarEmpresa,
    });
    const { result } = renderHook(() => useEmpresa(), { wrapper: createWrapper() });
    expect(result.current.empresas.map((e) => e.nome_fantasia)).toEqual(['Teste', 'Filial Norte']);
  });

  it('refresh calls queryClient.invalidateQueries for expected keys', async () => {
    const { result } = renderHook(() => useEmpresa(), { wrapper: createWrapper() });
    await act(async () => {
      await result.current.refresh();
    });
    expect(mockInvalidateQueries).toHaveBeenCalledTimes(3);
  });
});
