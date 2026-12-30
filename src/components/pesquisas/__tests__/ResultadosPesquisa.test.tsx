import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const estado: { perguntas: unknown[]; respostas: unknown[]; papel: string } = {
  perguntas: [],
  respostas: [],
  papel: 'rh',
};

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ hasRole: (papel: string) => papel === estado.papel }) }));

vi.mock('@/services', () => ({
  pesquisaService: {
    listarPerguntas: vi.fn(async () => estado.perguntas),
    listarRespostas: vi.fn(async () => estado.respostas),
  },
}));

import { ResultadosPesquisa } from '../ResultadosPesquisa';

function montar(anonima = true) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <ResultadosPesquisa pesquisaId="pq-1" anonima={anonima} />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  estado.papel = 'rh';
  estado.perguntas = [
    { id: 'p1', texto: 'Como você avalia a liderança?', tipo: 'escala' },
    { id: 'p2', texto: 'Indicaria a empresa?', tipo: 'sim_nao' },
    { id: 'p3', texto: 'O que mudaria?', tipo: 'texto_livre' },
    { id: 'p4', texto: 'Pergunta sem resposta', tipo: 'escala' },
  ];
  estado.respostas = [
    { id: 'r1', pergunta_id: 'p1', colaborador_id: 'col-1', valor_numerico: 8, valor_texto: null },
    { id: 'r2', pergunta_id: 'p1', colaborador_id: 'col-2', valor_numerico: 7, valor_texto: null },
    { id: 'r3', pergunta_id: 'p2', colaborador_id: 'col-1', valor_numerico: 1, valor_texto: null },
    { id: 'r4', pergunta_id: 'p2', colaborador_id: 'col-2', valor_numerico: 0, valor_texto: null },
    { id: 'r5', pergunta_id: 'p3', colaborador_id: 'col-1', valor_numerico: null, valor_texto: 'Mais feedback' },
  ];
});

describe('ResultadosPesquisa', () => {
  it('calcula a média da escala sobre as respostas de verdade', async () => {
    montar();
    // (8 + 7) / 2 = 7,5
    expect(await screen.findByText('7.5')).toBeInTheDocument();
  });

  it('calcula o percentual de Sim das perguntas sim/não', async () => {
    montar();
    // 1 de 2 respostas com valor 1
    expect(await screen.findByText('50%')).toBeInTheDocument();
  });

  it('mostra o texto das respostas abertas', async () => {
    montar();
    expect(await screen.findByText(/Mais feedback/)).toBeInTheDocument();
  });

  it('pergunta sem resposta não vira média zero', async () => {
    montar();
    await screen.findByText('7.5');
    expect(screen.getByText('Sem resposta.')).toBeInTheDocument();
  });

  it('conta colaboradores distintos só quando a pesquisa é identificada', async () => {
    montar(false);
    expect(await screen.findByText(/5 resposta\(s\) registrada\(s\) · 2 colaborador\(es\)/)).toBeInTheDocument();
  });

  it('em pesquisa anônima não insinua quantas pessoas responderam', async () => {
    montar(true);
    expect(await screen.findByText(/5 resposta\(s\) registrada\(s\)$/)).toBeInTheDocument();
    expect(screen.queryByText(/colaborador\(es\)/)).not.toBeInTheDocument();
  });

  it('sem pergunta cadastrada diz isso em vez de painel vazio', async () => {
    estado.perguntas = [];
    montar();
    expect(await screen.findByText(/não tem perguntas cadastradas/i)).toBeInTheDocument();
  });

  it('quem não é do RH vê o aviso, não uma pesquisa sem respostas', () => {
    estado.papel = 'gestor';
    montar();
    expect(screen.getByText('As respostas são lidas só pelo RH.')).toBeInTheDocument();
    expect(screen.queryByTestId('resultados-por-pergunta')).not.toBeInTheDocument();
  });
});
