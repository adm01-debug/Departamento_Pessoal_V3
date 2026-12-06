import type { ComponentProps, ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  agendarEntrevista: vi.fn(),
  registrarTeste: vi.fn(),
  adicionarAnotacao: vi.fn(),
  sucesso: vi.fn(),
  erro: vi.fn(),
}));

vi.mock('@/services/recrutamentoService', () => ({
  recrutamentoService: {
    agendarEntrevista: mocks.agendarEntrevista,
    registrarTeste: mocks.registrarTeste,
    adicionarAnotacao: mocks.adicionarAnotacao,
  },
}));

vi.mock('sonner', () => ({ toast: { success: mocks.sucesso, error: mocks.erro } }));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));

// `<Input type="date">` delega para o DatePicker (botão + popover): no teste ele
// vira input nativo, como nas outras suítes de formulário.
vi.mock('@/components/ui/date-picker', () => ({
  DatePicker: ({ value, onChange, id }: { value?: string | null; onChange: (v: string) => void; id?: string }) => (
    <input type="date" id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
  ),
}));

// Radix Checkbox depende de pointer events: no jsdom vira checkbox nativo.
vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({
    checked,
    onCheckedChange,
    ...rest
  }: Omit<ComponentProps<'input'>, 'checked' | 'onChange'> & {
    checked?: boolean;
    onCheckedChange?: (v: boolean) => void;
  }) => <input type="checkbox" checked={!!checked} onChange={(e) => onCheckedChange?.(e.target.checked)} {...rest} />,
}));

import { RegistrarEventoHistorico } from '../RegistrarEventoHistorico';

function montar(children: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{children}</QueryClientProvider>);
}

async function abrir() {
  const user = userEvent.setup();
  montar(<RegistrarEventoHistorico candidaturaId="cand-1" />);
  await user.click(screen.getByTestId('abrir-registro-historico'));
  await screen.findByTestId('registro-historico');
  return user;
}

describe('RegistrarEventoHistorico', () => {
  beforeEach(() => vi.clearAllMocks());

  it('começa fechado, com só o botão de abrir', () => {
    montar(<RegistrarEventoHistorico candidaturaId="cand-1" />);
    expect(screen.getByTestId('abrir-registro-historico')).toBeInTheDocument();
    expect(screen.queryByTestId('registro-historico')).not.toBeInTheDocument();
  });

  it('agenda entrevista com data, hora, formato e local', async () => {
    mocks.agendarEntrevista.mockResolvedValue({ id: 'ent-1' });
    const user = await abrir();

    await user.type(screen.getByLabelText('Data'), '2026-12-10');
    await user.type(screen.getByLabelText('Hora'), '14:30');
    await user.click(screen.getByRole('button', { name: 'Remoto' }));
    await user.type(screen.getByLabelText('Local ou link (opcional)'), 'https://meet.example/abc');
    await user.click(screen.getByRole('button', { name: 'Registrar' }));

    await waitFor(() => expect(mocks.agendarEntrevista).toHaveBeenCalledTimes(1));
    const payload = mocks.agendarEntrevista.mock.calls[0][0];
    expect(payload).toMatchObject({
      candidatura_id: 'cand-1',
      tipo: 'remoto',
      status: 'agendada',
      entrevistador_id: 'user-1',
      local_link: 'https://meet.example/abc',
    });
    // Hora local convertida para instante UTC (nunca a string crua do campo).
    expect(payload.data_hora).toBe(new Date('2026-12-10T14:30').toISOString());
    expect(mocks.sucesso).toHaveBeenCalled();
  });

  it('sem data e hora o registro fica bloqueado', async () => {
    await abrir();
    expect(screen.getByRole('button', { name: 'Registrar' })).toBeDisabled();
    expect(mocks.agendarEntrevista).not.toHaveBeenCalled();
  });

  it('registra teste com nome e link', async () => {
    mocks.registrarTeste.mockResolvedValue({ id: 'tst-1' });
    const user = await abrir();

    await user.click(screen.getByRole('button', { name: 'Teste' }));
    await user.type(screen.getByLabelText('Nome do teste'), 'Teste técnico');
    await user.type(screen.getByLabelText('Link do teste (opcional)'), 'https://teste.example');
    await user.click(screen.getByRole('button', { name: 'Registrar' }));

    await waitFor(() =>
      expect(mocks.registrarTeste).toHaveBeenCalledWith({
        candidatura_id: 'cand-1',
        nome_teste: 'Teste técnico',
        status: 'enviado',
        url_teste: 'https://teste.example',
      })
    );
  });

  it('adiciona anotação privada com o autor', async () => {
    mocks.adicionarAnotacao.mockResolvedValue({ id: 'ano-1' });
    const user = await abrir();

    await user.click(screen.getByRole('button', { name: 'Anotação' }));
    await user.type(screen.getByLabelText('Anotação'), 'Pediu retorno na sexta');
    await user.click(screen.getByLabelText(/Anotação privada/));
    await user.click(screen.getByRole('button', { name: 'Registrar' }));

    await waitFor(() =>
      expect(mocks.adicionarAnotacao).toHaveBeenCalledWith({
        candidatura_id: 'cand-1',
        anotacao: 'Pediu retorno na sexta',
        privada: true,
        usuario_id: 'user-1',
      })
    );
  });

  it('anotação em branco não grava', async () => {
    const user = await abrir();
    await user.click(screen.getByRole('button', { name: 'Anotação' }));
    expect(screen.getByRole('button', { name: 'Registrar' })).toBeDisabled();
    expect(mocks.adicionarAnotacao).not.toHaveBeenCalled();
  });

  it('avisa quando o banco recusa o registro', async () => {
    mocks.adicionarAnotacao.mockRejectedValue(new Error('permissão negada'));
    const user = await abrir();

    await user.click(screen.getByRole('button', { name: 'Anotação' }));
    await user.type(screen.getByLabelText('Anotação'), 'Qualquer coisa');
    await user.click(screen.getByRole('button', { name: 'Registrar' }));

    await waitFor(() => expect(mocks.erro).toHaveBeenCalled());
    expect(mocks.sucesso).not.toHaveBeenCalled();
    // Formulário continua aberto para o RH tentar de novo sem redigitar.
    expect(screen.getByTestId('registro-historico')).toBeInTheDocument();
  });
});
