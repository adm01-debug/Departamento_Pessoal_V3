import { PageTitle } from '@/components/PageTitle';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { telemetriaService, type LinhaTelemetria } from '@/services/telemetriaService';
<<<<<<< HEAD
import { Activity, RefreshCw, Download, FileText } from 'lucide-react';
||||||| parent of 5521229533 (feat: retira a exportação de dados da tela e do servidor)
import { Activity, RefreshCw, Trash2, Download, FileText } from 'lucide-react';
=======
import { Activity, RefreshCw, Trash2 } from 'lucide-react';
>>>>>>> 5521229533 (feat: retira a exportação de dados da tela e do servidor)
import { TelemetryCharts } from '@/components/admin/telemetry/TelemetryCharts';
import { TelemetryStatsCards } from '@/components/admin/telemetry/TelemetryStatsCards';
import { TelemetryTopOffenders } from '@/components/admin/telemetry/TelemetryTopOffenders';
import { TelemetryTable } from '@/components/admin/telemetry/TelemetryTable';
import { TelemetryFilters } from '@/components/admin/telemetry/TelemetryFilters';
import { toast } from 'sonner';
<<<<<<< HEAD
import { csvEscapeCell } from '@/utils/csv';
import { PageLayout } from '@/components/layout';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
||||||| parent of 5521229533 (feat: retira a exportação de dados da tela e do servidor)
import { csvEscapeCell } from '@/utils/csv';
=======
>>>>>>> 5521229533 (feat: retira a exportação de dados da tela e do servidor)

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

<<<<<<< HEAD
  const getPeriodLabel = () => {
    if (timeFilter === 'custom' && customDateFrom) {
      return `${format(customDateFrom, 'dd/MM/yyyy')} a ${customDateTo ? format(customDateTo, 'dd/MM/yyyy') : 'hoje'}`;
    }
    const labels: Record<string, string> = {
      '1h': 'Última hora',
      '6h': 'Últimas 6h',
      '24h': 'Últimas 24h',
      '7d': 'Últimos 7 dias',
    };
    return labels[timeFilter] || timeFilter;
  };

  const handleExportCSV = () => {
    if (!rows.length) {
      toast.error('Nenhum dado para exportar');
      return;
    }
    const headers = [
      'Data/Hora',
      'Operação',
      'Tabela/RPC',
      'Duração (ms)',
      'Severidade',
      'Registros',
      'Limit',
      'Offset',
      'Count Mode',
      'Erro',
    ];
    const csvRows = rows.map((r) => [
      new Date(r.created_at).toLocaleString('pt-BR'),
      r.operation,
      r.table_name || r.rpc_name || '-',
      r.duration_ms,
      r.severity,
      r.record_count ?? '-',
      r.query_limit ?? '-',
      r.query_offset ?? '-',
      r.count_mode ?? '-',
      r.error_message || '',
    ]);
    const blob = new Blob(
      ['\uFEFF' + [headers.join(';'), ...csvRows.map((r) => r.map((c) => csvEscapeCell(c, ';')).join(';'))].join('\n')],
      { type: 'text/csv;charset=utf-8;' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `telemetria_${format(new Date(), 'yyyy-MM-dd')}_${timeFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${rows.length} registros exportados para CSV`);
  };

  const handleExportPDF = async () => {
    if (!rows.length) {
      toast.error('Nenhum dado para exportar');
      return;
    }
    try {
      const { default: jsPDF } = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      doc.setFontSize(16);
      doc.text('Telemetria de Queries', 14, 15);
      doc.setFontSize(9);
      doc.text(
        `Exportado em ${new Date().toLocaleString('pt-BR')} · Período: ${getPeriodLabel()} · ${rows.length} registros`,
        14,
        22
      );
      autoTable(doc, {
        head: [
          [
            'Data/Hora',
            'Operação',
            'Tabela/RPC',
            'Duração',
            'Severidade',
            'Records',
            'Limit',
            'Offset',
            'Count',
            'Erro',
          ],
        ],
        body: rows.map((r) => [
          new Date(r.created_at).toLocaleString('pt-BR'),
          r.operation,
          r.rpc_name || r.table_name || '-',
          r.duration_ms >= 1000 ? `${(r.duration_ms / 1000).toFixed(1)}s` : `${r.duration_ms}ms`,
          r.severity === 'very_slow'
            ? 'Muito Lenta'
            : r.severity === 'slow'
              ? 'Lenta'
              : r.severity === 'error'
                ? 'Erro'
                : r.severity,
          r.record_count ?? '-',
          r.query_limit ?? '-',
          r.query_offset ?? '-',
          r.count_mode ?? '-',
          (r.error_message || '-').substring(0, 40),
        ]),
        startY: 28,
        styles: { fontSize: 7, cellPadding: 1.5 },
        headStyles: { fillColor: [41, 37, 36], textColor: 255 },
        alternateRowStyles: { fillColor: [245, 245, 244] },
      });
      doc.save(`telemetria_${format(new Date(), 'yyyy-MM-dd')}_${timeFilter}.pdf`);
      toast.success('PDF exportado com sucesso');
    } catch {
      toast.error('Erro ao gerar PDF');
    }
  };

||||||| parent of 5521229533 (feat: retira a exportação de dados da tela e do servidor)
  const getPeriodLabel = () => {
    if (timeFilter === 'custom' && customDateFrom) {
      return `${format(customDateFrom, 'dd/MM/yyyy')} a ${customDateTo ? format(customDateTo, 'dd/MM/yyyy') : 'hoje'}`;
    }
    const labels: Record<string, string> = {
      '1h': 'Última hora',
      '6h': 'Últimas 6h',
      '24h': 'Últimas 24h',
      '7d': 'Últimos 7 dias',
    };
    return labels[timeFilter] || timeFilter;
  };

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

  const handleExportCSV = () => {
    if (!rows.length) {
      toast.error('Nenhum dado para exportar');
      return;
    }
    const headers = [
      'Data/Hora',
      'Operação',
      'Tabela/RPC',
      'Duração (ms)',
      'Severidade',
      'Registros',
      'Limit',
      'Offset',
      'Count Mode',
      'Erro',
    ];
    const csvRows = rows.map((r) => [
      new Date(r.created_at).toLocaleString('pt-BR'),
      r.operation,
      r.table_name || r.rpc_name || '-',
      r.duration_ms,
      r.severity,
      r.record_count ?? '-',
      r.query_limit ?? '-',
      r.query_offset ?? '-',
      r.count_mode ?? '-',
      r.error_message || '',
    ]);
    const blob = new Blob(
      ['\uFEFF' + [headers.join(';'), ...csvRows.map((r) => r.map((c) => csvEscapeCell(c, ';')).join(';'))].join('\n')],
      { type: 'text/csv;charset=utf-8;' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `telemetria_${format(new Date(), 'yyyy-MM-dd')}_${timeFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${rows.length} registros exportados para CSV`);
  };

  const handleExportPDF = async () => {
    if (!rows.length) {
      toast.error('Nenhum dado para exportar');
      return;
    }
    try {
      const { default: jsPDF } = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      doc.setFontSize(16);
      doc.text('Telemetria de Queries', 14, 15);
      doc.setFontSize(9);
      doc.text(
        `Exportado em ${new Date().toLocaleString('pt-BR')} · Período: ${getPeriodLabel()} · ${rows.length} registros`,
        14,
        22
      );
      autoTable(doc, {
        head: [
          [
            'Data/Hora',
            'Operação',
            'Tabela/RPC',
            'Duração',
            'Severidade',
            'Records',
            'Limit',
            'Offset',
            'Count',
            'Erro',
          ],
        ],
        body: rows.map((r) => [
          new Date(r.created_at).toLocaleString('pt-BR'),
          r.operation,
          r.rpc_name || r.table_name || '-',
          r.duration_ms >= 1000 ? `${(r.duration_ms / 1000).toFixed(1)}s` : `${r.duration_ms}ms`,
          r.severity === 'very_slow'
            ? 'Muito Lenta'
            : r.severity === 'slow'
              ? 'Lenta'
              : r.severity === 'error'
                ? 'Erro'
                : r.severity,
          r.record_count ?? '-',
          r.query_limit ?? '-',
          r.query_offset ?? '-',
          r.count_mode ?? '-',
          (r.error_message || '-').substring(0, 40),
        ]),
        startY: 28,
        styles: { fontSize: 7, cellPadding: 1.5 },
        headStyles: { fillColor: [41, 37, 36], textColor: 255 },
        alternateRowStyles: { fillColor: [245, 245, 244] },
      });
      doc.save(`telemetria_${format(new Date(), 'yyyy-MM-dd')}_${timeFilter}.pdf`);
      toast.success('PDF exportado com sucesso');
    } catch {
      toast.error('Erro ao gerar PDF');
    }
  };

=======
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

>>>>>>> 5521229533 (feat: retira a exportação de dados da tela e do servidor)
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
<<<<<<< HEAD
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCSV}>
              <Download className="h-3.5 w-3.5 mr-1.5" />
              CSV
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportPDF}>
              <FileText className="h-3.5 w-3.5 mr-1.5" />
              PDF
            </Button>
||||||| parent of 5521229533 (feat: retira a exportação de dados da tela e do servidor)
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCSV}>
              <Download className="h-3.5 w-3.5 mr-1.5" />
              CSV
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportPDF}>
              <FileText className="h-3.5 w-3.5 mr-1.5" />
              PDF
            </Button>
            <Button variant="outline" size="sm" onClick={handleCleanup}>
              <Trash2 className="h-3.5 w-3.5 mr-1.5" />
              Limpar +7d
            </Button>
=======
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleCleanup}>
              <Trash2 className="h-3.5 w-3.5 mr-1.5" />
              Limpar +7d
            </Button>
>>>>>>> 5521229533 (feat: retira a exportação de dados da tela e do servidor)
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
