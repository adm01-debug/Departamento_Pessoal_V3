import { describe, it, expect, vi, beforeEach } from 'vitest';
import { avaliacaoService } from '../avaliacaoService';

/**
 * AS QUATRO LEITURAS QUE ALIMENTAM O NINE-BOX ATRAVESSAM O TETO DE 1000.
 *
 * As listas de versão, consolidação, aprovação do gestor e validação do
 * Potencial entram no motor fail-closed do Nine-Box. Uma leitura sem `.range()`
 * volta cortada em 1000 linhas SEM erro: quem ficou de fora não acha a decisão
 * vigente e desaparece da matriz. A guarda devolve 1001 linhas e exige que as
 * quatro funções leiam as duas páginas.
 */

const EMPRESA_ID = 'empresa-teste';
const TETO = 1000;
const TOTAL = TETO + 1;

const tabelas = [
  'feedbacks_360_validacoes_potencial',
  'vw_feedbacks_360_versao',
  'feedbacks_360_consolidacoes',
  'feedbacks_360_aprovacoes_gestor',
] as const;

const linhas = Array.from({ length: TOTAL }, (_, i) => ({ id: `linha-${i}`, empresa_id: EMPRESA_ID }));

const intervalos: Record<string, [number, number][]> = {};

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => mockFrom(...a), rpc: vi.fn() },
}));

function cadeiaPaginada(tabela: string) {
  const chain: Record<string, unknown> = {};
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.range = vi.fn((inicio: number, fim: number) => {
    (intervalos[tabela] ??= []).push([inicio, fim]);
    return Promise.resolve({ data: linhas.slice(inicio, fim + 1), error: null });
  });
  return { select: vi.fn().mockReturnValue(chain) };
}

beforeEach(() => {
  for (const t of tabelas) delete intervalos[t];
  mockFrom.mockReset();
  mockFrom.mockImplementation((tabela: string) => cadeiaPaginada(tabela));
});

describe('avaliacaoService · leituras do Nine-Box são paginadas', () => {
  it('lê as duas páginas nas quatro fontes em vez de parar no teto do PostgREST', async () => {
    const resultados = {
      validacoes: await avaliacaoService.listarValidacoesPotencial(EMPRESA_ID),
      versoes: await avaliacaoService.listarVersoesAvaliacao(EMPRESA_ID),
      consolidacoes: await avaliacaoService.listarConsolidacoes(EMPRESA_ID),
      aprovacoes: await avaliacaoService.listarAprovacoesGestor(EMPRESA_ID),
    };

    for (const [nome, lista] of Object.entries(resultados)) {
      expect(lista, `${nome} perdeu linhas na paginação`).toHaveLength(TOTAL);
    }

    for (const tabela of tabelas) {
      expect(intervalos[tabela], `${tabela} não pediu a segunda página`).toEqual([
        [0, TETO - 1],
        [TETO, TETO * 2 - 1],
      ]);
    }
  });
});
