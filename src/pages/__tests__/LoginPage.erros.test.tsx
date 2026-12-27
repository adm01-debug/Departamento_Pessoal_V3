import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const { signIn, recordFailedAttempt, applyServerLock } = vi.hoisted(() => ({
  signIn: vi.fn(),
  recordFailedAttempt: vi.fn(),
  applyServerLock: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ signIn, resetPassword: vi.fn(), loading: false }) }));
vi.mock('@/integrations/lovable/index', () => ({ lovable: { auth: { signInWithOAuth: vi.fn() } } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: vi.fn() } } }));
vi.mock('@/hooks/useBruteForceProtection', () => ({
  useBruteForceProtection: () => ({
    lockState: { isLocked: false, remainingSeconds: 0, attempts: 0 },
    checkLock: vi.fn().mockResolvedValue(false),
    recordFailedAttempt,
    resetAttempts: vi.fn(),
    applyServerLock,
  }),
}));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));

import LoginPage from '@/pages/LoginPage';

const entrarCom = async (erro: unknown) => {
  signIn.mockRejectedValue(erro);
  render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>
  );
  await userEvent.type(screen.getAllByLabelText(/e-?mail/i)[0], 'pessoa@exemplo.com');
  await userEvent.type(screen.getAllByLabelText(/^senha/i)[0], 'senha-ficticia');
  await userEvent.click(screen.getByRole('button', { name: /^entrar/i }));
};
const comCodigo = (code: string, message = 'mensagem do servidor') => Object.assign(new Error(message), { code });

describe('LoginPage — o que cada recusa mostra', () => {
  beforeEach(() => vi.clearAllMocks());

  it('credencial recusada conta como falha', async () => {
    await entrarCom(comCodigo('INVALID_CREDENTIALS', 'Credenciais inválidas'));
    expect((await screen.findAllByText('Email ou senha inválidos.')).length).toBeGreaterThan(0);
    expect(recordFailedAttempt).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['serviço de login fora', comCodigo('LOGIN_SERVICE_UNAVAILABLE'), /não foi possível entrar agora/i],
    ['proteção de login fora', comCodigo('LOGIN_PROTECTION_UNAVAILABLE'), /não foi possível entrar agora/i],
    ['limite de pedidos fora', comCodigo('RATE_LIMIT_UNAVAILABLE'), /não foi possível entrar agora/i],
    ['sem rede', new TypeError('Failed to fetch'), /não foi possível entrar agora/i],
    ['muitos pedidos', comCodigo('RATE_LIMIT_EXCEEDED'), /aguarde alguns minutos/i],
  ])('%s: avisa sem contar como falha', async (_caso, erro, aviso) => {
    await entrarCom(erro);
    expect((await screen.findAllByText(aviso)).length).toBeGreaterThan(0);
    expect(screen.queryByText('Email ou senha inválidos.')).toBeNull();
    expect(recordFailedAttempt).not.toHaveBeenCalled();
    expect(applyServerLock).not.toHaveBeenCalled();
  });

  it('conta bloqueada pelo servidor bloqueia a tela', async () => {
    await entrarCom(comCodigo('ACCOUNT_LOCKED', 'Conta bloqueada até 10:00.'));
    await vi.waitFor(() => expect(applyServerLock).toHaveBeenCalledWith('pessoa@exemplo.com', 0));
    expect(recordFailedAttempt).not.toHaveBeenCalled();
  });
});
