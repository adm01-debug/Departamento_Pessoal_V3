import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const navigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigate };
});

const marcarComoLida = vi.fn();
const marcarTodasComoLidas = vi.fn();
const excluirNotificacao = vi.fn();

vi.mock('@/hooks/useNotificacoes', () => ({
  useNotificacoes: () => ({
    notificacoes: [],
    isLoading: false,
    naoLidas: 0,
    porTipo: {},
    refetch: vi.fn(),
    marcarComoLida,
    marcarTodasComoLidas,
    excluirNotificacao,
    limparAntigas: vi.fn(),
    gerarNotificacoesAutomaticas: vi.fn(),
    criarNotificacao: vi.fn(),
    isGerando: false,
  }),
}));

import { NotificationCenter } from '@/components/ui/notification-center';

describe('NotificationCenter', () => {
  beforeEach(() => {
    navigate.mockClear();
  });

  it('leva para a página completa de notificações pelo rodapé do popover', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <NotificationCenter />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /notificações/i }));
    await user.click(await screen.findByRole('button', { name: /ver todas as notificações/i }));

    expect(navigate).toHaveBeenCalledWith('/notificacoes');
  });
});
