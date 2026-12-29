import type { Tables } from '@/integrations/supabase/types';
import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  PieChart,
  Pie,
  Legend,
  AreaChart,
  Area,
  BarChart,
  Bar,
  useActiveTooltipCoordinate,
  useActiveTooltipLabel,
} from 'recharts';
import { useInView } from 'framer-motion';
import { useRef } from 'react';
import { AnelDonut } from '@/components/dashboard/anelDonut';
import { estiloCrescimentoBarra, useCrescimentoBarras } from '@/components/ui/crescimentoBarras';
import { useMovimentoReduzido } from '@/lib/motionMode';
import {
  Activity,
  Users,
  Clock,
  ShieldAlert,
  Gavel,
  TrendingUp,
  AlertTriangle,
  BrainCircuit,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ConteudoTooltipRosca, TooltipGrafico } from '@/components/ui/tooltipGrafico';
import { PontoLeaderboard } from './PontoLeaderboard';
import { DicaFluxoEntradas } from './PontoFluxoEntradasDica';
// MOCK VISUAL — ver src/mocks/pontoFluxoMock.ts
import { HORARIOS_FLUXO_ENTRADAS, serieFluxoEntradasDemonstrativa } from '@/mocks/pontoFluxoMock';
import { EIXO_GRAFICO, LEGENDA_GRAFICO } from '@/components/ui/eixoGrafico';

// As barras mantêm o tooltip padrão do Recharts (mesmo visual da referência).
const TooltipBarras = TooltipGrafico;

/**
 * Dica do "Fluxo de Entradas por Horário" ancorada na COLUNA ativa.
 *
 * O Recharts posiciona a tooltip pelo ponteiro; aqui ela usa a coordenada do
 * ponto ativo (`useActiveTooltipCoordinate`) como `position`, então fica presa
 * à barra. Os hooks só existem dentro do contexto do gráfico — por isso este
 * componente é filho do `<AreaChart>`, e não do card.
 */
function TooltipFluxoEntradas({ dados, reduzido }: { dados: { hour: string; count: number }[]; reduzido: boolean }) {
  const coordenada = useActiveTooltipCoordinate();
  const rotuloAtivo = useActiveTooltipLabel();
  const total = dados.reduce((soma, item) => soma + item.count, 0);
  const pico = dados.reduce((maior, item) => (item.count > maior.count ? item : maior), dados[0]);

  return (
    <TooltipGrafico
      position={coordenada}
      content={() => {
        const item = dados.find((linha) => linha.hour === rotuloAtivo);
        if (!item) return null;
        return (
          <DicaFluxoEntradas
            hour={item.hour}
            count={item.count}
            total={total}
            ehPico={item.count > 0 && item.hour === pico?.hour}
            reduzido={reduzido}
          />
        );
      }}
    />
  );
}

export function GestaoPontoAnalytics({ registros }: { registros: Tables<'registros_ponto'>[] }) {
  // 1. Process attendance status distribution
  const statusDistribution = useMemo(() => {
    const counts = { 'No Horário': 0, Atrasos: 0, Faltas: 0, Incompletos: 0 };

    registros.forEach((r) => {
      if (!r.entrada_1 && !r.saida_1) counts['Faltas']++;
      else if (r.entrada_1 && !r.saida_1) counts['Incompletos']++;
      else if ((r.atraso_minutos ?? 0) > 0) counts['Atrasos']++;
      else counts['No Horário']++;
    });

    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [registros]);

  // Taxa de assiduidade real: registros com batida / total de registros do período.
  const taxaAssiduidade = useMemo(() => {
    const total = registros.length;
    if (!total) return null;
    const faltas = registros.filter((r) => !r.entrada_1 && !r.saida_1).length;
    return ((total - faltas) / total) * 100;
  }, [registros]);

  // 2. Predictive: Monthly Forecast
  const monthlyForecast = useMemo(() => {
    // Group by day to see trends
    const dailyHours: Record<string, number> = {};
    registros.forEach((r) => {
      if (r.horas_trabalhadas) {
        const [h, m] = String(r.horas_trabalhadas).split(':').map(Number);
        const mins = (h || 0) * 60 + (m || 0);
        dailyHours[r.data] = (dailyHours[r.data] || 0) + mins;
      }
    });

    const dates = Object.keys(dailyHours).sort();
    const values = dates.map((d) => dailyHours[d] / 60); // Hours

    // Very simple linear projection if we have enough data
    const last7DaysAverage =
      values.length > 0 ? values.slice(-7).reduce((a, b) => a + b, 0) / Math.min(values.length, 7) : 0;

    // Total accumulated vs Expected (8h/day per active collaborator)
    const totalAccumulated = values.reduce((a, b) => a + b, 0);
    const uniqueColabs = new Set(registros.map((r) => r.colaborador_id)).size;
    const daysPassed = values.length;
    const remainingDays = 30 - daysPassed; // Simplified month
    const projection = totalAccumulated + last7DaysAverage * Math.max(0, remainingDays);

    return {
      projection,
      last7DaysAverage,
      totalAccumulated,
      isOverBudget: projection > uniqueColabs * 160, // 160h/month baseline
    };
  }, [registros]);

  // 3. Hourly Distribution
  // MOCK VISUAL — ver src/mocks/pontoFluxoMock.ts: a vitrine OCUPA O LUGAR da
  // série real (nunca soma com ela) e só liga em dev com VITE_PONTO_MOCK=true.
  const hourDistribution = useMemo(() => {
    const vitrine = serieFluxoEntradasDemonstrativa();
    if (vitrine) return vitrine;

    const hours: Record<string, number> = {};
    for (const hora of HORARIOS_FLUXO_ENTRADAS) hours[hora] = 0;

    registros.forEach((r) => {
      if (r.entrada_1) {
        const hour = r.entrada_1.split(':')[0] + ':00';
        if (hours[hour] !== undefined) hours[hour]++;
      }
    });

    return Object.entries(hours).map(([hour, count]) => ({ hour, count }));
  }, [registros]);

  // 4. Compliance & Risks
  const complianceStats = useMemo(() => {
    let interjornadaViolations = 0;
    let excessiveWorkdays = 0; // > 10h total
    let shortIntervals = 0; // < 1h lunch

    const sorted = [...registros].sort((a, b) => {
      if (a.colaborador_id !== b.colaborador_id) return a.colaborador_id.localeCompare(b.colaborador_id);
      return new Date(a.data).getTime() - new Date(b.data).getTime();
    });

    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i];
      const next = sorted[i + 1];

      // Interjornada
      if (current.colaborador_id === next.colaborador_id && current.saida_1 && next.entrada_1) {
        const outTime = new Date(`${current.data}T${current.saida_1}`);
        const inTime = new Date(`${next.data}T${next.entrada_1}`);
        const diffHours = (inTime.getTime() - outTime.getTime()) / (1000 * 60 * 60);
        if (diffHours < 11 && diffHours > 0) interjornadaViolations++;
      }

      // Max workday
      if (current.horas_trabalhadas) {
        const match = String(current.horas_trabalhadas).match(/(\d+):/);
        if (match && parseInt(match[1]) >= 10) excessiveWorkdays++;
      }

      // Intervalo (simplified check)
      if (current.saida_intervalo && current.retorno_intervalo) {
        const [sh, sm] = current.saida_intervalo.split(':').map(Number);
        const [rh, rm] = current.retorno_intervalo.split(':').map(Number);
        const diff = rh * 60 + rm - (sh * 60 + sm);
        if (diff > 0 && diff < 60) shortIntervals++;
      }
    }

    return { interjornadaViolations, excessiveWorkdays, shortIntervals };
  }, [registros]);

  const COLORS = ['hsl(var(--success))', 'hsl(var(--warning))', 'hsl(var(--destructive-vivid))', 'hsl(var(--info))'];

  const segmentosRosca = statusDistribution.map((entrada, indice) => ({
    label: entrada.name,
    value: entrada.value,
    color: COLORS[indice % COLORS.length],
  }));

  const refRosca = useRef<HTMLDivElement>(null);
  const roscaEmVista = useInView(refRosca, { once: true });
  const reduzirMovimento = useMovimentoReduzido();

  // Barras verticais do mesmo card, com a coreografia do card "2. Visualize
  // o impacto" (900 ms por barra, 100 ms de intervalo, ease-in-out senoidal),
  // via variáveis CSS do contêiner — um `<rect>` recriado pelo Recharts herda
  // o progresso atual em vez de recomeçar.
  const refBarras = useCrescimentoBarras({
    total: statusDistribution.length,
    ativo: roscaEmVista,
    reduzir: reduzirMovimento,
  });

  return (
    <div className="space-y-6 mt-6">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="text-xl font-display font-bold">Painel de Gestão Estratégica</h2>
          <p className="text-sm text-muted-foreground">Monitoramento preditivo e conformidade MTP 671</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className="bg-success/20 text-success border-success/30 gap-1.5 px-3 py-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> IA Monitorando
          </Badge>
        </div>
      </div>

      {/* Predictive Top Banner */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <Card className="bg-gradient-to-br from-primary/10 to-transparent border-primary/20">
          <CardContent className="p-4 flex flex-col justify-between h-full">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-primary/20 rounded-lg text-primary">
                <BrainCircuit className="h-5 w-5" />
              </div>
              <Badge
                variant={monthlyForecast.isOverBudget ? 'destructive' : 'secondary'}
                className="text-caption animate-pulse"
              >
                Previsão IA
              </Badge>
            </div>
            <div>
              <p className="text-overline text-muted-foreground mb-1">Custo Projetado (Horas)</p>
              <div className="flex items-baseline gap-2">
                <h3 className="text-2xl font-display font-bold text-primary">
                  {Math.round(monthlyForecast.projection)}h
                </h3>
                <p className="text-xs text-muted-foreground">/ mês</p>
              </div>
              <p className="text-caption text-muted-foreground mt-2">
                Baseado na média de {monthlyForecast.last7DaysAverage.toFixed(1)}h diárias
              </p>
            </div>
          </CardContent>
        </Card>

        <Card
          className={cn(
            'bg-gradient-to-br from-transparent border-border',
            complianceStats.interjornadaViolations > 0
              ? 'to-destructive/5 border-destructive/20'
              : 'to-success/5 border-success/20'
          )}
        >
          <CardContent className="p-4 flex flex-col justify-between h-full">
            <div className="flex items-center justify-between mb-4">
              <div
                className={cn(
                  'p-2 rounded-lg',
                  complianceStats.interjornadaViolations > 0
                    ? 'bg-destructive/20 text-destructive'
                    : 'bg-success/20 text-success'
                )}
              >
                <Gavel className="h-5 w-5" />
              </div>
              <Badge variant="outline" className="text-badge">
                Compliance CLT
              </Badge>
            </div>
            <div>
              <p className="text-overline text-muted-foreground mb-1">Riscos de Passivo</p>
              <h3
                className={cn(
                  'text-2xl font-display font-bold',
                  complianceStats.interjornadaViolations > 0 ? 'text-destructive' : 'text-success'
                )}
              >
                {complianceStats.interjornadaViolations > 0 ? 'ALTO RISCO' : 'BAIXO RISCO'}
              </h3>
              <p className="text-caption text-muted-foreground mt-2">
                {complianceStats.interjornadaViolations} violações de interjornada detectadas
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-info/10 to-transparent border-info/20">
          <CardContent className="p-4 flex flex-col justify-between h-full">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-info/20 rounded-lg text-info">
                <TrendingUp className="h-5 w-5" />
              </div>
              <Badge variant="outline" className="text-badge">
                Produtividade
              </Badge>
            </div>
            <div>
              <p className="text-overline text-muted-foreground mb-1">Taxa de Assiduidade</p>
              <h3 className="text-2xl font-display font-bold text-info">
                {taxaAssiduidade === null ? '—' : `${taxaAssiduidade.toFixed(1)}%`}
              </h3>
              <p className="text-caption text-muted-foreground mt-2">No período</p>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border shadow-xs rounded-2xl overflow-hidden">
          <CardHeader className="bg-muted/30 pb-2">
            <CardTitle className="text-heading font-display flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" /> Distribuição de Status
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                {/* Rosca desenhada pelo `AnelDonut` (mesma mecânica do "Tipo de
                    Vínculo"): o Recharts animava ÂNGULOS (todas as fatias
                    crescendo juntas). O `<Pie>` fica só como sensor invisível
                    para o tooltip/hover e a legenda. */}
                <PieChart>
                  <Pie
                    data={statusDistribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={0}
                    outerRadius={90}
                    dataKey="value"
                    fillOpacity={0}
                    stroke="none"
                    isAnimationActive={false}
                  />
                  <AnelDonut
                    segments={segmentosRosca}
                    center={50}
                    radius={38}
                    strokeWidth={14}
                    gap={2}
                    emVista={roscaEmVista}
                    reduzido={reduzirMovimento}
                    strokeLinecap="butt"
                  />
                  <TooltipGrafico content={<ConteudoTooltipRosca />} />
                  <Legend
                    wrapperStyle={LEGENDA_GRAFICO}
                    iconSize={8}
                    formatter={(valor) => <span className="text-muted-foreground">{valor}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div ref={refBarras} className="mt-2 h-28">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={segmentosRosca} barCategoryGap="28%">
                    <XAxis dataKey="label" tick={EIXO_GRAFICO} tickLine={false} axisLine={false} />
                    <TooltipBarras
                      contentStyle={{
                        backgroundColor: 'hsl(var(--background))',
                        borderRadius: '8px',
                        border: '1px solid hsl(var(--border))',
                      }}
                    />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                      {segmentosRosca.map((segmento, indice) => (
                        <rect
                          key={`barra-${segmento.label}`}
                          fill={segmento.color}
                          style={estiloCrescimentoBarra(indice)}
                          data-testid="barra-status"
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border shadow-xs rounded-2xl overflow-hidden">
          <CardHeader className="bg-muted/30 pb-2">
            <CardTitle className="text-heading font-display flex items-center gap-2">
              <Activity className="h-4 w-4 text-info" /> Fluxo de Entradas por Horário
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={hourDistribution}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" />
                  <XAxis dataKey="hour" tick={EIXO_GRAFICO} />
                  <YAxis tick={EIXO_GRAFICO} />
                  <TooltipFluxoEntradas dados={hourDistribution} reduzido={reduzirMovimento} />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="hsl(var(--chart-1))"
                    fillOpacity={1}
                    fill="url(#colorCount)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-destructive/20 bg-destructive/5 lg:col-span-2 shadow-xs rounded-2xl overflow-hidden">
          <CardHeader className="pb-2 border-b border-destructive/10">
            <CardTitle className="text-heading font-display flex items-center gap-2 text-destructive">
              <Gavel className="h-4 w-4" /> Monitor de Riscos Trabalhistas (MTP 671 / CLT)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-destructive" />
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Interjornada
                    </span>
                  </div>
                  <Badge
                    variant={complianceStats.interjornadaViolations > 0 ? 'destructive' : 'outline'}
                    className="text-caption"
                  >
                    {complianceStats.interjornadaViolations} ocorrências
                  </Badge>
                </div>
                <div className="bg-background/50 p-3 rounded-xl border border-border">
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                <div className="bg-background/50 p-3 rounded-xl border border-border/50">
                  <p className="text-caption text-muted-foreground leading-relaxed">
                    A CLT exige 11h consecutivas de descanso entre jornadas. O sistema detectou possíveis violações que
                    podem gerar horas extras a 100%.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-warning" />
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Jornada Excedente
                    </span>
                  </div>
                  <Badge
                    variant={complianceStats.excessiveWorkdays > 0 ? 'warning' : 'outline'}
                    className="text-warning text-caption"
                  >
                    {complianceStats.excessiveWorkdays} ocorrências
                  </Badge>
                </div>
                <div className="bg-background/50 p-3 rounded-xl border border-border">
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                <div className="bg-background/50 p-3 rounded-xl border border-border/50">
                  <p className="text-caption text-muted-foreground leading-relaxed">
                    Jornadas acima de 10h diárias são proibidas por lei, salvo exceções específicas. Mantenha o
                    monitoramento ativo.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-orange-500" />
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Intervalo Mínimo
                    </span>
                  </div>
                  <Badge variant="outline" className="text-badge">
                    {complianceStats.shortIntervals} ocorrências
                  </Badge>
                </div>
                <div className="bg-background/50 p-3 rounded-xl border border-border">
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                <div className="bg-background/50 p-3 rounded-xl border border-border/50">
                  <p className="text-caption text-muted-foreground leading-relaxed">
                    Intervalos inferiores a 1h (para jornadas acima de 6h) são passíveis de indenização. Automatize
                    alertas para os gestores.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Ranking de assiduidade da equipe — gamificação que estava só como mock. */}
      <div className="mt-6">
        <PontoLeaderboard />
      </div>
    </div>
  );
}
