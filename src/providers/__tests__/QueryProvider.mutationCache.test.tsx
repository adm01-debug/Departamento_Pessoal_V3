import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor, fireEvent } from '@testing-library/react';
import { useMutation } from '@tanstack/react-query';
import type { ReactNode } from 'react';

// Etapa 190 do QA (HK-19): ~60 mutations chamavam `.mutate()` sem `onError` e
// a falha de gravação não virava mensagem nenhuma — o erro ficava retido no
// objeto da mutation. O MutationCache do client é a rede de segurança.

const { mockToast, mockLogger } = vi.hoisted(() => ({
  mockToast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() },
  mockLogger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: mockToast }));
vi.mock('@/services/loggerService', () => ({ loggerService: mockLogger }));

import { QueryProvider } from '@/providers/QueryProvider';

function DispararSemOnError(): ReactNode {
  const { mutate } = useMutation({
    mutationFn: async () => {
      throw new Error('permission denied for table colaboradores');
    },
  });
  return <button onClick={() => mutate()}>disparar</button>;
}

function DispararComOnError({ local }: { local: () => void }): ReactNode {
  const { mutate } = useMutation({
    mutationFn: async () => {
      throw new Error('falhou');
    },
    onError: local,
  });
  return <button onClick={() => mutate()}>disparar</button>;
}

beforeEach(() => {
  mockToast.error.mockReset();
  mockLogger.error.mockReset();
});

describe('QueryClient — tratamento de erro global de mutation (etapa 190)', () => {
  it('mostra toast e registra MUTATION_UNHANDLED quando a mutation não tem onError', async () => {
    const { getByText } = render(
      <QueryProvider>
        <DispararSemOnError />
      </QueryProvider>
    );
    fireEvent.click(getByText('disparar'));

    await waitFor(() => expect(mockToast.error).toHaveBeenCalledTimes(1));
    // A mensagem passa por safeErrorMessage (traduz RLS/permissão), então o
    // contrato aqui é: houve toast e ele levou uma mensagem não vazia.
    const mensagem = mockToast.error.mock.calls[0][0] as string;
    expect(mensagem.length).toBeGreaterThan(0);
    expect(mockLogger.error).toHaveBeenCalledWith(
      'MUTATION_UNHANDLED',
      expect.objectContaining({ erro: mensagem })
    );
  });

  it('não duplica o aviso quando a mutation já tem onError local', async () => {
    const local = vi.fn();
    const { getByText } = render(
      <QueryProvider>
        <DispararComOnError local={local} />
      </QueryProvider>
    );
    fireEvent.click(getByText('disparar'));

    await waitFor(() => expect(local).toHaveBeenCalledTimes(1));
    expect(mockToast.error).not.toHaveBeenCalled();
    expect(mockLogger.error).not.toHaveBeenCalled();
  });
});
