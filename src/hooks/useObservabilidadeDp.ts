/**
 * OBSERVABILIDADE dp_* — leitura das views `public.dp_security_advisors` e
 * `public.dp_slow_queries`, declaradas em `types.ts` e sem nenhum consumidor
 * até aqui.
 *
 * CLIENTE: `client.base` (PostgREST direto), não o bridge. As duas views não
 * estão na `TABLE_ALLOWLIST` do `external-db-bridge`
 * (supabase/functions/external-db-bridge/tableCatalog.ts), então a chamada
 * roteada seria recusada com TABLE_DENIED. A leitura direta é segura porque
 * ambas são `security_invoker = true` sobre catálogo do Postgres e
 * `pg_stat_statements` — o recorte é do próprio papel do chamador, não há
 * dado de empresa envolvido, e `authenticated` tem apenas SELECT
 * (20260912141000:739-741).
 *
 * `dp_slow_queries` lista queries com média > 100ms; o texto é recortado em
 * 200 caracteres pela própria view, então não há como vazar literal de valor
 * inteiro aqui — ainda assim a tela mostra o trecho como código, nunca o
 * interpreta.
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client.base';
import { useAuth } from '@/hooks/useAuth';
import { safeErrorMessage } from '@/utils/safeError';
import { efeitoRlsAutoEnable, ordenarAdvisors, type LinhaAdvisor } from '@/schemas/manutencaoObservabilidade';

export const CHAVE_ADVISORS = ['dp-security-advisors'] as const;
export const CHAVE_SLOW_QUERIES = ['dp-slow-queries'] as const;

/** Linha de `dp_slow_queries`. Todos os números voltam como `numeric`. */
export interface LinhaQueryLenta {
  query_snippet: string | null;
  calls: number | null;
  avg_ms: number | null;
  total_ms: number | null;
  stddev_ms: number | null;
  rows: number | null;
  cache_hit_pct: number | null;
}

/** Teto de linhas: a view já ordena por média decrescente. */
export const LIMITE_QUERIES_LENTAS = 50;

export function useObservabilidadeDp() {
  const { isReady } = useAuth();

  const advisorsQuery = useQuery({
    enabled: isReady,
    queryKey: CHAVE_ADVISORS,
    queryFn: async (): Promise<LinhaAdvisor[]> => {
      const { data, error } = await supabase
        .from('dp_security_advisors')
        .select('category, object_name, severity, fix_sql');
      if (error) throw error;
      // `object_name` é `name` no catálogo e chega como `unknown` nos tipos
      // gerados: normalizamos para texto aqui, uma vez, em vez de em cada uso.
      return (data ?? []).map((linha) => ({
        category: linha.category,
        object_name: linha.object_name == null ? null : String(linha.object_name),
        severity: linha.severity,
        fix_sql: linha.fix_sql,
      }));
    },
    staleTime: 5 * 60 * 1000,
  });

  const slowQuery = useQuery({
    enabled: isReady,
    queryKey: CHAVE_SLOW_QUERIES,
    queryFn: async (): Promise<LinhaQueryLenta[]> => {
      const { data, error } = await supabase
        .from('dp_slow_queries')
        .select('query_snippet, calls, avg_ms, total_ms, stddev_ms, rows, cache_hit_pct')
        .limit(LIMITE_QUERIES_LENTAS);
      if (error) throw error;
      return (data ?? []) as LinhaQueryLenta[];
    },
    staleTime: 60_000,
  });

  const advisors = useMemo(() => ordenarAdvisors(advisorsQuery.data ?? []), [advisorsQuery.data]);
  const gatilhoRls = useMemo(() => efeitoRlsAutoEnable(advisorsQuery.data ?? []), [advisorsQuery.data]);

  return {
    advisors,
    /** Quantos advisors de severidade alta — é o número que o CI exige em zero. */
    advisorsAltos: advisors.filter((a) => (a.severity ?? '').toUpperCase() === 'HIGH').length,
    /**
     * Efeito observável do gatilho de evento `rls_auto_enable`. O estado em
     * `pg_event_trigger` não é legível pelo aplicativo — ver
     * `efeitoRlsAutoEnable` para o porquê.
     */
    gatilhoRls,
    advisorsLoading: isReady ? advisorsQuery.isPending : true,
    advisorsErro: advisorsQuery.error
      ? safeErrorMessage(advisorsQuery.error, 'Não foi possível ler os advisors de segurança.')
      : null,
    queriesLentas: slowQuery.data ?? [],
    queriesLentasLoading: isReady ? slowQuery.isPending : true,
    queriesLentasErro: slowQuery.error
      ? safeErrorMessage(slowQuery.error, 'Não foi possível ler as consultas lentas.')
      : null,
    refetch: () => {
      void advisorsQuery.refetch();
      void slowQuery.refetch();
    },
  };
}
