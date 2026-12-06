import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import SegurancaPage from '../SegurancaPage';

const { signOutOutrasSessoes, toastSuccess, toastError } = vi.hoisted(() => ({
  signOutOutrasSessoes: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ signOutOutrasSessoes }) }));
vi.mock('@/contexts/EmpresaContext', () => ({ useEmpresa: () => ({ empresaAtualId: 'emp-1' }) }));
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));
vi.mock('@/components/seguranca/PolicyAuditPanel', () => ({ PolicyAuditPanel: () => null }));
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  Link: ({ children }: { children?: unknown }) => <>{children}</>,
}));
const renderPage = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false, queryFn: async () => [] } },
        })
      }
    >
      <MemoryRouter>
        <SegurancaPage />
      </MemoryRouter>
    </QueryClientProvider>
  );

vi.mock('@/services/securityService', () => ({
  securityService: {
    listAlerts: vi.fn().mockResolvedValue([]),
    listLogins: vi.fn().mockResolvedValue([]),
    listIpAttempts: vi.fn().mockResolvedValue([]),
  },
}));

describe('SegurancaPage — sessões em outros dispositivos (seguranca--0056)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('encerra as outras sessões e confirma ao usuário', async () => {
    signOutOutrasSessoes.mockResolvedValue(undefined);
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /sair dos outros dispositivos/i }));

    await waitFor(() => expect(signOutOutrasSessoes).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
  });

  it('avisa quando a operação falha', async () => {
    signOutOutrasSessoes.mockRejectedValue(new Error('falhou'));
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /sair dos outros dispositivos/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
  });
});
