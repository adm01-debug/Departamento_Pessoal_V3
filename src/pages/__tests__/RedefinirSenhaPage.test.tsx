import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const { resetPassword, getSession, signOut, toasts, unsubscribe } = vi.hoisted(() => ({
  resetPassword: vi.fn(),
  getSession: vi.fn(),
  signOut: vi.fn(),
  toasts: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
  unsubscribe: vi.fn(),
}));

vi.mock('@/services/authService', () => ({ authService: { resetPassword } }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession,
      signOut,
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe } } }),
    },
  },
}));
vi.mock('sonner', () => ({ toast: toasts }));

import RedefinirSenhaPage from '@/pages/RedefinirSenhaPage';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/redefinir-senha']}>
      <RedefinirSenhaPage />
    </MemoryRouter>
  );
}

describe('RedefinirSenhaPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getSession.mockResolvedValue({ data: { session: { access_token: 'rec-token' } } });
    signOut.mockResolvedValue({ error: null });
  });

  it('grava a nova senha confirmada e desloga (seguranca--0052)', async () => {
    resetPassword.mockResolvedValue({ success: true });
    renderPage();

    const senha = await screen.findByLabelText('Nova senha');
    await userEvent.type(senha, 'NovaSenha#2026');
    await userEvent.type(screen.getByLabelText('Repita a nova senha'), 'NovaSenha#2026');
    await userEvent.click(screen.getByRole('button', { name: /salvar nova senha/i }));

    await waitFor(() => expect(resetPassword).toHaveBeenCalledWith('NovaSenha#2026'));
    expect(signOut).toHaveBeenCalled();
    expect(toasts.success).toHaveBeenCalled();
  });

  it('não envia quando a confirmação diverge', async () => {
    renderPage();
    const senha = await screen.findByLabelText('Nova senha');
    await userEvent.type(senha, 'NovaSenha#2026');
    await userEvent.type(screen.getByLabelText('Repita a nova senha'), 'OutraSenha#2026');
    await userEvent.click(screen.getByRole('button', { name: /salvar nova senha/i }));

    expect(resetPassword).not.toHaveBeenCalled();
    expect(toasts.error).toHaveBeenCalledWith('As duas senhas precisam ser iguais.');
  });

  it('avisa que o link expirou quando não há sessão de recuperação', async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    renderPage();
    expect(await screen.findByText(/link expirado/i)).toBeInTheDocument();
  });
});
