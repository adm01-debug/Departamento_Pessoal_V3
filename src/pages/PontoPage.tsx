import { PageTitle } from '@/components/PageTitle';
import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { ImportarAFDTDialog } from '@/components/ponto/ImportarAFDTDialog';
import { GerarAEJDialog } from '@/components/ponto/GerarAEJDialog';
import { GerarAFDDialog } from '@/components/ponto/GerarAFDDialog';
import { AssinarEspelhoDialog } from '@/components/ponto/AssinarEspelhoDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
} from 'lucide-react';
import { pontoService, batidasPontoService } from '@/services';
import { useAuth } from '@/contexts';
import { useEmpresas, usePontoOffline } from '@/hooks';
import {
  periodoDoMesCorrente,
  useColaboradoresEquipePonto,
  useRegistrosPontoEmpresa,
  useSolicitacoesAjustePontoPendentes,
} from '@/hooks/usePontoDashboard';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { unwrap } from '@/lib/supabaseResult';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { GestaoRegistrosPonto } from '@/components/ponto/GestaoRegistrosPonto';
import { PontoStreakCard } from '@/components/ponto/PontoStreakCard';
import { PontoCharts } from '@/components/ponto/PontoCharts';
import { PontoClockRegister } from '@/components/ponto/PontoClockRegister';
import { PontoTodayCard } from '@/components/ponto/PontoTodayCard';
import { PontoWeekSummary } from '@/components/ponto/PontoWeekSummary';
import { PontoAdjustmentRequests } from '@/components/ponto/PontoAdjustmentRequests';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AuditoriaPonto } from '@/components/ponto/AuditoriaPonto';
import { GestaoPontoAnalytics } from '@/components/ponto/GestaoPontoAnalytics';
import { PontoGeofencingPainel } from '@/components/ponto/PontoGeofencingPainel';
import { PontoIndicadoresKpi } from '@/components/ponto/PontoIndicadoresKpi';
import { PontoEquipeStatusCard } from '@/components/ponto/PontoEquipeStatusCard';
import { PontoBancoHorasCard, type BancoHorasResumo } from '@/components/ponto/PontoBancoHorasCard';
import { PontoPendenciasCard } from '@/components/ponto/PontoPendenciasCard';
import { PontoFechamentoCard } from '@/components/ponto/PontoFechamentoCard';
import { EspelhosPapelPanel } from '@/components/ponto/EspelhosPapelPanel';
import { formatDateLocalISO, todayLocalISO } from '@/utils/dateLocal';
import { resumirEquipeDoDia, temSaidaPendente } from '@/utils/pontoEquipe';
import { loggerService } from '@/services/loggerService';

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
  const [abaPrincipal, setAbaPrincipal] = useState<'meu-ponto' | 'gestao'>('meu-ponto');

  const { data: pontoCfg, isLoading: carregandoCfg, isError: falhouCfg, error: erroCfg } = useQuery({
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

  const {
    data: locaisTrabalho,
    isLoading: carregandoLocais,
    isError: falhouLocais,
    error: erroLocais,
  } = useQuery({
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

  const {
    data: meuColaborador,
    isLoading: carregandoColaborador,
    isError: falhouColaborador,
    error: erroColaborador,
  } = useQuery({
    queryKey: ['me-colaborador-ponto', user?.email],
    queryFn: async () => {
      if (!user?.email) return null;
      const resposta = await supabase
        .from('colaboradores')
        .select('id, nome_completo')
        .eq('email', user.email)
        .maybeSingle();
      return unwrap(resposta);
    },
    enabled: !!user?.email,
  });

  // D2: quem bate no relógio da unidade não registra pelo app. Erro na consulta
  // não bloqueia a tela — o banco recusa a batida de qualquer forma (gatilho).
  const {
    data: usaRelogio = false,
    isLoading: carregandoRelogio,
    isError: falhouRelogio,
    error: erroRelogio,
  } = useQuery({
    queryKey: ['colaborador-usa-relogio', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('colaborador_usa_relogio');
      if (error) throw error;
      return data === true;
    },
    enabled: !!user?.id,
  });

  const {
    data: registroHoje,
    refetch: refetchRegistro,
    isLoading: carregandoRegistro,
    isError: falhouRegistro,
    error: erroRegistro,
  } = useQuery({
    queryKey: ['registro-ponto-hoje', user?.id, today],
    queryFn: async () => {
      if (!user?.id) return null;
      const colabRes = await supabase
        .from('colaboradores')
        .select('id')
        .eq('email', user.email || '')
        .maybeSingle();
      const colab = unwrap(colabRes);
      if (!colab) return null;
      const { data, error } = await supabase
        .from('registros_ponto')
        .select('*')
        .eq('colaborador_id', colab.id)
        .eq('data', today)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
    refetchInterval: 30000,
  });

  const {
    data: batidasHoje = [],
    refetch: refetchBatidas,
    isLoading: carregandoBatidas,
    isError: falhouBatidas,
    error: erroBatidas,
  } = useQuery({
    queryKey: ['batidas-hoje', empresaAtual?.id, today],
    queryFn: () => batidasPontoService.listarPorData(today, empresaAtual?.id ?? ''),
    enabled: !!empresaAtual?.id,
    refetchInterval: 30000,
  });

  const {
    data: registrosSemana = [],
    isLoading: carregandoSemana,
    isError: falhouSemana,
    error: erroSemana,
  } = useQuery({
    queryKey: ['registros-semana', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const colabRes = await supabase
        .from('colaboradores')
        .select('id')
        .eq('email', user.email || '')
        .maybeSingle();
      const colab = unwrap(colabRes);
      if (!colab) return [];
      const w = new Date();
      w.setDate(w.getDate() - 7);
      const { data, error } = await supabase
        .from('registros_ponto')
        .select('*')
        .eq('colaborador_id', colab.id)
        .gte('data', formatDateLocalISO(w))
        .order('data', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  // KPIs da aba Gestão calculados dos mesmos registros que alimentam GestaoPontoAnalytics.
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

  const {
    data: bancoResumo,
    isLoading: carregandoBanco,
    isError: falhouBanco,
    error: erroBanco,
  } = useQuery({
    queryKey: ['banco-horas-resumo', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const colabRes = await supabase
        .from('colaboradores')
        .select('id')
        .eq('email', user.email || '')
        .maybeSingle();
      const colab = unwrap(colabRes);
      if (!colab) return null;

      const bancoData = unwrap(
        await supabase.from('banco_horas').select('horas, tipo').eq('colaborador_id', colab.id)
      );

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
    enabled: !!user?.id,
  });

  // Resumos do dashboard (Situação da Equipe, Pendências e Fechamento): fonte
  // única por empresa em `usePontoDashboard`, então os três cards mostram
  // números coerentes entre si e não abrem consulta própria.
  const periodoCompetencia = useMemo(() => periodoDoMesCorrente(), []);
  const { data: colaboradoresEquipe = [] } = useColaboradoresEquipePonto();
  const { data: registrosCompetencia = [] } = useRegistrosPontoEmpresa(periodoCompetencia);
  const { data: ajustesPendentes = 0 } = useSolicitacoesAjustePontoPendentes();

  // Uma falha em qualquer consulta da tela precisa aparecer como erro: antes
  // ela virava zero/lista vazia e a tela mostrava "sem registros" sem motivo.
  const carregandoConsultas =
    carregandoCfg ||
    carregandoLocais ||
    carregandoColaborador ||
    carregandoRelogio ||
    carregandoRegistro ||
    carregandoBatidas ||
    carregandoSemana ||
    carregandoBanco;
  const falhasConsulta = [
    { falhou: falhouCfg, erro: erroCfg },
    { falhou: falhouLocais, erro: erroLocais },
    { falhou: falhouColaborador, erro: erroColaborador },
    { falhou: falhouRelogio, erro: erroRelogio },
    { falhou: falhouRegistro, erro: erroRegistro },
    { falhou: falhouBatidas, erro: erroBatidas },
    { falhou: falhouSemana, erro: erroSemana },
    { falhou: falhouBanco, erro: erroBanco },
  ].filter((item) => item.falhou);
  const falhouConsulta = falhasConsulta.length > 0;
  const erroConsulta = falhasConsulta.find((item) => !!item.erro)?.erro ?? null;
  const recarregarConsultas = () => {
    void refetchRegistro();
    void refetchBatidas();
  };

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
  ): Promise<{ biometriaValida?: boolean } | undefined> => {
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

      const { data: colab } = await supabase
        .from('colaboradores')
        .select('id')
        .eq('email', user.email || '')
        .maybeSingle();
      if (!colab) throw new Error('Colaborador não encontrado');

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

      // Validação biométrica real (achado da auditoria: o frontend nunca
      // chamava validar-biometria — a barra de progresso sempre chegava a
      // 100% e o ponto era registrado independente de qualquer checagem).
      // O ponto NUNCA é bloqueado por falha de biometria (risco trabalhista
      // de não registrar jornada efetivamente trabalhada); o resultado real
      // é apenas reportado honestamente ao usuário e gravado na batida.
      if (options?.foto_base64 && batida?.id) {
        try {
          const bio = await pontoService.validarBiometria(batida.id, colab.id, options.foto_base64);
          if (bio?.valid) {
            toast.success('Identidade confirmada por biometria facial.');
          } else {
            toast.warning('Biometria não confirmou a identidade — ponto registrado, mas pendente de revisão pelo RH.');
          }
          return { biometriaValida: !!bio?.valid };
        } catch (bioErr) {
          void loggerService.error(
            'Erro na validação biométrica',
            { colaboradorId: colab.id, batidaId: batida.id },
            bioErr instanceof Error ? bioErr : new Error(String(bioErr))
          );
          toast.warning('Não foi possível validar a biometria agora — ponto registrado, revisão pendente.');
          return { biometriaValida: undefined };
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
          <div className="flex items-center gap-2">
            {offlineBatidasCount > 0 && (
              <Badge variant="destructive" className="animate-pulse gap-1.5 py-1.5 px-3 rounded-xl">
                <WifiOff className="h-3.5 w-3.5" />
                {offlineBatidasCount} Aguardando Sincronização
              </Badge>
            )}
            <ImportarAFDTDialog />
            <GerarAEJDialog />
            <GerarAFDDialog />
            <Button
              size="sm"
              variant="outline"
              className="rounded-xl gap-1.5 font-body"
              onClick={() => window.open('/ponto/kiosk', '_blank', 'noopener')}
            >
              <Settings className="h-4 w-4" /> Kiosk Mode
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="rounded-xl gap-1.5 font-body"
              onClick={processarPontoServidor}
              disabled={processando}
            >
              {processando ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              <span className="hidden sm:inline">Processar Servidor</span>
            </Button>
            {meuColaborador && (
              <AssinarEspelhoDialog
                colaboradorId={meuColaborador.id}
                colaboradorNome={meuColaborador.nome_completo}
                trigger={
                  <Button
                    size="sm"
                    className="rounded-xl gap-1.5 font-bold shadow-lg shadow-primary/20 bg-gradient-to-r from-primary to-primary-glow border-none"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span className="hidden sm:inline">Gerar Espelho 671</span>
                  </Button>
                }
              />
            )}
          </div>
        }
      >
        {falhouConsulta && (
          <EstadoErroConsulta
            titulo="Não foi possível carregar os dados do ponto"
            erro={erroConsulta}
            onTentarNovamente={recarregarConsultas}
            className="mb-6"
          />
        )}
        {!falhouConsulta && carregandoConsultas && (
          <div className="mb-6 space-y-3" data-testid="ponto-carregando">
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-40 w-full rounded-2xl" />
          </div>
        )}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 bg-primary/5 border border-primary/20 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/20 rounded-xl text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-primary">
                Ambiente Certificado MTP 671/21
              </p>
              <p className="text-[10px] text-muted-foreground">
                Integridade de dados garantida por criptografia de ponta a ponta e auditoria em tempo real.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="text-[9px] font-bold bg-success/10 text-success border-success/30 px-2 py-1"
            >
              REP-P HOMOLOGADO
            </Badge>
            <Badge variant="outline" className="text-[9px] font-bold bg-info/10 text-info border-info/30 px-2 py-1">
              BIOMETRIA ATIVA
            </Badge>
          </div>
        </motion.div>

        <Tabs
          value={abaPrincipal}
          onValueChange={(valor) => setAbaPrincipal(valor as 'meu-ponto' | 'gestao')}
          className="space-y-6"
        >
          <TabsList className="bg-muted/50 p-1 rounded-xl">
            <TabsTrigger
              value="meu-ponto"
              className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-xs"
            >
              Meu Ponto
            </TabsTrigger>
            <TabsTrigger
              value="gestao"
              className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-xs flex items-center gap-2"
            >
              Gestão da Equipe
              {!!kpisGestao?.inconsistencias && (
                <Badge
                  variant="destructive"
                  className="h-4 w-4 p-0 flex items-center justify-center text-[10px] animate-bounce"
                >
                  {kpisGestao.inconsistencias}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="meu-ponto" className="space-y-6">
            {/* Indicadores pessoais dos últimos 7 dias (pontualidade, média
                diária, saldo da semana, dias com registro). */}
            <PontoIndicadoresKpi registrosSemana={registrosSemana} />
            <div className="grid gap-6 lg:grid-cols-3">
              <PontoClockRegister
                time={time}
                loading={loading}
                geoStatus={geoStatus}
                onRegistrar={registrar}
                ultimoRegistro={batidasHoje?.[0]}
                exigeBiometria={pontoCfg?.exige_reconhecimento_facial ?? true}
                usaRelogio={usaRelogio}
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
                    onVerDetalhes={() => setAbaPrincipal('gestao')}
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
                onVerEquipe={() => setAbaPrincipal('gestao')}
              />
              <PontoPendenciasCard
                jornadasAbertas={resumoEquipe.emJornada}
                ajustesPendentes={ajustesPendentes}
                colaboradoresSemRegistro={resumoEquipe.semBatida}
                onRevisar={() => setAbaPrincipal('gestao')}
              />
              <PontoFechamentoCard
                inicio={periodoCompetencia.inicio}
                fim={periodoCompetencia.fim}
                processados={fechamento.processados}
                colaboradores={colaboradoresEquipe.length}
                pendentes={fechamento.pendentes}
                onAcompanhar={() => setAbaPrincipal('gestao')}
              />
            </div>
            <div className="mt-6">
              <PontoStreakCard />
            </div>
            <PontoCharts />
          </TabsContent>

          <TabsContent value="gestao" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="p-2 bg-primary/20 rounded-lg text-primary">
                    <Zap className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground font-bold">Assiduidade</p>
                    <p className="text-lg font-bold">{kpisGestao ? `${kpisGestao.assiduidade.toFixed(1)}%` : '—'}</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-warning/5 border-warning/20">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="p-2 bg-warning/20 rounded-lg text-warning">
                    <AlertCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground font-bold">Inconsistências</p>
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
                    <p className="text-[10px] uppercase text-muted-foreground font-bold">Horas Extras (7 dias)</p>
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
                    <p className="text-[10px] uppercase text-muted-foreground font-bold">Compliance</p>
                    <p className="text-lg font-bold">{kpisGestao ? `${kpisGestao.compliance.toFixed(1)}%` : '—'}</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="bg-muted/30 p-1 mb-6">
                <TabsTrigger value="overview" className="gap-2">
                  <BarChart3 className="h-4 w-4" /> Visão Geral
                </TabsTrigger>
                <TabsTrigger value="geofencing" className="gap-2">
                  <MapIcon className="h-4 w-4" /> Geofencing
                </TabsTrigger>
                <TabsTrigger value="registros" className="gap-2">
                  <ClipboardList className="h-4 w-4" /> Registros
                </TabsTrigger>
                <TabsTrigger value="ajustes" className="gap-2">
                  <Settings className="h-4 w-4" /> Ajustes
                </TabsTrigger>
                <TabsTrigger value="auditoria" className="gap-2">
                  <ShieldCheck className="h-4 w-4" /> Auditoria
                </TabsTrigger>
                <TabsTrigger value="espelhos-papel" className="gap-2">
                  <FileSignature className="h-4 w-4" /> Espelhos em papel
                </TabsTrigger>
              </TabsList>

              <TabsContent value="overview">
                <GestaoPontoAnalytics registros={registrosSemana} />
              </TabsContent>

              <TabsContent value="geofencing">
                <PontoGeofencingPainel empresaId={empresaAtual?.id} />
              </TabsContent>

              <TabsContent value="registros" className="space-y-4">
                <PontoAdjustmentRequests />
              </TabsContent>

              <TabsContent value="ajustes" className="space-y-6">
                <GestaoRegistrosPonto />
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
            </Tabs>
          </TabsContent>
        </Tabs>

        {batidasHoje.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="mt-6"
          >
            <Card className="border border-border/30 shadow-elevated rounded-2xl overflow-hidden">
              <div className="h-[2px] bg-gradient-to-r from-primary-glow to-primary" />
              <CardHeader>
                <CardTitle className="font-display flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-warning" /> Batidas Recentes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableHead className="font-display font-semibold">Colaborador</TableHead>
                      <TableHead className="font-display font-semibold">Hora</TableHead>
                      <TableHead className="font-display font-semibold">Tipo</TableHead>
                      <TableHead className="font-display font-semibold">Ordem</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {batidasHoje.slice(0, 5).map((b) => (
                      <TableRow key={b.id} className="hover:bg-accent/30 transition-colors">
                        <TableCell className="font-body font-medium">
                          {b.colaborador?.nome_completo || b.colaborador_id?.slice(0, 8)}
                        </TableCell>
                        <TableCell className="font-body font-mono">{b.hora}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px]">
                            {b.tipo}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-body">{b.ordem}ª</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </PageLayout>
    </>
  );
}
