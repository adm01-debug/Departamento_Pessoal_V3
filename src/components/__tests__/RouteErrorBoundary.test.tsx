import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  fatal: vi.fn(),
  log: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { success: mocks.success, error: mocks.error } }));
vi.mock('@/services/loggerService', () => ({
  loggerService: { fatal: mocks.fatal, error: mocks.error, log: mocks.log },
}));

import { RouteErrorBoundary } from '../RouteErrorBoundary';

function ThrowingComponent({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) throw new Error('Test render error');
  return <div>Normal content</div>;
}

const ENVIADO = 'Relatório de erro enviado para a equipe técnica.';
const FALHA = 'Não foi possível enviar o relatório agora. Tente novamente.';

describe('RouteErrorBoundary', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.success.mockClear();
    mocks.error.mockClear();
    mocks.fatal.mockClear();
    mocks.log.mockReset();
  });

  it('renders children when no error', () => {
    render(
      <RouteErrorBoundary>
        <div>Safe content</div>
      </RouteErrorBoundary>
    );
    expect(screen.getByText('Safe content')).toBeInTheDocument();
  });

  it('shows error UI when child throws', () => {
    render(
      <RouteErrorBoundary>
        <ThrowingComponent shouldThrow />
      </RouteErrorBoundary>
    );
    expect(screen.getByText('Instabilidade Detectada')).toBeInTheDocument();
    expect(screen.getByText('Test render error')).toBeInTheDocument();
  });

  it('shows retry and home buttons on error', () => {
    render(
      <RouteErrorBoundary>
        <ThrowingComponent shouldThrow />
      </RouteErrorBoundary>
    );
    expect(screen.getByText('Tentar novamente')).toBeInTheDocument();
    expect(screen.getByText('Ir ao início')).toBeInTheDocument();
  });

  it('shows report button on error', () => {
    render(
      <RouteErrorBoundary>
        <ThrowingComponent shouldThrow />
      </RouteErrorBoundary>
    );
    expect(screen.getByText('Enviar relatório manual detalhado')).toBeInTheDocument();
  });

  // E046: o botão grave de fato pelo logger e só diga "enviado" quando a gravação concluir.
  it('grava o relatório pelo logger antes de confirmar o envio', async () => {
    mocks.log.mockResolvedValue(undefined);
    render(
      <RouteErrorBoundary>
        <ThrowingComponent shouldThrow />
      </RouteErrorBoundary>
    );
    mocks.error.mockClear();

    fireEvent.click(screen.getByText('Enviar relatório manual detalhado'));

    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith(ENVIADO));
    expect(mocks.log).toHaveBeenCalledTimes(1);
    expect(mocks.log.mock.calls[0][0]).toBe('error');
    expect(mocks.log.mock.calls[0][1]).toContain('Relatório manual de erro');
    expect(mocks.log.mock.calls[0][1]).toContain('Test render error');
    expect(mocks.log.mock.calls[0][2]).toEqual({ origem: 'RouteErrorBoundary' });
    expect(mocks.log.mock.calls[0][3]).toContain('Test render error');
    expect(mocks.log.mock.invocationCallOrder[0]).toBeLessThan(mocks.success.mock.invocationCallOrder[0]);
  });

  it('não diz "enviado" quando o logger falha e avisa o usuário', async () => {
    mocks.log.mockRejectedValue(new Error('sem sessão'));
    render(
      <RouteErrorBoundary>
        <ThrowingComponent shouldThrow />
      </RouteErrorBoundary>
    );
    mocks.error.mockClear();

    fireEvent.click(screen.getByText('Enviar relatório manual detalhado'));

    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(FALHA));
    expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.log).toHaveBeenCalledTimes(1);
  });
});
