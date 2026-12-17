/**
 * Publica no cálculo as faixas de INSS/IRRF que o RH mantém no banco.
 *
 * As constantes de `src/calculators/tabelas.ts` são a verdade homologada em
 * código; `faixas_inss`/`faixas_irrf` são a mesma tabela publicada pelo RH e
 * chegam ao front pela edge `tabelas-dominio`. Antes disso, os dois lados
 * existiam e não se falavam: um exercício novo entrava no banco e o cálculo
 * continuava lendo a constante, parado no ano em que o código foi compilado.
 *
 * Falha é não-fatal de propósito: se a edge não responder, o cálculo segue com
 * as constantes (que hoje têm os mesmos números). Imposto de folha não pode
 * ficar zerado porque uma chamada de rede caiu.
 */

import { IRRF_POR_ANO, INSS_POR_ANO } from '@/calculators/tabelas';
import {
  inssDoBanco,
  irrfDoBanco,
  publicarFaixasDoBanco,
  limparFaixasDoBanco,
} from '@/calculators/impostos';
import { getINSSTable, getIRRFTable } from './dominioService';
import { loggerService } from './loggerService';

type TabelaINSS = Parameters<typeof publicarFaixasDoBanco>[0];
type TabelaIRRF = Parameters<typeof publicarFaixasDoBanco>[1];

/** Exercícios publicados pelo RH, do mais novo para o mais antigo. */
function anosDisponiveis(anos: number[]): number[] {
  return [...new Set(anos)].filter((a) => Number.isFinite(a)).sort((a, b) => b - a);
}

/**
 * Lê as faixas do banco e as publica no cálculo. Idempotente: pode ser chamada
 * no boot e depois de o RH editar as tabelas.
 *
 * Devolve quais exercícios passaram a vir do banco, para log/observabilidade.
 */
export async function carregarFaixasDoBanco(): Promise<{
  inss: number[];
  irrf: number[];
}> {
  const publicados: { inss: number[]; irrf: number[] } = { inss: [], irrf: [] };

  const inss: NonNullable<TabelaINSS> = {};
  const irrf: NonNullable<TabelaIRRF> = {};

  try {
    for (const ano of anosDisponiveis(Object.keys(INSS_POR_ANO).map(Number))) {
      const linhas = await getINSSTable(ano);
      const tabela = inssDoBanco(linhas);
      // Só publica o que o banco tem de fato: `getINSSTable` filtra por ano e
      // devolve [] quando aquele exercício não foi carregado.
      if (tabela) {
        inss[ano] = tabela;
        publicados.inss.push(ano);
      }
    }
  } catch (erro) {
    loggerService.warn?.('Faixas de INSS: banco indisponível, seguindo com a constante', { erro });
  }

  try {
    for (const ano of anosDisponiveis(Object.keys(IRRF_POR_ANO).map(Number))) {
      const linhas = await getIRRFTable(ano);
      const simplificado = IRRF_POR_ANO[ano]?.simplificado;
      const tabela = irrfDoBanco(linhas, simplificado);
      if (tabela) {
        irrf[ano] = tabela;
        publicados.irrf.push(ano);
      }
    }
  } catch (erro) {
    loggerService.warn?.('Faixas de IRRF: banco indisponível, seguindo com a constante', { erro });
  }

  publicarFaixasDoBanco(
    publicados.inss.length > 0 ? inss : undefined,
    publicados.irrf.length > 0 ? irrf : undefined,
  );

  return publicados;
}

/** Só para teste: volta o cálculo a usar exclusivamente as constantes. */
export function resetarFaixasTributarias(): void {
  limparFaixasDoBanco();
}
