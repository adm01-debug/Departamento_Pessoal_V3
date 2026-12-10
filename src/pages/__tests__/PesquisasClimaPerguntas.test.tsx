import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PesquisasClimaPage from '@/pages/PesquisasClimaPage';

/**
 * `pesquisaService` expunha `listarPerguntas`, `criarPergunta` e
 * `excluirPergunta` desde sempre e NINGUÉM na UI chamava: dava para criar uma
 * pesquisa, publicar e encerrar — sem nunca ter uma pergunta. Pesquisa
 * publicada sem pergunta é coleta de nada, fluxo pela metade (AGENTS.md, §3).
 *
 * Estes testes travam as duas pontas: a fiação do CRUD de perguntas no
 * rascunho, e a guarda que recusa publicar pesquisa sem pergunta.
 */

const RASCUNHO = {
  id: 'p1',
  titulo: 'Clima Q1',
  descricao: null,
  tipo: 'clima',
  status: 'rascunho',
  anonima: true,
  data_inicio: null,
  data_fim: null,
  created_at: '2026-11-01T12:00:00Z',
  updated_at: null,
};

const PERGUNTA = {
  id: 'q1',
  pesquisa_id: 'p1',
  texto: 'Você recomendaria a empresa?',
  tipo: 'escala',
  obrigatoria: true,
  ordem: 1,
  opcoes: null,
  created_at: '2026-11-01T12:00:00Z',
};

// `vi.mock` é hoisted para o topo do arquivo: as fábricas precisam ser criadas
// dentro de `vi.hoisted`, senão a referência não existe ainda.
const { svc, toastErro } = vi.hoisted(() => ({
  svc: {
    listar: vi.fn(async () => [RASCUNHO]),
    criar: vi.fn(),
    atualizar: vi.fn(async () => RASCUNHO),
    excluir: vi.fn(),
    listarPerguntas: vi.fn(async () => [] as (typeof PERGUNTA)[]),
    criarPergunta: vi.fn(async () => PERGUNTA),
    excluirPergunta: vi.fn(async () => undefined),
    enviarResposta: vi.fn(),
    listarRespostas: vi.fn(async () => []),
  },
  toastErro: vi.fn(),
}));
vi.mock('sonner', () => ({
  toast: {
    error: (...a: unknown[]) => toastErro(...a),
    success: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));
vi.mock('@/services/pesquisaService', () => ({ pesquisaService: svc }));
vi.mock('@/hooks/useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));
vi.mock('@/components/layout', () => ({
  PageLayout: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));
vi.mock('@/components/ui/notification-center', () => ({ NotificationCenter: () => null }));

function renderPagina() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <PesquisasClimaPage />
    </QueryClientProvider>
  );
}

/**
 * O cartão renderiza o menu de ações DUAS vezes (layout compacto e largo), então
 * `findAllByRole` + [0]: `findByRole` reprovaria por ambiguidade.
 */
async function acaoDoCartao(item: RegExp) {
  const menus = await screen.findAllByRole('button', { name: /ações da pesquisa/i });
  await userEvent.click(menus[0]);
  await userEvent.click(await screen.findByText(item));
}

/** "Continuar edição" é o botão primário do cartão de rascunho. */
async function abrirRascunho() {
  await userEvent.click(await screen.findByRole('button', { name: /continuar edição/i }));
}

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  vi.clearAllMocks();
  svc.listar.mockResolvedValue([RASCUNHO]);
  svc.listarPerguntas.mockResolvedValue([]);
  svc.atualizar.mockResolvedValue(RASCUNHO);
  svc.criarPergunta.mockResolvedValue(PERGUNTA);
  svc.excluirPergunta.mockResolvedValue(undefined);
});

describe('PesquisasClimaPage — perguntas do rascunho', () => {
  it('recusa publicar pesquisa SEM nenhuma pergunta', async () => {
    renderPagina();
    await acaoDoCartao(/publicar pesquisa/i);

    await waitFor(() => expect(svc.listarPerguntas).toHaveBeenCalledWith('p1'));
    await waitFor(() => expect(toastErro).toHaveBeenCalledWith('Adicione ao menos uma pergunta antes de publicar.'));
    // A guarda é o ponto: nada foi para o banco.
    expect(svc.atualizar).not.toHaveBeenCalled();
  });

  it('publica quando existe pelo menos uma pergunta', async () => {
    svc.listarPerguntas.mockResolvedValue([PERGUNTA]);
    renderPagina();
    await acaoDoCartao(/publicar pesquisa/i);

    await waitFor(() => expect(svc.atualizar).toHaveBeenCalledWith('p1', { status: 'ativa' }, 'emp-1'));
    expect(toastErro).not.toHaveBeenCalledWith('Adicione ao menos uma pergunta antes de publicar.');
  });

  it('o rascunho aberto lista as perguntas que já tem', async () => {
    svc.listarPerguntas.mockResolvedValue([PERGUNTA]);
    renderPagina();
    await abrirRascunho();

    const lista = await screen.findByTestId('lista-perguntas');
    expect(lista).toHaveTextContent('Você recomendaria a empresa?');
    expect(await screen.findByText(/1 pergunta/)).toBeInTheDocument();
  });

  it('adicionar pergunta grava texto, tipo, obrigatoriedade e ordem', async () => {
    svc.listarPerguntas.mockResolvedValue([PERGUNTA]);
    renderPagina();
    await abrirRascunho();

    await userEvent.type(await screen.findByLabelText(/nova pergunta/i), 'O que podemos melhorar?');
    await userEvent.click(screen.getByRole('button', { name: /adicionar/i }));

    await waitFor(() =>
      expect(svc.criarPergunta).toHaveBeenCalledWith({
        pesquisa_id: 'p1',
        texto: 'O que podemos melhorar?',
        tipo: 'escala',
        obrigatoria: true,
        // Já havia 1 pergunta: a nova nasce no fim da lista.
        ordem: 2,
      })
    );
  });

  it('avisa que não pode publicar quando o rascunho está sem pergunta', async () => {
    renderPagina();
    await abrirRascunho();

    expect(await screen.findByText(/nenhuma — a pesquisa não pode ser publicada/i)).toBeInTheDocument();
  });

  it('remover pergunta passa o tenant para o service', async () => {
    svc.listarPerguntas.mockResolvedValue([PERGUNTA]);
    renderPagina();
    await abrirRascunho();

    await userEvent.click(await screen.findByRole('button', { name: /remover pergunta 1/i }));
<<<<<<<<< main
    // QA-003: a remoção passa por confirmação — nada é excluído no primeiro clique.
    expect(svc.excluirPergunta).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: /^Remover$/i }));
=========
    await userEvent.click(await screen.findByRole('button', { name: 'Remover' }));
>>>>>>>>> trabalho
    await waitFor(() => expect(svc.excluirPergunta).toHaveBeenCalledWith('q1', 'emp-1'));
  });
});
