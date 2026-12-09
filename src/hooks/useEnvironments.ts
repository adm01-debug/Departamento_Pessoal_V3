/**
 * AMBIENTES (`public.dp_environments`) — RTO/RPO e permissão de CI.
 *
 * A tabela tem 4 linhas em produção (development, staging, production,
 * dr_failover) e até agora nenhum código a alcançava. Leitura pelo mesmo
 * caminho do resto do front: `supabase.from(...)` → `external-db-bridge`.
 *
 * ALERTA DE RPO: a tabela declara o objetivo (`rpo_minutes`) mas não guarda
 * quando o último backup rodou — esse dado real está em `public.backup_logs`
 * (alimentada por `record_backup_run`, a mesma fonte do painel de Operação).
 * O alerta compara os dois: minutos desde a última execução concluída
 * (`success`/`partial`) contra o RPO do ambiente.
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

export type Ambiente = Tables<'dp_environments'>;

const COLUNAS_AMBIENTE =
  'id,env_name,supabase_ref,description,is_production,ci_allowed,rto_minutes,rpo_minutes,notes,created_at';

/** Execuções que contam como ponto de recuperação (idem `alert_stale_backup`). */
export const STATUS_BACKUP_VALIDO = ['success', 'partial'] as const;

export const AMBIENTES_STALE_MS = 60_000;

/** Leitura do último backup; `indisponivel` = a consulta falhou, não "sem backup". */
export type LeituraUltimoBackup = { status: 'ok'; ultimoBackupEm: string | null } | { status: 'indisponivel' };

export interface SituacaoRpo {
  /** `false` quando o ambiente não declara objetivo (`null` ou `0`). */
  monitorado: boolean;
  /** `false` quando o último backup não pôde ser lido — não afirma nada. */
  verificado: boolean;
  /** `null` quando não há backup registrado ou a leitura falhou. */
  minutosSemBackup: number | null;
  estourou: boolean;
}

export interface AmbienteComRpo extends Ambiente {
  rpo: SituacaoRpo;
}

/**
 * Compara o RPO declarado com a idade do último backup.
 *
 * Nunca houve backup e o ambiente exige RPO → estourado (não existe ponto de
 * recuperação). Leitura indisponível → `verificado: false` e `estourou: false`:
 * falha de consulta não vira alarme falso nem "está tudo bem".
 */
export function avaliarRpo(
  rpoMinutes: number | null,
  leitura: LeituraUltimoBackup,
  agora: Date = new Date()
): SituacaoRpo {
  const monitorado = typeof rpoMinutes === 'number' && rpoMinutes > 0;

  if (leitura.status === 'indisponivel') {
    return { monitorado, verificado: false, minutosSemBackup: null, estourou: false };
  }
  if (leitura.ultimoBackupEm === null) {
    return { monitorado, verificado: true, minutosSemBackup: null, estourou: monitorado };
  }

  const minutos = Math.floor((agora.getTime() - new Date(leitura.ultimoBackupEm).getTime()) / 60_000);
  const minutosSemBackup = Number.isFinite(minutos) ? Math.max(minutos, 0) : null;

  if (!monitorado || minutosSemBackup === null) {
    return { monitorado, verificado: true, minutosSemBackup, estourou: false };
  }
  return { monitorado, verificado: true, minutosSemBackup, estourou: minutosSemBackup > (rpoMinutes as number) };
}

export function useEnvironments() {
  const ambientesQuery = useQuery({
    queryKey: ['dp-environments'],
    staleTime: AMBIENTES_STALE_MS,
    queryFn: async (): Promise<Ambiente[]> => {
      const { data, error } = await supabase
        .from('dp_environments')
        .select(COLUNAS_AMBIENTE)
        .order('env_name', { ascending: true });
      if (error) throw error;
      return (data ?? []) as Ambiente[];
    },
  });

  const ultimoBackupQuery = useQuery({
    queryKey: ['dp-environments', 'ultimo-backup'],
    staleTime: AMBIENTES_STALE_MS,
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase
        .from('backup_logs')
        .select('started_at,status')
        .in('status', [...STATUS_BACKUP_VALIDO])
        .order('started_at', { ascending: false })
        .limit(1);
      if (error) throw error;
      const linhas = (data ?? []) as Array<{ started_at: string }>;
      return linhas[0]?.started_at ?? null;
    },
  });

  const backupIndisponivel = ultimoBackupQuery.isError;
  const ultimoBackupEm = ultimoBackupQuery.data ?? null;

  const leitura = useMemo<LeituraUltimoBackup>(
    () => (backupIndisponivel ? { status: 'indisponivel' } : { status: 'ok', ultimoBackupEm }),
    [backupIndisponivel, ultimoBackupEm]
  );

  const ambientes = useMemo<AmbienteComRpo[]>(
    () =>
      (ambientesQuery.data ?? []).map((ambiente) => ({ ...ambiente, rpo: avaliarRpo(ambiente.rpo_minutes, leitura) })),
    [ambientesQuery.data, leitura]
  );

  return {
    ambientes,
    ultimoBackupEm: backupIndisponivel ? null : ultimoBackupEm,
    backupVerificado: !backupIndisponivel && !ultimoBackupQuery.isLoading,
    isLoading: ambientesQuery.isLoading,
    isError: ambientesQuery.isError,
    refetch: () => {
      void ambientesQuery.refetch();
      void ultimoBackupQuery.refetch();
    },
  };
}
