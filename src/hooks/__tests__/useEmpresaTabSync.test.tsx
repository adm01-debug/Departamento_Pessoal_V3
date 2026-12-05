import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useEmpresaTabSync } from '../useEmpresaTabSync';
import { useEmpresaStore } from '../useEmpresas';

function montar() {
  const queryClient = new QueryClient();
  const spy = vi.spyOn(queryClient, 'removeQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  renderHook(() => useEmpresaTabSync(), { wrapper });
  return spy;
}

function evento(key: string, empresaAtualId: string) {
  window.dispatchEvent(
    new StorageEvent('storage', {
      key,
      newValue: JSON.stringify({ state: { empresaAtualId, modo: 'empresa_unica' }, version: 2 }),
    })
  );
}

describe('useEmpresaTabSync (QA 318)', () => {
  beforeEach(() => {
    useEmpresaStore.setState({ empresaAtualId: null, modo: 'consolidado' });
    localStorage.clear();
  });

  it('aplica na aba passiva a empresa trocada em outra aba', async () => {
    const spy = montar();
    evento('empresa-storage', 'B');
    await vi.waitFor(() => expect(useEmpresaStore.getState().empresaAtualId).toBe('B'));
    expect(spy).toHaveBeenCalled();
  });

  it('ignora evento de outras chaves', async () => {
    const spy = montar();
    evento('outra-coisa', 'B');
    await new Promise((r) => setTimeout(r, 20));
    expect(useEmpresaStore.getState().empresaAtualId).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it('não reidrata quando a empresa já é a mesma (evita laço entre abas)', async () => {
    useEmpresaStore.setState({ empresaAtualId: 'A', modo: 'empresa_unica' });
    const spy = montar();
    evento('empresa-storage', 'A');
    await new Promise((r) => setTimeout(r, 20));
    expect(spy).not.toHaveBeenCalled();
  });
});
