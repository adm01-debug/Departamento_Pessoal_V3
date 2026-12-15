// DashboardPage — Modular Executive Dashboard (V26)
import { useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { MetabaseEmbed, type DadosFallback } from '@/components/metabase/MetabaseEmbed';
import { Users, DollarSign, Calendar, Clock, Sparkles, Building2, UserPlus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { unwrap, unwrapCount } from '@/lib/supabaseResult';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

// Modular dashboard components
import {
  propsEscopoEntradaDashboard,
  propsGrupoEntradaDashboard,
  useEntradaCascataDashboard,
} from '@/components/dashboard/entradaDashboard';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { MorningBriefing } from '@/components/dashboard/MorningBriefing';
import { useMorningBriefing } from '@/components/dashboard/useMorningBriefing';
import { SaudeResumoCard } from '@/components/dashboard/SaudeResumoCard';
import { AlertasProximasCard } from '@/components/dashboard/AlertasProximasCard';
import { WorkforceHealthScore } from '@/components/dashboard/WorkforceHealthScore';
import { QuickActionsGrid } from '@/components/dashboard/QuickActionsGrid';
import { SystemStatusCard } from '@/components/dashboard/SystemStatusCard';
import { AnalyticsSection } from '@/components/dashboard/AnalyticsSection';
import { KPICardSkeleton } from '@/components/ui/module-skeleton';
import { useRealtimeDashboard } from '@/hooks/useRealtimeDashboard';
import { formatCompetenciaLocal } from '@/utils/dateLocal';
import { HealthTrendCard } from '@/components/admin/HealthTrendCard';
import { useExecutiveKPIs } from '@/hooks/useExecutiveDashboard';
import { HeadcountOverviewCard } from '@/components/dashboard/HeadcountOverviewCard';
import { DepartmentsCard } from '@/components/dashboard/DepartmentsCard';

/* ─── Data Hooks ─── */
interface DashboardStats {
  colaboradoresAtivos: number;
  folhaMensal: number;
  folhaVariacao: number | null;
  feriasPendentes: number;
  bancoHoras: number;
  turnover: number;
  absenteismo: number;
  headcount: number;
  admissoesMes: number;
  demissoesMes: number;
  departamentos: { nome: string; count: number }[];
  passivoTotal: number;
}

export interface Pendencia {
  tipo: string;
  descricao: string;
  quantidade: number;
  icone: 'ferias' | 'afastamentos' | 'admissoes' | 'assinaturas' | 'ponto' | 'documentos';
}

function useDashboardStats(enabled: boolean) {
  const { empresaAtualId } = useRealtimeDashboard();
  return useQuery<DashboardStats>({
    queryKey: ['dashboard-stats', empresaAtualId],
    enabled: enabled && !!empresaAtualId,
    queryFn: async () => {
      if (!empresaAtualId) throw new Error('Empresa não selecionada');

      const now = new Date();
      const mesAtual = formatCompetenciaLocal(now);
      const mesAnterior = formatCompetenciaLocal(new Date(now.getFullYear(), now.getMonth() - 1, 1));
      const em30Dias = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const inicioMes = `${mesAtual}-01`;

      // Executing queries in parallel but with optimized selection.
      // Cada resposta passa por unwrap/unwrapCount (etapa 072/073 do QA): o
      // cliente Supabase não lança, então sem isso uma consulta que falha
      // (RLS, 400, timeout) resolvia com sucesso e `|| 0` publicava a falha
      // como "0 colaboradores / R$ 0,00". Agora a query rejeita e a tela cai
      // no ramo de erro, sem afirmar nenhum número.
      const [
        colaboradoresAtivos,
        folhaData,
        feriasPendentes,
        bancoData,
        admissoesMes,
        demissoesMes,
        deptData,
        turnoverData,
        absenteismoData,
        colabsAll,
        feriasAll,
        folhaAnteriorData,
      ] = await Promise.all([
        supabase
          .from('v_colaboradores_pii_projetada')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'ativo')
          .then((r) => unwrapCount(r, 'dashboard:colaboradoresAtivos')),
        supabase
          .from('folhas_pagamento')
          .select('total_liquido')
          .eq('competencia', mesAtual)
          .eq('empresa_id', empresaAtualId)
          .then((r) => unwrap(r, 'dashboard:folhaMensal')),
        supabase
          .from('ferias')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'aprovada')
          .gte('data_inicio', now.toISOString())
          .lte('data_inicio', em30Dias)
          .then((r) => unwrapCount(r, 'dashboard:feriasPendentes')),
        supabase
          .from('banco_horas')
          .select('horas, tipo')
          .then((r) => unwrap(r, 'dashboard:bancoHoras')),
        supabase
          .from('admissoes')
          .select('id', { count: 'exact', head: true })
          .gte('data_prevista', inicioMes)
          .then((r) => unwrapCount(r, 'dashboard:admissoesMes')),
        supabase
          .from('desligamentos')
          .select('id', { count: 'exact', head: true })
          .gte('data_desligamento', inicioMes)
          .then((r) => unwrapCount(r, 'dashboard:demissoesMes')),
        supabase
          .from('v_colaboradores_pii_projetada')
          .select('departamento')
          .eq('status', 'ativo')
          .then((r) => unwrap(r, 'dashboard:departamentos')),
        supabase
          .from('vw_kpi_turnover')
          .select('taxa_turnover, mes')
          .order('mes', { ascending: false })
          .limit(1)
          .then((r) => unwrap(r, 'dashboard:turnover')),
        supabase
          .from('vw_kpi_absenteismo')
          .select('dias_faltados, mes')
          .order('mes', { ascending: false })
          .limit(1)
          .then((r) => unwrap(r, 'dashboard:absenteismo')),
        supabase
          .from('v_colaboradores_pii_projetada')
          .select('id, salario_proj, data_admissao')
          .eq('status', 'ativo')
          .then((r) => unwrap(r, 'dashboard:passivo')),
        supabase
          .from('ferias')
          .select('colaborador_id, data_fim')
          .neq('status', 'cancelada')
          .then((r) => unwrap(r, 'dashboard:feriasColaboradores')),
        supabase
          .from('folhas_pagamento')
          .select('total_liquido')
          .eq('competencia', mesAnterior)
          .eq('empresa_id', empresaAtualId)
          .then((r) => unwrap(r, 'dashboard:folhaAnterior')),
      ]);

      const folhaMensal = folhaData?.reduce((acc, f) => acc + (f.total_liquido || 0), 0) || 0;
      const folhaAnterior = folhaAnteriorData?.reduce((acc, f) => acc + (f.total_liquido || 0), 0) || 0;
      const folhaVariacao =
        folhaAnterior > 0 ? Number((((folhaMensal - folhaAnterior) / folhaAnterior) * 100).toFixed(1)) : null;
      const bancoHoras =
        bancoData?.reduce((acc, b) => {
          const [h, m] = (b.horas || '00:00').split(':').map(Number);
          const mins = (h || 0) * 60 + (m || 0);
          return acc + (b.tipo === 'credito' ? mins : -mins);
        }, 0) || 0;

      const deptMap: Record<string, number> = {};
      deptData?.forEach((c) => {
        const dept = c.departamento || 'Sem Depto';
        deptMap[dept] = (deptMap[dept] || 0) + 1;
      });
      const departamentos = Object.entries(deptMap)
        .map(([nome, count]) => ({ nome, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);

      const turnoverVal = turnoverData?.[0]?.taxa_turnover ?? ((demissoesMes || 0) / (colaboradoresAtivos || 1)) * 100;
      // Absenteísmo = dias faltados no mês / (ativos × 22 dias úteis) × 100
      const absenteismoVal = ((absenteismoData?.[0]?.dias_faltados ?? 0) / ((colaboradoresAtivos || 1) * 22)) * 100;

      // Passivo Total Estimation (Simplified from PassivoTrabalhistaPage)
      let passivoTotal = 0;
      if (colabsAll) {
        colabsAll.forEach((c) => {
          const salario = Number(c.salario_proj || 0);
          if (salario === 0) return;

          // 13th pro-rata
          const startOfYear = new Date(now.getFullYear(), 0, 1);
          const admissionDate = new Date(c.data_admissao);
          const calcStart = admissionDate > startOfYear ? admissionDate : startOfYear;
          const months = now.getMonth() - calcStart.getMonth() + 12 * (now.getFullYear() - calcStart.getFullYear()) + 1;
          passivoTotal += (salario / 12) * Math.min(months, 12);

          // Vacation pro-rata estimation
          const employeeFerias = feriasAll?.filter((f) => f.colaborador_id === c.id) || [];
          const lastFeriasEnd =
            employeeFerias.length > 0
              ? new Date(Math.max(...employeeFerias.map((f) => new Date(f.data_fim).getTime())))
              : admissionDate;
          const diffMs = now.getTime() - lastFeriasEnd.getTime();
          const diffDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
          const accruedDays = Math.floor(diffDays / 30) * 2.5;
          passivoTotal += (salario / 30) * accruedDays * 1.3333; // vacations + 1/3
        });
        passivoTotal *= 1.358; // + average charges (INSS Patronal + FGTS + RAT + S)
      }

      return {
        colaboradoresAtivos: colaboradoresAtivos || 0,
        folhaMensal,
        folhaVariacao,
        feriasPendentes: feriasPendentes || 0,
        bancoHoras: Math.round(bancoHoras / 60),
        turnover: Number(turnoverVal),
        absenteismo: Number(absenteismoVal),
        headcount: colaboradoresAtivos || 0,
        admissoesMes: admissoesMes || 0,
        demissoesMes: demissoesMes || 0,
        departamentos,
        passivoTotal,
      };
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

function usePendencias(enabled: boolean) {
  return useQuery<Pendencia[]>({
    queryKey: ['dashboard-pendencias'],
    enabled,
    queryFn: async () => {
      const [
        { count: feriasPendentes },
        { count: afastamentosAtivos },
        { count: admissoesPendentes },
        { count: assinaturasPendentes },
        { count: pontoPendente },
      ] = await Promise.all([
        supabase
          .from('ferias')
          .select('*', { count: 'exact', head: true })
          .in('status', ['solicitada', 'em_analise', 'pendente_aprovacao']),
        supabase.from('afastamentos').select('*', { count: 'exact', head: true }).eq('status', 'ativo'),
        supabase
          .from('admissoes')
          .select('*', { count: 'exact', head: true })
          .filter('etapa', 'not.in', '("concluida","cancelada")'),
        supabase.from('documentos_assinatura').select('*', { count: 'exact', head: true }).eq('status', 'pendente'),
        supabase.from('solicitacoes_ajuste_ponto').select('*', { count: 'exact', head: true }).eq('status', 'pendente'),
      ]);
      const pendencias: Pendencia[] = [];
      if (feriasPendentes && feriasPendentes > 0)
        pendencias.push({
          tipo: 'ferias',
          descricao: `${feriasPendentes} férias pendentes`,
          quantidade: feriasPendentes,
          icone: 'ferias',
        });
      if (afastamentosAtivos && afastamentosAtivos > 0)
        pendencias.push({
          tipo: 'afastamentos',
          descricao: `${afastamentosAtivos} afastamentos ativos`,
          quantidade: afastamentosAtivos,
          icone: 'afastamentos',
        });
      if (admissoesPendentes && admissoesPendentes > 0)
        pendencias.push({
          tipo: 'admissoes',
          descricao: `${admissoesPendentes} admissões em curso`,
          quantidade: admissoesPendentes,
          icone: 'admissoes',
        });
      if (assinaturasPendentes && assinaturasPendentes > 0)
        pendencias.push({
          tipo: 'assinaturas',
          descricao: `${assinaturasPendentes} assinaturas pendentes`,
          quantidade: assinaturasPendentes,
          icone: 'assinaturas',
        });
      if (pontoPendente && pontoPendente > 0)
        pendencias.push({
          tipo: 'ponto',
          descricao: `${pontoPendente} ajustes de ponto`,
          quantidade: pontoPendente,
          icone: 'ponto',
        });

      return pendencias;
    },
    staleTime: 5 * 60 * 1000,
  });
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

const emptySparkline = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

/* ─── Onboarding Wizard ─── */
function OnboardingWizard() {
  const navigate = useNavigate();
  const steps = [
    {
      step: 1,
      title: 'Cadastrar Empresa',
      desc: 'Configure os dados da sua empresa',
      icon: Building2,
      path: '/empresas/novo',
      gradient: 'from-primary to-primary-glow',
    },
    {
      step: 2,
      title: 'Adicionar Colaboradores',
      desc: 'Cadastre seus primeiros colaboradores',
      icon: UserPlus,
      path: '/colaboradores/novo',
      gradient: 'from-primary/80 to-primary',
    },
    {
      step: 3,
      title: 'Processar Folha',
      desc: 'Execute o primeiro cálculo de folha',
      icon: DollarSign,
      path: '/folha',
      gradient: 'from-primary/60 to-primary/90',
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
      className="col-span-full"
    >
      <Card className="border border-dashed border-border/50 bg-gradient-to-br from-card to-accent/20 rounded-2xl overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-primary/5 to-transparent rounded-full -translate-y-1/2 translate-x-1/2" />
        <CardContent className="relative p-section md:p-8 lg:p-12">
          <div className="max-w-2xl mx-auto text-center mb-8">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', bounce: 0.5, delay: 0.4 }}
              className="inline-flex p-5 rounded-3xl bg-gradient-to-br from-primary/10 to-info/10 mb-6"
            >
              <Sparkles className="h-10 w-10 text-primary" />
            </motion.div>
            <h2 className="text-display font-display font-bold mb-2">Bem-vindo ao Sistema DP!</h2>
            <p className="text-body text-muted-foreground font-body max-w-md mx-auto">
              Siga os 3 passos abaixo para configurar seu departamento pessoal
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-3xl mx-auto">
            {steps.map((s, i) => (
              <motion.button
                key={s.step}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 + i * 0.15 }}
                whileHover={{ scale: 1.03, y: -4 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate(s.path)}
                className="relative flex flex-col items-center text-center p-6 rounded-2xl glass border border-border/30 hover:border-primary/40 hover:shadow-glow transition-all group"
              >
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span
                    className={cn(
                      'inline-flex items-center justify-center h-6 w-6 rounded-full text-overline font-bold bg-gradient-to-br text-primary-foreground shadow-lg',
                      s.gradient
                    )}
                  >
                    {s.step}
                  </span>
                </div>
                <div
                  className={cn(
                    'p-4 rounded-2xl bg-gradient-to-br mb-4 shadow-lg group-hover:scale-110 transition-transform',
                    s.gradient
                  )}
                >
                  <s.icon className="h-6 w-6 text-primary-foreground" />
                </div>
                <h3 className="text-h3 font-display font-semibold mb-1">{s.title}</h3>
                <p className="text-caption text-muted-foreground font-body">{s.desc}</p>
              </motion.button>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

/* ─── Main Dashboard ─── */
/**
 * Agregados para o fallback do `MetabaseEmbed` (P5-086).
 *
 * Enquanto o Metabase não está contratado, o embed exibe gráficos nativos em
 * vez de um painel vazio. Headcount e folha vêm dos mesmos hooks que já
 * alimentam o dashboard; eSocial vem da Edge Function `metricas`, que é o
 * único lugar que agrega `esocial_eventos` por status.
 */
function useDadosFallbackMetabase(
  empresaId: string | undefined,
  stats: DashboardStats | undefined,
  kpis: { custosMensal?: { mes: string; bruto: number; liquido: number }[] } | undefined
) {
  const esocial = useQuery<{ status: string; count: number }[]>({
    queryKey: ['metabase-fallback-esocial', empresaId],
    enabled: !!empresaId,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      // Etapa 101: gate por `import.meta.env.DEV`, não só por ausência do
      // valor — a variável pode chegar ao build de produção.
      const functionsBase = import.meta.env.DEV
        ? import.meta.env.VITE_SUPABASE_FUNCTIONS_BASE?.trim() ||
          `${import.meta.env.VITE_SUPABASE_URL ?? ''}/functions/v1`
        : `${import.meta.env.VITE_SUPABASE_URL ?? ''}/functions/v1`;
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const res = await fetch(`${functionsBase}/metricas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token ?? ''}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
        },
        body: JSON.stringify({ empresaId }),
      });
      if (!res.ok) throw new Error(`metricas: HTTP ${res.status}`);
      const body = await res.json();
      const e = body?.dados?.esocial ?? body?.esocial;
      return [
        { status: 'Enviados', count: e?.enviados ?? 0 },
        { status: 'Pendentes', count: e?.pendentes ?? 0 },
        { status: 'Rejeitados', count: e?.erros ?? 0 },
      ];
    },
  });

  return useMemo<DadosFallback | null>(() => {
    if (!stats) return null;
    return {
      headcountPorDepartamento: (stats.departamentos ?? []).map((d) => ({
        departamento: d.nome,
        value: d.count,
      })),
      // R$ mil, mesma unidade que o iframe do Metabase usaria.
      folha: (kpis?.custosMensal ?? []).map((m) => ({
        mes: m.mes,
        bruto: Number((m.bruto / 1000).toFixed(1)),
        liquido: Number((m.liquido / 1000).toFixed(1)),
      })),
      esocial: esocial.data ?? [],
      provisoes: [],
    };
  }, [stats, kpis, esocial.data]);
}

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const { empresaAtualId } = useRealtimeDashboard();
  const isAuthenticated = !!user;
  const {
    data: stats,
    isLoading: loadingStats,
    isError: erroStats,
    refetch: refetchStats,
  } = useDashboardStats(isAuthenticated);
  const { data: pendencias, isLoading: loadingPendencias } = usePendencias(isAuthenticated);
  // Mesma queryKey ['morning-briefing', empresaId] que o MorningBriefing ja usa:
  // o react-query deduplica, entao nao ha requisicao nova.
  const { data: briefing, isLoading: loadingBriefing } = useMorningBriefing(empresaAtualId || undefined);
  // `useExecutiveKPIs` já existe e já é usado pelo Dashboard Executivo — mesma
  // query key `['executive-kpis', empresaId, '6']`, então abrir as duas telas
  // na mesma sessão não duplica a requisição. `evolucao` (mes/admissões/
  // demissões/saldo dos últimos 6 meses) e `departamentos` nunca tinham
  // consumidor na tela principal do Dashboard — PR #546 (muri) trazia os dois
  // cards que os exibem, e os dois ficaram portados sem nunca serem ligados.
  const { data: kpis, isLoading: loadingKpis } = useExecutiveKPIs(empresaAtualId || undefined, '6');
  const dadosFallback = useDadosFallbackMetabase(empresaAtualId || undefined, stats, kpis);

  // Toda a entrada do dashboard (escopo + cascata) fica ACIMA dos ramos de
  // retorno: com o erro de leitura o componente retorna cedo, e um hook depois
  // do `if` quebra a ordem das chamadas quando a query passa de sucesso a erro
  // (React: "Rendered fewer hooks than expected"). Aqui ela é estável nos dois.
  useEntradaCascataDashboard();

  const hoje = new Date();
  const greeting = hoje.getHours() < 12 ? 'Bom dia' : hoje.getHours() < 18 ? 'Boa tarde' : 'Boa noite';
  const isEmptySystem = !loadingStats && !erroStats && stats?.colaboradoresAtivos === 0 && stats?.folhaMensal === 0;

  // Etapa 073: antes, uma consulta que falhava resolvia com sucesso e os KPIs
  // mostravam "0 colaboradores" e "R$ 0,00" como se fossem números reais.
  // Falha agora é falha — e nenhum KPI é exibido.
  if (erroStats) {
    return (
      <div className="space-y-6 max-w-[1400px] mx-auto pb-10">
        <DashboardHeader greeting={greeting} isLoading={false} onRefresh={() => refetchStats()} />
        <EstadoErroConsulta
          data-testid="dashboard-erro"
          titulo="Não foi possível carregar os indicadores do dashboard"
          descricao="Headcount, folha, férias e absenteísmo não chegaram — os números desta tela não podem ser lidos como situação real. Nada foi alterado."
          onTentarNovamente={() => refetchStats()}
        />
      </div>
    );
  }

  return (
    <div {...propsEscopoEntradaDashboard} className="space-y-6 max-w-[1400px] mx-auto pb-10">
      <DashboardHeader greeting={greeting} isLoading={loadingStats} onRefresh={() => refetchStats()} />

      {/* 2. KPIs Primários — métricas críticas no topo */}
      <div {...propsGrupoEntradaDashboard('kpi')} className="grid shrink-0 gap-3 grid-cols-1 sm:grid-cols-5">
        {loadingStats ? (
          Array(4)
            .fill(0)
            .map((_, i) => <KPICardSkeleton key={i} index={i} />)
        ) : (
          <>
            <MetricCard
              title="Colaboradores Ativos"
              value={stats?.colaboradoresAtivos || 0}
              rawValue={stats?.colaboradoresAtivos || 0}
              icon={Users}
              gradient="from-primary to-primary-glow"
              sparkline={emptySparkline}
              index={0}
            />
            <MetricCard
              title="Folha Mensal"
              value={formatCurrency(stats?.folhaMensal || 0)}
              rawValue={stats?.folhaMensal || 0}
              icon={DollarSign}
              trend={
                stats?.folhaMensal && stats.folhaVariacao != null
                  ? { value: stats.folhaVariacao, label: 'vs mês anterior' }
                  : undefined
              }
              gradient="from-primary/80 to-primary"
              sparkline={emptySparkline}
              index={1}
              formatFn={formatCurrency}
            />
            <MetricCard
              title="Férias Pendentes"
              value={stats?.feriasPendentes || 0}
              rawValue={stats?.feriasPendentes || 0}
              icon={Calendar}
              description="Próximos 30 dias"
              gradient="from-primary/60 to-primary/90"
              sparkline={emptySparkline}
              index={2}
            />
            <MetricCard
              title="Banco de Horas"
              value={`${stats?.bancoHoras && stats.bancoHoras > 0 ? '+' : ''}${stats?.bancoHoras || 0}h`}
              icon={Clock}
              description="Saldo total"
              gradient="from-primary-glow to-primary"
              sparkline={emptySparkline}
              index={3}
            />
          </>
        )}
      </div>

      {/* 3. Painel de Comando + Saúde Organizacional */}
      {!isEmptySystem && (
        <div className="grid gap-4 grid-cols-1 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <MorningBriefing empresaId={empresaAtualId || undefined} />
          </div>
          <div className="lg:col-span-2">
            <WorkforceHealthScore
              turnover={stats?.turnover || 0}
              absenteismo={stats?.absenteismo || 0}
              cadastrosCompletos={stats?.colaboradoresAtivos || 0}
              totalColaboradores={stats?.colaboradoresAtivos || 0}
              feriasPendentes={stats?.feriasPendentes || 0}
              passivoTotal={stats?.passivoTotal || 0}
            />
          </div>
        </div>
      )}

      {/* 3b. Saúde + Resumo Operacional e Alertas + Próximas Atividades —
             resgatados da branch `muri` (PR #546), fundidos por área.
             `SaudeResumoCard` e `AlertasProximasCard` foram escritos naquela
             branch mas nunca entraram na main; os 4 widgets que eles envolvem
             (`WorkforceHealthScore`, `ResumoOperacionalCard`, `AlertasRHWidget`
             e `ProximasAtividadesCard`) já estavam aqui, só soltos. A fusão
             reproduz as 3 colunas da referência de layout sem descartar
             nenhum dos 4 — nenhum dado novo, mesmas props de antes. */}
      {!isEmptySystem && (
        <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
          <SaudeResumoCard
            turnover={stats?.turnover || 0}
            absenteismo={stats?.absenteismo || 0}
            cadastrosCompletos={stats?.colaboradoresAtivos || 0}
            totalColaboradores={stats?.colaboradoresAtivos || 0}
            feriasPendentes={stats?.feriasPendentes || 0}
            passivoTotal={stats?.passivoTotal || 0}
            briefing={briefing}
            pendencias={pendencias}
            isLoading={loadingBriefing || loadingPendencias}
          />
          <AlertasProximasCard briefing={briefing} />
        </div>
      )}

      {/* 3c. Visão Geral da Empresa (evolução de headcount) + Departamentos —
             os 2 cards de `Cards de composição do Dashboard`
             (docs/auditoria/PLANO_RESGATE_POR_AREA_2026-11-16.json) que
             continuavam ausentes: os outros 6 arquivos do grupo (incluindo
             `analytics/widgets.tsx` e `index.ts`) já tinham sido trazidos, e
             `useExecutiveKPIs` já extraía `evolucao`/`departamentos` para o
             Dashboard Executivo — só faltava ligar estes 2 à tela principal. */}
      {!isEmptySystem && (
        <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
          <HeadcountOverviewCard
            evolucao={kpis?.evolucao}
            totalAtivos={kpis?.totalAtivos ?? 0}
            isLoading={loadingKpis}
            isEmpty={!loadingKpis && (kpis?.totalAtivos ?? 0) === 0}
          />
          <DepartmentsCard
            // `useExecutiveKPIs` chama o campo `value` (reaproveitado do
            // Dashboard Executivo, onde ele também é o eixo de um gráfico);
            // `DepartmentsCard` espera `count` — mesmo número, nome local.
            departamentos={kpis?.departamentos?.map((d) => ({ nome: d.nome, count: d.value }))}
            isLoading={loadingKpis}
          />
        </div>
      )}

      {/* 4. Onboarding (sistema vazio) */}
      {isEmptySystem && <OnboardingWizard />}

      {/* 5. Ações Rápidas — 6 cols compact */}
      <QuickActionsGrid />

      {/* 5b. Status do Sistema — resgatado da branch `muri`. Leitura de saúde
             (latência, taxa de sucesso, falhas recentes) vinda do mesmo
             `useSystemHealth` que o Header usa, mais as rotinas de manutenção
             que já existiam em Configurações → Saúde do Sistema. Nenhuma
             capacidade nova: é um segundo caminho para as mesmas chamadas. */}
      <SystemStatusCard />

      {/* 6. Analytics — Seções temáticas */}
      {/* 6b. Painéis analíticos (P5-086, resgatado da branch `muri`). Com o
             Metabase contratado, renderiza o iframe assinado; sem contratação,
             o componente cai no fallback nativo alimentado pelos agregados
             reais acima — nenhum dado fictício. */}
      {!isEmptySystem && empresaAtualId && (
        <div className="grid gap-4 grid-cols-1 xl:grid-cols-2">
          <MetabaseEmbed
            empresaId={empresaAtualId}
            dados={dadosFallback}
            dashboardId={1}
            title="Headcount e Folha"
            height="420px"
          />
          <MetabaseEmbed
            empresaId={empresaAtualId}
            dados={dadosFallback}
            dashboardId={2}
            title="Custo de Folha (6 meses)"
            height="420px"
          />
        </div>
      )}

      <AnalyticsSection
        stats={stats}
        pendencias={pendencias}
        isLoadingStats={loadingStats}
        isLoadingPendencias={loadingPendencias}
        isEmptySystem={isEmptySystem}
        empresaId={empresaAtualId || undefined}
      />

      {/* 7. Observabilidade pós-cutover — admin only */}
      {isAdmin && <HealthTrendCard />}
    </div>
  );
}
