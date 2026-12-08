import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfiguracoesGeraisTab } from '../ConfiguracoesGeraisTab';

const { updateEq, update, from } = vi.hoisted(() => {
  const updateEq = vi.fn().mockResolvedValue({ error: null });
  const update = vi.fn().mockReturnValue({ eq: updateEq });
  const from = vi.fn().mockReturnValue({
    select: () => ({
      order: () => Promise.resolve({ data: [{ id: 'cfg-1', chave: 'app.timezone', valor: 'UTC' }], error: null }),
    }),
    update,
  });
  return { updateEq, update, from };
});

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/utils/safeError', () => ({ safeErrorMessage: (_e: unknown, f: string) => f }));
vi.mock('@/schemas/validate', () => ({ validateTablePayload: (_t: string, d: unknown) => d }));

const renderTab = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ConfiguracoesGeraisTab />
    </QueryClientProvider>
  );
};

describe('ConfiguracoesGeraisTab — editar valor existente (seguranca--0079)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('grava o novo valor da chave no banco', async () => {
    renderTab();
    const botaoEditar = await screen.findByLabelText('Editar app.timezone');

    fireEvent.click(botaoEditar);

    const campo = await screen.findByRole('textbox');
    fireEvent.change(campo, { target: { value: 'America/Sao_Paulo' } });
    fireEvent.click(screen.getByRole('button', { name: /salvar altera/i }));

    await waitFor(() => expect(update).toHaveBeenCalledWith({ valor: 'America/Sao_Paulo' }));
    expect(updateEq).toHaveBeenCalledWith('id', 'cfg-1');
  });

  it('liga o rótulo do diálogo ao campo de valor (etapa 254)', async () => {
    renderTab();
    fireEvent.click(await screen.findByLabelText('Editar app.timezone'));

    const campo = await screen.findByLabelText('Valor');
    expect(campo.tagName).toBe('INPUT');
    expect(campo).toHaveValue('UTC');
  });
});
