import { supabase } from '@/integrations/supabase/client';

/**
 * Porta de leitura da telemetria de queries para /admin/telemetria.
 *
 * POR QUE NAO LE A TABELA. `public.query_telemetry` e service-role por decisao
 * expressa da migration 20260912209000 ("prevent cross-company KPIs"), que
 * revoga anon e authenticated. A policy que sobrou para `authenticated` nao
 * filtra empresa, entao conceder SELECT faria todo admin ler a telemetria de
 * todas as empresas. A pagina passa pela RPC `dp_telemetria_listar` (migration
 * 20261210040000), que exige is_admin(auth.uid()) e filtra por pertence_a_empresa
 * dentro do servidor. Nao ha purga: os registros sao guardados para sempre.
 */

/** Teto que o servidor aplica em dp_telemetria_listar; repetido aqui so para a tela nao pedir mais. */
export const TETO_LINHAS_TELEMETRIA = 2000;

export interface LinhaTelemetria {
  id: string;
  operation: string;
  table_name: string | null;
  rpc_name: string | null;
  duration_ms: number;
  record_count: number | null;
  query_limit: number | null;
  query_offset: number | null;
  count_mode: string | null;
  severity: string;
  error_message: string | null;
  user_id: string | null;
  created_at: string;
  trace_id: string | null;
}

export interface FiltroTelemetria {
  de: string;
  ate: string;
  /** `null` ou ausente traz todas as severidades. */
  severidade?: string | null;
  limite?: number;
}

export const telemetriaService = {
  async listar({ de, ate, severidade = null, limite = 500 }: FiltroTelemetria): Promise<LinhaTelemetria[]> {
    const { data, error } = await supabase.rpc('dp_telemetria_listar', {
      _de: de,
      _ate: ate,
      _severidade: severidade,
      _limite: Math.min(limite, TETO_LINHAS_TELEMETRIA),
    });
    if (error) throw error;
    return (data ?? []) as LinhaTelemetria[];
  },

  /** Remove linhas anteriores a `antes`; o servidor exige admin e recusa corte menor que 24h. */
  async purgar(antes: string): Promise<number> {
    const { data, error } = await supabase.rpc('dp_telemetria_purgar', { _antes: antes });
    if (error) throw error;
    return Number(data ?? 0);
  },
};
