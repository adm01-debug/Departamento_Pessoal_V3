import { conferirTabelas, TabelaLegalAusenteError } from '@/calculators/tabelas';

/**
 * Marca de folha provisória.
 *
 * Quando a competência é calculada antes de sair a tabela oficial (política
 * 'provisoria' em `_shared/tabelasLegais.ts`), cada item grava em
 * `folha_itens.detalhes.tabelas_provisorias` o nome das tabelas que faltavam. A
 * marca fica até o item ser recalculado: é ela que mostra o aviso na tela e no
 * holerite, impede o fechamento e lista o que recalcular.
 * A Edge grava a mesma chave (`calcular-folha`).
 */
export function comMarcaProvisoria<T extends object>(detalhes: T, tabelas: string[]): T {
  return tabelas.length > 0 ? { ...detalhes, tabelas_provisorias: tabelas } : detalhes;
}

export function tabelasProvisoriasDe(detalhes: unknown): string[] {
  const lista = (detalhes as { tabelas_provisorias?: unknown } | null)?.tabelas_provisorias;
  return Array.isArray(lista) ? lista.filter((t): t is string => typeof t === 'string') : [];
}

/** A tabela oficial de INSS da competência já foi publicada? */
export function tabelaPublicada(competencia: string): boolean {
  try {
    return conferirTabelas(competencia, ['INSS']).length === 0;
  } catch (e) {
    if (e instanceof TabelaLegalAusenteError) return false;
    throw e;
  }
}
