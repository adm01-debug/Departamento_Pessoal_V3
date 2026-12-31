import { PageTitle } from '@/components/PageTitle';
import { EIXO_GRAFICO, LEGENDA_GRAFICO } from '@/components/ui/eixoGrafico';
import { useRealTimeSubscription } from '@/hooks/useRealTimeSubscription';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { PageLayout } from '@/components/layout';
import { entradaConteudoGlobal, entradaKpiGlobal } from '@/components/ui/entradaGlobal';
import { propsGrupoEntradaDashboard } from '@/components/dashboard/entradaDashboard';
import { MotionCard } from '@/components/ui/entrada-cards';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { KPICardSkeleton, ChartSkeleton } from '@/components/ui/module-skeleton';

import { useEmpresas } from '@/hooks/useEmpresas';
import { useColaboradores } from '@/hooks/useColaboradores';
import { useDepartamentos } from '@/hooks/useDepartamentos';
import { useCargos } from '@/hooks/useCargos';
import { useExecutiveKPIs, useStrategicFinancials } from '@/hooks/useExecutiveDashboard';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Users,
  DollarSign,
  Calendar,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Building2,
  Target,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
  Landmark,
  Activity,
  UserPlus,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart as RechartsPie,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
  ComposedChart,
  Line,
} from 'recharts';
import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AnalyticsSection, EventTimeline } from '@/components/dashboard';
import { useNavigate } from 'react-router-dom';
import { BARRA_PROGRESSO_DURACAO_S } from '@/components/ui/progressMotion';
import { useQuery } from '@tanstack/react-query';
import { ComplianceESocialCard } from '@/components/dashboard/analytics/ComplianceESocialCard';
import { useResumoComplianceESocial } from '@/hooks/useResumoComplianceESocial';
import { MapaEstruturaCard } from '@/components/dashboard/MapaEstruturaCard';
import { TipoVinculoCard } from '@/components/dashboard/TipoVinculoCard';
import { supabase } from '@/integrations/supabase/client';
// Entrada da tooltip: `CLASSE_ENTRADA_TOOLTIP` — aplicada pelo próprio `TooltipGrafico`.
import { TooltipGrafico } from '@/components/ui/tooltipGrafico';
// Tooltip dos gráficos sem `content` próprio (default do Recharts) — mesma régua.
const TooltipUI = TooltipGrafico;

const COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--warning))',
  'hsl(var(--success))',
  'hsl(var(--info))',
  'hsl(var(--destructive-vivid))',
  'hsl(var(--chart-4))',
];

export default function DashboardExecutivoPage() {
  const [aba, setAba] = useAbaNaUrl('evolucao', ['evolucao', 'custos', 'estrutura', 'estrategia', 'analitico']);
  const navigate = useNavigate();
  const { empresaAtualId } = useEmpresas();
  const [periodo, setPeriodo] = useState('6');
  const { data, isLoading, refetch } = useExecutiveKPIs(empresaAtualId ?? undefined, periodo);
  const { data: strategic } = useStrategicFinancials(empresaAtualId ?? undefined);
  const {
    colaboradores,
    isLoading: carregandoColaboradores,
    isLoadingSummary: carregandoResumoColaboradores,
  } = useColaboradores();
  const { departamentos, isLoading: carregandoDepartamentos } = useDepartamentos();
  const { cargos, isLoading: carregandoCargos } = useCargos();

  // Subscribe to real-time updates for KPIs
  useRealTimeSubscription('colaboradores', ['executive-kpis', empresaAtualId, periodo], empresaAtualId ?? undefined);
  useRealTimeSubscription('folhas_pagamento', ['executive-kpis', empresaAtualId, periodo], empresaAtualId ?? undefined);
  useRealTimeSubscription('ferias', ['executive-kpis', empresaAtualId, periodo], empresaAtualId ?? undefined);
  useRealTimeSubscription('afastamentos', ['executive-kpis', empresaAtualId, periodo], empresaAtualId ?? undefined);

  const kpis = [
    {
      label: 'Headcount',
      value: data?.totalAtivos || 0,
      icon: Users,
      gradient: 'from-primary to-primary-glow',
      format: 'number',
      // Cresceu ou encolheu no mes? O card mostrava so o total de hoje.
      delta: data?.variacaoHeadcount,
    },
    {
      label: 'Folha Mensal',
      value: data?.totalFolhaAtual || 0,
      icon: DollarSign,
      gradient: 'from-success to-success/70',
      format: 'currency',
      delta: data?.variacaoFolha,
    },
    {
      label: 'Custo/Colaborador',
      value: data?.custoMedio || 0,
      icon: Target,
      gradient: 'from-warning to-warning/70',
      format: 'currency',
    },
    {
      label: 'Turnover',
      value: data?.turnover || 0,
      icon: TrendingDown,
      gradient: 'from-destructive to-destructive/70',
      format: 'percent',
      alert: (data?.turnover || 0) > 10,
    },
    {
      label: 'Absenteísmo',
      value: data?.absenteismo || 0,
      icon: Clock,
      gradient: 'from-info to-info/70',
      format: 'percent',
      alert: (data?.absenteismo || 0) > 5,
    },
    {
      label: 'Férias Pendentes',
      value: data?.feriasPendentes || 0,
      icon: Calendar,
      gradient: 'from-warning to-warning/70',
      format: 'number',
    },
  ];

  const formatValue = (v: number, fmt: string) => {
    if (fmt === 'currency')
      return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
    if (fmt === 'percent') return `${v.toFixed(1)}%`;
    return v.toString();
  };

  /**
   * Times da empresa com seus liderados — fonte das faixas do card
   * "Amplitude de Liderança". `times.lider_id` aponta para o colaborador que
   * lidera, e `colaboradores.time_id` diz quem está naquele time; os dois já
   * vêm de listagens enxutas (`id`, `nome`, `time_id`), nada de consulta nova.
   */
  const { data: resumoESocial } = useResumoComplianceESocial(empresaAtualId ?? undefined);
  const { data: times } = useQuery({
    queryKey: ['executivo-times', empresaAtualId],
    queryFn: async () => {
      const { data: linhas, error } = await supabase
        .from('times')
        .select('id, nome, lider_id')
        .eq('empresa_id', empresaAtualId!)
        .order('nome');
      if (error) throw error;
      return linhas ?? [];
    },
    enabled: !!empresaAtualId,
  });

  /**
   * Cada time vira uma faixa: nome do time, número de membros e o percentual
   * do maior time (o menor nunca zera). Ordenado do maior para o menor, seis
   * faixas no máximo — o card mostra a amplitude, não um organograma.
   */
  const amplitudeLideranca = useMemo(() => {
    const membrosPorTime = new Map<string, number>();
    for (const colaborador of colaboradores ?? []) {
      if (!colaborador.time_id) continue;
      membrosPorTime.set(colaborador.time_id, (membrosPorTime.get(colaborador.time_id) ?? 0) + 1);
    }
    const linhas = (times ?? [])
      .map((time) => ({ nome: time.nome, liderados: membrosPorTime.get(time.id) ?? 0 }))
      .filter((linha) => linha.liderados > 0);
    if (linhas.length === 0) return [] as Array<{ nome: string; liderados: number; pct: number }>;
    const maior = Math.max(...linhas.map((linha) => linha.liderados));
    return linhas
      .sort((a, b) => b.liderados - a.liderados)
      .slice(0, 6)
      .map((linha) => ({ ...linha, pct: Math.round((linha.liderados / maior) * 1000) / 10 }));
  }, [times, colaboradores]);

  /**
   * Números do card "Mapa da Estrutura" (aba Estrutura). `null` enquanto as
   * fontes carregam — o card fica na casca com placeholders.
   */
  const mapaEstrutura = useMemo(() => {
    const carregando =
      carregandoDepartamentos || carregandoCargos || carregandoColaboradores || carregandoResumoColaboradores;
    if (carregando) return null;
    const quadro = colaboradores ?? [];
    const lideres = new Set(
      quadro.map((c) => (c as { gestor_id?: string | null }).gestor_id).filter((id): id is string => Boolean(id))
    );
    const niveis = new Set(
      (cargos ?? [])
        .map((c) => c.nivel_hierarquico)
        .filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
    );
    return {
      departamentos: departamentos?.length ?? 0,
      times: times?.length ?? 0,
      cargos: cargos?.length ?? 0,
      liderancas: lideres.size,
      niveis: niveis.size,
    };
  }, [
    carregandoDepartamentos,
    carregandoCargos,
    carregandoColaboradores,
    carregandoResumoColaboradores,
    departamentos,
    cargos,
    colaboradores,
    times,
  ]);

  /**
   * Fatias do card "Tipo de Vínculo": quantos colaboradores ativos há em cada
   * um dos 5 regimes. A ORDEM é fixa (CLT, PJ, Estágio, Aprendiz, Temporário)
   * — é ela que casa com `CORES_TIPO_VINCULO`/`VINCULO_LEGENDA` — e o regime
   * zerado continua na legenda, senão a distribuição parece incompleta.
   * `null` enquanto o quadro carrega.
   */
  const tipoVinculo = useMemo(() => {
    if (carregandoColaboradores || carregandoResumoColaboradores) return null;
    // Chave normalizada do `tipo_contrato` → rótulo canônico.
    const regimePorChave: Record<string, string> = {
      clt: 'CLT',
      pj: 'PJ',
      estagio: 'Estágio',
      aprendiz: 'Aprendiz',
      temporario: 'Temporário',
      representante: 'Representante',
    };
    const regimes = ['CLT', 'PJ', 'Estágio', 'Aprendiz', 'Temporário', 'Representante'];
    const contagem = new Map<string, number>(regimes.map((nome) => [nome, 0]));
    for (const colaborador of colaboradores ?? []) {
      if (colaborador.status === 'desligado') continue;
      const chave = (colaborador.tipo_contrato ?? '')
        .toString()
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      const nome = regimePorChave[chave];
      // Regime fora dos conhecidos não vira fatia extra: a legenda é fechada.
      if (!nome) continue;
      contagem.set(nome, (contagem.get(nome) ?? 0) + 1);
    }
    return regimes.map((nome) => ({ nome, value: contagem.get(nome) ?? 0 }));
  }, [colaboradores, carregandoColaboradores, carregandoResumoColaboradores]);

  return (
    <>
      <PageTitle title="Dashboard Executivo" description="Painel executivo de indicadores" />
      <PageLayout
        title="Dashboard Executivo"
        description="Indicadores estratégicos de RH"
        icon={<BarChart3 className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-primary-glow"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={periodo} onValueChange={setPeriodo}>
              <SelectTrigger className="w-[140px] rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="3">3 meses</SelectItem>
                <SelectItem value="6">6 meses</SelectItem>
                <SelectItem value="12">12 meses</SelectItem>
              </SelectContent>
            </Select>
            <Button
              aria-label="Atualizar indicadores"
              title="Atualizar indicadores"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="rounded-xl"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        }
      >
        {/* KPI Cards */}
        <div
          {...propsGrupoEntradaDashboard('kpi')}
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-6"
        >
          {isLoading
            ? Array.from({ length: 6 }).map((_, i) => <KPICardSkeleton key={i} />)
            : kpis.map((kpi, posicaoKpi) => (
                <MotionCard
                  key={kpi.label}
                  custom={posicaoKpi}
                  variants={entradaKpiGlobal}
                  initial="hidden"
                  animate="visible"
                  className="border border-border rounded-2xl overflow-hidden h-full"
                >
                  <div className={cn('h-[2px] bg-gradient-to-r', kpi.gradient)} />
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className={cn('p-1.5 rounded-lg bg-gradient-to-br', kpi.gradient)}>
                        <kpi.icon className="h-3.5 w-3.5 text-primary-foreground" />
                      </div>
                      {kpi.alert && <AlertTriangle className="h-3.5 w-3.5 text-destructive animate-pulse" />}
                    </div>
                    <p className="text-xl font-display font-bold">{formatValue(kpi.value, kpi.format)}</p>
                    <div className="flex items-center justify-between">
                      <p className="text-caption text-muted-foreground font-body">{kpi.label}</p>
                      {kpi.delta !== undefined && (
                        <Badge variant={kpi.delta >= 0 ? 'default' : 'destructive'} className="text-badge px-1.5">
                          {kpi.delta >= 0 ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : (
                            <ArrowDownRight className="h-3 w-3" />
                          )}
                          {Math.abs(kpi.delta).toFixed(1)}%
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </MotionCard>
              ))}
        </div>

        {/* CONTEÚDO — mesmo relógio dos KPIs, fila própria: o 1º card de cada aba
            parte no slot 0 (junto do 1º KPI), não depois da faixa de KPIs. */}
        <motion.div
          custom={0}
          variants={entradaConteudoGlobal}
          initial="hidden"
          animate="visible"
          className="space-y-4"
        >
          <Tabs value={aba} onValueChange={setAba}>
            <TabsList className="mb-4">
              <TabsTrigger value="evolucao">
                <TrendingUp className="mr-1 h-4 w-4" />
                Evolução
              </TabsTrigger>
              <TabsTrigger value="custos">
                <DollarSign className="mr-1 h-4 w-4" />
                Custos
              </TabsTrigger>
              <TabsTrigger value="estrutura">
                <Building2 className="mr-1 h-4 w-4" />
                Estrutura
              </TabsTrigger>
              <TabsTrigger value="estrategia">
                <ShieldCheck className="mr-1 h-4 w-4" />
                Estratégia & Orçamento
              </TabsTrigger>
              <TabsTrigger value="analitico">
                <Activity className="mr-1 h-4 w-4" />
                Análise Detalhada
              </TabsTrigger>
            </TabsList>

            <TabsContent value="evolucao">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="border border-border rounded-2xl">
                  <CardHeader>
                    <CardTitle className="text-heading font-display">Admissões vs Desligamentos</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {isLoading ? (
                      <ChartSkeleton />
                    ) : (
                      <ResponsiveContainer width="100%" height={300}>
                        <ComposedChart data={data?.evolucao || []}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="mes" tick={EIXO_GRAFICO} />
                          <YAxis tick={EIXO_GRAFICO} />
                          <TooltipUI
                            contentStyle={{
                              backgroundColor: 'hsl(var(--card))',
                              border: '1px solid hsl(var(--border))',
                              borderRadius: '12px',
                            }}
                          />
                          <Legend
                            wrapperStyle={LEGENDA_GRAFICO}
                            iconSize={8}
                            formatter={(v) => <span className="text-muted-foreground">{v}</span>}
                          />
                          <Bar dataKey="admissoes" name="Admissões" fill="hsl(var(--success))" radius={[4, 4, 0, 0]} />
                          <Bar
                            dataKey="demissoes"
                            name="Demissões"
                            fill="hsl(var(--destructive-vivid))"
                            radius={[4, 4, 0, 0]}
                          />
                          <Line
                            dataKey="saldo"
                            name="Saldo"
                            stroke="hsl(var(--chart-1))"
                            strokeWidth={2}
                            dot={{ r: 4 }}
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>

                <Card className="border border-border rounded-2xl">
                  <CardHeader>
                    <CardTitle className="text-heading font-display">Turnover Mensal (%)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <AreaChart
                        data={
                          data?.evolucao?.map((e) => ({
                            ...e,
                            turnover: data.totalAtivos > 0 ? ((e.demissoes / data.totalAtivos) * 100).toFixed(1) : 0,
                          })) || []
                        }
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="mes" tick={EIXO_GRAFICO} />
                        <YAxis tick={EIXO_GRAFICO} />
                        <TooltipUI
                          contentStyle={{
                            backgroundColor: 'hsl(var(--card))',
                            border: '1px solid hsl(var(--border))',
                            borderRadius: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="turnover"
                          name="Turnover %"
                          fill="hsl(var(--destructive-vivid) / 0.2)"
                          stroke="hsl(var(--destructive-vivid))"
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="custos">
              <Card className="border border-border rounded-2xl">
                <CardHeader>
                  <CardTitle className="text-heading font-display">Evolução de Custos com Pessoal</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={350}>
                    <ComposedChart data={data?.custosMensal || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="mes" tick={EIXO_GRAFICO} />
                      <YAxis tick={EIXO_GRAFICO} tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} />
                      <TooltipUI
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '12px',
                        }}
                        formatter={(v: unknown) =>
                          Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                        }
                      />
                      <Legend
                        wrapperStyle={LEGENDA_GRAFICO}
                        iconSize={8}
                        formatter={(v) => <span className="text-muted-foreground">{v}</span>}
                      />
                      <Area
                        type="monotone"
                        dataKey="bruto"
                        name="Bruto"
                        fill="hsl(var(--chart-1) / 0.1)"
                        stroke="hsl(var(--chart-1))"
                        strokeWidth={2}
                      />
                      <Line
                        type="monotone"
                        dataKey="liquido"
                        name="Líquido"
                        stroke="hsl(var(--success))"
                        strokeWidth={2}
                      />
                      <Bar
                        dataKey="descontos"
                        name="Descontos"
                        fill="hsl(var(--warning) / 0.5)"
                        radius={[2, 2, 0, 0]}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="estrutura" className="space-y-4">
              {/* Os dois cards animados da aba. Cada um é montado do zero só
                depois da entrada do próprio card e com os dados na mão
                (ver o cabeçalho de cada componente). */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <MapaEstruturaCard
                  dados={mapaEstrutura}
                  isLoading={
                    carregandoDepartamentos ||
                    carregandoCargos ||
                    carregandoColaboradores ||
                    carregandoResumoColaboradores
                  }
                  slotCascata={0}
                />
                <TipoVinculoCard
                  dados={tipoVinculo}
                  isLoading={carregandoColaboradores || carregandoResumoColaboradores}
                  slotCascata={3}
                />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="border border-border rounded-2xl">
                  <CardHeader>
                    <CardTitle className="text-heading font-display">Distribuição por Departamento</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <RechartsPie>
                        <Pie
                          data={data?.departamentos || []}
                          dataKey="value"
                          nameKey="nome"
                          cx="50%"
                          cy="50%"
                          outerRadius={100}
                          label={(p: { nome?: string; value?: number }) => `${p.nome} (${p.value})`}
                        >
                          {data?.departamentos?.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                        <TooltipGrafico />
                      </RechartsPie>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card className="border border-border rounded-2xl">
                  <CardHeader>
                    <CardTitle className="text-heading font-display">Headcount por Departamento</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={data?.departamentos || []} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis type="number" tick={EIXO_GRAFICO} />
                        <YAxis dataKey="nome" type="category" tick={EIXO_GRAFICO} width={120} />
                        <TooltipGrafico
                          contentStyle={{
                            backgroundColor: 'hsl(var(--card))',
                            border: '1px solid hsl(var(--border))',
                            borderRadius: '12px',
                          }}
                        />
                        <Bar dataKey="value" name="Colaboradores" fill="hsl(var(--chart-1))" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="estrategia" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Personnel Cost Projection */}
                <Card className="border border-border rounded-2xl overflow-hidden shadow-xs">
                  <CardHeader className="bg-muted/30 pb-4">
                    <CardTitle className="text-heading font-display flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-primary" /> Projeção de Fluxo de Caixa (Pessoal)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={strategic?.projections || []}>
                          <defs>
                            <linearGradient id="colorProj" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                              <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" />
                          <XAxis
                            dataKey="mes_ref"
                            tickFormatter={(v) => format(new Date(v), 'MMM/yy', { locale: ptBR })}
                            tick={EIXO_GRAFICO}
                          />
                          <YAxis tick={EIXO_GRAFICO} tickFormatter={(v) => `R$${v / 1000}k`} />
                          <TooltipGrafico
                            formatter={(v: unknown) =>
                              Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                            }
                            contentStyle={{ backgroundColor: 'hsl(var(--background))', borderRadius: '12px' }}
                          />
                          <Area
                            type="monotone"
                            dataKey="total_estimado"
                            name="Custo Projetado"
                            stroke="hsl(var(--chart-1))"
                            fillOpacity={1}
                            fill="url(#colorProj)"
                            strokeWidth={3}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-4 p-3 bg-info/5 rounded-xl border border-info/10 flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-info mt-0.5" />
                      <p className="text-caption text-muted-foreground leading-tight">
                        A projeção considera a média das últimas folhas, provisões de férias/13º acumuladas e encargos
                        patronais (27,8%). Não considera admissões futuras não planejadas.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* Budget vs Actual */}
                <Card className="border border-border rounded-2xl overflow-hidden shadow-xs">
                  <CardHeader className="bg-muted/30 pb-4">
                    <CardTitle className="text-heading font-display flex items-center gap-2">
                      <Landmark className="h-4 w-4 text-warning" /> Aderência Orçamentária por Depto.
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={
                            data?.departamentos?.map((d) => ({
                              nome: d.nome,
                              actual: Math.round(d.custo),
                              budget: strategic?.budgets?.find((b) => b.departamento === d.nome)?.valor_orcado ?? null,
                            })) || []
                          }
                        >
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" />
                          <XAxis dataKey="nome" tick={EIXO_GRAFICO} />
                          <YAxis tick={EIXO_GRAFICO} tickFormatter={(v) => `R$${v / 1000}k`} />
                          <TooltipGrafico
                            formatter={(v: unknown) =>
                              Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                            }
                            contentStyle={{ backgroundColor: 'hsl(var(--background))', borderRadius: '12px' }}
                          />
                          <Legend
                            verticalAlign="top"
                            height={36}
                            wrapperStyle={LEGENDA_GRAFICO}
                            iconSize={8}
                            formatter={(v) => <span className="text-muted-foreground">{v}</span>}
                          />
                          <Bar
                            dataKey="budget"
                            name="Orçado"
                            fill="hsl(var(--muted-foreground)/0.3)"
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar dataKey="actual" name="Realizado" fill="hsl(var(--warning))" radius={[4, 4, 0, 0]}>
                            {(data?.departamentos ?? []).map((d) => {
                              const orcado = strategic?.budgets?.find((b) => b.departamento === d.nome)?.valor_orcado;
                              const fill =
                                orcado == null
                                  ? 'hsl(var(--warning))'
                                  : Math.round(d.custo) > orcado
                                    ? 'hsl(var(--destructive-vivid))'
                                    : 'hsl(var(--success))';
                              return <Cell key={d.nome} fill={fill} />;
                            })}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    {!strategic?.budgets?.length && (
                      <p className="mt-2 text-caption text-muted-foreground">
                        Sem orçamento cadastrado para {new Date().getFullYear()}.
                      </p>
                    )}
                    {/* "Amplitude de Liderança" — a barra de referência do sistema.
                      Uma faixa por pessoa da liderança, com a quantidade de
                      liderados diretos e o percentual que ela representa do
                      maior time. É a coreografia que TODAS as outras barras
                      copiam: `width: 0 → pct%` em `BARRA_PROGRESSO_DURACAO_S`
                      (1,2 s), curva `easeOut` e cascata de
                      `0,15 s + índice × 0,1 s` (`ui/progressMotion.ts`). */}
                    <div className="mt-4 space-y-2">
                      {amplitudeLideranca.length === 0 ? (
                        <p className="text-caption text-muted-foreground">Sem liderança cadastrada na estrutura.</p>
                      ) : (
                        amplitudeLideranca.map((faixa, i) => (
                          <div key={faixa.nome} className="space-y-1">
                            <div className="flex items-center justify-between text-caption text-muted-foreground">
                              <span className="truncate">{faixa.nome}</span>
                              <span className="tabular-nums">
                                {faixa.liderados} liderado{faixa.liderados === 1 ? '' : 's'}
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-muted/60">
                              <motion.div
                                className="h-full rounded-full bg-gradient-to-r from-primary to-success"
                                initial={{ width: 0 }}
                                animate={{ width: `${faixa.pct}%` }}
                                transition={{
                                  duration: BARRA_PROGRESSO_DURACAO_S,
                                  delay: 0.15 + i * 0.1,
                                  ease: 'easeOut',
                                }}
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex gap-4">
                        <div className="flex items-center gap-1.5">
                          <div className="h-2 w-2 rounded-full bg-success" />
                          <span className="text-caption text-muted-foreground">Em conformidade</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="h-2 w-2 rounded-full bg-destructive" />
                          <span className="text-caption text-muted-foreground">Excesso orçamentário</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="h-2 w-2 rounded-full bg-warning" />
                          <span className="text-caption text-muted-foreground">Sem orçamento</span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
            <TabsContent value="analitico" className="space-y-6">
              <AnalyticsSection
                stats={
                  data
                    ? {
                        headcount: data.totalAtivos,
                        admissoesMes: data.evolucao[data.evolucao.length - 1]?.admissoes || 0,
                        demissoesMes: data.evolucao[data.evolucao.length - 1]?.demissoes || 0,
                        turnover: data.turnover,
                        absenteismo: data.absenteismo,
                        departamentos: data.departamentos.map((d) => ({ nome: d.nome, count: d.value })),
                      }
                    : undefined
                }
                pendencias={[
                  {
                    tipo: 'ferias',
                    icone: 'ferias',
                    quantidade: data?.feriasPendentes || 0,
                    descricao: 'Férias aguardando aprovação',
                  },
                  {
                    tipo: 'ponto',
                    icone: 'ponto',
                    quantidade: data?.pontoPendentes || 0,
                    descricao: 'Ajustes de ponto pendentes',
                  },
                  { tipo: 'assinaturas', icone: 'assinaturas', quantidade: 0, descricao: 'Documentos para assinar' },
                ]}
                isLoadingStats={isLoading}
                isLoadingPendencias={isLoading}
                isEmptySystem={!data?.totalAtivos}
                empresaId={empresaAtualId ?? undefined}
              />
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-2 border border-border rounded-2xl">
                  <CardHeader>
                    <CardTitle className="text-heading font-display flex items-center gap-2">
                      <Clock className="h-4 w-4" /> Timeline de Auditoria (Real-time)
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <EventTimeline empresaId={empresaAtualId ?? undefined} />
                  </CardContent>
                </Card>
                <Card className="border border-border rounded-2xl">
                  <CardHeader>
                    <CardTitle className="text-heading font-display">Ações Rápidas</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <Button
                      variant="outline"
                      className="w-full justify-start rounded-xl"
                      onClick={() => navigate('/colaboradores/novo')}
                    >
                      <UserPlus className="mr-2 h-4 w-4" /> Novo Colaborador
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full justify-start rounded-xl"
                      onClick={() => navigate('/ferias')}
                    >
                      <Calendar className="mr-2 h-4 w-4" /> Gerenciar Férias
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full justify-start rounded-xl"
                      onClick={() => navigate('/folha')}
                    >
                      <DollarSign className="mr-2 h-4 w-4" /> Folha de Pagamento
                    </Button>
                  </CardContent>
                </Card>
              </div>
              <ComplianceESocialCard dados={resumoESocial} />
            </TabsContent>
          </Tabs>
        </motion.div>
      </PageLayout>
    </>
  );
}
