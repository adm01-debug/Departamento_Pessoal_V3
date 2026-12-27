import { useState } from 'react';
import { PageTitle } from '@/components/PageTitle';
import { useParams, useNavigate } from 'react-router-dom';
import { useDataAccessLog } from '@/hooks/useDataAccessLog';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { useEmpresas } from '@/hooks/useEmpresas';
import { usePiiMask } from '@/hooks/usePiiMask';
import { usePDFExport } from '@/hooks/usePDFExport';
import { useProximosEventos } from '@/hooks/useProximosEventos';
import { useQuery } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AnimatedDossieTabsList, AnimatedDossieTabsTrigger } from '@/components/colaboradores/AnimatedDossieTabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ColaboradorStatus } from '@/components/ui/status-badge';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { colaboradorService } from '@/services';

// text-foreground troca o limao da skin, que no tema claro fica ~1,1:1.
const ABA_DOSSIE = 'shrink-0 px-3 data-[state=active]:text-foreground';
import {
  Users,
  Briefcase,
  Landmark,
  FileText,
  Info,
  Edit,
  MoreHorizontal,
  History as HistoryIcon,
  MapPin,
  Calendar,
  Stethoscope,
  User as UserIcon,
  Gift,
  GitCommitVertical,
  Clock,
  UserPlus,
  AlertTriangle,
  GraduationCap,
  HeartPulse,
  FileWarning,
} from 'lucide-react';
import {
  DependentesTab,
  EmergenciaTab,
  HistoricoSalarialTab,
  ExperienciaTab,
  ASOTab,
  FormacaoTab,
  EstrangeiroTab,
  PCDTab,
  AquisitivosTab,
  AnotacoesTab,
  ContasBancariasTab,
  DocumentosPessoaisTab,
  EstagiarioTab,
  HistoricoContratosTab,
  ColaboradorHistory,
  HistoricoColaborador,
  BeneficiosTab,
  ColaboradorDocuments,
  TrabalhoHierarquiaTab,
  JornadaPontoTab,
  FeriasResumoTab,
  DesenvolvimentoResumoTab,
  DocumentosComplianceResumoTab,
  HoleritesTab,
  CamposCustomizadosTab,
  SSTResumoTab,
  FinanceiroKpiRow,
  ResumoRemuneracaoCard,
  HoleritesPreviewCard,
  FinanceiroPendenciasCard,
  ComplianceTab,
} from '@/components/colaborador-detalhes';
import { RecontratarColaboradorDialog } from '@/components/colaboradores/RecontratarColaboradorDialog';
import { PendenciasDialog, type PendenciaItem } from '@/components/colaborador-detalhes/PendenciasDialog';
import { ProximosEventosDialog, type EventoDetalhado } from '@/components/colaborador-detalhes/ProximosEventosDialog';
import { AfastamentosTab } from '@/components/colaborador-detalhes/AfastamentosTab';
import { DadosPessoaisTab } from '@/components/colaborador-detalhes/DadosPessoaisTab';
import { destinoPendencia, destinoEvento, type DestinoDossie } from '@/components/colaborador-detalhes/destinosDossie';
import { format } from 'date-fns';
import { SearchX } from 'lucide-react';
import { parseDateLocalISO, todayLocalISO } from '@/utils/dateLocal';
import { formatDate } from '@/utils/format';
import { usePendenciasColaborador } from '@/hooks/usePendenciasColaborador';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export default function ColaboradorDetalhesPage() {
  const pii = usePiiMask();
  const { exportarPDF } = usePDFExport();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { empresaAtual, loadingEmpresas } = useEmpresas();
  // E130: a aba principal vai para o endereço; as sub-abas continuam locais.
  const [activeMainTab, setActiveMainTab] = useAbaNaUrl('geral', [
    'geral',
    'pessoal',
    'profissional',
    'jornada',
    'financeiro',
    'documentos',
    'beneficios',
    'historico',
    'timeline',
  ]);
  const [activePessoalTab, setActivePessoalTab] = useState('identificacao');
  const [activeProfissionalTab, setActiveProfissionalTab] = useState('trabalho');
  const [activeFinanceiroTab, setActiveFinanceiroTab] = useState('contas');
  const [activeDocumentosTab, setActiveDocumentosTab] = useState('compliance');
  const [activeJornadaTab, setActiveJornadaTab] = useState('ponto');
  const [recontratarAberto, setRecontratarAberto] = useState(false);
  const [pendenciasAberto, setPendenciasAberto] = useState(false);
  const [eventosAberto, setEventosAberto] = useState(false);

  const {
    data: colaborador,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['colaborador', id, empresaAtual?.id],
    queryFn: () => colaboradorService.buscarPorId(id!, empresaAtual!.id),
    enabled: !!id && !!empresaAtual?.id,
  });

  useDataAccessLog('colaboradores', id, colaborador?.empresa_id);

  const proximosEventos = useProximosEventos(id!, empresaAtual?.id);

  // Pendencias do dossie — resgate da branch `muri`. O hook decide O QUE e
  // pendencia; a pagina decide o ICONE e PARA ONDE o "Resolver agora" leva,
  // porque so ela conhece as abas e as rotas.
  const { pendencias } = usePendenciasColaborador(id!, empresaAtual?.id);

  // Aplica o destino: aba principal E sub-aba. Os dois estados sao
  // independentes, por isso as duas trocas tem de acontecer juntas.
  const irPara = (d: DestinoDossie) => {
    setActiveMainTab(d.principal);
    if (!d.sub) return;
    if (d.principal === 'jornada') setActiveJornadaTab(d.sub);
    else if (d.principal === 'profissional') setActiveProfissionalTab(d.sub);
    else if (d.principal === 'documentos') setActiveDocumentosTab(d.sub);
    else if (d.principal === 'pessoal') setActivePessoalTab(d.sub);
    else if (d.principal === 'financeiro') setActiveFinanceiroTab(d.sub);
  };
  const ICONE_PENDENCIA = {
    ponto: Clock,
    onboarding: GraduationCap,
    aso: HeartPulse,
    documentos: FileWarning,
  } as const;
  const pendenciasDetalhadas: PendenciaItem[] = pendencias.map((p) => ({
    icon: ICONE_PENDENCIA[p.chave],
    texto: p.texto,
    contexto: p.contexto,
    itens: p.itens,
    severidade: p.severidade,
    // Aba principal E sub-aba: trocar so a principal deixa a sub-aba no padrao
    // dela, entao o botao prometia um destino e entregava outro. Achado do
    // Devin e do Codex na #641; o mesmo defeito veio da #639, corrigido aqui.
    onClick: () => irPara(destinoPendencia(p.chave)),
  }));

  // Proximos Eventos — o cartao da aba Geral era TEXTO FIXO ("Periodo vence em
  // 45 dias", "ASO em conformidade") mesmo com `useProximosEventos` ja
  // carregado na pagina e alimentando a timeline. Agora o cartao le os eventos
  // de verdade, e o detalhe abre no dialogo resgatado da `muri`.
  const ICONE_EVENTO: Record<string, typeof Calendar> = {
    experiencia: Clock,
    ferias_vencimento: Calendar,
    ferias_inicio: Calendar,
    aso: Stethoscope,
    documento: FileWarning,
    onboarding: GraduationCap,
  };
  // Por que cada evento importa, em portugues de RH. O hook nao preenche
  // `descricao` (campo opcional, nunca setado), entao o texto mora aqui.
  const CONTEXTO_EVENTO: Record<string, string> = {
    experiencia:
      'Fim do periodo de experiencia. Depois desta data o contrato passa a ser por prazo indeterminado: se a intencao for nao efetivar, a rescisao precisa acontecer ANTES do prazo, senao incide aviso previo e multa do FGTS.',
    ferias_vencimento:
      'Limite legal para conceder as ferias deste periodo aquisitivo (CLT art. 134). Passando a data, a empresa paga em dobro.',
    ferias_inicio:
      'Inicio de ferias ja programadas. O aviso ao colaborador deve sair com 30 dias de antecedencia e o pagamento, 2 dias antes do inicio.',
    aso: 'Vencimento do Atestado de Saude Ocupacional. Pela NR-7 (PCMSO), o exame precisa ser renovado antes de vencer.',
    documento:
      'Vencimento de documento pessoal cadastrado. Documento vencido trava compliance, beneficios e auditoria.',
    onboarding:
      'Prazo de tarefa do plano de integracao. Atraso pode travar acessos, equipamentos e beneficios do periodo de adaptacao.',
  };
  function quandoLabel(dataISO: string): string {
    const d = parseDateLocalISO(dataISO);
    const hoje = parseDateLocalISO(todayLocalISO());
    if (!d || !hoje) return '';
    const dias = Math.round((d.getTime() - hoje.getTime()) / 86400000);
    if (dias < 0) return 'atrasado';
    if (dias === 0) return 'hoje';
    if (dias === 1) return 'amanha';
    return `em ${dias} dias`;
  }
  function dataBRevento(dataISO: string): string {
    const d = parseDateLocalISO(dataISO);
    return d ? format(d, 'dd/MM/yyyy') : '—';
  }
  const eventosDetalhados: EventoDetalhado[] = proximosEventos.eventos.map((e) => ({
    icon: ICONE_EVENTO[e.tipo] ?? Calendar,
    titulo: e.titulo,
    categoria: e.categoria,
    dataFormatada: dataBRevento(e.data),
    quandoLabel: quandoLabel(e.data),
    badge: e.badge,
    contexto: e.descricao ?? CONTEXTO_EVENTO[e.tipo] ?? '',
    onClick: () => irPara(destinoEvento(e.tipo)),
  }));

  if (isLoading || loadingEmpresas)
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner />
      </div>
    );

  if (!empresaAtual) {
    return (
      <EmptyState
        title="Selecione uma empresa"
        description="O colaborador pertence a uma empresa. Escolha a empresa atual no topo da tela."
      />
    );
  }

  if (isError) {
    return (
      <EstadoErroConsulta titulo="Não foi possível carregar o colaborador" onTentarNovamente={() => void refetch()} />
    );
  }

  if (!colaborador) {
    return (
      <EmptyState
        icon={SearchX}
        title="Colaborador não encontrado"
        description="O registro pode ter sido removido ou pertencer a outra empresa."
        secondaryAction={{ label: 'Voltar para Colaboradores', onClick: () => navigate('/colaboradores') }}
      />
    );
  }

  return (
    <>
      <PageTitle title="Dossiê do Colaborador" description="Visão 360º do colaborador" />
      <PageLayout
        title={colaborador.nome_completo}
        description={`${colaborador.cargo} · ${colaborador.departamento}`}
        icon={<Users className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-primary-glow"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl border-primary/30 text-primary hover:bg-primary/5"
              onClick={() => navigate(`/colaboradores/editar/${id}`)}
            >
              <Edit className="h-4 w-4 mr-1.5" /> Editar Perfil
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Mais ações do colaborador"
                  title="Mais ações do colaborador"
                  className="rounded-xl"
                >
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-xl">
                <DropdownMenuItem
                  className="gap-2 cursor-pointer"
                  onSelect={() =>
                    void exportarPDF(
                      `Ficha - ${colaborador.nome_completo}`,
                      [
                        { Campo: 'Nome', Valor: colaborador.nome_completo },
                        { Campo: 'CPF', Valor: colaborador.cpf ? pii.cpf(colaborador.cpf) : '—' },
                        { Campo: 'Cargo', Valor: colaborador.cargo || '—' },
                        { Campo: 'Departamento', Valor: colaborador.departamento || '—' },
                        { Campo: 'Status', Valor: colaborador.status || '—' },
                        { Campo: 'Admissão', Valor: colaborador.data_admissao || '—' },
                        {
                          Campo: 'Salário Base',
                          Valor: Number(colaborador.salario_base).toLocaleString('pt-BR', {
                            style: 'currency',
                            currency: 'BRL',
                          }),
                        },
                        { Campo: 'E-mail', Valor: colaborador.email ? pii.email(colaborador.email) : '—' },
                        {
                          Campo: 'Cidade/UF',
                          Valor: colaborador.cidade ? `${colaborador.cidade} - ${colaborador.uf ?? ''}` : '—',
                        },
                      ],
                      ['Campo', 'Valor']
                    )
                  }
                >
                  <FileText className="h-4 w-4" /> Exportar Ficha (PDF)
                </DropdownMenuItem>
                {colaborador.status === 'desligado' && (
                  <DropdownMenuItem className="gap-2 cursor-pointer" onSelect={() => setRecontratarAberto(true)}>
                    <UserPlus className="h-4 w-4" /> Recontratar Colaborador
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      >
        {/* Profile Header Summary */}
        <Card className="border shadow-elevated rounded-2xl overflow-hidden mb-6">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row gap-6 items-start md:items-center">
              <div className="relative group">
                <div className="h-24 w-24 rounded-3xl bg-muted flex items-center justify-center border-2 border-border overflow-hidden">
                  <UserIcon className="h-10 w-10 text-muted-foreground/30" />
                  {colaborador.foto_url && (
                    <img
                      src={colaborador.foto_url}
                      alt={colaborador.nome_completo}
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
              </div>

              <div className="flex-1 grid grid-cols-2 md:grid-cols-5 gap-6">
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Status</p>
                  <ColaboradorStatus status={colaborador.status} />
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Matrícula</p>
                  <p className="font-display font-semibold">{colaborador.matricula || '—'}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Matrícula</p>
                  <p className="font-display font-semibold">{colaborador.matricula || '—'}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-overline st text-muted-foreground">Admissão</p>
                  <p className="font-display font-semibold">{formatDate(colaborador.data_admissao)}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-overline st text-muted-foreground">Salário Atual</p>
                  <p className="font-display font-semibold text-primary">
                    {Number(colaborador.salario_base).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">CPF</p>
                  <p className="font-mono text-sm">{colaborador.cpf ? pii.cpf(colaborador.cpf) : '—'}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Master Tabs */}
        <Tabs value={activeMainTab} onValueChange={setActiveMainTab} className="space-y-6">
          {/* Indicador deslizante entre abas: a skin pronta do Dossiê
              (AnimatedDossieTabs.tsx), que já traz o `relative z-10` do
              trigger e o alinhamento em linha. Os 9 valores, ícones e
              rótulos são os mesmos de antes. */}
          <AnimatedDossieTabsList value={activeMainTab} onValueChange={setActiveMainTab}>
            <AnimatedDossieTabsTrigger value="geral" className={ABA_DOSSIE}>
              <Info className="h-4 w-4" /> Resumo
            </AnimatedDossieTabsTrigger>
            <AnimatedDossieTabsTrigger value="pessoal" className={ABA_DOSSIE}>
              <Users className="h-4 w-4" /> Pessoal
            </AnimatedDossieTabsTrigger>
            <AnimatedDossieTabsTrigger value="profissional" className={ABA_DOSSIE}>
              <Briefcase className="h-4 w-4" /> Carreira
            </AnimatedDossieTabsTrigger>
            <AnimatedDossieTabsTrigger value="jornada" className={ABA_DOSSIE}>
              <Clock className="h-4 w-4" /> Jornada & Ponto
            </AnimatedDossieTabsTrigger>
            <AnimatedDossieTabsTrigger value="financeiro" className={ABA_DOSSIE}>
              <Landmark className="h-4 w-4" /> Financeiro
            </AnimatedDossieTabsTrigger>
            <AnimatedDossieTabsTrigger value="documentos" className={ABA_DOSSIE}>
              <FileText className="h-4 w-4" /> Documentação
            </AnimatedDossieTabsTrigger>
            <AnimatedDossieTabsTrigger value="beneficios" className={ABA_DOSSIE}>
              <Gift className="h-4 w-4" /> Benefícios
            </AnimatedDossieTabsTrigger>
            <AnimatedDossieTabsTrigger value="historico" className={ABA_DOSSIE}>
              <HistoryIcon className="h-4 w-4" /> Histórico
            </AnimatedDossieTabsTrigger>
            <AnimatedDossieTabsTrigger value="timeline" className={ABA_DOSSIE}>
              <GitCommitVertical className="h-4 w-4" /> Timeline
            </AnimatedDossieTabsTrigger>
          </AnimatedDossieTabsList>

          <TabsContent value="geral">
            {activeMainTab === 'geral' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="md:col-span-2 border rounded-2xl overflow-hidden shadow-elevated">
                  <CardContent className="p-6 space-y-6">
                    <div className="flex items-center gap-2 text-heading">
                      <Info className="h-5 w-5 text-primary" /> Perfil Executivo
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <div className="p-4 bg-muted/20 rounded-2xl border border-border">
                          <p className="text-xs text-muted-foreground mb-1">Unidade / Local</p>
                          <p className="font-semibold flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                            {colaborador.cidade} - {colaborador.uf}
                          </p>
                        </div>
                        <div className="p-4 bg-muted/20 rounded-2xl border border-border">
                          <p className="text-xs text-muted-foreground mb-1">CBO / Cargo</p>
                          <p className="font-semibold">{colaborador.cargo}</p>
                        </div>
                      </div>
                      <div className="space-y-4">
                        <div className="p-4 bg-muted/20 rounded-2xl border border-border">
                          <p className="text-xs text-muted-foreground mb-1">Email Profissional</p>
                          <p className="font-semibold text-sm truncate">
                            {colaborador.email ? pii.email(colaborador.email) : 'Não informado'}
                          </p>
                        </div>
                        <div className="p-4 bg-muted/20 rounded-2xl border border-border">
                          <p className="text-xs text-muted-foreground mb-1">Gestor Direto</p>
                          <p className="font-semibold">Nenhum associado</p>
                        </div>
                      </div>
                    </div>
                    <div className="p-4 bg-primary/5 rounded-2xl border border-primary/10">
                      <p className="text-xs text-primary font-bold uppercase tracking-wider mb-2">
                        Observações Internas
                      </p>
                      <p className="text-sm text-muted-foreground italic">
                        "{colaborador.observacoes || 'Nenhuma observação registrada para este colaborador.'}"
                      </p>
                    </div>
                  </CardContent>
                </Card>
                <div className="space-y-6">
                  {pendenciasDetalhadas.length > 0 && (
                    <Card className="border border-warning/30 rounded-2xl overflow-hidden shadow-elevated">
                      <CardContent className="p-6 space-y-4">
                        <div className="flex items-center gap-2 text-heading">
                          <AlertTriangle className="h-5 w-5 text-warning" /> Pendências
                          <Badge variant="warning" size="sm" className="ml-auto">
                            {pendenciasDetalhadas.length}
                          </Badge>
                        </div>
                        <ul className="space-y-2">
                          {pendenciasDetalhadas.map((p) => (
                            <li key={p.texto} className="flex items-center gap-3 text-sm">
                              <p.icon
                                className={`h-4 w-4 shrink-0 ${p.severidade === 'alta' ? 'text-destructive' : 'text-warning'}`}
                              />
                              <span className="min-w-0">{p.texto}</span>
                            </li>
                          ))}
                        </ul>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => setPendenciasAberto(true)}
                        >
                          Ver detalhes
                        </Button>
                      </CardContent>
                    </Card>
                  )}

                  <Card className="border border-border rounded-2xl overflow-hidden shadow-elevated">
                    <CardContent className="p-6 space-y-6">
                      <div className="flex items-center gap-2 text-heading">
                        <Calendar className="h-5 w-5 text-primary" /> Próximos Eventos
                      </div>
                      {/* Dados REAIS de `useProximosEventos`. Antes isto era texto fixo
                        ("Período vence em 45 dias", "ASO em conformidade") — dizia
                        conformidade mesmo para quem tinha ASO vencido. O hook
                        distingue lista vazia de falha de carga (`isError`), e o
                        cartão respeita essa diferença: ver o comentário em
                        `ProximosEventosResultado`. */}
                      {proximosEventos.isError ? (
                        <p className="text-xs text-muted-foreground">
                          Não foi possível carregar os próximos eventos. A lista pode estar incompleta.
                        </p>
                      ) : eventosDetalhados.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          {proximosEventos.isLoading ? 'Carregando…' : 'Nenhum evento futuro identificado.'}
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {eventosDetalhados.slice(0, 3).map((e) => (
                            <div
                              key={`${e.titulo}-${e.dataFormatada}`}
                              className="flex items-center gap-3 p-3 rounded-xl border border-border bg-muted/20"
                            >
                              <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                                <e.icon className="h-4 w-4 text-primary" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold truncate">{e.titulo}</p>
                                <p className="text-[10px] text-muted-foreground">
                                  {e.dataFormatada}
                                  {e.quandoLabel ? ` · ${e.quandoLabel}` : ''}
                                </p>
                              </div>
                              <Badge variant={e.badge.tone} size="sm" className="shrink-0">
                                {e.badge.label}
                              </Badge>
                            </div>
                          ))}
                          <Button variant="outline" size="sm" className="w-full" onClick={() => setEventosAberto(true)}>
                            {eventosDetalhados.length > 3
                              ? `Ver todos os ${eventosDetalhados.length} eventos`
                              : 'Ver detalhes'}
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="pessoal">
            <Tabs value={activePessoalTab} onValueChange={setActivePessoalTab} className="space-y-4">
              <TabsList className="bg-transparent h-auto p-0 gap-4 border-b border-border rounded-none w-full justify-start overflow-x-auto no-scrollbar">
                <TabsTrigger
                  value="identificacao"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Identificação
                </TabsTrigger>
                <TabsTrigger
                  value="dependentes"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Dependentes
                </TabsTrigger>
                <TabsTrigger
                  value="emergencia"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Contatos de Emergência
                </TabsTrigger>
                <TabsTrigger
                  value="pcd"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  PCD
                </TabsTrigger>
                <TabsTrigger
                  value="estrangeiro"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Estrangeiro
                </TabsTrigger>
              </TabsList>
              {/* Resgatada da `muri`, onde mostrava CPF, RG, e-mail, telefone e
                  endereço SEM máscara (0 usos de usePiiMask). Aqui cada campo
                  passa pelo contrato de PII da main. Antes disso, nome social,
                  RG, estado civil, e-mail pessoal, CEP, logradouro e
                  complemento não apareciam em lugar nenhum do dossiê — só
                  abrindo o formulário de edição. */}
              <TabsContent value="identificacao">
                {activePessoalTab === 'identificacao' && <DadosPessoaisTab colaborador={colaborador} />}
              </TabsContent>
              <TabsContent value="dependentes">
                {activePessoalTab === 'dependentes' && <DependentesTab colaboradorId={id!} />}
              </TabsContent>
              <TabsContent value="emergencia">
                {activePessoalTab === 'emergencia' && <EmergenciaTab colaboradorId={id!} />}
              </TabsContent>
              <TabsContent value="pcd">{activePessoalTab === 'pcd' && <PCDTab colaboradorId={id!} />}</TabsContent>
              <TabsContent value="estrangeiro">
                {activePessoalTab === 'estrangeiro' && <EstrangeiroTab colaboradorId={id!} />}
              </TabsContent>
            </Tabs>
          </TabsContent>

          <TabsContent value="profissional">
            <Tabs value={activeProfissionalTab} onValueChange={setActiveProfissionalTab} className="space-y-4">
              <TabsList className="bg-transparent h-auto p-0 gap-4 border-b border-border rounded-none w-full justify-start overflow-x-auto no-scrollbar">
                <TabsTrigger
                  value="trabalho"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Trabalho &amp; Hierarquia
                </TabsTrigger>
                <TabsTrigger
                  value="historico"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Histórico Salarial
                </TabsTrigger>
                <TabsTrigger
                  value="contratos"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Contratos
                </TabsTrigger>
                <TabsTrigger
                  value="experiencia"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Experiência Anterior
                </TabsTrigger>
                <TabsTrigger
                  value="formacao"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Formação
                </TabsTrigger>
                <TabsTrigger
                  value="desenvolvimento"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Desenvolvimento
                </TabsTrigger>
                <TabsTrigger
                  value="aso"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  ASO / Exames
                </TabsTrigger>
                <TabsTrigger
                  value="sst"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  SST
                </TabsTrigger>
              </TabsList>
              <TabsContent value="trabalho">
                {activeProfissionalTab === 'trabalho' && <TrabalhoHierarquiaTab colaboradorId={id!} />}
              </TabsContent>
              <TabsContent value="historico">
                {activeProfissionalTab === 'historico' && <HistoricoSalarialTab colaboradorId={id!} />}
              </TabsContent>
              <TabsContent value="contratos">
                {activeProfissionalTab === 'contratos' && <HistoricoContratosTab colaboradorId={id!} />}
              </TabsContent>
              <TabsContent value="experiencia">
                {activeProfissionalTab === 'experiencia' && <ExperienciaTab colaboradorId={id!} />}
              </TabsContent>
              <TabsContent value="formacao">
                {activeProfissionalTab === 'formacao' && <FormacaoTab colaboradorId={id!} />}
              </TabsContent>
              <TabsContent value="desenvolvimento">
                {activeProfissionalTab === 'desenvolvimento' && <DesenvolvimentoResumoTab colaboradorId={id!} />}
              </TabsContent>
              <TabsContent value="aso">{activeProfissionalTab === 'aso' && <ASOTab colaboradorId={id!} />}</TabsContent>
              <TabsContent value="sst">
                {activeProfissionalTab === 'sst' && <SSTResumoTab colaboradorId={id!} />}
              </TabsContent>
            </Tabs>
          </TabsContent>

          <TabsContent value="jornada">
            <Tabs value={activeJornadaTab} onValueChange={setActiveJornadaTab} className="space-y-4">
              <TabsList className="bg-transparent h-auto p-0 gap-4 border-b border-border rounded-none w-full justify-start overflow-x-auto no-scrollbar">
                <TabsTrigger
                  value="ponto"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Jornada &amp; Ponto
                </TabsTrigger>
                <TabsTrigger
                  value="ferias"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Férias &amp; Afastamentos
                </TabsTrigger>
              </TabsList>
              <TabsContent value="ponto">
                {activeJornadaTab === 'ponto' && <JornadaPontoTab colaboradorId={id!} />}
              </TabsContent>
              <TabsContent value="ferias">
                {activeJornadaTab === 'ferias' && (
                  <div className="space-y-8">
                    <FeriasResumoTab colaboradorId={id!} />
                    {/* A sub-aba se chama "Ferias & Afastamentos" e mostrava SO
                        ferias — o rotulo prometia afastamento e a tela nao
                        entregava nenhum. Componente resgatado da `muri`. */}
                    <AfastamentosTab colaboradorId={id!} />
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </TabsContent>

          <TabsContent value="financeiro">
            {/*
              Resumo cross-aba antes das sub-abas: ate aqui a aba Financeiro
              eram tres tabelas, e o RH nao via em lugar nenhum salario base,
              total de beneficios, desconto em folha, competencia do ultimo
              holerite nem o alerta de "nenhuma conta principal" / "mais de uma
              conta principal" — erro que hoje passa batido e vai parar na
              folha. Reusa as MESMAS query keys das sub-abas, entao o React
              Query dedupa: nenhuma chamada extra a rede.
            */}
            <div className="space-y-4 mb-4">
              <FinanceiroKpiRow colaboradorId={id!} colaborador={colaborador} />
              <div className="grid gap-4 lg:grid-cols-2">
                <ResumoRemuneracaoCard colaboradorId={id!} colaborador={colaborador} />
                <HoleritesPreviewCard colaboradorId={id!} onVerTodos={() => setActiveFinanceiroTab('holerites')} />
              </div>
              <FinanceiroPendenciasCard colaboradorId={id!} />
            </div>
            <Tabs value={activeFinanceiroTab} onValueChange={setActiveFinanceiroTab} className="space-y-4">
              <TabsList className="bg-transparent h-auto p-0 gap-4 border-b border-border rounded-none w-full justify-start">
                <TabsTrigger
                  value="contas"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Contas Bancárias
                </TabsTrigger>
                <TabsTrigger
                  value="aquisitivos"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Períodos Aquisitivos
                </TabsTrigger>
                <TabsTrigger
                  value="holerites"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Holerites
                </TabsTrigger>
              </TabsList>
              <TabsContent value="contas">
                {activeFinanceiroTab === 'contas' && <ContasBancariasTab colaboradorId={id!} />}
              </TabsContent>
              <TabsContent value="aquisitivos">
                {activeFinanceiroTab === 'aquisitivos' && <AquisitivosTab colaboradorId={id!} />}
              </TabsContent>
              <TabsContent value="holerites">
                {activeFinanceiroTab === 'holerites' && <HoleritesTab colaboradorId={id!} />}
              </TabsContent>
            </Tabs>
          </TabsContent>

          <TabsContent value="documentos">
            <Tabs value={activeDocumentosTab} onValueChange={setActiveDocumentosTab} className="space-y-4">
              <TabsList className="bg-transparent h-auto p-0 gap-4 border-b border-border rounded-none w-full justify-start">
                <TabsTrigger
                  value="compliance"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Compliance
                </TabsTrigger>
                <TabsTrigger
                  value="pessoais"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Documentos Pessoais
                </TabsTrigger>
                <TabsTrigger
                  value="anotacoes"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Anotações Internas
                </TabsTrigger>
                <TabsTrigger
                  value="estagiario"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Dados Estagiário
                </TabsTrigger>
                <TabsTrigger
                  value="customizados"
                  className="data-[state=active]:border-primary border-b-2 border-transparent rounded-none px-1 pb-2 shadow-none bg-transparent"
                >
                  Campos Personalizados
                </TabsTrigger>
              </TabsList>
              <TabsContent value="compliance">
                {activeDocumentosTab === 'compliance' && (
                  <div className="space-y-8">
                    <DocumentosComplianceResumoTab colaboradorId={id!} />
                    <ComplianceTab colaboradorId={id!} />
                  </div>
                )}
              </TabsContent>
              <TabsContent value="pessoais">
                {activeDocumentosTab === 'pessoais' && (
                  <div className="space-y-8">
                    <DocumentosPessoaisTab colaboradorId={id!} />
                    <ColaboradorDocuments colaboradorId={id!} />
                  </div>
                )}
              </TabsContent>
              <TabsContent value="anotacoes">
                {activeDocumentosTab === 'anotacoes' && <AnotacoesTab colaboradorId={id!} />}
              </TabsContent>
              <TabsContent value="estagiario">
                {activeDocumentosTab === 'estagiario' && <EstagiarioTab colaboradorId={id!} />}
              </TabsContent>
              <TabsContent value="customizados">
                {activeDocumentosTab === 'customizados' && <CamposCustomizadosTab colaboradorId={id!} />}
              </TabsContent>
            </Tabs>
          </TabsContent>

          <TabsContent value="beneficios">
            {activeMainTab === 'beneficios' && <BeneficiosTab colaboradorId={id!} />}
          </TabsContent>

          <TabsContent value="historico">
            {activeMainTab === 'historico' && <ColaboradorHistory colaboradorId={id!} />}
          </TabsContent>

          <TabsContent value="timeline">
            {activeMainTab === 'timeline' && (
              <HistoricoColaborador
                colaboradorId={id!}
                proximosEventos={proximosEventos.eventos}
                proximosEventosIndisponiveis={proximosEventos.isError}
              />
            )}
          </TabsContent>
        </Tabs>
      </PageLayout>

      <RecontratarColaboradorDialog
        colaborador={colaborador}
        open={recontratarAberto}
        onOpenChange={setRecontratarAberto}
      />

      <PendenciasDialog open={pendenciasAberto} onOpenChange={setPendenciasAberto} pendencias={pendenciasDetalhadas} />

      <ProximosEventosDialog open={eventosAberto} onOpenChange={setEventosAberto} eventos={eventosDetalhados} />
    </>
  );
}
