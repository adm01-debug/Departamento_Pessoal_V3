import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

// `Input type="date"` delega para o `DatePicker` (popover do design system):
// no teste ele volta a ser um input nativo, como em FeriadosPage.test.tsx.
vi.mock('@/components/ui/date-picker', () => ({
  DatePicker: ({ id, value, onChange }: { id?: string; value?: string | null; onChange: (v: string) => void }) => (
    <input id={id} type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
  ),
}));

type Chamada = { tabela: string; op: string; payload?: unknown };

const chamadas: Chamada[] = [];
const respostas: {
  adesoes: unknown[];
  mutateRows: { id: string }[] | null;
  insertError: { code?: string; message: string } | null;
} = { adesoes: [], mutateRows: [{ id: 'ad-1' }], insertError: null };

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const encadeado = {
        select: () => encadeado,
        eq: () => encadeado,
        order: () => Promise.resolve({ data: respostas.adesoes, error: null }),
        then: (resolve: (v: unknown) => unknown) =>
          Promise.resolve({ data: respostas.mutateRows, error: respostas.insertError }).then(resolve),
      };
      return {
        select: () => encadeado,
        insert: (payload: unknown) => {
          chamadas.push({ tabela, op: 'insert', payload });
          return Promise.resolve({ data: respostas.mutateRows, error: respostas.insertError });
        },
        update: (payload: unknown) => {
          chamadas.push({ tabela, op: 'update', payload });
          return encadeado;
        },
        delete: () => {
          chamadas.push({ tabela, op: 'delete' });
          return encadeado;
        },
      };
    },
  },
}));

vi.mock('@/services/colaboradorService', () => ({
  colaboradorService: {
    list: vi.fn(async () => [
      { id: 'col-1', nome_completo: 'Ana Silva Santos' },
      { id: 'col-2', nome_completo: 'Bruno Lima' },
    ]),
  },
}));

import { AdesoesBeneficioDialog } from '../beneficios/AdesoesBeneficioDialog';
import { toast } from 'sonner';

const BENEFICIO = { id: 'ben-1', nome: 'Plano de Saúde', valor: 350 };

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onMudou = vi.fn();
  render(
    (
      <QueryClientProvider client={qc}>
        <AdesoesBeneficioDialog
          beneficio={BENEFICIO}
          empresaId="emp-1"
          open
          onOpenChange={() => {}}
          onMudou={onMudou}
        />
      </QueryClientProvider>
    ) as ReactNode
  );
  return { onMudou };
}

beforeAll(() => {
  // Radix usa Pointer Events, que o jsdom não implementa.
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  chamadas.length = 0;
  respostas.adesoes = [
    {
      id: 'ad-1',
      colaborador_id: 'col-1',
      data_inicio: '2026-01-01',
      data_fim: null,
      valor_customizado: 420.5,
      ativo: true,
      colaborador: { nome_completo: 'Ana Silva Santos' },
    },
    {
      id: 'ad-2',
      colaborador_id: 'col-2',
      data_inicio: '2025-03-10',
      data_fim: '2025-12-31',
      valor_customizado: null,
      ativo: false,
      colaborador: { nome_completo: 'Bruno Lima' },
    },
  ];
  respostas.mutateRows = [{ id: 'ad-1' }];
  respostas.insertError = null;
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
});

describe('AdesoesBeneficioDialog', () => {
  it('lista as adesões com valor próprio, fim e status', async () => {
    montar();
    expect(await screen.findByText('Ana Silva Santos')).toBeInTheDocument();
    expect(screen.getByText('01/01/2026')).toBeInTheDocument();
    expect(screen.getByText('31/12/2025')).toBeInTheDocument();
    expect(screen.getByText('Encerrada')).toBeInTheDocument();
    // Sem valor próprio nem data de fim as colunas mostram travessão, não R$ 0,00.
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2);
  });

  it('só habilita Incluir com colaborador e data de início', async () => {
    const user = userEvent.setup();
    montar();
    await screen.findByText('Ana Silva Santos');
    const botao = screen.getByTestId('adesao-incluir');
    expect(botao).toBeDisabled();

    await user.click(screen.getByLabelText('Colaborador'));
    await user.click(await screen.findByRole('option', { name: 'Bruno Lima' }));
    expect(botao).toBeDisabled();

    // userEvent.type não preenche input[type=date] no jsdom.
    fireEvent.change(screen.getByLabelText('Início'), { target: { value: '2026-12-01' } });
    expect(botao).toBeEnabled();
  });

  it('envia a adesão com o valor próprio informado', async () => {
    const user = userEvent.setup();
    const { onMudou } = montar();
    await screen.findByText('Ana Silva Santos');

    await user.click(screen.getByLabelText('Colaborador'));
    await user.click(await screen.findByRole('option', { name: 'Bruno Lima' }));
    fireEvent.change(screen.getByLabelText('Início'), { target: { value: '2026-12-01' } });
    await user.type(screen.getByLabelText('Valor (R$)'), '99.9');
    await user.click(screen.getByTestId('adesao-incluir'));

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(chamadas).toEqual([
      {
        tabela: 'beneficios_colaboradores',
        op: 'insert',
        payload: {
          beneficio_id: 'ben-1',
          colaborador_id: 'col-2',
          data_inicio: '2026-12-01',
          valor_customizado: 99.9,
          ativo: true,
        },
      },
    ]);
    expect(onMudou).toHaveBeenCalled();
  });

  it('não oferece no seletor quem já tem adesão ativa', async () => {
    const user = userEvent.setup();
    montar();
    await screen.findByText('Ana Silva Santos');
    await user.click(screen.getByLabelText('Colaborador'));
    // Ana está ativa no plano; Bruno foi encerrado e pode voltar.
    expect(await screen.findByRole('option', { name: 'Bruno Lima' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Ana Silva Santos' })).not.toBeInTheDocument();
  });

  it('encerrar marca ativo=false e preenche data_fim', async () => {
    const user = userEvent.setup();
    montar();
    // E116: o clique na linha só abre a confirmação; a gravação vem do botão do diálogo.
    await user.click(await screen.findByLabelText('Encerrar adesão de Ana Silva Santos'));
    expect(chamadas.some((c) => c.op === 'update')).toBe(false);
    await user.click(await screen.findByRole('button', { name: /^encerrar$/i }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Adesão encerrada.'));
    const update = chamadas.find((c) => c.op === 'update');
    expect(update?.tabela).toBe('beneficios_colaboradores');
    expect((update?.payload as { ativo: boolean }).ativo).toBe(false);
    expect((update?.payload as { data_fim: string }).data_fim).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('avisa quando o RLS bloqueia a escrita em vez de dizer que salvou', async () => {
    const user = userEvent.setup();
    respostas.mutateRows = [];
    montar();
    await user.click(await screen.findByLabelText('Encerrar adesão de Ana Silva Santos'));
    await user.click(await screen.findByRole('button', { name: /^encerrar$/i }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Nada foi alterado: sem permissão de escrita nesta adesão.')
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('apaga a adesão após confirmar', async () => {
    const user = userEvent.setup();
    montar();
    await user.click(await screen.findByLabelText('Apagar adesão de Bruno Lima'));
    await user.click(await screen.findByRole('button', { name: /excluir/i }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Adesão apagada.'));
    expect(chamadas.some((c) => c.op === 'delete')).toBe(true);
  });
});
