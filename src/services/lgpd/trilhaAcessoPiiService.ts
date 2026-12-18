import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { toCsv } from '@/utils/csv';

/** Um evento da trilha de acesso a PII (LGPD art. 37), gravado pela RPC
 * `record_pii_access` (ver `src/services/piiAccessLogService.ts`). */
export type AcessoPii = Tables<'pii_access_logs'>;

/** Janela horária que a view `v_pii_access_suspeitos` marca como suspeita:
 * >200 leituras/h, ou >50 export/download por hora. */
export type SuspeitoPii = Tables<'v_pii_access_suspeitos'>;

/** Teto de linhas por consulta: a trilha cresce sem limite (5k eventos em 3
 * meses no canônico) e a tela não pode puxar a tabela inteira. */
export const LIMITE_TRILHA = 200;

export interface FiltroTrilhaPii {
  /** ISO date (YYYY-MM-DD) — início do intervalo, inclusive. */
  de?: string;
  /** ISO date (YYYY-MM-DD) — fim do intervalo, inclusive. */
  ate?: string;
  /** `select`, `export`, `print`, `download` — vazio = todas. */
  acao?: string;
  /** Tabela auditada (`colaboradores`, `documentos_gerados`, …). */
  tabela?: string;
  /** Operador (auth user id) — vazio = todos. */
  userId?: string;
}

/**
 * Eventos da trilha da empresa, mais recentes primeiro.
 *
 * Lê pela RPC `admin_list_pii_access`, não pela tabela: `pii_access_logs` está
 * na `TABLE_DENYLIST` do gateway genérico, que muta com service client. A RPC
 * repete a autorização da policy `pii_access_logs_select_admin` (admin global
 * ou gestor do tenant) e **nega com erro** em vez de devolver lista vazia —
 * "sem permissão" e "sem eventos" são respostas diferentes para o encarregado.
 */
export async function listarAcessosPii(
  empresaId: string,
  filtro: FiltroTrilhaPii = {},
  limite = LIMITE_TRILHA
): Promise<AcessoPii[]> {
  const { data, error } = await supabase.rpc('admin_list_pii_access', {
    _empresa_id: empresaId,
    _de: filtro.de ? `${filtro.de}T00:00:00.000Z` : undefined,
    _ate: filtro.ate ? `${filtro.ate}T23:59:59.999Z` : undefined,
    _acao: filtro.acao || undefined,
    _tabela: filtro.tabela || undefined,
    _user_id: filtro.userId || undefined,
    _limite: limite,
  });
  if (error) throw error;
  return data ?? [];
}

/** Alerta de anomalia já persistido pelo cron `pii-access-anomaly-daily`. */
export interface AlertaPii {
  id: string;
  user_id: string;
  empresa_id: string;
  tabela: string;
  acao: string;
  janela: string;
  total_registros: number;
  created_at: string;
}

/** Janela padrão do histórico de alertas, em dias. */
export const DIAS_ALERTAS_PII = 90;

/**
 * Histórico de alertas de anomalia de acesso a PII.
 *
 * `v_pii_access_suspeitos` só enxerga a janela viva: medido no canônico em
 * 17/12/2026, a view devolvia **0 linhas** enquanto `pii_access_alerts` tinha
 * **7 alertas** de 18–19/11. Sem este histórico a aba afirma em silêncio que
 * não houve anomalia. A tabela tem RLS ligada e **zero policies** e está na
 * denylist do gateway, então o único caminho de leitura é a RPC
 * `admin_list_pii_alerts` (SECURITY DEFINER, admin global ou gestor do tenant,
 * nega com erro em vez de lista vazia).
 */
export async function listarAlertasPii(empresaId: string, dias = DIAS_ALERTAS_PII): Promise<AlertaPii[]> {
  // A RPC ainda não está em src/integrations/supabase/types.ts (é gerado a
  // partir do banco), então o retorno chega como `{}` e precisa ser afirmado
  // como a linha real de admin_list_pii_alerts: id/user_id/empresa_id são
  // uuid e total_registros é bigint.
  const { data, error } = await supabase.rpc('admin_list_pii_alerts', {
    _empresa_id: empresaId,
    _dias: dias,
  });
  if (error) throw error;
  return (data as unknown as AlertaPii[] | null) ?? [];
}

/** Janelas suspeitas das últimas 24 h (view com `security_invoker=true`, logo
 * já restrita pela policy da tabela). */
export async function listarSuspeitosPii(empresaId: string): Promise<SuspeitoPii[]> {
  const { data, error } = await supabase
    .from('v_pii_access_suspeitos')
    .select('*')
    .eq('empresa_id', empresaId)
    .order('total_registros', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export interface OperadorTrilha {
  userId: string;
  nome: string;
}

/**
 * Nome de cada operador. `profiles` só é legível pelo próprio usuário, então o
 * único caminho é a RPC SECURITY DEFINER `admin_list_profiles` (a mesma de
 * `src/pages/UsuariosPage.tsx`). Sem permissão → devolve lista vazia e a tela
 * mostra o id curto em vez de inventar um nome.
 */
export async function listarOperadores(): Promise<OperadorTrilha[]> {
  const { data, error } = await supabase.rpc('admin_list_profiles');
  if (error) throw error;
  return (data ?? []).filter((p) => !!p.user_id).map((p) => ({ userId: p.user_id as string, nome: p.nome ?? '—' }));
}

/** Rótulo em PT-BR da ação registrada. */
export const ROTULO_ACAO: Record<string, string> = {
  select: 'Consulta',
  export: 'Exportação',
  print: 'Impressão',
  download: 'Download',
};

/** Exportação e download tiram dado de dentro do sistema: pesam mais numa
 * fiscalização do que uma consulta em tela. */
export function acaoEhSaidaDeDados(acao: string | null): boolean {
  return acao === 'export' || acao === 'download';
}

const COLUNAS_CSV = ['data_hora', 'operador', 'operador_id', 'acao', 'tabela', 'registros', 'registro_id', 'ip'];

/** CSV da trilha para anexar em resposta à ANPD ou a um titular. Usa `toCsv`,
 * que neutraliza injeção de fórmula nas células. */
export function trilhaParaCsv(eventos: AcessoPii[], nomePorUsuario: Map<string, string>): string {
  return toCsv(
    eventos.map((e) => ({
      data_hora: e.created_at,
      operador: nomePorUsuario.get(e.user_id) ?? '',
      operador_id: e.user_id,
      acao: ROTULO_ACAO[e.acao] ?? e.acao,
      tabela: e.tabela,
      registros: e.registro_count,
      registro_id: e.registro_id ?? '',
      ip: e.ip ?? '',
    })),
    COLUNAS_CSV,
    { delimiter: ';' }
  );
}
