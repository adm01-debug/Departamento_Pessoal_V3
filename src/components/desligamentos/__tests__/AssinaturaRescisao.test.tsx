import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AssinaturaRescisao } from '../AssinaturaRescisao';

const assinarDigitalmente = vi.fn().mockResolvedValue(true);
vi.mock('@/services/rescisaoService', () => ({
  rescisaoService: { assinarDigitalmente: (...a: unknown[]) => assinarDigitalmente(...a) },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const renderComp = (props: Partial<Parameters<typeof AssinaturaRescisao>[0]> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AssinaturaRescisao
        desligamentoId="des-1"
        empresaId="emp-1"
        assinadoEmpresa={false}
        assinadoColaborador={false}
        {...props}
      />
    </QueryClientProvider>
  );

describe('AssinaturaRescisao (rescisao-d-0003)', () => {
  beforeEach(() => assinarDigitalmente.mockClear());

  it('assina pela empresa e pelo colaborador com o desligamento e a empresa certos', async () => {
    renderComp();
    await userEvent.click(screen.getByRole('button', { name: /assinar pela empresa/i }));
    expect(assinarDigitalmente).toHaveBeenCalledWith('des-1', 'empresa', 'emp-1');
    await userEvent.click(screen.getByRole('button', { name: /assinar pelo colaborador/i }));
    await waitFor(() => expect(assinarDigitalmente).toHaveBeenCalledWith('des-1', 'colaborador', 'emp-1'));
  });

  it('trava o botão de quem já assinou', () => {
    renderComp({ assinadoEmpresa: true });
    expect(screen.getByRole('button', { name: /empresa assinou/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /assinar pelo colaborador/i })).toBeEnabled();
  });
});
