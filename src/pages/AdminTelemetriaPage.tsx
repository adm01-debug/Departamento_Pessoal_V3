import { PageTitle } from '@/components/PageTitle';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { telemetriaService, type LinhaTelemetria } from '@/services/telemetriaService';
import { Activity, RefreshCw, Trash2 } from 'lucide-react';
import { TelemetryCharts } from '@/components/admin/telemetry/TelemetryCharts';
import { TelemetryStatsCards } from '@/components/admin/telemetry/TelemetryStatsCards';
import { TelemetryTopOffenders } from '@/components/admin/telemetry/TelemetryTopOffenders';
import { TelemetryTable } from '@/components/admin/telemetry/TelemetryTable';
import { TelemetryFilters } from '@/components/admin/telemetry/TelemetryFilters';
import { toast } from 'sonner';
import { csvEscapeCell } from '@/utils/csv';
import { PageLayout } from '@/components/layout';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

/**
 * A linha vem da RPC `dp_telemetria_listar`, nao de um SELECT na tabela:
 * `public.query_telemetry` e service-role por decisao da migration
 * 20260912209000, e a RPC (migration 20261210040000) e que aplica
 * is_admin(auth.uid()) e o filtro por empresa no servidor.
 */
type TelemetryRow = LinhaTelemetria;

type SeverityFilter = 'all' | 'slow' | 'very_slow' | 'error';
type TimeFilter = '1h' | '6h' | '24h' | '7d' | 'custom';

export default function AdminTelemetriaPage() {
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('24h');
  const [customDateFrom, setCustomDateFrom] = useState<Date | undefined>();
  const [customDateTo, setCustomDateTo] = useState<Date | undefined>();

  const getTimeThreshold = (): { from: string; to: string } => {
    const now = new Date();
    const to = now.toISOString();
    if (timeFilter === 'custom' && customDateFrom) {
      const fromDate = new Date(customDateFrom);
      fromDate.setHours(0, 0, 0, 0);
      const toDate = customDateTo ? new Date(customDateTo) : new Date();
      toDate.setHours(23, 59, 59, 999);
      return { from: fromDate.toISOString(), to: toDate.toISOString() };
    }
    const ms: Record<string, number> = { '1h': 3600000, '6h': 21600000, '24h': 86400000, '7d': 604800000 };
    return { from: new Date(now.getTime() - (ms[timeFilter] || 86400000)).toISOString(), to };
  };

  const {
    data: rows = [],
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery<TelemetryRow[]>({
    queryKey: [
      'query-telemetry',
      severityFilter,
      timeFilter,
      customDateFrom?.toISOString(),
      customDateTo?.toISOString(),
    ],
    queryFn: async () => {
      const { from, to } = getTimeThreshold();
      return telemetriaService.listar({
        de: from,
        ate: to,
        severidade: severityFilter === 'all' ? null : severityFilter,
        limite: 500,
      });
    },
    refetchInterval: 30000,
    staleTime: 10000,
  });

  const handleCleanup = async () => {
    const threshold = new Date(Date.now() - 604800000).toISOString();
    try {
      const removidas = await telemetriaService.purgar(threshold);
      toast.success(
        removidas === 0
          ? 'Nenhum registro com mais de 7 dias para remover'
          : `${removidas} registro(s) com mais de 7 dias removido(s)`
      );
      refetch();
    } catch (erro) {
      // A RPC recusa corte mais novo que 24h e quem nao e admin, e devolve o
      // motivo na mensagem: mostrar o motivo e mais util que "erro ao limpar".
      const motivo = erro instanceof Error ? erro.message : String(erro);
      toast.error(`Erro ao limpar dados antigos: ${motivo}`);
    }
  };

  // Stats
  const verySlow = rows.filter((r) => r.severity === 'very_slow').length;
  const slow = rows.filter((r) => r.severity === 'slow').length;
  const errors = rows.filter((r) => r.severity === 'error').length;
  const avgDuration = rows.length > 0 ? Math.round(rows.reduce((s, r) => s + r.duration_ms, 0) / rows.length) : 0;

  // Top offenders
  const tableStats = new Map<string, { count: number; totalMs: number; maxMs: number }>();
  for (const r of rows) {
    const key = r.rpc_name || r.table_name || 'unknown';
    const prev = tableStats.get(key) || { count: 0, totalMs: 0, maxMs: 0 };
    tableStats.set(key, {
      count: prev.count + 1,
      totalMs: prev.totalMs + r.duration_ms,
      maxMs: Math.max(prev.maxMs, r.duration_ms),
    });
  }
  const topOffenders = [...tableStats.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 8);

  return (
    <>
      <PageLayout title="Telemetria" description="Monitoramento de performance e queries">
        {' '}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Activity className="h-5 w-7 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">Telemetria de Queries</h1>
              <p className="text-sm text-muted-foreground">Monitoramento de performance do banco externo</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleCleanup}>
              <Trash2 className="h-3.5 w-3.5 mr-1.5" />
              Limpar +7d
            </Button>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isRefetching}>
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isRefetching ? 'animate-spin' : ''}`} />
              Atualizar
            </Button>
          </div>
        </div>
        <TelemetryStatsCards verySlow={verySlow} slow={slow} errors={errors} avgDuration={avgDuration} />
        <TelemetryTopOffenders offenders={topOffenders} />
        <TelemetryCharts rows={rows} timeFilter={timeFilter} />
        <TelemetryFilters
          severityFilter={severityFilter}
          setSeverityFilter={setSeverityFilter}
          timeFilter={timeFilter}
          setTimeFilter={setTimeFilter}
          customDateFrom={customDateFrom}
          setCustomDateFrom={setCustomDateFrom}
          customDateTo={customDateTo}
          setCustomDateTo={setCustomDateTo}
          rowCount={rows.length}
        />
        {isError ? (
          <EstadoErroConsulta
            titulo="Não foi possível carregar a telemetria"
            onTentarNovamente={() => void refetch()}
          />
        ) : (
          <TelemetryTable rows={rows} isLoading={isLoading} />
        )}
      </PageLayout>
    </>
  );
}
