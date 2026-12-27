import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const { rpc, erro } = vi.hoisted(() => ({ rpc: vi.fn(), erro: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
vi.mock('sonner', () => ({ toast: { error: erro, success: vi.fn() } }));
vi.mock('@/components/ui/dialog', () => {
  const Bloco = ({ children }: { children: React.ReactNode }) => <div>{children}</div>;
  return {
    Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) => (open ? <div>{children}</div> : null),
    DialogContent: Bloco,
    DialogHeader: Bloco,
    DialogTitle: Bloco,
    DialogDescription: Bloco,
  };
});

import AssinarContratoPage from '../AssinarContratoPage';

const abrir = (
  previa: unknown,
  consulta: unknown = { data: { contrato_id: 'c1', status: 'enviado' }, error: null }
) => {
  rpc.mockImplementation((nome: string) =>
    Promise.resolve(nome === 'contrato_preview_url_por_token' ? previa : consulta)
  );
  render(
    <MemoryRouter initialEntries={['/assinar-contrato/chave-ficticia-numero-1']}>
      <Routes>
        <Route path="/assinar-contrato/:token" element={<AssinarContratoPage />} />
      </Routes>
    </MemoryRouter>
  );
};

describe('AssinarContratoPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mostra o contrato na própria página, isolado, sem abrir endereço de arquivo', async () => {
    const janela = vi.spyOn(window, 'open').mockReturnValue(null);
    abrir({ data: { html: '<p>cláusula primeira</p>' }, error: null });
    await userEvent.click(await screen.findByRole('button', { name: 'Ler contrato completo' }));
    const quadro = await screen.findByTitle('Texto do contrato');
    expect(quadro).toHaveAttribute('srcdoc', '<p>cláusula primeira</p>');
    expect(quadro).toHaveAttribute('sandbox', '');
    expect(janela).not.toHaveBeenCalled();
  });

  it('sem texto, avisa em vez de abrir vazio', async () => {
    abrir({ data: {}, error: null });
    await userEvent.click(await screen.findByRole('button', { name: 'Ler contrato completo' }));
    await vi.waitFor(() => expect(erro).toHaveBeenCalledWith(expect.stringContaining('não está disponível')));
    expect(screen.queryByTitle('Texto do contrato')).toBeNull();
  });

  it('com CPF informado pelo RH, só lê depois de digitar o CPF', async () => {
    abrir(
      { data: { requer_cpf: true, message: 'Este CPF não é o do contrato.' }, error: null },
      { data: { contrato_id: 'c1', status: 'enviado', requer_cpf: true }, error: null }
    );
    const ler = await screen.findByRole('button', { name: 'Ler contrato completo' });
    expect(ler).toBeDisabled();
    await userEvent.type(screen.getByLabelText('CPF'), '11122233344');
    await userEvent.click(ler);
    expect(rpc).toHaveBeenCalledWith('contrato_preview_url_por_token', {
      p_token: 'chave-ficticia-numero-1',
      p_cpf: '11122233344',
    });
    await vi.waitFor(() => expect(erro).toHaveBeenCalledWith(expect.stringContaining('Este CPF não é o do contrato')));
    expect(screen.queryByTitle('Texto do contrato')).toBeNull();
  });

  it.each(['Este CPF não é o do contrato.', 'Este link foi bloqueado por excesso de tentativas.'])(
    'recusa na assinatura mostra o motivo e não dá o contrato por assinado: %s',
    async (message) => {
      abrir(null);
      const consulta = rpc.getMockImplementation()!;
      rpc.mockImplementation((nome: string) =>
        nome === 'contrato_assinar_por_token'
          ? Promise.resolve({ data: { success: false, message }, error: null })
          : consulta(nome)
      );
      await userEvent.type(await screen.findByLabelText('CPF'), '11122233344');
      await userEvent.type(screen.getByLabelText(/nome completo/i), 'Pessoa Ficticia');
      await userEvent.click(screen.getByRole('checkbox'));
      await userEvent.click(screen.getByRole('button', { name: /assinar/i }));
      await vi.waitFor(() => expect(erro).toHaveBeenCalledWith(message));
      expect(screen.queryByText(/assinado com sucesso/i)).toBeNull();
    }
  );

  it('link cancelado pelo RH explica o que fazer', async () => {
    abrir(null, { data: null, error: new Error('Token revogado') });
    expect(await screen.findByText('Link revogado')).toBeInTheDocument();
  });
});
