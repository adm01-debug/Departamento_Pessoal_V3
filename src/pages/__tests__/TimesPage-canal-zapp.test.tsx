import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createWrapper } from '@/test/queryWrapper';

// Decisão do dono (14/12/2026): aviso ao grupo de trabalho do time sai pelo
// Zapp Web V2. A tela só oferece o botão quando o time tem grupo cadastrado e
// o envio vai pela edge com o id do time — nunca com a chave digitada na tela.

const supabaseMock = vi.hoisted(() => {
  const rows = [
    { id: 'time-1', nome: 'Produção', descricao: 'Linha A', grupo_key: 'grupo-producao' },
    { id: 'time-2', nome: 'Expedição', descricao: null, grupo_key: null },
  ];
  const builder = (result: unknown) => {
    const chain: Record<string, unknown> = {};
    const self = () => chain;
    chain.select = self;
    chain.order = self;
    chain.eq = self;
    chain.update = self;
    chain.insert = self;
    chain.delete = self;
    chain.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
    return chain;
  };
  return {
    rows,
    from: vi.fn(() => builder({ data: rows, error: null })),
    functions: { invoke: vi.fn() },
  };
});

vi.mock('@/integrations/supabase/client', () => ({ supabase: supabaseMock }));
vi.mock('@/hooks', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'empresa-1' } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));
vi.mock('@/components/layout', () => ({
  PageLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import TimesPage from '../TimesPage';

describe('TimesPage — aviso ao grupo do time', () => {
  beforeEach(() => {
    supabaseMock.functions.invoke.mockReset();
    supabaseMock.functions.invoke.mockResolvedValue({ data: { success: true, log_id: 'log-1' }, error: null });
  });

  it('só mostra o botão de aviso para time com grupo cadastrado', async () => {
    const { wrapper } = createWrapper();
    render(<TimesPage />, { wrapper });

    expect(await screen.findByRole('button', { name: 'Avisar grupo de Produção' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Avisar grupo de Expedição' })).toBeNull();
  });

  it('envia a mensagem pela edge com o id do time', async () => {
    const user = userEvent.setup();
    const { wrapper } = createWrapper();
    render(<TimesPage />, { wrapper });

    await user.click(await screen.findByRole('button', { name: 'Avisar grupo de Produção' }));
    await user.type(await screen.findByLabelText('Mensagem'), 'Reunião às 8h');
    await user.click(screen.getByRole('button', { name: 'Enviar ao grupo' }));

    await waitFor(() =>
      expect(supabaseMock.functions.invoke).toHaveBeenCalledWith('whatsapp-send', {
        body: { empresa_id: 'empresa-1', time_id: 'time-1', mensagem: 'Reunião às 8h' },
      })
    );
  });
});
