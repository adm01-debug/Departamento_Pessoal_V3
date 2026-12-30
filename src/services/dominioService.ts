/**
 * Service para tabelas de domínio com cache em memória
 * P4-067: resolve queries repetidas para CBO/CNAE/IRRF/INSS
 *
 * Usa cachedFetch no backend (edge functions) + cache local em memória
 */

import { supabase } from '@/integrations/supabase/client';
import { loggerService } from './loggerService';
import { buscarCbo, buscarCnae } from './catalogoReferenciaService';

export type DomainType = 'cbo' | 'cnae' | 'irrf' | 'inss' | 'feriados' | 'rubricas';

export interface CBORow {
  codigo: string;
  descricao: string;
  grupo: string | null;
}

export interface CNAERow {
  codigo: string;
  descricao: string;
  subclasse: string | null;
}

export interface IRRFTable {
  ano: number | null;
  faixa: string;
  limite: number | null;
  aliquota: number;
  deducao: number;
}

export interface INSSTable {
  ano: number | null;
  faixa: string;
  limite: number | null;
  aliquota: number;
  teto: number;
}

export interface FeriadoRow {
  data: string;
  descricao: string;
  tipo: string;
  cidade: string | null;
  uf: string | null;
}

export interface RubricaRow {
  codigo: string;
  descricao: string;
  tipo: 'provento' | 'desconto' | 'informativo';
  natureza_rubrica: string | null;
}

// Cache local em memória (para uso no frontend)
const localCache = new Map<string, { data: unknown; expiresAt: number }>();
const LOCAL_CACHE_TTL_MS = 60_000; // 1 minuto no frontend

/**
 * Busca dados de tabela de domínio via edge function
 * Com cache local em memória para evitar chamadas repetidas
 */
async function fetchDomainData<T>(type: DomainType, ano?: number): Promise<T[]> {
  const now = Date.now();
  // Faixas de INSS/IRRF existem por exercicio: sem o ano na chave, 2025 e 2026
  // se sobrescreviam no cache local.
  const chave = ano === undefined ? type : `${type}:${ano}`;

  // Verifica cache local primeiro
  const cached = localCache.get(chave);
  if (cached && cached.expiresAt > now) {
    return cached.data as T[];
  }

  // Busca do backend (que tem cachedFetch)
  const { data, error } = await supabase.functions.invoke('tabelas-dominio', {
    body: { type, ano },
  });

  if (error) {
    loggerService.error(
      `Erro ao buscar domínio ${type}`,
      { type },
      error instanceof Error ? error : new Error(String(error))
    );
    throw error;
  }

  let result = (data as { data: T[] })?.data ?? [];

  // A edge já filtra por ano, mas uma versão antiga (ou um cache quente) pode
  // devolver todos os exercícios. Filtrar aqui garante que 2025 nunca entre na
  // tabela de 2026, que é o que causa recolhimento errado na folha.
  if (ano !== undefined) {
    result = result.filter((linha) => (linha as { ano?: number }).ano === ano);
  }

  // Armazena no cache local
  localCache.set(chave, {
    data: result,
    expiresAt: now + LOCAL_CACHE_TTL_MS,
  });

  return result;
}

/**
 * Busca CBO por código ou descrição
 */
export async function buscarCBO(termo: string): Promise<CBORow[]> {
  if (!termo || termo.length < 2) return [];

  // Consulta a tabela direto (servidor filtra e pagina): baixar o catálogo
  // inteiro pela edge para filtrar em memória custava 2694 linhas por minuto.
  const linhas = await buscarCbo(termo, 20);
  return linhas.map((l) => ({ codigo: l.codigo, descricao: l.descricao, grupo: l.complemento }));
}

/**
 * Busca CNAE por código ou descrição
 */
export async function buscarCNAE(termo: string): Promise<CNAERow[]> {
  if (!termo || termo.length < 2) return [];

  const linhas = await buscarCnae(termo, 20);
  return linhas.map((l) => ({ codigo: l.codigo, descricao: l.descricao, subclasse: l.complemento }));
}

/**
 * Retorna tabela de IRRF do exercício (padrão: ano corrente)
 */
export async function getIRRFTable(ano?: number): Promise<IRRFTable[]> {
  // Padrao: ano corrente (mesma semantica de antes). O filtro roda no servidor.
  return fetchDomainData<IRRFTable>('irrf', ano ?? new Date().getFullYear());
}

/**
 * Retorna tabela de INSS do exercício (padrão: ano corrente)
 */
export async function getINSSTable(ano?: number): Promise<INSSTable[]> {
  return fetchDomainData<INSSTable>('inss', ano ?? new Date().getFullYear());
}

/**
 * Retorna lista de feriados
 */
export async function getFeriados(ano?: number): Promise<FeriadoRow[]> {
  const todos = await fetchDomainData<FeriadoRow>('feriados');
  const anoAtual = ano ?? new Date().getFullYear();

  return todos.filter((f) => f.data.startsWith(String(anoAtual)));
}

/**
 * Retorna rubricas de folha de pagamento
 */
export async function getRubricas(): Promise<RubricaRow[]> {
  return fetchDomainData<RubricaRow>('rubricas');
}

/**
 * Invalida cache local (para uso após mutações)
 */
export function invalidateDomainCache(type?: DomainType): void {
  if (type) {
    // Limpa também as chaves por exercício (`inss:2026`): invalidar o tipo
    // tem que valer para todas as faixas dele, não só para a entrada sem ano.
    for (const chave of Array.from(localCache.keys())) {
      if (chave === type || chave.startsWith(`${type}:`)) localCache.delete(chave);
    }
  } else {
    localCache.clear();
  }
}
