import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

// Etapa 318 do QA (CEN-40): trocar de empresa numa aba deixava as outras
// mostrando, com cache quente, os dados da empresa anterior.

const { mockToast } = vi.hoisted(() => ({
  mockToast: { info: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: mockToast }));

import { useEmpresaTabSync } from '../useEmpresaTabSync';
import { useEmpresaStore } from '../useEmpresas';

function montar(queryClient: QueryClient) {
  function Caso(): ReactNode {
    useEmpresaTabSync();
    return null;
  }
  return render(
    <QueryClientProvider client={queryClient}>
      <Caso />
    </QueryClientProvider>
  );
}

// O navegador já gravou o novo valor antes de notificar as outras abas; o
// evento sintético precisa do mesmo pré-estado para `rehydrate()` ler certo.
function evento(valor: unknown, key = 'empresa-storage') {
  if (key === 'empresa-storage' && typeof valor !== 'string') {
    window.localStorage.setItem(key, JSON.stringify(valor));
  }
  window.dispatchEvent(
    new StorageEvent('storage', {
      key,
      newValue: typeof valor === 'string' ? valor : JSON.stringify(valor),
      storageArea: window.localStorage,
    })
  );
}

beforeEach(() => {
  mockToast.info.mockReset();
  useEmpresaStore.setState({ empresaAtualId: null, modo: 'consolidado' });
});

afterEach(() => {
  localStorage.clear();
});

describe('useEmpresaTabSync (etapa 318)', () => {
  it('muda a empresa ativa na aba passiva e limpa o cache de tenant', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['colaboradores', 'emp-a'], [{ id: 1 }]);
    queryClient.setQueryData(['user-empresas'], [{ id: 'emp-a' }]);
    const remove = vi.spyOn(queryClient, 'removeQueries');
    montar(queryClient);

    evento({ state: { empresaAtualId: 'B', modo: 'empresa_unica' }, version: 2 });

    expect(useEmpresaStore.getState().empresaAtualId).toBe('B');
    expect(remove).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(['colaboradores', 'emp-a'])).toBeUndefined();
    expect(queryClient.getQueryData(['user-empresas'])).toEqual([{ id: 'emp-a' }]);
    expect(mockToast.info).toHaveBeenCalledWith('A empresa ativa foi alterada em outra aba.');
  });

  it('ignora eventos de outras chaves do localStorage', () => {
    const queryClient = new QueryClient();
    const remove = vi.spyOn(queryClient, 'removeQueries');
    montar(queryClient);

    evento({ state: { empresaAtualId: 'B' } }, 'outra-coisa');

    expect(useEmpresaStore.getState().empresaAtualId).toBeNull();
    expect(remove).not.toHaveBeenCalled();
    expect(mockToast.info).not.toHaveBeenCalled();
  });

  it('não reage quando a empresa do evento já é a ativa (evita laço)', () => {
    const queryClient = new QueryClient();
    const remove = vi.spyOn(queryClient, 'removeQueries');
    useEmpresaStore.setState({ empresaAtualId: 'B' });
    montar(queryClient);

    evento({ state: { empresaAtualId: 'B' }, version: 2 });

    expect(remove).not.toHaveBeenCalled();
    expect(mockToast.info).not.toHaveBeenCalled();
  });

  it('não quebra com valor inválido no armazenamento', () => {
    const queryClient = new QueryClient();
    const remove = vi.spyOn(queryClient, 'removeQueries');
    montar(queryClient);

    expect(() => evento('{isso nao e json')).not.toThrow();
    expect(remove).not.toHaveBeenCalled();
  });

  it('remove o listener ao desmontar', () => {
    const queryClient = new QueryClient();
    const remove = vi.spyOn(queryClient, 'removeQueries');
    const { unmount } = montar(queryClient);

    unmount();
    evento({ state: { empresaAtualId: 'C' } });

    expect(useEmpresaStore.getState().empresaAtualId).toBeNull();
    expect(remove).not.toHaveBeenCalled();
  });
});
