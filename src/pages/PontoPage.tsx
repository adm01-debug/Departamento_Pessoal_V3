import { PageTitle } from '@/components/PageTitle';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { ImportarAFDTDialog } from '@/components/ponto/ImportarAFDTDialog';
import { GerarAEJDialog } from '@/components/ponto/GerarAEJDialog';
import { ComoTirarAFDDialog } from '@/components/ponto/ComoTirarAFDDialog';
import { AssinarEspelhoDialog } from '@/components/ponto/AssinarEspelhoDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ACAO_ESPELHO_671, ACAO_MAIS_ACOES } from '@/components/ponto/acoesCabecalhoPonto';
import { Card, CardContent } from '@/components/ui/card';
import {
  Clock,
  MapPin,
  RefreshCw,
  Loader2,
  AlertCircle,
  Settings,
  WifiOff,
  ShieldCheck,
  Zap,
  BrainCircuit,
  BarChart3,
  Map as MapIcon,
  ClipboardList,
  FileSignature,
  FileDigit,
  MoreHorizontal,
} from 'lucide-react';
import { pontoService, batidasPontoService } from '@/services';
import { useAuth } from '@/contexts';
import { useEmpresas, usePontoOffline } from '@/hooks';
import {
  periodoDoMesCorrente,
  useColaboradoresEquipePonto,
  usePodeGerirPonto,
  useRegistrosPontoEmpresa,
  useSolicitacoesAjustePontoPendentes,
} from '@/hooks/usePontoDashboard';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { GestaoRegistrosPonto } from '@/components/ponto/GestaoRegistrosPonto';
import { PontoStreakCard } from '@/components/ponto/PontoStreakCard';
import { PontoCharts } from '@/components/ponto/PontoCharts';
import { PontoClockRegister } from '@/components/ponto/PontoClockRegister';
import { PontoTodayCard } from '@/components/ponto/PontoTodayCard';
import { PontoHorasSemanaCard } from '@/components/ponto/PontoHorasSemanaCard';
import { PontoUltimasBatidasCard } from '@/components/ponto/PontoUltimasBatidasCard';
import { PontoWeekSummary } from '@/components/ponto/PontoWeekSummary';
import { PontoAdjustmentRequests } from '@/components/ponto/PontoAdjustmentRequests';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PedidosDaEquipe } from '@/components/equipe/PedidosDaEquipe';
import { useSoGestor } from '@/hooks/usePedidosDaEquipe';
import { AuditoriaPonto } from '@/components/ponto/AuditoriaPonto';
import { GestaoPontoAnalytics } from '@/components/ponto/GestaoPontoAnalytics';
import { PontoGeofencingPainel } from '@/components/ponto/PontoGeofencingPainel';
import { PontoIndicadoresKpi } from '@/components/ponto/PontoIndicadoresKpi';
import { PontoEquipeStatusCard } from '@/components/ponto/PontoEquipeStatusCard';
import { PontoBancoHorasCard, type BancoHorasResumo } from '@/components/ponto/PontoBancoHorasCard';
import { PontoPendenciasCard } from '@/components/ponto/PontoPendenciasCard';
import { PontoFechamentoCard } from '@/components/ponto/PontoFechamentoCard';
import { EspelhosPapelPanel } from '@/components/ponto/EspelhosPapelPanel';
import { EspelhosAssinadosPanel } from '@/components/ponto/EspelhosAssinadosPanel';
import { ArquivosFiscaisPanel } from '@/components/ponto/ArquivosFiscaisPanel';
import { formatDateLocalISO, todayLocalISO } from '@/utils/dateLocal';
import { resumirEquipeDoDia, temSaidaPendente } from '@/utils/pontoEquipe';
import { loggerService } from '@/services/loggerService';
import { Skeleton } from '@/components/ui/skeleton';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';

export default function PontoPage() {
  const [loading, setLoading] = useState<string | null>(null);
  const [time, setTime] = useState(new Date());
  const [geoStatus, setGeoStatus] = useState<'idle' | 'capturing' | 'success' | 'error' | 'out_of_range'>('idle');
  const [processando, setProcessando] = useState(false);
  const { user } = useAuth();
  const { addOffline, offlineBatidasCount } = usePontoOffline();
  const { empresaAtual } = useEmpresas();

  // configuracoes_ponto.exige_reconhecimento_facial — alimenta
  // PontoClockRegister (o switch da aba Configurações agora tem efeito).
  const [abaPrincipal, setAbaPrincipal] = useAbaNaUrl('meu-ponto', ['meu-ponto', 'gestao']);
  // Mesmo handler nos tr?s atalhos de card ("Ver detalhes", "Ver relatório",
  // "Ver todas"): os ids vêm de `ACOES_CARDS_PONTO` e as três ações levam à
  // aba de gestão, onde está a tabela completa.
  const irParaGestao = useCallback(() => setAbaPrincipal('gestao'), [setAbaPrincipal]);
  const [abaAtiva, setAbaAtiva] = useState('overview');
  // E092: cada pendencia leva a aba que de fato a trata.
  const irParaPendencia = useCallback(
    (destino: 'ajustes' | 'registros') => {
      setAbaAtiva(destino);
      setAbaPrincipal('gestao');
    },
    [setAbaPrincipal]
  );

  const qPontoCfg = useQuery({
    queryKey: ['configuracoes-ponto-clock', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('configuracoes_ponto')
        .select('exige_reconhecimento_facial')
        .eq('empresa_id', empresaAtual!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!empresaAtual?.id,
  });

  const qLocaisTrabalho = useQuery({
    queryKey: ['locais-trabalho-ponto', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('locais_trabalho')
        .select('*')
        .eq('empresa_id', empresaAtual?.id || '')
        .eq('ativo', true);
      if (error) throw error;
      return data;
    },
    enabled: !!empresaAtual?.id,
  });

  useEffect(() => {
    const i = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(i);
  }, []);
  const today = todayLocalISO();

  const qMeuColaborador = useQuery({
    queryKey: ['me-colaborador-ponto', user?.email],
    queryFn: async () => {
      if (!user?.email) return null;
      const { data } = await supabase
        .from('v_colaboradores_pii_projetada')
        .select('id, nome_completo')
        .eq('email', user.email)
        .maybeSingle();
      return data;
    },
    enabled: !!user?.email,
    // HK-11: o vínculo e-mail -> colaborador não muda durante a sessão. Sem isso
    // cada refetch de 30s das queries de ponto refazia esta busca.
    staleTime: Infinity,
  });

  // HK-11: fonte única do colaboradorId. As queries abaixo e o handler de
  // registro consomem este valor em vez de resolver o e-mail de novo.
  const colaboradorId = qMeuColaborador.data?.id ?? null;

  // D2: quem bate no relógio da unidade não registra pelo app. Erro na consulta
  // não bloqueia a tela — o banco recusa a batida de qualquer forma (gatilho).
  const qUsaRelogio = useQuery({
    queryKey: ['colaborador-usa-relogio', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('colaborador_usa_relogio');
      if (error) throw error;
      return data === true;
    },
    enabled: !!user?.id,
  });

  const qRegistroHoje = useQuery({
    queryKey: ['registro-ponto-hoje', colaboradorId, today],
    queryFn: async () => {
      if (!colaboradorId) return null;
      const { data, error } = await supabase
        .from('registros_ponto')
        .select('*')
        .eq('colaborador_id', colaboradorId)
        .eq('data', today)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!colaboradorId,
    refetchInterval: 30000,
  });

  const qBatidasHoje = useQuery({
    queryKey: ['batidas-hoje', empresaAtual?.id, today],
    queryFn: () => batidasPontoService.listarPorData(today, empresaAtual?.id ?? ''),
    enabled: !!empresaAtual?.id,
    refetchInterval: 30000,
  });

  const qRegistrosSemana = useQuery({
    queryKey: ['registros-semana', colaboradorId],
    queryFn: async () => {
      if (!colaboradorId) return [];
      const w = new Date();
      w.setDate(w.getDate() - 7);
      const { data, error } = await supabase
        .from('registros_ponto')
        .select('*')
        .eq('colaborador_id', colaboradorId)
        .gte('data', formatDateLocalISO(w))
        .order('data', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!colaboradorId,
  });

  // KPIs da aba Gestão calculados dos mesmos registros que alimentam GestaoPontoAnalytics.
  const qBancoResumo = useQuery({
    queryKey: ['banco-horas-resumo', colaboradorId],
    queryFn: async () => {
      if (!colaboradorId) return null;

      const { data: bancoData } = await supabase
        .from('banco_horas')
        .select('horas, tipo')
        .eq('colaborador_id', colaboradorId);

      if (!bancoData) return { saldo: '00:00', saldoMinutos: 0, tipo: 'credito' } as BancoHorasResumo;

      let totalMinutos = 0;
      bancoData.forEach((b) => {
        const [h, m] = (b.horas || '00:00').split(':').map(Number);
        const mins = h * 60 + (m || 0);
        totalMinutos += b.tipo === 'credito' ? mins : -mins;
      });

      const absMins = Math.abs(totalMinutos);
      const h = Math.floor(absMins / 60);
      const m = absMins % 60;
      return {
        saldo: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
        saldoMinutos: totalMinutos,
        tipo: totalMinutos >= 0 ? 'credito' : 'debito',
      } as BancoHorasResumo;
    },
    enabled: !!colaboradorId,
  });
  const bancoResumo = qBancoResumo.data;
  const registrosSemana = useMemo(() => qRegistrosSemana.data ?? [], [qRegistrosSemana.data]);

  const kpisGestao = useMemo(() => {
    const total = registrosSemana.length;
    if (!total) return null;
    const toMin = (v: string | null) => {
      if (!v) return 0;
      const [h, m] = String(v).split(':').map(Number);
      return (h || 0) * 60 + (m || 0);
    };
    const faltas = registrosSemana.filter((r) => !r.entrada_1 && !r.saida_1).length;
    const inconsistencias = registrosSemana.filter((r) => r.entrada_1 && !r.saida_1).length;
    const heMin = registrosSemana.reduce((acc, r) => acc + toMin(r.horas_extras), 0);
    const comViolacao = registrosSemana.filter((r) => {
      const jornadaExcedida = toMin(r.horas_trabalhadas) >= 10 * 60;
      const intervalo =
        r.saida_intervalo && r.retorno_intervalo ? toMin(r.retorno_intervalo) - toMin(r.saida_intervalo) : 0;
      return jornadaExcedida || (intervalo > 0 && intervalo < 60);
    }).length;
    return {
      assiduidade: ((total - faltas) / total) * 100,
      inconsistencias,
      horasExtras: `${Math.floor(heMin / 60)}h${String(heMin % 60).padStart(2, '0')}`,
      compliance: ((total - comViolacao) / total) * 100,
    };
  }, [registrosSemana]);

  // Etapa 075 do QA: as 8 consultas da tela usavam só `data` com default
  // []/false, e `error` era descartado — falha e ausência de dado ficavam
  // idênticas, numa tela de marcação de ponto. Aqui o estado é agrupado: o
  // usuário precisa saber que a tela não é confiável, não qual das oito caiu.
  const pontoCfg = qPontoCfg.data;
  const locaisTrabalho = qLocaisTrabalho.data;
  const meuColaborador = qMeuColaborador.data;
  const usaRelogio = qUsaRelogio.data ?? false;
  const registroHoje = qRegistroHoje.data;
  const refetchRegistro = qRegistroHoje.refetch;
  const batidasHoje = useMemo(() => qBatidasHoje.data ?? [], [qBatidasHoje.data]);
  const refetchBatidas = qBatidasHoje.refetch;

  const consultasPonto = [
    qPontoCfg,
    qLocaisTrabalho,
    qMeuColaborador,
    qUsaRelogio,
    qRegistroHoje,
    qBatidasHoje,
    qRegistrosSemana,
    qBancoResumo,
  ];
  const carregandoPonto = consultasPonto.some((q) => q.isLoading);
  const falhouPonto = consultasPonto.some((q) => q.isError);
  const recarregarPonto = () => {
    consultasPonto.forEach((q) => void q.refetch());
  };

  const podeGerirPonto = usePodeGerirPonto();
  const soGestor = useSoGestor();

  // Resumos do dashboard (Situação da Equipe, Pendências e Fechamento): fonte
  // única por empresa em `usePontoDashboard`, então os três cards mostram
  // números coerentes entre si e não abrem consulta própria.
  const periodoCompetencia = useMemo(() => periodoDoMesCorrente(), []);
  const { data: colaboradoresEquipe = [] } = useColaboradoresEquipePonto();
  const { data: registrosCompetencia = [] } = useRegistrosPontoEmpresa(periodoCompetencia);
  const { data: ajustesPendentes = 0 } = useSolicitacoesAjustePontoPendentes();

  const resumoEquipe = useMemo(
    () => resumirEquipeDoDia(batidasHoje, colaboradoresEquipe.length),
    [batidasHoje, colaboradoresEquipe.length]
  );

  const fechamento = useMemo(() => {
    const processados = new Set(registrosCompetencia.map((registro) => registro.colaborador_id)).size;
    const pendentes = registrosCompetencia.filter(temSaidaPendente).length;
    return { processados, pendentes };
  }, [registrosCompetencia]);

  const captureGeo = (): Promise<{ lat: number; lng: number; accuracy: number } | null> =>
    new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }
      setGeoStatus('capturing');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGeoStatus('success');
          resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
        },
        () => {
          setGeoStatus('error');
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3; // metres
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;
    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // in metres
  };

  const registrar = async (
    tipo: 'entrada' | 'saida_almoco' | 'retorno_almoco' | 'saida',
    options?: { foto_biometria_url?: string | null; foto_base64?: string | null }
  ): Promise<{ biometriaPendente?: boolean } | undefined> => {
    setLoading(tipo);
    try {
      const geo = await captureGeo();
      if (!user?.id) throw new Error('Usuário não autenticado');

      // Geofencing Check
      if (geo && locaisTrabalho && locaisTrabalho.length > 0) {
        const isWithinRange = locaisTrabalho.some((local) => {
          if (!local.latitude || !local.longitude) return false;
          const dist = calculateDistance(geo.lat, geo.lng, Number(local.latitude), Number(local.longitude));
          return dist <= 500; // 500 meters radius
        });

        if (!isWithinRange) {
          setGeoStatus('out_of_range');
          toast.warning('Você está fora do raio permitido para registro de ponto presencial.');
        }
      }

      // HK-11: reaproveita a resolução já feita por qMeuColaborador.
      if (!colaboradorId) throw new Error('Colaborador não encontrado');
      const colab = { id: colaboradorId };

      if (!navigator.onLine) {
        // Agora passando a foto para o modo offline (biometria real mesmo offline)
        if (!empresaAtual?.id) throw new Error('Empresa ativa obrigatória para registro offline');
        await addOffline(tipo, colab.id, empresaAtual.id, {
          lat: geo?.lat,
          lng: geo?.lng,
          accuracy: geo?.accuracy,
        });
        return undefined;
      }

      const batida = await pontoService.registrar(tipo, colab.id, {
        latitude: geo?.lat,
        longitude: geo?.lng,
        precisao: geo?.accuracy ? Math.round(geo.accuracy) : undefined,
        dispositivoId: navigator.userAgent,
        metadata: geoStatus === 'out_of_range' ? { out_of_range: true } : undefined,
        foto_biometria_url: options?.foto_biometria_url,
      });

      toast.success(
        `Ponto registrado: ${tipo.replace(/_/g, ' ')} às ${new Date().toLocaleTimeString('pt-BR')}${geo ? ` (📍 ${geo.lat.toFixed(4)}, ${geo.lng.toFixed(4)})` : ''}`
      );
      refetchRegistro();
      refetchBatidas();

      // QA-043: a foto vai para a fila de conferência humana do RH. Não existe
      // verificação automática de identidade — o modelo de conversa recebia só
      // a foto capturada e o "match" era palpite. O ponto NUNCA é bloqueado
      // por isso (risco trabalhista de não registrar jornada trabalhada) e a
      // tela não afirma mais identidade confirmada.
      if (options?.foto_base64 && batida?.id) {
        try {
          const bio = await pontoService.validarBiometria(batida.id, colab.id, options.foto_base64);
          toast.info(bio?.message ?? 'Foto registrada — identidade pendente de conferência pelo RH.', { icon: '🕵️' });
          return { biometriaPendente: true };
        } catch (bioErr) {
          void loggerService.error(
            'Erro ao registrar a foto para conferência',
            { colaboradorId: colab.id, batidaId: batida.id },
            bioErr instanceof Error ? bioErr : new Error(String(bioErr))
          );
          toast.warning('Não foi possível registrar a foto agora — ponto registrado, revisão pendente.');
          return { biometriaPendente: true };
        }
      }
      return {};
    } catch (e: unknown) {
      toast.error(safeErrorMessage(e, 'Erro ao registrar ponto.'));
      return undefined;
    } finally {
      setLoading(null);
      setTimeout(() => setGeoStatus('idle'), 3000);
    }
  };

  const processarPontoServidor = async () => {
    if (!empresaAtual?.id) return;
    setProcessando(true);
    try {
      const w = new Date();
      w.setDate(w.getDate() - 7);
      await edgeFunctionsService.processarPonto({
        empresaId: empresaAtual.id,
        dataInicio: formatDateLocalISO(w),
        dataFim: todayLocalISO(),
      });
      toast.success('Ponto processado!');
      refetchRegistro();
      refetchBatidas();
    } catch (e: unknown) {
      toast.error(safeErrorMessage(e, 'Erro ao processar ponto.'));
    } finally {
      setProcessando(false);
    }
  };

  return (
    <>
      <PageTitle title="Registro de Ponto" description="Controle de ponto eletrônico" />
      <PageLayout
        title={`Olá, ${user?.name?.split(' ')[0] || 'Colaborador'}`}
        description={
          new Date().getHours() < 12
            ? 'Bom dia! Pronto para iniciar?'
            : new Date().getHours() < 18
              ? 'Boa tarde! Como está seu dia?'
              : 'Boa noite! Quase lá.'
        }
        icon={<Clock className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary/60 to-primary/90"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {offlineBatidasCount > 0 && (
              <Badge variant="destructive" className="animate-pulse gap-1.5 py-1.5 px-3 rounded-xl">
                <WifiOff className="h-3.5 w-3.5" />
                {offlineBatidasCount} Aguardando Sincronização
              </Badge>
            )}
            {/* Ordem do cabeçalho: espelho legal → importação → geração → menu.
                Os quatro controles têm a mesma altura/raio (36px / `rounded-lg`)
                para a faixa ficar alinhada como na referência, e o visual dos
                quatro vem de `ponto/acoesCabecalhoPonto.ts` — a MESMA linguagem
                de halo do "Exportar"/"Sincronizar" do Dashboard principal, com
                o lime marcando a ação principal (Gerar AEJ). */}
            <Button
              size="sm"
              variant="outline"
              className={ACAO_ESPELHO_671}
              // ponto-jorn-0447: o botao antes so exibia um toast afirmando que o
              // relatorio foi gerado e assinado - nada existia. Agora leva ao
              // controle real de espelhos de papel da competencia.
              onClick={() => setAbaAtiva('espelhos-papel')}
              title="Abrir o controle de espelhos de ponto (MTP 671)"
            >
              <ShieldCheck className="h-4 w-4" />
              <span className="hidden sm:inline">Espelho 671</span>
            </Button>
            {podeGerirPonto && (
              <>
                <ImportarAFDTDialog />
                <GerarAEJDialog />
              </>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label="Mais ações"
                  title="Mais ações"
                  className={ACAO_MAIS_ACOES}
                >
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Mais ações</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="text-overline text-muted-foreground font-body">
                  Operação
                </DropdownMenuLabel>
                {podeGerirPonto && <ComoTirarAFDDialog />}
                <DropdownMenuItem
                  onClick={processarPontoServidor}
                  disabled={processando}
                  className="gap-2 font-body cursor-pointer"
                >
                  {processando ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  Processar no servidor
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => window.open('/ponto/kiosk', '_blank', 'noopener')}
                  className="gap-2 font-body cursor-pointer"
                >
                  <Settings className="h-4 w-4" />
                  Abrir Kiosk Mode
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={recarregarPonto} className="gap-2 font-body cursor-pointer">
                  <RefreshCw className="h-4 w-4" />
                  Atualizar dados
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      >
        {/* Aviso em uma linha: como caixa de 70px ele era a primeira coisa que
            quem abre a tela para bater o ponto via. Sem fundo, borda nem padding. */}
        <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
          {' '}
          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p>ambiente certificado MTP 671/21</p>
          <p className="hidden md:inline">
            — integridade de dados garantida por criptografia de ponta a ponta e auditoria em tempo real.
          </p>
          <div className="hidden items-center gap-2 md:flex">
            <Badge
              variant="outline"
              className="text-caption font-bold bg-success/10 text-success border-success/30 px-2 py-1"
            >
              REP-P HOMOLOGADO
            </Badge>
            <Badge variant="outline" className="text-badge font-bold bg-info/10 text-info border-info/30 px-2 py-1">
              BIOMETRIA ATIVA
            </Badge>
          </div>
        </div>

        {carregandoPonto ? (
          <div className="space-y-4" data-testid="ponto-carregando" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-28 w-full rounded-2xl" />
            ))}
          </div>
        ) : falhouPonto ? (
          <EstadoErroConsulta
            data-testid="ponto-erro"
            titulo="Não foi possível carregar seus registros de ponto"
            descricao="Batidas, saldo do banco de horas e configuração do relógio não chegaram. Isto NÃO significa que você não tem registro — a tela é que não conseguiu ler."
            onTentarNovamente={recarregarPonto}
          />
        ) : (
          <Tabs
            value={abaPrincipal}
            onValueChange={(valor) => setAbaPrincipal(valor as 'meu-ponto' | 'gestao')}
            className="space-y-6"
          >
            {' '}
            <TabsList className="p-1">
              <TabsTrigger
                value="meu-ponto"
                className="data-[state=active]:bg-background data-[state=active]:shadow-xs"
              >
                Meu Ponto
              </TabsTrigger>
              <TabsTrigger
                value="gestao"
                className="data-[state=active]:bg-background data-[state=active]:shadow-xs flex items-center gap-2"
              >
                Gestão da Equipe
                {!!kpisGestao?.inconsistencias && (
                  <Badge
                    variant="destructive"
                    className="h-5 min-w-5 px-1 p-0 flex items-center justify-center text-badge animate-bounce"
                  >
                    {kpisGestao.inconsistencias}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="meu-ponto" className="data-[state=active]:flex flex-col gap-6">
              {/* Indicadores pessoais dos últimos 7 dias (pontualidade, média
                diária, saldo da semana, dias com registro). */}
              {/* No celular os indicadores descem: quem abre a tela quer o
                relógio e os botões de batida. Não recebem foco, então a ordem
                do teclado continua a mesma. */}
              <div className="order-last lg:order-none">
                <PontoIndicadoresKpi registrosSemana={registrosSemana} />
              </div>
              <div className="grid gap-6 lg:grid-cols-3">
                <PontoClockRegister
                  time={time}
                  loading={loading}
                  geoStatus={geoStatus}
                  onRegistrar={registrar}
                  ultimoRegistro={batidasHoje?.[0]}
                  exigeBiometria={pontoCfg?.exige_reconhecimento_facial ?? true}
                  usaRelogio={usaRelogio}
                  colaboradorId={colaboradorId}
                  empresaId={empresaAtual?.id}
                />
                <PontoTodayCard
                  registroHoje={registroHoje ?? null}
                  colaboradorId={meuColaborador?.id}
                  colaboradorNome={meuColaborador?.nome_completo}
                  empresaId={empresaAtual?.id}
                />
                <div className="flex flex-col gap-6">
                  <PontoWeekSummary registrosSemana={registrosSemana} />
                  {bancoResumo && (
                    <PontoBancoHorasCard
                      bancoResumo={bancoResumo}
                      registrosSemana={registrosSemana}
                      onVerDetalhes={irParaGestao}
                    />
                  )}
                </div>
              </div>
              {/* Linha 2 — Situação da Equipe · Pendências de Ponto · Fechamento
                da competência. Mesmo recorte de dados do mês corrente. */}
              <div className="grid gap-6 lg:grid-cols-3">
                <PontoEquipeStatusCard
                  batidasHoje={batidasHoje}
                  colaboradores={colaboradoresEquipe}
                  onVerEquipe={irParaGestao}
                />
                <PontoPendenciasCard
                  jornadasAbertas={resumoEquipe.emJornada}
                  ajustesPendentes={ajustesPendentes}
                  colaboradoresSemRegistro={resumoEquipe.semBatida}
                  onRevisar={irParaPendencia}
                />
                <PontoFechamentoCard
                  inicio={periodoCompetencia.inicio}
                  fim={periodoCompetencia.fim}
                  processados={fechamento.processados}
                  colaboradores={colaboradoresEquipe.length}
                  pendentes={fechamento.pendentes}
                  onAcompanhar={irParaGestao}
                />
              </div>
              <PontoStreakCard colaboradorId={colaboradorId} />
              {/* Horas trabalhadas nos ultimos 7 dias dia a dia: o card ja existia
                  com testes, mas nenhuma tela o usava. Le `registrosSemana` da
                  propria pagina e "Ver relatorio" leva para a aba de gestao. */}
              <PontoHorasSemanaCard registrosSemana={registrosSemana} onVerRelatorio={irParaGestao} />
              <PontoCharts colaboradorId={colaboradorId} />
            </TabsContent>
            <TabsContent value="gestao" className="space-y-6">
              {soGestor ? (
                <PedidosDaEquipe tipos={['ajuste_ponto', 'hora_extra']} titulo="Pedidos da equipe para você decidir" />
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                    <Card className="bg-primary/5 border-primary/20">
                      <CardContent className="p-4 flex items-center gap-3">
                        <div className="p-2 bg-primary/20 rounded-lg text-primary">
                          <Zap className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-overline text-muted-foreground">Assiduidade</p>
                          <p className="text-lg font-bold">
                            {kpisGestao ? `${kpisGestao.assiduidade.toFixed(1)}%` : '—'}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-warning/5 border-warning/20">
                      <CardContent className="p-4 flex items-center gap-3">
                        <div className="p-2 bg-warning/20 rounded-lg text-warning">
                          <AlertCircle className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-overline text-muted-foreground">Inconsistências</p>
                          <p className="text-lg font-bold">{kpisGestao ? kpisGestao.inconsistencias : '—'}</p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-info/5 border-info/20">
                      <CardContent className="p-4 flex items-center gap-3">
                        <div className="p-2 bg-info/20 rounded-lg text-info">
                          <BrainCircuit className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-overline text-muted-foreground">Horas Extras (7 dias)</p>
                          <p className="text-lg font-bold">{kpisGestao ? kpisGestao.horasExtras : '—'}</p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="bg-success/5 border-success/20">
                      <CardContent className="p-4 flex items-center gap-3">
                        <div className="p-2 bg-success/20 rounded-lg text-success">
                          <ShieldCheck className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-overline text-muted-foreground">Compliance</p>
                          <p className="text-lg font-bold">
                            {kpisGestao ? `${kpisGestao.compliance.toFixed(1)}%` : '—'}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <Tabs value={abaAtiva} onValueChange={setAbaAtiva} className="w-full">
                    <TabsList className="p-1 mb-6">
                      <TabsTrigger value="overview" className="gap-1.5 px-2">
                        <BarChart3 className="h-4 w-4" /> Visão Geral
                      </TabsTrigger>
                      <TabsTrigger value="geofencing" className="gap-1.5 px-2">
                        <MapIcon className="h-4 w-4" /> Geofencing
                      </TabsTrigger>
                      <TabsTrigger value="registros" className="gap-1.5 px-2">
                        <ClipboardList className="h-4 w-4" /> Registros
                      </TabsTrigger>
                      <TabsTrigger value="ajustes" className="gap-1.5 px-2">
                        <Settings className="h-4 w-4" /> Ajustes
                      </TabsTrigger>
                      <TabsTrigger value="auditoria" className="gap-1.5 px-2">
                        <ShieldCheck className="h-4 w-4" /> Auditoria
                      </TabsTrigger>
                      <TabsTrigger value="espelhos-papel" className="gap-1.5 px-2">
                        <FileSignature className="h-4 w-4" /> Espelhos em papel
                      </TabsTrigger>
                      <TabsTrigger value="espelhos-assinados" className="gap-1.5 px-2">
                        <ShieldCheck className="h-4 w-4" /> Espelhos assinados
                      </TabsTrigger>
                      <TabsTrigger value="arquivos-fiscais" className="gap-1.5 px-2">
                        <FileDigit className="h-4 w-4" /> Arquivos fiscais
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="overview">
                      <GestaoPontoAnalytics registros={registrosSemana} />
                    </TabsContent>

                    <TabsContent value="geofencing">
                      <PontoGeofencingPainel empresaId={empresaAtual?.id} />
                    </TabsContent>

                    <TabsContent value="registros" className="space-y-6">
                      <GestaoRegistrosPonto />
                    </TabsContent>

                    <TabsContent value="ajustes" className="space-y-4">
                      <PontoAdjustmentRequests />
                    </TabsContent>

                    <TabsContent value="auditoria">
                      <AuditoriaPonto />
                    </TabsContent>

                    <TabsContent value="espelhos-papel">
                      {empresaAtual ? (
                        <EspelhosPapelPanel empresaId={empresaAtual.id} />
                      ) : (
                        <p className="text-sm text-muted-foreground">Selecione uma empresa.</p>
                      )}
                    </TabsContent>

                    <TabsContent value="espelhos-assinados">
                      {empresaAtual ? (
                        <EspelhosAssinadosPanel empresaId={empresaAtual.id} />
                      ) : (
                        <p className="text-sm text-muted-foreground">Selecione uma empresa.</p>
                      )}
                    </TabsContent>

                    <TabsContent value="arquivos-fiscais">
                      {empresaAtual ? (
                        <ArquivosFiscaisPanel empresaId={empresaAtual.id} />
                      ) : (
                        <p className="text-sm text-muted-foreground">Selecione uma empresa.</p>
                      )}
                    </TabsContent>
                  </Tabs>
                </>
              )}
            </TabsContent>
          </Tabs>
        )}

        {/* Últimas Batidas: o recorte do dia que o RH confere. Além de
            colaborador/hora/marcação, mostra a ORIGEM da batida (Web, Kiosk,
            Mobile, AFD, Manual, Offline) e a SITUAÇÃO (Ajustado, Offline,
            Fora do raio, Validado, Registrado) — ambas derivadas das colunas
            reais de `batidas_ponto` que `listarPorData` já traz (`origem`,
            `ajustado`, `is_offline`/`offline`, `dentro_raio`); nenhuma delas
            aparecia em tela antes. "Ver todas" leva à aba de gestão, onde está
            a tabela completa. O card trata o caso vazio por conta própria. */}
        <div className="mt-6">
          <PontoUltimasBatidasCard batidas={batidasHoje} onVerTodas={irParaGestao} />
        </div>
      </PageLayout>
    </>
  );
}
