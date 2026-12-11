import { supabase } from '@/integrations/supabase/client';

/**
 * Porta de leitura da telemetria de queries para /admin/telemetria.
 *
 * POR QUE NAO LE A TABELA. `public.query_telemetry` e service-role por decisao
 * expressa da migration 20260912209000 ("prevent cross-company KPIs"), que
 * revoga anon e authenticated. A policy que sobrou para `authenticated` nao
 * filtra empresa, entao conceder SELECT faria todo admin ler a telemetria de
 * todas as empresas. A pagina passa pelas RPCs `dp_telemetria_listar` e
 * `dp_telemetria_purgar` (migration 20261210040000), que exigem
 * is_admin(auth.uid()) e filtram por pertence_a_empresa dentro do servidor.
 */

/** Teto que o servidor aplica em dp_telemetria_listar; repetido aqui so para a tela nao pedir mais. */
export const TETO_LINHAS_TELEMETRIA = 2000;

/** A purga do servidor recusa corte mais novo que isto. */
export const HORAS_MINIMAS_PURGA = 24;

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

  /**
   * Remove a telemetria do proprio tenant anterior a `antes` e devolve quantas
   * linhas sairam. O servidor recusa corte mais novo que 24h, para que uma
   * chamada forjada nao apague a telemetria viva de um incidente em andamento.
   */
  async purgar(antes: string): Promise<number> {
    const { data, error } = await supabase.rpc('dp_telemetria_purgar', { _antes: antes });
    if (error) throw error;
    return typeof data === 'number' ? data : 0;
  },
};
