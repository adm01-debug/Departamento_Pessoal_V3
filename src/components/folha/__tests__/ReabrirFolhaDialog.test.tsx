import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReabrirFolhaDialog } from '../ReabrirFolhaDialog';

const reabrirFolha = vi.fn().mockResolvedValue({ success: true, version: 3, audit_hash: 'h' });
vi.mock('@/services/folhaPagamentoService', () => ({
  folhaPagamentoService: { reabrirFolha: (...a: unknown[]) => reabrirFolha(...a) },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const renderDialog = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ReabrirFolhaDialog folhaId="folha-1" competencia="11/2026" empresaId="emp-1" />
    </QueryClientProvider>
  );

describe('ReabrirFolhaDialog (folha-paga-0003)', () => {
  beforeEach(() => reabrirFolha.mockClear());

  it('mantém o botão de reabrir desabilitado até o motivo ter 10 caracteres', async () => {
    renderDialog();
    await userEvent.click(screen.getByRole('button', { name: /reabrir/i }));
    const confirmar = screen.getByRole('button', { name: /^reabrir folha$/i });
    expect(confirmar).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/motivo da reabertura/i), 'curto');
    expect(confirmar).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/motivo da reabertura/i), ' demais para passar');
    expect(confirmar).toBeEnabled();
  });

  it('chama reabrirFolha com folha, motivo e override do eSocial', async () => {
    renderDialog();
    await userEvent.click(screen.getByRole('button', { name: /reabrir/i }));
    await userEvent.type(screen.getByLabelText(/motivo da reabertura/i), 'Rubrica duplicada na competencia');
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: /^reabrir folha$/i }));
    await waitFor(() =>
      expect(reabrirFolha).toHaveBeenCalledWith('folha-1', 'Rubrica duplicada na competencia', {
        override_esocial: true,
      })
    );
  });
});
