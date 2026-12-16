/** Catálogos de referência nacionais (`public.cbo` e `public.cnae`).
 *
 * As tabelas existem desde 20261018130000_onda4e_objetos_ausentes, com RLS de
 * leitura para `authenticated` (`cbo_read_auth` / `cnae_read_auth`), e ficaram
 * vazias até a carga de 20261214200000_catalogo_cbo_cnae: sem elas o cadastro
 * de cargo não tinha de onde puxar ocupação e o de empresa não tinha atividade
 * econômica (DP-0159/DP-0160 em docs/auditoria).
 *
 * Nenhum filtro é montado a partir de texto cru do usuário sem saneamento: o
 * termo vai para um filtro `or()` do PostgREST, onde `,` e `()` são sintaxe.
 */
import { supabase } from '@/integrations/supabase/client';

export type CatalogoTabela = 'cbo' | 'cnae';

export interface RegistroCatalogo {
  codigo: string;
  descricao: string;
  /** Grande grupo (CBO) ou id cru da subclasse (CNAE) — só exibição. */
  complemento: string | null;
}

const LIMITE_PADRAO = 20;

/** Só dígitos, letras (com acento), espaço, hífen, barra e ponto sobrevivem. */
function sanearTermo(termo: string): string {
  return termo
    .replace(/[^\p{L}\p{N}\s\-/.]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Busca por código ou descrição. Termo vazio devolve o início do catálogo. */
export async function buscarCbo(termo: string, limite: number = LIMITE_PADRAO): Promise<RegistroCatalogo[]> {
  const limpo = sanearTermo(termo);
  // Os selects são literais por tabela (não template string): é isso que deixa
  // o cliente tipado do Supabase inferir as colunas.
  let consulta = supabase
    .from('cbo')
    .select('codigo, descricao, grupo')
    .order('codigo', { ascending: true })
    .limit(limite);
  if (limpo) consulta = consulta.or(`codigo.ilike.%${limpo}%,descricao.ilike.%${limpo}%`);

  const { data, error } = await consulta;
  if (error) throw new Error(`Catálogo CBO: ${error.message}`);

  return (data ?? []).map((linha) => ({
    codigo: linha.codigo,
    descricao: linha.descricao,
    complemento: linha.grupo,
  }));
}

/** Busca por código ou descrição. Termo vazio devolve o início do catálogo. */
export async function buscarCnae(termo: string, limite: number = LIMITE_PADRAO): Promise<RegistroCatalogo[]> {
  const limpo = sanearTermo(termo);
  let consulta = supabase
    .from('cnae')
    .select('codigo, descricao, subclasse')
    .order('codigo', { ascending: true })
    .limit(limite);
  if (limpo) consulta = consulta.or(`codigo.ilike.%${limpo}%,descricao.ilike.%${limpo}%`);

  const { data, error } = await consulta;
  if (error) throw new Error(`Catálogo CNAE: ${error.message}`);

  return (data ?? []).map((linha) => ({
    codigo: linha.codigo,
    descricao: linha.descricao,
    complemento: linha.subclasse,
  }));
}

export function buscarCatalogo(tabela: CatalogoTabela, termo: string, limite?: number): Promise<RegistroCatalogo[]> {
  return tabela === 'cbo' ? buscarCbo(termo, limite) : buscarCnae(termo, limite);
}
