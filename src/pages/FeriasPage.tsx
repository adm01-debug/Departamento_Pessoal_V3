import { PageTitle } from '@/components/PageTitle';
import { useState, useId } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageLayout } from '@/components/layout';
import { DataTableToolbar } from '@/components/ui/data-table-toolbar';
import { EmptyList } from '@/components/ui/empty-state';
import { TableSkeleton } from '@/components/ui/module-skeleton';
import {
  FeriasKPIs,
  FeriasTable,
  FeriasDashboard,
  FeriasInsights,
  FeriasAlertasPagamentoCard,
  FeriasAlertasCriticosCard,
  FeriasReconciliacaoCard,
  FeriasReconciliacaoHistoricoCard,
  FeriasForm,
} from '@/components/ferias';
import { FeriasColetivasTab } from '@/components/ferias/FeriasColetivasTab';
import { FeriasParaDecidir } from '@/components/ferias/FeriasParaDecidir';
import { AusenciasDaEquipe } from '@/components/ferias/AusenciasDaEquipe';
import { PedidosDaEquipe } from '@/components/equipe/PedidosDaEquipe';
import { FeriasRelatorioDialog } from '@/components/ferias/FeriasRelatorioDialog';
import { HorasSemPontoDialog } from '@/components/ferias/HorasSemPontoDialog';
import { useFerias } from '@/hooks/useFerias';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { useQuery } from '@tanstack/react-query';
import { colaboradorService } from '@/services';
import { useFeriasAprovacao } from '@/hooks/useFeriasAprovacao';
import { useEmpresas } from '@/hooks/useEmpresas';
import { useAuth } from '@/contexts';
import { useDataAccessLog } from '@/hooks/useDataAccessLog';
import {
  Calendar,
  Calculator,
  Loader2,
  List,
  CalendarDays,
  History,
  LayoutDashboard,
  FileDown,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { loggerService } from '@/services/loggerService';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CalendarioFerias } from '@/components/ferias/CalendarioFerias';
import { GerenciamentoPeriodos } from '@/components/ferias/GerenciamentoPeriodos';
import { FeriasSaldoReport } from '@/components/ferias/FeriasSaldoReport';
import { calculoFerias, toFeriasCalcView, type CalculoFeriasResult } from '@/utils/calculoFerias';
import { currentCompetenciaLocal } from '@/utils/dateLocal';
import type { UiRecord } from '@/types/uiRecord';
import type { Ferias } from '@/types/entities';
import { format } from 'date-fns';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
const statusOptions = [
  { value: 'pendente', label: 'Pendente' },
  { value: 'aprovada', label: 'Aprovada' },
  { value: 'rejeitada', label: 'Rejeitada' },
  { value: 'em_gozo', label: 'Em Gozo' },
  { value: 'concluida', label: 'Concluída' },
  { value: 'cancelada', label: 'Cancelada' },
];

export default function FeriasPage() {
  const [aba, setAba] = useAbaNaUrl('dashboard', ['dashboard', 'solicitacoes', 'calendario', 'periodos', 'coletivas']);
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const { empresaAtual } = useEmpresas();
  const { isAdmin, hasRole } = useAuth();
  // RLS de `ferias` só permite INSERT com pode_gerir_rh (admin ou RH da empresa).
  const podeSolicitar = isAdmin || hasRole('rh');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;
  const [openCalc, setOpenCalc] = useState(false);
  const [calcLoading, setCalcLoading] = useState(false);
  const [refreshLoading, setRefreshLoading] = useState(false);
  const [calcForm, setCalcForm] = useState({ salario: '', diasFerias: '30', diasAbono: '0' });
  const [calcResult, setCalcResult] = useState<UiRecord | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [openSolicitarManual, setOpenSolicitar] = useState(false);
  // Derivado da URL (não só no mount): o atalho "Solicitar Férias" abre o diálogo mesmo já estando em /ferias.
  const openSolicitar = podeSolicitar && (openSolicitarManual || searchParams.get('solicitar') === '1');
  const { ferias, totalCount, isLoading, isFetching, isError, refetch, create, isCreating } = useFerias({
    page,
    limit,
    search: search.length >= 3 ? search : undefined,
    status: statusFilter,
  });

  useDataAccessLog('ferias', empresaAtual?.id, empresaAtual?.id);

  // Mapa id → nome para o cartão de alertas de pagamento não expor o id interno.
  const { data: colaboradores = [] } = useQuery({
    queryKey: ['colaboradores', empresaAtual?.id],
    queryFn: () => colaboradorService.list(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });
  const nomesColaboradores = Object.fromEntries(
    colaboradores.map((c) => [c.id, c.nome_completo ?? 'Colaborador sem nome'])
  );

  const {
    aprovarGestor,
    aprovarRH,
    enviarContabilidade,
    rejeitar,
    cancelar,
    rejeitando,
    cancelando,
    pontoIncompleto,
    cancelarPontoIncompleto,
    aprovandoRH,
  } = useFeriasAprovacao();
  /** Solicitação escolhida para rejeitar/cancelar: o diálogo só abre com clique explícito. */
  const [rejeitarAlvo, setRejeitarAlvo] = useState<Ferias | null>(null);
  const [cancelarAlvo, setCancelarAlvo] = useState<Ferias | null>(null);

  const handleOpenSolicitar = (open: boolean) => {
    setOpenSolicitar(open);
    if (!open && searchParams.has('solicitar')) {
      const next = new URLSearchParams(searchParams);
      next.delete('solicitar');
      setSearchParams(next, { replace: true });
    }
  };

  const handleRefresh = async () => {
    if (!empresaAtual?.id) return;
    setRefreshLoading(true);
    try {
      const result = await refetch();
      if (result.error) throw result.error;
      toast.success('Dados de férias atualizados');
    } catch {
      toast.error('Falha ao atualizar os dados de férias');
    } finally {
      setRefreshLoading(false);
    }
  };

  const handleCalcFerias = async () => {
    // Instant client-side calculation for better UX
    let instant: CalculoFeriasResult;
    try {
      instant = calculoFerias.calcular({
        salarioBase: parseFloat(calcForm.salario) || 0,
        diasFerias: parseInt(calcForm.diasFerias) || 30,
        diasAbono: parseInt(calcForm.diasAbono) || 0,
        competencia: currentCompetenciaLocal(),
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível calcular as férias');
      return;
    }
    setCalcLoading(true);
    setCalcResult(toFeriasCalcView(instant as unknown as Record<string, unknown>) as UiRecord);

    try {
      // Refresh with authoritative backend calculation
      const result = await edgeFunctionsService.calcularFerias({
        salario_base: parseFloat(calcForm.salario) || 0,
        dias_ferias: parseInt(calcForm.diasFerias) || 30,
        dias_abono: parseInt(calcForm.diasAbono) || 0,
      });
      // `retryWithIdempotency` envolve a resposta da edge em `{ data, attempts, ... }`:
      // sem desembrulhar `.data` o card nunca enxergava os valores calculados no servidor.
      const payload = (result as { data?: unknown })?.data ?? result;
      setCalcResult(toFeriasCalcView(payload as Record<string, unknown>) as UiRecord);
      toast.success('Cálculo validado pelo servidor');
    } catch (err) {
      void loggerService.error(
        'Erro no cálculo server-side de férias',
        { empresaId: empresaAtual?.id },
        err instanceof Error ? err : new Error(String(err))
      );
    } finally {
      setCalcLoading(false);
    }
  };

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const stats = {
    total: totalCount,
    pendentes:
      ferias?.filter((s) => s.status === 'solicitada' || s.status === 'em_analise' || s.status === 'pendente_aprovacao')
        .length || 0, // This is local but we might want global stats
    aprovadas: ferias?.filter((s) => s.status === 'aprovada' || s.aprovado_rh).length || 0,
    emGozo: ferias?.filter((s) => s.status === 'em_gozo').length || 0,
    abonoPecuniario: ferias?.filter((s) => s.abono_pecuniario).length || 0,
    vencidas: ferias?.filter((s) => s.status === 'vencida').length || 0,
  };

  return (
    <>
      <PageTitle title="Férias" description="Gestão de férias dos colaboradores" />
      <PageLayout
        title="Férias"
        description="Gestão de férias com workflow de aprovação em 3 níveis"
        icon={<Calendar className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary-glow to-primary"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {podeSolicitar && (
              <>
                <Button
                  size="sm"
                  className="rounded-xl gap-1.5 font-body "
                  onClick={() => handleOpenSolicitar(true)}
                  disabled={!empresaAtual?.id}
                >
                  <Plus className="h-4 w-4" /> Solicitar Férias
                </Button>
                <FeriasForm
                  open={openSolicitar}
                  onOpenChange={handleOpenSolicitar}
                  onSubmit={create}
                  isSubmitting={isCreating}
                />
              </>
            )}
            <Button size="sm" variant="outline" className="rounded-xl gap-1.5 font-body" asChild>
              <Link to="/ferias/programacao">
                <CalendarDays className="h-4 w-4" /> Programação Anual
              </Link>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="rounded-xl gap-1.5 font-body"
              onClick={handleRefresh}
              disabled={refreshLoading}
            >
              {refreshLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Atualizar dados
            </Button>
            <FeriasRelatorioDialog stats={stats} data={ferias} filters={{ search, status: statusFilter }} />
            <Dialog open={openCalc} onOpenChange={setOpenCalc}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline" className="rounded-xl gap-1.5 font-body">
                  <Calculator className="h-4 w-4" />
                  Simulador
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <Calculator className="h-5 w-5" /> Simulador de Férias
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="font-body" htmlFor={`sal-rio-base-r-label-${uid}`}>
                      Salário Base (R$)
                    </Label>
                    <Input
                      type="number"
                      placeholder="Ex.: 5000,00"
                      value={calcForm.salario}
                      onChange={(e) => setCalcForm((p) => ({ ...p, salario: e.target.value }))}
                      className="rounded-xl"
                      id={`sal-rio-base-r-label-${uid}`}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="font-body" htmlFor={`dias-de-f-rias-label-${uid}`}>
                        Dias de Férias
                      </Label>
                      <Input
                        type="number"
                        min="1"
                        max="30"
                        value={calcForm.diasFerias}
                        onChange={(e) => setCalcForm((p) => ({ ...p, diasFerias: e.target.value }))}
                        className="rounded-xl"
                        id={`dias-de-f-rias-label-${uid}`}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="font-body" htmlFor={`dias-abono-label-${uid}`}>
                        Dias Abono
                      </Label>
                      <Input
                        type="number"
                        min="0"
                        max="10"
                        value={calcForm.diasAbono}
                        onChange={(e) => setCalcForm((p) => ({ ...p, diasAbono: e.target.value }))}
                        className="rounded-xl"
                        id={`dias-abono-label-${uid}`}
                      />
                    </div>
                  </div>
                  <Button
                    onClick={handleCalcFerias}
                    disabled={calcLoading || !calcForm.salario}
                    className="w-full rounded-xl font-body"
                  >
                    {calcLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Calculator className="h-4 w-4 mr-2" />
                    )}
                    Calcular
                  </Button>
                  {calcResult && (
                    <Card className="border rounded-xl">
                      <CardContent className="p-4 space-y-2 text-sm font-body">
                        {calcResult.ferias_brutas != null && (
                          <div className="flex justify-between">
                            <span>Férias Brutas:</span>
                            <span className="font-bold">{fmt(calcResult.ferias_brutas)}</span>
                          </div>
                        )}
                        {calcResult.terco_constitucional != null && (
                          <div className="flex justify-between">
                            <span>1/3 Constitucional:</span>
                            <span className="font-bold">{fmt(calcResult.terco_constitucional)}</span>
                          </div>
                        )}
                        {calcResult.abono_pecuniario != null && calcResult.abono_pecuniario > 0 && (
                          <div className="flex justify-between">
                            <span>Abono Pecuniário:</span>
                            <span className="font-bold">{fmt(calcResult.abono_pecuniario)}</span>
                          </div>
                        )}
                        {calcResult.inss != null && (
                          <div className="flex justify-between">
                            <span>INSS:</span>
                            <span className="text-destructive">-{fmt(calcResult.inss)}</span>
                          </div>
                        )}
                        {calcResult.irrf != null && (
                          <div className="flex justify-between">
                            <span>IRRF:</span>
                            <span className="text-destructive">-{fmt(calcResult.irrf)}</span>
                          </div>
                        )}
                        {calcResult.liquido != null && (
                          <div className="border-t border-border pt-2 flex justify-between text-base font-bold">
                            <span>Líquido:</span>
                            <span className="text-primary">{fmt(calcResult.liquido)}</span>
                          </div>
                        )}
                        {calcResult.aviso_provisorio && (
                          <p role="alert" className="font-medium text-warning">
                            {calcResult.aviso_provisorio}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          </div>
        }
      >
        <FeriasKPIs stats={stats} />

        <Tabs value={aba} onValueChange={setAba} className="space-y-6">
          {' '}
          <TabsList className="p-1">
            <TabsTrigger value="dashboard" className="gap-2 font-display">
              <LayoutDashboard className="h-4 w-4" /> Dashboard
            </TabsTrigger>
            <TabsTrigger value="solicitacoes" className="gap-2 font-display">
              <List className="h-4 w-4" /> Solicitações
            </TabsTrigger>
            <TabsTrigger value="calendario" className="gap-2 font-display">
              <CalendarDays className="h-4 w-4" /> Calendário
            </TabsTrigger>
            <TabsTrigger value="periodos" className="gap-2 font-display">
              <History className="h-4 w-4" /> Períodos Aquisitivos
            </TabsTrigger>
            <TabsTrigger value="coletivas" className="gap-2 font-display">
              <FileDown className="h-4 w-4" /> Coletivas
            </TabsTrigger>
          </TabsList>
          <TabsContent value="dashboard" className="space-y-6">
            <FeriasAlertasCriticosCard />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <FeriasAlertasPagamentoCard nomesColaboradores={nomesColaboradores} /> <FeriasReconciliacaoCard />
            </div>
            <FeriasReconciliacaoHistoricoCard />
            <FeriasSaldoReport />
            <FeriasDashboard data={ferias} />
          </TabsContent>
          <TabsContent value="solicitacoes" className="space-y-6">
            <FeriasParaDecidir />
            <DataTableToolbar
              search={search}
              onSearchChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              searchPlaceholder="Buscar colaborador..."
              filters={[
                {
                  key: 'status',
                  label: 'Status',
                  options: statusOptions,
                  value: statusFilter,
                  onChange: (value) => {
                    setStatusFilter(value);
                    setPage(1);
                  },
                },
              ]}
              onClearFilters={() => {
                setStatusFilter('');
                setSearch('');
                setPage(1);
              }}
            />

            {isLoading ? (
              <TableSkeleton rows={6} columns={7} />
            ) : isError ? (
              <div>
                <EstadoErroConsulta
                  variante="compacto"
                  titulo="Falha ao carregar as solicitações de férias"
                  onTentarNovamente={() => void refetch()}
                />
              </div>
            ) : !ferias?.length ? (
              <EmptyList entityName="solicitação de férias" />
            ) : (
              <>
                <div className="relative">
                  {isFetching && ferias.length > 0 && (
                    <div className="absolute inset-0 bg-background/40 backdrop-blur-[1px] z-10 flex items-center justify-center rounded-2xl">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    </div>
                  )}
                  <FeriasTable
                    data={ferias}
                    onAprovarGestor={(id) => aprovarGestor(id)}
                    onAprovarRH={(id) => aprovarRH(id)}
                    onEnviarContabilidade={(id) => enviarContabilidade(id)}
                    onRejeitar={(id) => setRejeitarAlvo(ferias.find((f) => f.id === id) ?? null)}
                    onCancelar={(id) => setCancelarAlvo(ferias.find((f) => f.id === id) ?? null)}
                  />
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 px-2">
                  <p className="text-xs text-muted-foreground order-2 sm:order-1">
                    Mostrando <span className="font-bold text-foreground">{(page - 1) * limit + 1}</span> a{' '}
                    <span className="font-bold text-foreground">{Math.min(page * limit, totalCount)}</span> de{' '}
                    <span className="font-bold text-foreground">{totalCount}</span> solicitações
                  </p>
                  <div className="flex items-center gap-2 order-1 sm:order-2">
                    <div className="flex items-center gap-1">
                      <Button
                        aria-label="Primeira página"
                        variant="outline"
                        size="sm"
                        className="h-8 w-8 p-0 rounded-lg hover:bg-primary/5 hover:text-primary transition-colors"
                        onClick={() => setPage(1)}
                        disabled={page === 1}
                        title="Primeira página"
                      >
                        <ChevronsLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-lg gap-1 px-3 hover:bg-primary/5 hover:text-primary transition-colors font-body"
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={page === 1}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Anterior
                      </Button>

                      <div className="flex items-center gap-1 mx-2">
                        {(() => {
                          const totalPages = Math.ceil(totalCount / limit);
                          const pages = [];
                          let startPage = Math.max(1, page - 2);
                          const endPage = Math.min(totalPages, startPage + 4);

                          if (endPage - startPage < 4) {
                            startPage = Math.max(1, endPage - 4);
                          }

                          for (let i = startPage; i <= endPage; i++) {
                            pages.push(
                              <Button
                                key={i}
                                variant={page === i ? 'default' : 'outline'}
                                size="sm"
                                className={`h-8 w-8 p-0 rounded-lg transition-all font-body ${
                                  page === i
                                    ? 'shadow-md shadow-primary/20 border-none text-white'
                                    : 'hover:bg-primary/5 hover:text-primary'
                                }`}
                                onClick={() => setPage(i)}
                              >
                                {i}
                              </Button>
                            );
                          }
                          return pages;
                        })()}
                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-lg gap-1 px-3 hover:bg-primary/5 hover:text-primary transition-colors font-body"
                        onClick={() => setPage((p) => p + 1)}
                        disabled={page * limit >= totalCount}
                      >
                        Próxima
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                      <Button
                        aria-label="Última página"
                        variant="outline"
                        size="sm"
                        className="h-8 w-8 p-0 rounded-lg hover:bg-primary/5 hover:text-primary transition-colors"
                        onClick={() => setPage(Math.ceil(totalCount / limit))}
                        disabled={page * limit >= totalCount}
                        title="Última página"
                      >
                        <ChevronsRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </>
            )}
            <PedidosDaEquipe tipos={['programacao_ferias', 'ajuste_ponto', 'hora_extra']} titulo="Pedidos da equipe" />
          </TabsContent>
          <TabsContent value="calendario">
            {' '}
            <div className="grid gap-6">
              <CalendarioFerias />
              <AusenciasDaEquipe />
            </div>
          </TabsContent>
          <TabsContent value="periodos">
            <div className="grid gap-6">
              <GerenciamentoPeriodos />
            </div>
          </TabsContent>
          <TabsContent value="coletivas">
            <FeriasColetivasTab />
          </TabsContent>
        </Tabs>

        <FeriasInsights stats={stats} />
      </PageLayout>

      <ConfirmDialog
        trigger={<span className="hidden" aria-hidden="true" />}
        titulo={
          rejeitarAlvo
            ? `Rejeitar as férias de ${nomeColaborador(rejeitarAlvo)} (${periodoFerias(rejeitarAlvo)})?`
            : 'Rejeitar solicitação de férias?'
        }
        descricao="A solicitação muda de situação assim que você confirmar."
        textoConfirmar="Rejeitar férias"
        textoCancelar="Voltar"
        pendente={!!rejeitarAlvo && rejeitando}
        abertoExterno={!!rejeitarAlvo}
        onAbertoExternoChange={(aberto) => {
          if (!aberto) setRejeitarAlvo(null);
        }}
        onConfirm={async () => {
          if (!rejeitarAlvo) return;
          try {
            await rejeitar(rejeitarAlvo.id);
          } finally {
            setRejeitarAlvo(null);
          }
        }}
      />

      <ConfirmDialog
        trigger={<span className="hidden" aria-hidden="true" />}
        titulo={
          cancelarAlvo
            ? `Cancelar as férias de ${nomeColaborador(cancelarAlvo)} (${periodoFerias(cancelarAlvo)})?`
            : 'Cancelar solicitação de férias?'
        }
        descricao="A solicitação muda de situação assim que você confirmar."
        textoConfirmar="Cancelar férias"
        textoCancelar="Voltar"
        pendente={!!cancelarAlvo && cancelando}
        abertoExterno={!!cancelarAlvo}
        onAbertoExternoChange={(aberto) => {
          if (!aberto) setCancelarAlvo(null);
        }}
        onConfirm={async () => {
          if (!cancelarAlvo) return;
          try {
            await cancelar(cancelarAlvo.id);
          } finally {
            setCancelarAlvo(null);
          }
        }}
      />

      {pontoIncompleto && (
        <HorasSemPontoDialog
          key={pontoIncompleto.id}
          mensagem={pontoIncompleto.mensagem}
          isPending={aprovandoRH}
          onCancelar={cancelarPontoIncompleto}
          onConfirmar={(horas) => aprovarRH(pontoIncompleto.id, horas)}
        />
      )}
    </>
  );
}

function nomeColaborador(f: Ferias) {
  return f.colaborador?.nome_completo?.trim() || 'colaborador sem nome';
}

function periodoFerias(f: Ferias) {
  const de = f.data_inicio ? format(new Date(f.data_inicio), 'dd/MM/yyyy') : 'data a definir';
  const ate = f.data_fim ? format(new Date(f.data_fim), 'dd/MM/yyyy') : 'data a definir';
  return `${de} a ${ate}`;
}
