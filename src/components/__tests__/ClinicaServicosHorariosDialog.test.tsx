import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Radix Select depende de APIs de ponteiro que o jsdom não implementa.
beforeAll(() => {
  Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    setPointerCapture: () => undefined,
    releasePointerCapture: () => undefined,
    scrollIntoView: () => undefined,
  });
});

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

interface Chamada {
  tabela: string;
  op: string;
  payload?: unknown;
}

const chamadas: Chamada[] = [];
const respostas = {
  servicos: [] as unknown[],
  horarios: [] as unknown[],
  insertError: null as unknown,
  mutateRows: [{ id: 'x' }] as unknown[] | null,
};

const arquivar = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@/services/registrosExcluidosService', () => ({ registrosExcluidosService: { arquivar } }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const chain: Record<string, unknown> = {};
      const leitura = () => (tabela === 'clinicas_partners_servicos' ? respostas.servicos : respostas.horarios);
      chain.select = () => chain;
      chain.eq = () => chain;
      chain.order = () => chain;
      chain.insert = (payload: unknown) => {
        chamadas.push({ tabela, op: 'insert', payload });
        return Promise.resolve({ data: null, error: respostas.insertError });
      };
      chain.update = (payload: unknown) => {
        chamadas.push({ tabela, op: 'update', payload });
        return {
          eq: () => ({ select: () => Promise.resolve({ data: respostas.mutateRows, error: null }) }),
        };
      };
      // A query de leitura é aguardada direto na cadeia.
      chain.then = (resolve: (v: unknown) => unknown) => resolve({ data: leitura(), error: null });
      return chain;
    },
  },
}));

import { ClinicaServicosHorariosDialog } from '../clinicas/ClinicaServicosHorariosDialog';
import { toast } from 'sonner';

const CLINICA = { id: 'cl-1', razao_social: 'Clínica Central' };

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ClinicaServicosHorariosDialog clinica={CLINICA} open onOpenChange={vi.fn()} />
    </QueryClientProvider>
  );
}

describe('ClinicaServicosHorariosDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    chamadas.length = 0;
    respostas.servicos = [
      { id: 's-1', tipo_exame: 'Admissional', preco: 120, prazo_resultado_dias: 3, ativo: true },
      { id: 's-2', tipo_exame: 'Demissional', preco: null, prazo_resultado_dias: null, ativo: false },
    ];
    respostas.horarios = [
      {
        id: 'h-1',
        dia_semana: 1,
        hora_abertura: '07:00:00',
        hora_fechamento: '18:00:00',
        intervalo_slot_min: 30,
        capacidade_por_slot: 2,
        ativo: true,
      },
    ];
    respostas.insertError = null;
    respostas.mutateRows = [{ id: 'x' }];
  });

  it('lista os serviços da clínica com preço e prazo', async () => {
    montar();
    expect(await screen.findByText('Admissional')).toBeInTheDocument();
    expect(screen.getByText('R$ 120,00')).toBeInTheDocument();
    expect(screen.getByText('3 dia(s)')).toBeInTheDocument();
    // Sem preço nem prazo o banco guarda NULL: a tela mostra travessão, não 0.
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2);
  });

  it('insere serviço novo com preço numérico e ativo', async () => {
    const user = userEvent.setup();
    montar();
    await screen.findByText('Admissional');
    await user.type(screen.getByLabelText('Tipo de exame'), 'Periódico');
    await user.type(screen.getByLabelText('Preço (R$)'), '95.5');
    await user.type(screen.getByLabelText('Prazo (dias)'), '5');
    await user.click(screen.getAllByRole('button', { name: /Adicionar/ })[0]);

    await waitFor(() => expect(chamadas.some((c) => c.op === 'insert')).toBe(true));
    expect(chamadas.find((c) => c.op === 'insert')).toMatchObject({
      tabela: 'clinicas_partners_servicos',
      payload: { clinica_id: 'cl-1', tipo_exame: 'Periódico', preco: 95.5, prazo_resultado_dias: 5, ativo: true },
    });
  });

  it('não envia nada quando o tipo de exame está vazio', async () => {
    montar();
    await screen.findByText('Admissional');
    expect(screen.getAllByRole('button', { name: /Adicionar/ })[0]).toBeDisabled();
  });

  it('avisa quando a RLS não deixa inativar o serviço', async () => {
    const user = userEvent.setup();
    respostas.mutateRows = [];
    montar();
    await screen.findByText('Admissional');
    await user.click(screen.getByRole('button', { name: 'Inativar' }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Nada foi alterado: sem permissão de escrita nos serviços desta clínica.'
      )
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('exibe os horários com a faixa de atendimento e a capacidade', async () => {
    const user = userEvent.setup();
    montar();
    await user.click(await screen.findByRole('tab', { name: 'Horários' }));
    // "Segunda" também é o rótulo do seletor de dia do formulário.
    expect(await screen.findByText('07:00 às 18:00')).toBeInTheDocument();
    expect(screen.getAllByText('Segunda').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('30 min')).toBeInTheDocument();
  });

  it('barra o horário cujo fechamento não é depois da abertura', async () => {
    const user = userEvent.setup();
    montar();
    await user.click(await screen.findByRole('tab', { name: 'Horários' }));
    await user.type(screen.getByLabelText('Abre'), '18:00');
    await user.type(screen.getByLabelText('Fecha'), '07:00');
    expect(screen.getByText('O fechamento tem de ser depois da abertura.')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Adicionar/ })[0]).toBeDisabled();
    expect(chamadas.some((c) => c.op === 'insert')).toBe(false);
  });

  it('traduz a violação de unicidade da faixa de horário', async () => {
    const user = userEvent.setup();
    respostas.insertError = { code: '23505', message: 'duplicate key value violates unique constraint' };
    montar();
    await user.click(await screen.findByRole('tab', { name: 'Horários' }));
    await user.type(screen.getByLabelText('Abre'), '08:00');
    await user.type(screen.getByLabelText('Fecha'), '12:00');
    await user.click(screen.getAllByRole('button', { name: /Adicionar/ })[0]);
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Já existe uma faixa deste dia começando nesse horário.')
    );
  });

  it('arquiva o horário depois de escrever o motivo', async () => {
    const user = userEvent.setup();
    montar();
    await user.click(await screen.findByRole('tab', { name: 'Horários' }));
    await user.click(await screen.findByRole('button', { name: 'Arquivar horário de Segunda' }));
    await user.type(await screen.findByLabelText('Motivo'), 'clínica mudou a agenda');
    await user.click(screen.getByRole('button', { name: 'Arquivar' }));
    await waitFor(() =>
      expect(arquivar).toHaveBeenCalledWith('clinicas_partners_horarios', expect.any(String), 'clínica mudou a agenda')
    );
    expect(toast.success).toHaveBeenCalledWith('Horário arquivado');
  });
});
