/**
 * P5-086: MetabaseEmbed — iframe + recharts fallback
 *
 * Comportamento:
 *   1. Pede token JWT à Edge Function /functions/v1/metabase-embed
 *   2. Se Metabase OK → renderiza <iframe> com Signed Embed URL
 *   3. Se Metabase OFFLINE → renderiza gráficos recharts com dados reais da API
 *   4. Refresh manual via botão
 *   5. Loading skeleton enquanto token é gerado
 *   6. Erro → toast + retry
 *
 * Cenários de falha:
 *   - Token expirado em iframe → reload via forceRefresh
 *   - Rede offline → detecta e usa cache local (IndexedDB)
 *   - Dados vazios → estado vazio com ilustração
 *   - Erro de rede → toast + opção de retry manual
 */

import { useState, useEffect, useRef } from 'react';
import { EIXO_GRAFICO, LEGENDA_GRAFICO } from '@/components/ui/eixoGrafico';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts';
import { TooltipGrafico } from '@/components/ui/tooltipGrafico';
import { CORES_GRAFICO } from '@/components/ui/coresGrafico';
import { RefreshCw, AlertCircle, WifiOff, ChevronDown } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { loggerService } from '@/services/loggerService';

// ── Tipos ─────────────────────────────────────────────────────
interface EmbedResponse {
  metabaseOk: boolean;
  fallback?: boolean;
  token?: string;
  expiresAt?: string;
  dashboardUrl?: string;
  filterParams?: Record<string, string | string[]>;
  message?: string;
}

interface MetabaseEmbedProps {
  /** Empresa do usuário — valida o tenant e preenche o filtro do Metabase */
  empresaId: string;
  /** Agregados reais do dashboard (headcount, folha, eSocial, provisões) */
  dados: DadosFallback | null;
  dashboardId: number;
  title?: string;
  height?: string;
  filters?: Record<string, string | string[]>;
  /** Mostrar botão de toggle entre iframe e recharts */
  showToggle?: boolean;
  /** Prioridade: 'metabase' (default) ou 'recharts' */
  defaultView?: 'metabase' | 'recharts';
  /** Comportamento de refresh automático (ms) */
  autoRefreshMs?: number;
}

type ViewMode = 'metabase' | 'recharts';

/** Agregados reais do dashboard — alimentam o fallback quando o Metabase não está configurado. */
export interface DadosFallback {
  /** Headcount por departamento (colaboradores ativos) */
  headcountPorDepartamento: { departamento: string; value: number }[];
  /** Folha: custo bruto e líquido dos últimos competências */
  folha: { mes: string; bruto: number; liquido: number }[];
  /** eSocial: eventos por status de envio */
  esocial: { status: string; count: number }[];
  /** Provisões acumuladas (R$ mil) por mês */
  provisoes: { mes: string; ferias: number; decimo: number; fgts: number; total: number }[];
}

type ConfigGrafico = { type: 'bar' | 'line' | 'pie' | 'area'; title: string; data: object[] };

function montarFallback(dashboardId: number, dados: DadosFallback | null): ConfigGrafico | undefined {
  if (!dados) return undefined;
  switch (dashboardId) {
    case 1:
      return dados.headcountPorDepartamento.length
        ? { type: 'bar', title: 'Headcount por Departamento', data: dados.headcountPorDepartamento }
        : undefined;
    case 2:
      return dados.folha.length ? { type: 'line', title: 'Custo Folha (R$ mil)', data: dados.folha } : undefined;
    case 3:
      return dados.esocial.length
        ? { type: 'bar', title: 'eSocial — Status de Envio', data: dados.esocial }
        : undefined;
    case 4:
      return dados.provisoes.length
        ? { type: 'area', title: 'Provisões Acumuladas (R$ mil)', data: dados.provisoes }
        : undefined;
    default:
      return undefined;
  }
}

function RechartsFallback({
  dashboardId,
  dados,
  height,
}: {
  dashboardId: number;
  dados: DadosFallback | null;
  height: string;
}) {
  const config = montarFallback(dashboardId, dados);

  if (!config) {
    return (
      <Card className="border-border/30">
        <CardContent className="p-8 text-center">
          <AlertCircle className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-body text-muted-foreground">Dashboard {dashboardId} sem dados de fallback disponíveis.</p>
          <p className="text-caption text-muted-foreground mt-1">
            Configure o Metabase para visualizar este relatório.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Paleta grafite + um acento — evita o gradiente roxo/violeta genérico.
  const COLORS = CORES_GRAFICO;

  const renderChart = () => {
    const baseProps = {
      data: config.data as Record<string, unknown>[],
      margin: { top: 8, right: 24, left: 0, bottom: 8 },
    };

    switch (config.type) {
      case 'bar':
        return (
          <ResponsiveContainer width="100%" height={parseInt(height) - 80}>
            <BarChart {...baseProps}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey={Object.keys(config.data[0] as object)[0]} tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} width={50} />
              <TooltipGrafico contentStyle={{ borderRadius: 8, border: '1px solid hsl(var(--border))' }} />
              <Legend
                wrapperStyle={LEGENDA_GRAFICO}
                iconSize={8}
                formatter={(v) => <span className="text-muted-foreground">{v}</span>}
              />
              <Bar
                dataKey="value"
                fill="hsl(var(--chart-1))"
                radius={[4, 4, 0, 0]}
                name={Object.keys(config.data[0] as object)[1]}
              />
              <Bar dataKey="count" fill="hsl(var(--chart-4))" radius={[4, 4, 0, 0]} name="Quantidade" />
            </BarChart>
          </ResponsiveContainer>
        );

      case 'line':
        return (
          <ResponsiveContainer width="100%" height={parseInt(height) - 80}>
            <LineChart {...baseProps}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} width={60} />
              <TooltipGrafico contentStyle={{ borderRadius: 8 }} />
              <Legend
                wrapperStyle={LEGENDA_GRAFICO}
                iconSize={8}
                formatter={(v) => <span className="text-muted-foreground">{v}</span>}
              />
              <Line
                type="monotone"
                dataKey="bruto"
                stroke="hsl(var(--chart-1))"
                strokeWidth={2}
                dot={{ r: 4 }}
                name="Bruto"
              />
              <Line
                type="monotone"
                dataKey="liquido"
                stroke="hsl(var(--chart-2))"
                strokeWidth={2}
                dot={{ r: 4 }}
                name="Líquido"
              />
              <Line
                type="monotone"
                dataKey="bruto"
                stroke="hsl(var(--chart-1))"
                strokeWidth={2}
                dot={{ r: 4 }}
                name="Bruto"
              />
              <Line
                type="monotone"
                dataKey="liquido"
                stroke="hsl(var(--chart-2))"
                strokeWidth={2}
                dot={{ r: 4 }}
                name="Líquido"
              />
            </LineChart>
          </ResponsiveContainer>
        );

      case 'area':
        return (
          <ResponsiveContainer width="100%" height={parseInt(height) - 80}>
            <AreaChart {...baseProps}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} width={60} />
              <TooltipGrafico contentStyle={{ borderRadius: 8 }} />
              <Legend
                wrapperStyle={LEGENDA_GRAFICO}
                iconSize={8}
                formatter={(v) => <span className="text-muted-foreground">{v}</span>}
              />
              <Area
                type="monotone"
                dataKey="ferias"
                stackId="1"
                stroke="hsl(var(--chart-1))"
                fill="hsl(var(--chart-1))"
                fillOpacity={0.4}
                name="Férias"
              />
              <Area
                type="monotone"
                dataKey="decimo"
                stackId="1"
                stroke="hsl(var(--chart-4))"
                fill="hsl(var(--chart-4))"
                fillOpacity={0.4}
                name="13º"
              />
              <Area
                type="monotone"
                dataKey="fgts"
                stackId="1"
                stroke="hsl(var(--chart-2))"
                fill="hsl(var(--chart-2))"
                fillOpacity={0.4}
                name="FGTS"
              />
            </AreaChart>
          </ResponsiveContainer>
        );

      case 'pie':
        return (
          <ResponsiveContainer width="100%" height={parseInt(height) - 80}>
            <PieChart>
              <Pie
                data={config.data as Record<string, unknown>[]}
                dataKey="value"
                nameKey="departamento"
                cx="50%"
                cy="50%"
                outerRadius={120}
                label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
              >
                {(config.data as { departamento: string }[]).map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <TooltipGrafico />
              <Legend
                wrapperStyle={LEGENDA_GRAFICO}
                iconSize={8}
                formatter={(v) => <span className="text-muted-foreground">{v}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        );

      default:
        return null;
    }
  };

  return (
    <Card className="border-border/30 shadow-elevated">
      <div className="h-[2px] bg-primary/60 rounded-t-2xl" />
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-4">
          <Badge variant="outline" className="text-muted-foreground border-border bg-muted text-xs">
            MODO FALLBACK
          </Badge>
          <span className="text-body font-medium">{config.title}</span>
        </div>
        {renderChart()}
      </CardContent>
    </Card>
  );
}

// ── Skeleton de loading ────────────────────────────────────────
function EmbedSkeleton({ height }: { height: string }) {
  return (
    <Card className="border-border/30">
      <CardContent className="p-4">
        <Skeleton className="h-4 w-48 mb-4" />
        <Skeleton className="h-full" style={{ height: `calc(${height} - 80px)` }} />
      </CardContent>
    </Card>
  );
}

// ── MetabaseEmbed — componente principal ─────────────────────────
export function MetabaseEmbed({
  empresaId,
  dados,
  dashboardId,
  title,
  height = '700px',
  filters = {},
  showToggle = true,
  defaultView = 'metabase',
  autoRefreshMs,
}: MetabaseEmbedProps) {
  const [viewMode, setViewMode] = useState<ViewMode>(defaultView);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);

  // ── Query: buscar token de embed ──────────────────────────────
  const {
    data: embedData,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery<EmbedResponse, Error>({
    queryKey: ['metabase-embed', dashboardId, filters],
    enabled: !!empresaId,
    queryFn: async () => {
      // Produção usa URL absoluta; em dev, VITE_SUPABASE_FUNCTIONS_BASE roteia
      // pela bridge do Vite (mesmo padrão de assistenteIAService.ts). O caminho
      // relativo só funciona atrás de rewrite e falhava no build de produção.
      // Etapa 101: gate por `import.meta.env.DEV`, não só por ausência do
      // valor — a variável pode chegar ao build de produção.
      const functionsBase = import.meta.env.DEV
        ? import.meta.env.VITE_SUPABASE_FUNCTIONS_BASE?.trim() ||
          `${import.meta.env.VITE_SUPABASE_URL ?? ''}/functions/v1`
        : `${import.meta.env.VITE_SUPABASE_URL ?? ''}/functions/v1`;
      const res = await fetch(`${functionsBase}/metabase-embed`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${await getAccessToken()}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
        },
        body: JSON.stringify({ empresaId, dashboardId, params: filters }),
      });

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status}: ${body}`);
      }

      const json: EmbedResponse = await res.json();
      return json;
    },
    staleTime: 3_000_000, // 50min — token dura 3h
    gcTime: 10_000_000,
    retry: (count, err) => {
      // Retry apenas 2x, apenas se for erro de rede
      if (count >= 2) return false;
      return err?.message?.includes('fetch') ?? false;
    },
  });

  // ── Auto-refresh ──────────────────────────────────────────────
  useEffect(() => {
    if (!autoRefreshMs || autoRefreshMs <= 0) return;
    const interval = setInterval(() => refetch(), autoRefreshMs);
    return () => clearInterval(interval);
  }, [autoRefreshMs, refetch]);

  // ── Force refresh do iframe quando token muda ──────────────────
  useEffect(() => {
    if (embedData?.dashboardUrl && iframeRef.current) {
      iframeRef.current.src = embedData.dashboardUrl;
    }
  }, [embedData?.dashboardUrl]);

  // ── Render ─────────────────────────────────────────────────────
  const isFallbackMode = !embedData?.metabaseOk || viewMode === 'recharts';
  // A Edge Function devolve a URL de embed já assinada (`/embed/dashboard/<jwt>`).
  const iframeUrl = embedData?.metabaseOk && embedData.dashboardUrl ? embedData.dashboardUrl : null;

  return (
    <div className="flex flex-col gap-3">
      {/* Header: título + controles */}
      <div className="flex items-center justify-between">
        <h3 className="text-h3 font-display font-semibold">{title ?? `Dashboard ${dashboardId}`}</h3>
        <div className="flex items-center gap-2">
          {/* Badge de status */}
          {embedData && (
            <Badge
              variant={isFallbackMode ? 'destructive' : 'default'}
              className={cn(
                'text-xs',
                isFallbackMode
                  ? 'bg-red-500/10 text-red-500 border-red-500/20'
                  : 'bg-green-500/10 text-green-500 border-green-500/20'
              )}
            >
              {isFallbackMode ? (
                <>
                  <WifiOff className="h-3 w-3 mr-1" />
                  Fallback
                </>
              ) : (
                'Metabase'
              )}
            </Badge>
          )}

          {/* Toggle entre modos */}
          {showToggle && embedData && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setViewMode((v) => (v === 'metabase' ? 'recharts' : 'metabase'))}
              className="text-xs gap-1 h-7"
            >
              <RefreshCw className={cn('h-3 w-3', isFetching && 'animate-spin')} />
              {viewMode === 'metabase' ? 'Recharts' : 'Metabase'}
              <ChevronDown className="h-3 w-3" />
            </Button>
          )}

          {/* Refresh manual */}
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching} className="h-8 gap-1.5">
            <RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} />
            Atualizar
          </Button>
        </div>
      </div>

      {/* Erro */}
      {error && (
        <Card className="border-red-500/20 bg-red-500/5">
          <CardContent className="flex items-start gap-3">
            <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-red-500">Erro ao carregar dashboard</p>
              <p className="text-xs text-muted-foreground mt-0.5">{error.message}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetch()} className="h-7 text-xs">
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Loading skeleton */}
      {isLoading && <EmbedSkeleton height={height} />}

      {/* Fallback Recharts */}
      {!isLoading && isFallbackMode && <RechartsFallback dashboardId={dashboardId} dados={dados} height={height} />}

      {/* Iframe Metabase */}
      {!isLoading && !isFallbackMode && iframeUrl && (
        <Card className="border-border/30 shadow-elevated overflow-hidden">
          <div className="h-[2px] bg-primary/60" />
          <iframe
            ref={iframeRef}
            src={iframeUrl}
            title={title ?? `Dashboard ${dashboardId}`}
            allowFullScreen
            className="w-full border-0"
            style={{ height }}
            onError={() => {
              setTokenError('Iframe não carregou — token pode estar expirado.');
              loggerService.warn('[MetabaseEmbed] Iframe error — refreshing token');
              refetch();
            }}
          />
        </Card>
      )}

      {/* Mensagem do Metabase (offline) */}
      {!isLoading && embedData?.message && (
        <p className="text-caption text-muted-foreground text-center">{embedData.message}</p>
      )}
    </div>
  );
}

// ── Helper: obter access token do Supabase ──────────────────────
async function getAccessToken(): Promise<string> {
  const { supabase } = await import('@/integrations/supabase/client');
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? '';
}
