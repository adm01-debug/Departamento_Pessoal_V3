import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => <div {...props}>{children}</div>,
  },
  useReducedMotion: () => true,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectTrigger: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectValue: () => null,
  SelectContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock('sonner', () => ({
  toast: {
    success: (...a: unknown[]) => mockToastSuccess(...a),
    error: (...a: unknown[]) => mockToastError(...a),
  },
}));

vi.mock('@/utils/auditLogger', () => ({ auditLogger: { log: vi.fn().mockResolvedValue(undefined) } }));
vi.mock('@/utils/safeError', () => ({
  safeErrorMessage: (err: unknown, padrao: string) =>
    (err as { message?: string })?.message || padrao,
}));

const LINHAS = [
  { id: 'r1', user_id: 'u-admin', role: 'admin', created_at: '2026-01-01T00:00:00Z' },
  { id: 'r2', user_id: 'u-gestor', role: 'gestor', created_at: '2026-02-01T00:00:00Z' },
];

const mockRpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...a: unknown[]) => mockRpc(...a) },
}));

import { UserRolesTab } from '../settings/UserRolesTab';

function renderTab() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <UserRolesTab />
    </QueryClientProvider>
  );
}

describe('UserRolesTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockImplementation((fn: string) => {
      if (fn === 'admin_list_user_roles') return Promise.resolve({ data: LINHAS, error: null });
      return Promise.resolve({ data: true, error: null });
    });
  });

  it('mostra um botão de remover por linha, com o perfil no rótulo', async () => {
    renderTab();
    expect(await screen.findByLabelText('Remover perfil admin de u-admin')).toBeInTheDocument();
    expect(screen.getByLabelText('Remover perfil gestor de u-gestor')).toBeInTheDocument();
  });

  it('pede confirmação nomeando o perfil antes de remover', async () => {
    renderTab();
    fireEvent.click(await screen.findByLabelText('Remover perfil gestor de u-gestor'));
    expect(await screen.findByText('Remover perfil de acesso?')).toBeInTheDocument();
    expect(screen.getByText(/perde o perfil "gestor"/)).toBeInTheDocument();
    // Nada foi chamado ainda: o diálogo só pergunta.
    expect(mockRpc).not.toHaveBeenCalledWith('admin_remove_user_role', expect.anything());
  });

  it('remover chama a RPC com o usuário e o perfil certos', async () => {
    renderTab();
    fireEvent.click(await screen.findByLabelText('Remover perfil gestor de u-gestor'));
    fireEvent.click(await screen.findByRole('button', { name: 'Remover perfil' }));

    await waitFor(() =>
      expect(mockRpc).toHaveBeenCalledWith('admin_remove_user_role', {
        _target_user_id: 'u-gestor',
        _role: 'gestor',
      })
    );
    await waitFor(() => expect(mockToastSuccess).toHaveBeenCalledWith('Perfil gestor removido'));
  });

  it('cancelar não remove nada', async () => {
    renderTab();
    fireEvent.click(await screen.findByLabelText('Remover perfil admin de u-admin'));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(mockRpc).not.toHaveBeenCalledWith('admin_remove_user_role', expect.anything());
  });

  it('erro da RPC (último admin / auto-remoção) aparece para o usuário', async () => {
    mockRpc.mockImplementation((fn: string) => {
      if (fn === 'admin_list_user_roles') return Promise.resolve({ data: LINHAS, error: null });
      return Promise.resolve({
        error: { message: 'Um administrador não pode remover o próprio perfil de administrador' },
      });
    });
    renderTab();
    fireEvent.click(await screen.findByLabelText('Remover perfil admin de u-admin'));
    fireEvent.click(await screen.findByRole('button', { name: 'Remover perfil' }));

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith(
        'Um administrador não pode remover o próprio perfil de administrador'
      )
    );
  });

  it('ainda permite conceder perfil (sem regressão do fluxo existente)', async () => {
    renderTab();
    expect(await screen.findByText('Tornar Admin')).toBeInTheDocument();
  });
});
