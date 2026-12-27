import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));

import { definirPoliticaParaTeste, INSS } from '../../../../supabase/functions/_shared/tabelasLegais';
import { calcularINSS } from '@/calculators/impostos';
import { listarParaRecalcular } from '../recalculoProvisorio';

const responder = (linhas: Record<string, unknown[]>) =>
  mockFrom.mockImplementation((tabela: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'gte']) q[m] = () => q;
    q.order = () => Promise.resolve({ data: linhas[tabela] ?? [], error: null });
    return q;
  });

const marca = { tabelas_provisorias: ['INSS', 'salário-família'] };
const linhas = {
  folhas_pagamento: [
    { id: 'f1', competencia: '2027-01', folha_itens: [{ detalhes: marca }, { detalhes: marca }] },
    { id: 'f2', competencia: '2027-02', folha_itens: [{ detalhes: { inss: 1 } }] },
  ],
  // Férias de janeiro pedidas em dezembro: INSS com a tabela de 2026 sobre 4.000.
  ferias: [
    {
      id: 'e1',
      data_inicio: '2027-01-11',
      status: 'aprovada',
      cancelado: false,
      valor_ferias: 3000,
      valor_terco: 1000,
      descontos_inss: calcularINSS(4000, '2026-12'),
      colaborador: { nome_completo: 'Pessoa Fictícia' },
    },
    { id: 'e2', data_inicio: '2027-01-11', status: 'cancelada', cancelado: true, colaborador: null },
  ],
  desligamentos: [
    {
      id: 'd1',
      data_desligamento: '2027-01-08',
      detalhes_calculo: { tabelasProvisorias: ['INSS'] },
      colaborador: null,
    },
    { id: 'd2', data_desligamento: '2027-01-08', detalhes_calculo: { inss: 1 }, colaborador: null },
  ],
};

// Simula a chegada da portaria: valores fictícios, só para provar o caminho.
const vaga = INSS.find((v) => v.de === '2027-01-01')!;
beforeEach(() => {
  responder(linhas);
  definirPoliticaParaTeste('recusar');
});
afterEach(() => {
  vaga.valor = null;
  definirPoliticaParaTeste();
});

describe('listarParaRecalcular', () => {
  it('antes da portaria: lista o que é provisório e diz que ainda aguarda', async () => {
    const itens = await listarParaRecalcular('emp');
    expect(itens.map((i) => [i.tipo, i.id, i.podeRecalcular])).toEqual([
      ['Folha', 'f1', false],
      ['Férias', 'e1', false],
      ['Rescisão', 'd1', false],
    ]);
    expect(itens[0].descricao).toBe('2 holerites provisórios');
  });

  it('na política provisória a tabela emprestada não conta como publicada', async () => {
    definirPoliticaParaTeste('provisoria');
    expect((await listarParaRecalcular('emp')).every((i) => !i.podeRecalcular)).toBe(true);
  });

  it('saiu a portaria: pode recalcular, e férias só aparecem se o INSS gravado for outro', async () => {
    vaga.valor = { faixas: [{ limite: 9000, aliquota: 0.1 }], teto: 9000 };
    const itens = await listarParaRecalcular('emp');
    expect(itens.map((i) => [i.id, i.podeRecalcular])).toEqual([
      ['f1', true],
      ['e1', true],
      ['d1', true],
    ]);

    responder({ ...linhas, ferias: [{ ...linhas.ferias[0], descontos_inss: 400 }] }); // 4.000 × 10%
    expect((await listarParaRecalcular('emp')).map((i) => i.id)).toEqual(['f1', 'd1']);
  });
});
