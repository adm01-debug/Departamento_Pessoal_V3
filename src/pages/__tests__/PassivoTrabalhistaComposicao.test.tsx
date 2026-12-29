import { afterAll, beforeAll, describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * CARD "COMPOSIÇÃO DO PASSIVO" — CENTRALIZAÇÃO DO BLOCO ROSCA + LEGENDAS.
 *
 * O que este teste trava:
 *   1. o container que agrupa a rosca e a lista de legendas ocupa 100% da
 *      largura útil do card e centraliza o conjunto (`flex w-full items-center
 *      justify-center`), sem margem/padding fixo empurrando para um lado;
 *   2. a caixa do gráfico tem EXATAMENTE o diâmetro do anel (188 px = 2 ×
 *      `outerRadius` 94), cravado em `style` inline. É o ponto central da
 *      correção: `h-[200px] w-[200px]` vira 12.5rem pelo plugin px→rem do
 *      PostCSS e, com a base do `<html>` em 125% (20 px), mede 250 px — o anel
 *      de 188 px ficava com 31 px de vão morto de cada lado DENTRO da caixa e,
 *      como a legenda é `flex-1` (cola na borda útil direita), o vão aparecia
 *      só à esquerda: o conjunto parecia empurrado para a direita do card;
 *   3. o espaçamento interno rosca → legendas continua existindo e a coluna de
 *      legendas segue `flex-1 min-w-0 space-y-3` (o bloco se move como uma
 *      unidade, sem quebrar o layout em cards estreitos);
 *   4. título, fatias e valores do cenário demonstrativo não mudaram.
 */

/**
 * A página lê quatro tabelas para montar as fatias e só pinta o card com dados
 * (`if (!colabs?.length) return null`). O mock devolve um cenário mínimo e
 * determinístico: um colaborador ativo, sem férias concluídas e sem provisões.
 */
vi.mock('@/integrations/supabase/client', () => {
  const tabelas: Record<string, unknown[]> = {
    folhas_pagamento: [{ competencia: '2026-05-01' }],
    v_colaboradores_pii_projetada: [
      // Últimas férias terminaram em 30/11/2025: o período aquisitivo seguinte
      // (01/12/2025 a 30/11/2026) já está vencido há 31 dias no "hoje" fixado em
      // 31/12/2026, e o teto de 30 dias de férias vencidas faz o valor cheio ->
      // férias 18.500,00 + 1/3 6.166,67, 13º de 12/12 18.500,00, FGTS 8%,
      // multa 40% e INSS patronal 20% sobre férias + 13º.
      { id: 'colab-1', nome_completo: 'Colaborador Demonstração', salario_proj: 18500, data_admissao: '2019-01-01' },
    ],
    ferias: [{ colaborador_id: 'colab-1', data_fim: '2025-11-30', status: 'concluida' }],
    provisoes_mensais: [],
  };
  const construtor = (nome: string) => {
    const resposta = { data: tabelas[nome] ?? [], error: null };
    const cadeia: Record<string, unknown> = {};
    for (const metodo of ['select', 'eq', 'neq', 'order', 'limit']) cadeia[metodo] = () => cadeia;
    cadeia.maybeSingle = () => Promise.resolve({ data: (tabelas[nome] ?? [])[0] ?? null, error: null });
    cadeia.then = (ok: (v: typeof resposta) => unknown) => Promise.resolve(resposta).then(ok);
    return cadeia;
  };
  return { supabase: { from: (nome: string) => construtor(nome) } };
});

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtualId: 'empresa-teste', loadingEmpresas: false }),
}));

import PassivoTrabalhistaPage from '../PassivoTrabalhistaPage';

/** 2 × `PASSIVO_DONUT_OUTER_RADIUS` (94) — px absolutos, imunes à conversão rem. */
const LADO_DA_CAIXA_DO_GRAFICO = '188px';

function renderizarPagina() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PassivoTrabalhistaPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

/**
 * Sobe do rótulo da primeira fatia até a linha flex do card:
 *   rótulo → linha da fatia (`justify-between`) → coluna das legendas → bloco rosca+legendas.
 */
async function localizarBloco() {
  const card = (await screen.findByText('Composição do Passivo')).closest('.rounded-2xl') as HTMLElement;
  // O card só lista as fatias depois que a consulta assenta (`isLoading` falso);
  // antes disso o container das legendas existe, porém vazio.
  const rotulo = await within(card).findByText('Férias + 1/3', undefined, { timeout: 5000 });
  const linha = rotulo.closest('.justify-between') as HTMLElement;
  const legendas = linha.parentElement as HTMLElement;
  const bloco = legendas.parentElement as HTMLElement;
  return { card, linha, legendas, bloco, caixaDoGrafico: bloco.firstElementChild as HTMLElement };
}

// Data fixa: férias e 13º proporcionais mudam a cada mês.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 31, 12) });
});
afterAll(() => {
  vi.useRealTimers();
});

describe('Passivo Trabalhista — card Composição do Passivo (geometria)', () => {
  it('centraliza o bloco rosca + legendas na largura útil do card', async () => {
    renderizarPagina();
    const { bloco } = await localizarBloco();

    expect(bloco.className).toContain('w-full');
    expect(bloco.className).toContain('justify-center');
    expect(bloco.className).toContain('items-center');
    expect(bloco.className).toContain('gap-6'); // 1.5rem = 30px na base de 20px
    // Nada de margem/padding fixo empurrando o conjunto para a direita.
    ['ml-auto', 'mr-auto', 'pl-', 'ml-'].forEach((classe) => {
      expect(bloco.className).not.toContain(classe);
    });
    // Só dois filhos: o gráfico e as legendas — o bloco anda como unidade.
    expect(bloco.children).toHaveLength(2);
  });

  it('dá à caixa do gráfico o diâmetro exato do anel, em px inline', async () => {
    renderizarPagina();
    const { caixaDoGrafico } = await localizarBloco();

    expect(caixaDoGrafico.style.width).toBe(LADO_DA_CAIXA_DO_GRAFICO);
    expect(caixaDoGrafico.style.height).toBe(LADO_DA_CAIXA_DO_GRAFICO);
    expect(caixaDoGrafico.className).toContain('shrink-0');
    // A caixa em rem (250px) era a origem dos 31px de vão morto à esquerda.
    expect(caixaDoGrafico.className).not.toContain('w-[200px]');
    expect(caixaDoGrafico.className).not.toContain('h-[200px]');
    expect(caixaDoGrafico.style.marginLeft).toBe('');
  });

  it('preserva o espaçamento interno e a coluna das legendas', async () => {
    renderizarPagina();
    const { legendas } = await localizarBloco();

    expect(legendas.className).toContain('flex-1');
    expect(legendas.className).toContain('min-w-0');
    expect(legendas.className).toContain('space-y-3');
    expect(legendas.children).toHaveLength(5);
  });

  it('mantém o título, as cinco fatias e os valores do cenário demonstrativo', async () => {
    renderizarPagina();
    const { legendas } = await localizarBloco();

    ['Férias + 1/3', '13º Salário', 'FGTS (8%)', 'Multa FGTS (40%)', 'INSS Patronal (20%)'].forEach((fatia) =>
      expect(within(legendas).getByText(fatia)).toBeInTheDocument()
    );
    // Valores do cenário fixo do mock: férias 18.500 + 1/3 = 24.666,67, 13º 18.500,
    // FGTS 8% de férias+13º = 3.453,33, multa 40% sobre 12 meses = 16.576,00 e
    // INSS patronal 20% = 8.633,33.
    [/24\.666,67/, /18\.500,00/, /3\.453,33/, /16\.576,00/, /8\.633,33/].forEach((valor) =>
      expect(within(legendas).getByText(valor)).toBeInTheDocument()
    );
    expect(screen.getByText('Composição do Passivo')).toBeInTheDocument();
  });
});
