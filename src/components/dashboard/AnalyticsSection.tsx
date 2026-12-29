import { CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  TrendingUp,
  Activity,
  PieChart,
  AlertCircle,
  UserPlus,
  UserMinus,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  ShieldCheck,
  Check,
  XCircle,
  Bell,
  ExternalLink,
  Layers,
  Database,
  Target,
  Zap,
  Scale,
  Brain,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatedNumber } from './AnimatedNumber';
import { BarChartWidget } from './BarChartWidget';
import { DonutChart } from './DonutChart';
import { CardSkeleton } from '@/components/ui/module-skeleton';
import { useState, useMemo, useEffect } from 'react';
import { usePendencias } from '@/hooks/usePendencias';
import { usePontoMelhorado, type SolicitacaoAjuste } from '@/hooks/usePontoMelhorado';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { Portaria671Solicitacao } from '@/services/exportService';
import { useRealTimeSubscription } from '@/hooks/useRealTimeSubscription';
/**
 * Sub-widgets extraídos para `./analytics/widgets` — reduz o tamanho deste
 * arquivo e permite reuso/teste isolado. Re-exportados aqui para preservar
 * qualquer import antigo que aponte para `AnalyticsSection`.
 */
/* eslint-disable react-refresh/only-export-components */
export {
  MotionCard,
  donutColors,
  IndicatorRow,
  QuickStat,
  PendenciaItem,
  AlertasRHWidget,
  CadastroIncompletoWidget,
  ESocialMonitorWidget,
} from './analytics/widgets';
/* eslint-enable react-refresh/only-export-components */
import { PendenciasDetailDialog, type PendenciaListItem } from './analytics/PendenciasDetailDialog';
import { NotificationsDialog, type Notificacao } from './analytics/NotificationsDialog';
import { useNotificacoes } from '@/hooks/useNotificacoes';
import {
  MotionCard,
  donutColors,
  IndicatorRow,
  QuickStat,
  PendenciaItem,
  AlertasRHWidget,
  CadastroIncompletoWidget,
  ESocialMonitorWidget,
  type PendenciaSummary,
} from './analytics/widgets';
import { AlertasPreditivosWidget } from './analytics/AlertasPreditivosWidget';
import { BARRA_PROGRESSO_DURACAO_S } from '@/components/ui/progressMotion';
import { validateTablePayload } from '@/schemas/validate';
import { formatDate } from '@/utils/format';
export type { PendenciaSummary } from './analytics/widgets';

/* ─── Exports ─── */

interface AnalyticsSectionProps {
  stats:
    | {
        headcount: number;
        admissoesMes: number;
        demissoesMes: number;
        turnover: number;
        absenteismo: number;
        departamentos: { nome: string; count: number }[];
        passivoTotal?: number;
      }
    | undefined;
  pendencias: PendenciaSummary[] | undefined;
  isLoadingStats: boolean;
  isLoadingPendencias: boolean;
  isEmptySystem: boolean;
  empresaId?: string;
}

export function AnalyticsSection({
  stats,
  pendencias,
  isLoadingStats,
  isLoadingPendencias,
  isEmptySystem,
  empresaId,
}: AnalyticsSectionProps) {
  const navigate = useNavigate();
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const itemsPerPage = 5;

  const { data: dbPendencias, isLoading: isLoadingDB, updateStatus } = usePendencias(empresaId);
  const {
    solicitacoes: pontoSolicitacoes,
    isLoading: isLoadingPonto,
    responderSolicitacao,
  } = usePontoMelhorado(empresaId);

  // Real-time Subscriptions for Auto-refresh
  useRealTimeSubscription('solicitacoes_ajuste_ponto', ['solicitacoes-ajuste-ponto', empresaId], empresaId);
  useRealTimeSubscription('notificacoes', ['notificacoes', empresaId], empresaId);
  useRealTimeSubscription('pendencias', ['pendencias', empresaId], empresaId);

  // Notifications State & Logic
  // Etapa 104 do QA: a lista vem do hook (mesma chave do sino e da tela de
  // Notificacoes) em vez de uma terceira consulta com estado local. Era essa
  // copia que deixava o contador do sino dessincronizado e o update sem
  // empresa_id, permitindo marcar como lida a notificacao de outra empresa.
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const { notificacoes: notificacoesHook, marcarComoLida, marcarTodasComoLidas } = useNotificacoes();
  const notifications: Notificacao[] = notificacoesHook;

  // Toast imediato para notificacao nova (o dado em si vem do hook, que tem
  // real-time pela chave ['notificacoes', empresaId]).
  useEffect(() => {
    if (!empresaId) return;
    const channel = supabase
      .channel(`notif-toast-${empresaId}-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notificacoes', filter: `empresa_id=eq.${empresaId}` },
        (payload: { new: Notificacao }) => {
          toast.info(payload.new.titulo, {
            description: payload.new.mensagem,
            icon: <Bell className="h-4 w-4 text-primary" />,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [empresaId]);

  const markNotifRead = (id: string) => {
    marcarComoLida(id);
  };

  const markAllRead = () => {
    marcarTodasComoLidas();
  };

  // Real-time notifications for Ponto Logic
  useEffect(() => {
    if (!empresaId) return;
    const channel = supabase
      .channel(`ponto-changes-${empresaId}-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'solicitacoes_ajuste_ponto', filter: `empresa_id=eq.${empresaId}` },
        (payload: { new: SolicitacaoAjuste }) => {
          const status = payload.new.status;
          if (status === 'aprovado' || status === 'recusado') {
            toast.info(`Solicitação de Ponto ${status === 'aprovado' ? 'aprovada' : 'recusada'}.`, {
              description: `Ajuste para ${formatDate(payload.new.data_ponto)} processado.`,
              icon:
                status === 'aprovado' ? (
                  <CheckCircle2 className="h-4 w-4 text-success" />
                ) : (
                  <XCircle className="h-4 w-4 text-destructive" />
                ),
            });
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [empresaId]);

  const filteredPendencias = useMemo(() => {
    const list: PendenciaListItem[] = [];

    // Add DB Pendencias
    if (dbPendencias) {
      dbPendencias.forEach((p) => list.push({ ...p, source: 'db' }));
    }

    // Add Ponto Solicitation as Pendencias
    if (pontoSolicitacoes) {
      pontoSolicitacoes
        .filter((s) => s.status === 'enviado')
        .forEach((s) => {
          list.push({
            id: s.id,
            tipo: 'ponto',
            titulo: `Ajuste de Ponto: ${s.colaborador?.nome_completo || 'Colaborador'}`,
            descricao: `Sugerido: ${s.hora_sugerida} - Motivo: ${s.motivo}`,
            prioridade: 'media',
            status: 'pendente',
            criado_at: s.created_at ?? '',
            source: 'ponto',
            raw: s as unknown as Portaria671Solicitacao,
          });
        });
    }

    return list.filter((p) => {
      const matchesSearch =
        p.titulo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.descricao.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType = filterType === 'all' || p.tipo === filterType;
      return matchesSearch && matchesType;
    });
  }, [dbPendencias, pontoSolicitacoes, searchQuery, filterType]);

  const paginatedPendencias = useMemo(() => {
    const startIndex = (page - 1) * itemsPerPage;
    return filteredPendencias.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredPendencias, page]);

  const totalPages = Math.ceil(filteredPendencias.length / itemsPerPage);

  const handleOpenDetail = (type?: string) => {
    if (type) setFilterType(type);
    setPage(1);
    setSelectedIds([]);
    setIsDetailOpen(true);
  };

  const handleBatchAction = async (status: 'aprovado' | 'recusado' | 'em_analise' | 'concluido') => {
    if (selectedIds.length === 0) return;

    const promise = Promise.all(
      selectedIds.map(async (id) => {
        const item = filteredPendencias.find((p) => p.id === id);
        if (!item) return;

        if (item.source === 'ponto') {
          const pStatus = status === 'aprovado' || status === 'recusado' ? status : 'recusado';
          await responderSolicitacao.mutateAsync({ id: item.id, status: pStatus });
        } else {
          const dStatus = status === 'em_analise' || status === 'concluido' ? status : 'concluido';
          await updateStatus.mutateAsync({ id: item.id, status: dStatus });
        }
      })
    );

    toast.promise(promise, {
      loading: 'Processando ações em lote...',
      success: 'Ações executadas com sucesso!',
      error: 'Erro ao processar algumas ações.',
    });

    await promise;
    setSelectedIds([]);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === paginatedPendencias.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedPendencias.map((p) => p.id));
    }
  };

  return (
    <>
      {/* Quick Access Top Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-2">
        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
          className="border border-border bg-gradient-to-br from-card/50 to-accent/5 relative rounded-2xl p-4 flex items-center gap-4 group cursor-pointer focus-within:ring-2 focus-within:ring-ring hover:border-primary/30 transition-all"
        >
          <div className="p-3 rounded-xl bg-primary/10 text-primary group-hover:scale-110 transition-transform">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <Link
              to="/workflows"
              className="text-sm font-bold font-display outline-hidden after:absolute after:inset-0"
            >
              Workflows
            </Link>{' '}
            <p className="text-caption text-muted-foreground">Otimização de processos</p>
          </div>
        </MotionCard>
        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.48 }}
          className="border border-border bg-gradient-to-br from-card/50 to-accent/5 relative rounded-2xl p-4 flex items-center gap-4 group cursor-pointer focus-within:ring-2 focus-within:ring-ring hover:border-info/30 transition-all"
        >
          <div className="p-3 rounded-xl bg-info/10 text-info group-hover:scale-110 transition-transform">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <Link
              to="/relatorios"
              className="text-sm font-bold font-display outline-hidden after:absolute after:inset-0"
            >
              BI e Metas
            </Link>{' '}
            <p className="text-caption text-muted-foreground">Indicadores estratégicos</p>
          </div>
        </MotionCard>
        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.51 }}
          className="border border-border bg-gradient-to-br from-card/50 to-accent/5 relative rounded-2xl p-4 flex items-center gap-4 group cursor-pointer focus-within:ring-2 focus-within:ring-ring hover:border-success/30 transition-all"
        >
          <div className="p-3 rounded-xl bg-success/10 text-success group-hover:scale-110 transition-transform">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <Link
              to="/auditoria"
              className="text-sm font-bold font-display outline-hidden after:absolute after:inset-0"
            >
              Auditoria
            </Link>{' '}
            <p className="text-caption text-muted-foreground">Conformidade de dados</p>
          </div>
        </MotionCard>
        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.54 }}
          className="border border-border bg-gradient-to-br from-card/50 to-accent/5 relative rounded-2xl p-4 flex items-center gap-4 group cursor-pointer focus-within:ring-2 focus-within:ring-ring hover:border-warning/30 transition-all"
        >
          <div className="p-3 rounded-xl bg-warning/10 text-warning group-hover:scale-110 transition-transform">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <Link
              to="/assistente-ia"
              className="text-sm font-bold font-display outline-hidden after:absolute after:inset-0"
            >
              IA Insights
            </Link>{' '}
            <p className="text-caption text-muted-foreground">Análise preditiva</p>
          </div>
        </MotionCard>
      </div>

      {/* Row 1: 3-col analytics */}
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-3">
        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="border border-border shadow-elevated rounded-2xl overflow-hidden group hover:border-primary/20 transition-all"
        >
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-heading flex items-center gap-2.5 font-display">
              <div className="p-1.5 rounded-lg bg-gradient-to-br from-primary to-primary-glow">
                <TrendingUp className="h-4 w-4 text-primary-foreground" />
              </div>
              Evolução Headcount
            </CardTitle>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Ver relatórios"
              onClick={() => navigate('/relatorios')}
              className="h-8 w-8 rounded-lg opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100 transition-opacity"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {isEmptySystem ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="p-3 rounded-2xl bg-muted/50 mb-3">
                  <TrendingUp className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-caption text-muted-foreground font-body">Cadastre colaboradores para visualizar</p>
              </div>
            ) : (
              <BarChartWidget
                data={[
                  {
                    label: 'Headcount',
                    value: stats?.headcount || 0,
                    color: 'bg-gradient-to-t from-primary to-primary-glow',
                  },
                  {
                    label: 'Novos',
                    value: stats?.admissoesMes || 0,
                    color: 'bg-gradient-to-t from-success to-success/70',
                  },
                ]}
                height={140}
              />
            )}
          </CardContent>
        </MotionCard>

        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55 }}
          className="border border-border shadow-elevated rounded-2xl overflow-hidden group hover:border-warning/20 transition-all"
        >
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2.5 text-h3 font-display">
              <div className="p-1.5 rounded-lg bg-gradient-to-br from-warning to-warning/70">
                <Bell className="h-4 w-4 text-white" />
              </div>
              Notificações
            </CardTitle>
            <div className="flex items-center gap-1">
              {notifications.some((n) => !n.lida) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={markAllRead}
                  className="h-7 text-[10px]  px-2 text-primary hover:bg-primary/5"
                >
                  Lidas
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label="Ver notificações"
                onClick={() => setIsNotifOpen(true)}
                className="h-8 w-8 rounded-lg"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
              {notifications.length > 0 ? (
                notifications.slice(0, 5).map((n, i) => (
                  <div
                    key={n.id}
                    className={cn(
                      'p-2 rounded-xl border transition-all flex gap-3',
                      n.lida ? 'bg-muted/10 border-border opacity-60' : 'bg-primary/5 border-primary/20'
                    )}
                  >
                    <div
                      className={cn(
                        'p-1.5 rounded-lg shrink-0',
                        n.tipo === 'ponto_aprovado' ? 'bg-success/10 text-success' : 'bg-info/10 text-info'
                      )}
                    >
                      <Bell className="h-3 w-3" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-caption truncate">{n.titulo}</p>
                      <p className="text-caption text-muted-foreground line-clamp-1">{n.mensagem}</p>
                    </div>
                    {!n.lida && (
                      <button
                        type="button"
                        aria-label={`Marcar como lida: ${n.titulo}`}
                        onClick={() => markNotifRead(n.id)}
                        className="p-1 hover:bg-muted rounded-full"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <p className="text-caption text-muted-foreground font-body">Sem notificações</p>
                </div>
              )}
            </div>
          </CardContent>
        </MotionCard>

        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="border border-border shadow-elevated rounded-2xl overflow-hidden group hover:border-info/20 transition-all"
        >
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-heading flex items-center gap-2.5 font-display">
              <div className="p-1.5 rounded-lg bg-gradient-to-br from-info to-info/70">
                <ShieldCheck className="h-4 w-4 text-white" />
              </div>
              Monitor eSocial
            </CardTitle>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Ver eSocial"
              onClick={() => navigate('/esocial')}
              className="h-8 w-8 rounded-lg opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100 transition-opacity"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <ESocialMonitorWidget />
          </CardContent>
        </MotionCard>
      </div>

      {/* Row 1b: os dois widgets que existiam e NUNCA eram renderizados.
          `AlertasRHWidget` e `CadastroIncompletoWidget` estavam definidos em
          `analytics/widgets.tsx` e apenas RE-EXPORTADOS acima — nenhum arquivo
          do `src` os colocava em tela, então `vw_alertas_rh` e
          `vw_cadastro_incompleto` eram consultadas por componentes que nunca
          montavam. Medido em 18/11/2026 no banco de produção: 47 alertas (todos
          "Férias iniciada SEM pagamento — Art. 145 CLT", de 13/11 a 18/11) e 15
          cadastros incompletos, invisíveis ao RH. As duas views têm
          `security_invoker=true`, então cada usuário vê só a própria empresa. */}
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.56 }}
          className="border border-border shadow-elevated rounded-2xl overflow-hidden group hover:border-destructive/20 transition-all"
        >
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-heading flex items-center gap-2.5 font-display">
              <div className="p-1.5 rounded-lg bg-gradient-to-br from-destructive to-destructive/70">
                <AlertCircle className="h-4 w-4 text-white" />
              </div>
              Alertas de RH
            </CardTitle>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Ver relatórios"
              onClick={() => navigate('/relatorios')}
              className="h-8 w-8 rounded-lg opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100 transition-opacity"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <AlertasRHWidget />
          </CardContent>
        </MotionCard>

        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.58 }}
          className="border border-border shadow-elevated rounded-2xl overflow-hidden group hover:border-warning/20 transition-all"
        >
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-heading flex items-center gap-2.5 font-display">
              <div className="p-1.5 rounded-lg bg-gradient-to-br from-warning to-warning/70">
                <Database className="h-4 w-4 text-white" />
              </div>
              Cadastros incompletos
            </CardTitle>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Ver colaboradores"
              onClick={() => navigate('/colaboradores')}
              className="h-8 w-8 rounded-lg opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100 transition-opacity"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <CadastroIncompletoWidget />
          </CardContent>
        </MotionCard>
      </div>

      {/* Row 1c: a edge `alertas-preditivos` (434 linhas, publicada em producao)
          nao tinha nenhuma porta de entrada na UI — nenhum arquivo do `src` a
          invocava, entao o RH nunca via os sinais de risco de saida e de
          absenteismo que ela calcula. Fica fora das rows automaticas de cima
          porque a edge GRAVA em `notificacoes` (index.ts:408): quem dispara e
          o usuario, no botao, nao o carregamento da tela. */}
      <div className="grid gap-4 grid-cols-1">
        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="border border-border shadow-elevated rounded-2xl overflow-hidden group hover:border-primary/20 transition-all"
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-heading flex items-center gap-2.5 font-display">
              <div className="p-1.5 rounded-lg bg-gradient-to-br from-primary to-primary/70">
                <Brain className="h-4 w-4 text-white" />
              </div>
              Riscos previstos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <AlertasPreditivosWidget />
          </CardContent>
        </MotionCard>
      </div>

      {/* Row 2: 4-col details */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {/* Passivo Trabalhista Widget */}
        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.62 }}
          className="relative border border-border shadow-elevated rounded-2xl overflow-hidden group hover:border-destructive/20 transition-all cursor-pointer focus-within:ring-2 focus-within:ring-ring"
        >
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-heading flex items-center gap-2.5 font-display">
              <div className="p-1.5 rounded-lg bg-gradient-to-br from-destructive to-destructive/70">
                <Scale className="h-4 w-4 text-white" />
              </div>
              <Link to="/passivo-trabalhista" className="outline-hidden after:absolute after:inset-0">
                Passivo (Risco)
              </Link>
            </CardTitle>
            {/*
              Icone, nao botao: o card inteiro ja navega para /passivo-trabalhista
              e um Button sem handler aqui so promete um clique que nao existe.
            */}
            <ChevronRight
              aria-hidden
              className="h-4 w-4 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
            />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-data font-bold text-destructive">
                  <AnimatedNumber
                    value={stats?.passivoTotal || 0}
                    format={(v) =>
                      new Intl.NumberFormat('pt-BR', {
                        style: 'currency',
                        currency: 'BRL',
                        maximumFractionDigits: 0,
                      }).format(v)
                    }
                  />
                </p>
                <p className="text-overline text-muted-foreground st ">Projeção Acumulada</p>
              </div>
            </div>
          </CardContent>
        </MotionCard>

        {/* Movimentação */}
        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.65 }}
          className="border border-border shadow-elevated rounded-2xl overflow-hidden"
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-heading flex items-center gap-2.5 font-display">
              <div className="p-1.5 rounded-lg bg-gradient-to-br from-primary-glow to-primary">
                <Activity className="h-4 w-4 text-primary-foreground" />
              </div>
              Movimentação
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoadingStats ? (
              <div className="space-y-3">
                {Array(3)
                  .fill(0)
                  .map((_, i) => (
                    <CardSkeleton key={i} className="h-16" />
                  ))}
              </div>
            ) : (
              <>
                <QuickStat
                  label="Admissões"
                  value={stats?.admissoesMes || 0}
                  icon={UserPlus}
                  gradient="from-primary to-primary-glow"
                  index={0}
                />
                <QuickStat
                  label="Desligamentos"
                  value={stats?.demissoesMes || 0}
                  icon={UserMinus}
                  gradient="from-destructive to-destructive/70"
                  index={1}
                />
                <QuickStat
                  label="Headcount"
                  value={stats?.headcount || 0}
                  icon={Briefcase}
                  gradient="from-primary/80 to-primary"
                  index={2}
                />
              </>
            )}
          </CardContent>
        </MotionCard>

        {/* Departamentos */}
        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="border border-border shadow-elevated rounded-2xl overflow-hidden"
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-heading flex items-center gap-2.5 font-display">
              <div className="p-1.5 rounded-lg bg-gradient-to-br from-primary to-primary-glow">
                <PieChart className="h-4 w-4 text-primary-foreground" />
              </div>
              Departamentos
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingStats ? (
              <CardSkeleton className="h-48 border-0 p-0" />
            ) : stats?.departamentos && stats.departamentos.length > 0 ? (
              <DonutChart
                segments={stats.departamentos.map((d, i) => ({
                  label: d.nome,
                  value: d.count,
                  color: donutColors[i % donutColors.length],
                }))}
                size={130}
                strokeWidth={14}
                className="flex flex-col items-center"
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="p-4 rounded-2xl bg-muted/50 mb-3">
                  <PieChart className="h-8 w-8 text-muted-foreground" />
                </div>
                <p className="text-caption text-muted-foreground font-body">Nenhum departamento cadastrado</p>
              </div>
            )}
          </CardContent>
        </MotionCard>

        {/* Indicadores */}
        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.75 }}
          className="border border-border shadow-elevated rounded-2xl overflow-hidden"
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-heading flex items-center gap-2.5 font-display">
              <div className="p-1.5 rounded-lg bg-gradient-to-br from-primary/80 to-primary">
                <TrendingUp className="h-4 w-4 text-primary-foreground" />
              </div>
              Indicadores
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingStats ? (
              <div className="space-y-6">
                {Array(3)
                  .fill(0)
                  .map((_, i) => (
                    <CardSkeleton key={i} className="h-14 border-0 p-0" />
                  ))}
              </div>
            ) : (
              <div className="space-y-5">
                <IndicatorRow label="Turnover" value={stats?.turnover || 0} maxValue={20} />
                <IndicatorRow label="Absenteísmo" value={stats?.absenteismo || 0} maxValue={10} />
                <IndicatorRow
                  label="Headcount"
                  value={stats?.headcount || 0}
                  maxValue={Math.max((stats?.headcount || 0) * 1.2, 10)}
                  suffix=""
                />
              </div>
            )}
          </CardContent>
        </MotionCard>

        {/* Pendências */}
        <MotionCard
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="border border-border shadow-elevated rounded-2xl overflow-hidden"
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-heading flex items-center gap-2.5 font-display">
              <div className="p-1.5 rounded-lg bg-gradient-to-br from-primary/60 to-primary/90">
                <AlertCircle className="h-4 w-4 text-primary-foreground" />
              </div>
              Pendências
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingPendencias ? (
              <div className="space-y-3">
                {Array(2)
                  .fill(0)
                  .map((_, i) => (
                    <CardSkeleton key={i} className="h-14 border-0 p-0" />
                  ))}
              </div>
            ) : pendencias && pendencias.length > 0 ? (
              <div className="space-y-2">
                {pendencias.map((p, i) => (
                  <PendenciaItem key={i} pendencia={p} index={i} onClick={() => handleOpenDetail(p.tipo)} />
                ))}
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center justify-center py-8 text-center"
              >
                <div className="p-4 rounded-2xl bg-gradient-to-br from-success/20 to-finance/10 mb-3">
                  <CheckCircle2 className="h-8 w-8 text-success" />
                </div>
                <p className="font-display font-semibold">Tudo em dia!</p>
                <p className="text-caption text-muted-foreground font-body mt-1">Nenhuma pendência encontrada</p>
              </motion.div>
            )}
          </CardContent>
        </MotionCard>
      </div>

      {/* Modal de Detalhes de Pendências */}
      <PendenciasDetailDialog
        open={isDetailOpen}
        onOpenChange={setIsDetailOpen}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        filterType={filterType}
        onFilterTypeChange={setFilterType}
        items={paginatedPendencias}
        filteredCount={filteredPendencias.length}
        isLoading={isLoadingDB || isLoadingPonto}
        page={page}
        totalPages={totalPages}
        itemsPerPage={itemsPerPage}
        onPageChange={setPage}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onToggleSelectAll={toggleSelectAll}
        onBatchAction={handleBatchAction}
        onPontoRespond={(v) => responderSolicitacao.mutate(v)}
        onPendenciaStatus={(v) => updateStatus.mutate(v)}
      />

      {/* Central de Notificações Modal */}
      <NotificationsDialog
        open={isNotifOpen}
        onOpenChange={setIsNotifOpen}
        notifications={notifications}
        onMarkRead={markNotifRead}
        onMarkAllRead={markAllRead}
      />
    </>
  );
}
