import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const estado: {
  perguntas: unknown[];
  colaborador: { id: string; nome_completo: string } | null;
  respostasExistentes: { id: string }[];
  erroEnvio: Error | null;
  email: string | null;
} = {
  perguntas: [],
  colaborador: { id: 'col-1', nome_completo: 'Ana Silva Santos' },
  respostasExistentes: [],
  erroEnvio: null,
  email: 'ana@empresa.com',
};

const enviadas: unknown[] = [];

vi.mock('@/contexts', () => ({ useAuth: () => ({ user: estado.email ? { email: estado.email } : null }) }));

vi.mock('@/services', () => ({
  pesquisaService: {
    listarPerguntas: vi.fn(async () => estado.perguntas),
    enviarRespostas: vi.fn(async (linhas: unknown[]) => {
      if (estado.erroEnvio) throw estado.erroEnvio;
      enviadas.push(linhas);
      return linhas;
    }),
  },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => ({
      select: () => {
        const chain = {
          eq: () => chain,
          limit: () => Promise.resolve({ data: estado.respostasExistentes, error: null }),
          maybeSingle: () => Promise.resolve({ data: estado.colaborador, error: null }),
        };
        void tabela;
        return chain;
      },
    }),
  },
}));

import { ResponderPesquisaDialog } from '../ResponderPesquisaDialog';
import { pesquisaService } from '@/services';
import { toast } from 'sonner';

const PESQUISA_ANONIMA = {
  id: 'pq-1',
  titulo: 'Clima 2026',
  tipo: 'clima',
  status: 'ativa',
  anonima: true,
};

function montar(pesquisa = PESQUISA_ANONIMA) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const onRespondida = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <QueryClientProvider client={qc}>
      <ResponderPesquisaDialog pesquisa={pesquisa} open onOpenChange={onOpenChange} onRespondida={onRespondida} />
    </QueryClientProvider>
  );
  return { onRespondida, onOpenChange };
}

beforeAll(() => {
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  enviadas.length = 0;
  estado.perguntas = [
    { id: 'p1', pesquisa_id: 'pq-1', texto: 'Como você avalia a liderança?', tipo: 'escala', obrigatoria: true },
    { id: 'p2', pesquisa_id: 'pq-1', texto: 'Indicaria a empresa?', tipo: 'sim_nao', obrigatoria: true },
    { id: 'p3', pesquisa_id: 'pq-1', texto: 'O que mudaria?', tipo: 'texto_livre', obrigatoria: false },
  ];
  estado.colaborador = { id: 'col-1', nome_completo: 'Ana Silva Santos' };
  estado.respostasExistentes = [];
  estado.erroEnvio = null;
  estado.email = 'ana@empresa.com';
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
});

describe('ResponderPesquisaDialog', () => {
  it('monta um campo por pergunta, no tipo de cada uma', async () => {
    montar();
    expect(await screen.findByText(/Como você avalia a liderança\?/)).toBeInTheDocument();
    // escala 0–10
    expect(screen.getByLabelText('Nota 0')).toBeInTheDocument();
    expect(screen.getByLabelText('Nota 10')).toBeInTheDocument();
    // sim/não
    expect(screen.getByRole('button', { name: 'Sim' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Não' })).toBeInTheDocument();
    // texto livre
    expect(screen.getByLabelText(/O que mudaria\?/)).toBeInTheDocument();
  });

  it('só libera o envio com todas as obrigatórias respondidas', async () => {
    const user = userEvent.setup();
    montar();
    await screen.findByLabelText('Nota 8');
    const enviar = screen.getByTestId('pesquisa-enviar-resposta');
    expect(enviar).toBeDisabled();

    await user.click(screen.getByLabelText('Nota 8'));
    expect(enviar).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Sim' }));
    expect(enviar).toBeEnabled();
  });

  it('grava escala e sim/não em valor_numerico e o texto em valor_texto', async () => {
    const user = userEvent.setup();
    const { onRespondida } = montar();
    await screen.findByLabelText('Nota 8');

    await user.click(screen.getByLabelText('Nota 8'));
    await user.click(screen.getByRole('button', { name: 'Não' }));
    await user.type(screen.getByLabelText(/O que mudaria\?/), 'Mais feedback');
    await user.click(screen.getByTestId('pesquisa-enviar-resposta'));

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(enviadas).toEqual([
      [
        {
          pesquisa_id: 'pq-1',
          pergunta_id: 'p1',
          colaborador_id: null,
          valor_numerico: 8,
          valor_texto: null,
        },
        {
          pesquisa_id: 'pq-1',
          pergunta_id: 'p2',
          colaborador_id: null,
          valor_numerico: 0,
          valor_texto: null,
        },
        {
          pesquisa_id: 'pq-1',
          pergunta_id: 'p3',
          colaborador_id: null,
          valor_numerico: null,
          valor_texto: 'Mais feedback',
        },
      ],
    ]);
    expect(onRespondida).toHaveBeenCalled();
  });

  it('em pesquisa identificada carrega o colaborador do login na resposta', async () => {
    const user = userEvent.setup();
    montar({ ...PESQUISA_ANONIMA, anonima: false });
    await screen.findByLabelText('Nota 5');

    await user.click(screen.getByLabelText('Nota 5'));
    await user.click(screen.getByRole('button', { name: 'Sim' }));
    await user.click(screen.getByTestId('pesquisa-enviar-resposta'));

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    const linhas = enviadas[0] as { colaborador_id: string | null }[];
    expect(linhas.every((l) => l.colaborador_id === 'col-1')).toBe(true);
  });

  it('não deixa a mesma pessoa responder duas vezes a pesquisa identificada', async () => {
    estado.respostasExistentes = [{ id: 'r-1' }];
    montar({ ...PESQUISA_ANONIMA, anonima: false });
    expect(await screen.findByTestId('pesquisa-ja-respondeu')).toBeInTheDocument();
    expect(screen.getByTestId('pesquisa-enviar-resposta')).toBeDisabled();
  });

  it('bloqueia a pesquisa identificada quando o login não é de nenhum colaborador', async () => {
    estado.colaborador = null;
    montar({ ...PESQUISA_ANONIMA, anonima: false });
    expect(await screen.findByText(/não está ligado a nenhum colaborador/i)).toBeInTheDocument();
    expect(screen.getByTestId('pesquisa-enviar-resposta')).toBeDisabled();
  });

  it('avisa quando a pesquisa não tem pergunta cadastrada', async () => {
    estado.perguntas = [];
    montar();
    expect(await screen.findByText(/ainda não tem perguntas cadastradas/i)).toBeInTheDocument();
    expect(pesquisaService.listarPerguntas).toHaveBeenCalledWith('pq-1');
  });

  it('erro no envio mostra toast e não fecha a janela', async () => {
    const user = userEvent.setup();
    estado.erroEnvio = new Error('violação de RLS');
    const { onOpenChange } = montar();
    await screen.findByLabelText('Nota 3');

    await user.click(screen.getByLabelText('Nota 3'));
    await user.click(screen.getByRole('button', { name: 'Sim' }));
    await user.click(screen.getByTestId('pesquisa-enviar-resposta'));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(enviadas).toEqual([]);
  });
});
