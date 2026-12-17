/**
 * Service para tabelas de domínio com cache em memória
 * P4-067: resolve queries repetidas para CBO/CNAE/IRRF/INSS
 *
 * Usa cachedFetch no backend (edge functions) + cache local em memória
 */

import { supabase } from '@/integrations/supabase/client';
import { loggerService } from './loggerService';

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
  faixa: string;
  ano?: number | null;
  limite?: number | null;
  aliquota: number;
  deducao: number;
}

export interface INSSTable {
  faixa: string;
  ano?: number | null;
  limite?: number | null;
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
const localCache = new Map<DomainType, { data: unknown; expiresAt: number }>();
const LOCAL_CACHE_TTL_MS = 60_000; // 1 minuto no frontend

/**
 * Busca dados de tabela de domínio via edge function
 * Com cache local em memória para evitar chamadas repetidas
 */
async function fetchDomainData<T>(type: DomainType, ano?: number): Promise<T[]> {
  const now = Date.now();
  // Faixas de INSS/IRRF existem por exercício: sem o ano na chave, 2025 e 2026
  // se sobrescreviam no cache local.
  const chave = ano === undefined ? type : (`${type}:${ano}` as DomainType);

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

  const result = (data as { data: T[] })?.data ?? [];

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

  const todos = await fetchDomainData<CBORow>('cbo');
  const termoLower = termo.toLowerCase();

  return todos.filter((c) => c.codigo.includes(termo) || c.descricao.toLowerCase().includes(termoLower)).slice(0, 20);
}

/**
 * Busca CNAE por código ou descrição
 */
export async function buscarCNAE(termo: string): Promise<CNAERow[]> {
  if (!termo || termo.length < 2) return [];

  const todos = await fetchDomainData<CNAERow>('cnae');
  const termoLower = termo.toLowerCase();

  return todos.filter((c) => c.codigo.includes(termo) || c.descricao.toLowerCase().includes(termoLower)).slice(0, 20);
}

/**
 * Retorna tabela de IRRF completa
 */
export async function getIRRFTable(ano?: number): Promise<IRRFTable[]> {
  return fetchDomainData<IRRFTable>('irrf', ano);
}

/**
 * Retorna tabela de INSS completa
 */
export async function getINSSTable(ano?: number): Promise<INSSTable[]> {
  return fetchDomainData<INSSTable>('inss', ano);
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
    localCache.delete(type);
  } else {
    localCache.clear();
  }
}
