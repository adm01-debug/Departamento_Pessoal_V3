import { PageTitle } from '@/components/PageTitle';
import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Upload, RefreshCw, Shield, Loader2, Banknote, Lock } from 'lucide-react';
import { edgeFunctionsService, isDefinitiveIdempotencyFailure } from '@/services/edgeFunctionsService';
import { useStepUpMfa, isAal2Required } from '@/hooks/useStepUpMfa';
import { MfaStepUpDialog } from '@/components/MfaStepUpDialog';
import { folhaPagamentoService } from '@/services/folhaPagamentoService';
import { PageLayout } from '@/components/layout';
import { LancamentosDialog } from '@/components/folha/LancamentosDialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { COMPETENCIAS_COMPARADAS } from '@/components/folha/variacaoProventos';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useEmpresas } from '@/hooks/useEmpresas';
import type { EncargosEmpresa } from '@/lib/encargosPatronais';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { useDataAccessLog } from '@/hooks/useDataAccessLog';
import { safeErrorMessage } from '@/utils/safeError';
import { EdgeFunctionInvokeError } from '@/services/edgeFunctionsService';
import { mensagemFechamento, codigoDoErro } from '@/utils/folha/mensagensFechamento';
import { formatCurrency } from '@/utils/format';
<<<<<<< HEAD
import { ForaDaFolhaAviso } from '@/components/folha/ForaDaFolhaAviso';
import { DivisorHoraCard } from '@/components/settings/DivisorHoraCard';
||||||| 451674af61
=======
import { FeriasSemAprovacaoAviso } from '@/components/folha/FeriasSemAprovacaoAviso';
import { LiquidoNegativoCard } from '@/components/folha/LiquidoNegativoCard';
import { ForaDaFolhaAviso } from '@/components/folha/ForaDaFolhaAviso';
import { DivisorHoraCard } from '@/components/settings/DivisorHoraCard';
>>>>>>> origin/claude/feat-lote3-261229-1055
import { Card, CardContent } from '@/components/ui/card';
import {
  FolhaKPIs,
  FolhaPipeline,
  FolhaValidationAlerts,
  FolhaComposicao,
  Simulador13Dialog,
  SimuladorWhatIf,
  CNABDialog,
  RelatorioContabilDialog,
  RubricasDialog,
  CalculoFolhaWizard,
  PagamentoBancarioWizard,
  FolhaAuditTimeline,
  FolhaDashboard,
  FolhaESocialSync,
  RecalculoProvisorioCard,
} from '@/components/folha';
import {
  buildFolhaResumo,
  podeEncerrarFolha,
  podeReabrirFolha,
  type FolhaCabecalhoResumo,
  type FolhaResumo,
} from './folhaResumo';
import { ReabrirFolhaDialog } from '@/components/folha/ReabrirFolhaDialog';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

/* ─── Helpers ─── */
function gerarCompetencias(): string[] {
  const competencias: string[] = [];
  const hoje = new Date();
  for (let i = -12; i <= 2; i++) {
    const data = new Date(hoje.getFullYear(), hoje.getMonth() + i, 1);
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    competencias.push(`${mes}/${data.getFullYear()}`);
  }
  return competencias.reverse();
}

function getCompetenciaAtual(): string {
  const hoje = new Date();
  return `${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`;
}

/* ─── Data Hook ─── */
function useFolhaResumo(competencia: string, empresaId?: string, encargos?: EncargosEmpresa | null) {
  return useQuery<FolhaResumo>({
    queryKey: ['folha-resumo', competencia, empresaId],
    queryFn: async () => {
      const [mes, ano] = competencia.split('/');
      const competenciaDB = `${ano}-${mes}`;

      // Start from the unique, tenant-scoped header. Filtering an embedded
      // relation from folha_itens does not constrain the root rows in
      // PostgREST unless an inner embed is explicitly used, which previously
      // made dashboard totals susceptible to unrelated items.
      const { data, error } = await supabase
        .from('folhas_pagamento')
        .select(
          `
          id,
          status,
          alerta_calculo,
          folha_itens(
            folha_id,
            total_proventos,
            total_descontos,
            inss_mes,
            irrf_mes,
            fgts_mes,
            detalhes
          )
        `
        )
        .eq('empresa_id', empresaId!)
        .eq('competencia', competenciaDB)
        .eq('tipo', 'mensal')
        .maybeSingle();

      if (error) throw error;

      return buildFolhaResumo(data as FolhaCabecalhoResumo | null, encargos);
    },
    enabled: !!empresaId,
    staleTime: 2 * 60 * 1000,
  });
}

/**
 * Totais de proventos das competências anteriores já finalizadas (`fechada` ou
 * `paga`), da mais recente para a mais antiga. Alimenta o alerta de variação
 * atípica em FolhaValidationAlerts.
 */
function useProventosAnteriores(competencia: string, empresaId?: string) {
  return useQuery<number[]>({
    queryKey: ['folha-proventos-anteriores', competencia, empresaId],
    queryFn: async () => {
      const [mes, ano] = competencia.split('/');
      const competenciaDB = `${ano}-${mes}`;

      const { data, error } = await supabase
        .from('folhas_pagamento')
        .select('competencia, total_proventos')
        .eq('empresa_id', empresaId!)
        .eq('tipo', 'mensal')
        .in('status', ['fechada', 'paga'])
        .lt('competencia', competenciaDB)
        .order('competencia', { ascending: false })
        .limit(COMPETENCIAS_COMPARADAS);

      if (error) throw error;
      return (data ?? []).map((f) => Number(f.total_proventos ?? 0)).filter((v) => Number.isFinite(v) && v > 0);
    },
    enabled: !!empresaId,
    staleTime: 5 * 60 * 1000,
  });
}

/* ─── Main Page ─── */
export default function FolhaPagamentoPage() {
  const { empresaAtual } = useEmpresas();
  const navigate = useNavigate();
  const competencias = useMemo(() => gerarCompetencias(), []);
  const [competencia, setCompetencia] = useState(getCompetenciaAtual());
  const {
    data: resumo,
    isLoading,
    refetch,
    isError: erroResumo,
  } = useFolhaResumo(competencia, empresaAtual?.id, empresaAtual);
  const { data: proventosAnteriores } = useProventosAnteriores(competencia, empresaAtual?.id);
  const queryClient = useQueryClient();
  const [calcServidor, setCalcServidor] = useState(false);

  useDataAccessLog('folhas_pagamento', resumo?.id, empresaAtual?.id);

  const { key: idemKey, reset: idemReset } = useIdempotencyKey();
  const stepUp = useStepUpMfa();
  const provisoria = (resumo?.tabelasProvisorias.length ?? 0) > 0;
  const [mesComp, anoComp] = competencia.split('/');
  const competenciaDB = `${anoComp}-${mesComp}`;

  const calcularFolhaServidor = async () => {
    const empresaId = empresaAtual?.id;
    if (!empresaId) {
      toast.error('Selecione uma empresa antes de calcular a folha.');
      return;
    }
    setCalcServidor(true);
    const [mes, ano] = competencia.split('/');
    const compServer = `${ano}-${mes}`;
    const intent = `calcular-folha:${empresaId}:${compServer}`;
    try {
      await edgeFunctionsService.calcularFolha({
        empresaId,
        competencia: compServer,
        idempotencyKey: idemKey(intent),
      });
      idemReset(intent); // sucesso → habilita nova operação legítima
      queryClient.invalidateQueries({ queryKey: ['folha-resumo', competencia, empresaId] });
      toast.success('Folha calculada no servidor com sucesso!');
    } catch (err) {
      // Respostas 4xx confirmam que a operação não produziu efeito e liberam
      // uma nova intenção após o usuário corrigir o domínio. Falhas de rede,
      // timeout e 5xx preservam a chave para replay/reconciliação segura.
      if (isDefinitiveIdempotencyFailure(err)) idemReset(intent);
      // Etapa 310: calcular-folha exige sessão aal2. Em vez de um toast
      // genérico, abre o desafio TOTP e repete o cálculo após a elevação.
      if (isAal2Required(err)) {
        const opened = await stepUp.begin();
        if (!opened) {
          toast.error('Sua conta não tem segundo fator cadastrado. Cadastre o MFA para calcular a folha.');
        }
        return;
      }
      toast.error(safeErrorMessage(err, 'Erro ao calcular folha no servidor.'));
    } finally {
      setCalcServidor(false);
    }
  };

  const encerrarFolha = useMutation({
    mutationFn: async () => {
      if (!resumo?.id) throw new Error('Nenhuma folha encontrada para encerramento');
      return folhaPagamentoService.fecharFolha(resumo.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folha-resumo', competencia, empresaAtual?.id] });
      toast.success('Folha de pagamento encerrada com sucesso!');
    },
    onError: (error: Error) => {
      // 422/409 do fechamento trazem `code` estável: a mensagem genérica do
      // HTTP não diz ao RH o que fazer, e a competência fica travada.
      // Etapa 304: quando recalcular destrava o caso, a ação fica no próprio
      // toast — sem isso o RH tinha que descobrir, pela mensagem, que o botão
      // "Calcular no Servidor" (acima na mesma tela) era o caminho de saída.
      const orientacao = mensagemFechamento(codigoDoErro(error));
      toast.error(orientacao?.mensagem ?? safeErrorMessage(error, 'Erro na operação da folha.'), {
        action: orientacao?.recalcular
          ? { label: 'Recalcular', onClick: () => void calcularFolhaServidor() }
          : undefined,
      });
    },
  });

  return (
    <>
      <PageTitle title="Cálculo de Folha" description="Processamento de folha de pagamento" />
      <PageLayout
        title="Processamento de Folha"
        description={`Competência ${competencia}`}
        icon={<Banknote className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-primary-glow"
      >
        {/* Barra de acoes em largura total abaixo do titulo: como prop `actions`
            ela era empurrada para fora da tela pelo `lg:shrink-0` do PageLayout. */}
        <div className="flex flex-wrap items-center gap-2 [&>button]:h-9">
          <Select value={competencia} onValueChange={setCompetencia}>
            <SelectTrigger className="w-[130px] rounded-xl" aria-label="Selecionar competência">
              <SelectValue placeholder="Mês/Ano" />
            </SelectTrigger>
            <SelectContent>
              {competencias.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="rounded-xl"
            aria-label="Atualizar dados"
          >
            <RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin')} />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl gap-1.5 font-body"
            onClick={() => navigate('/importacao')}
          >
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">Importar Ponto</span>
          </Button>
          <CalculoFolhaWizard competencia={competencia} />
          <Button
            size="sm"
            variant="outline"
            onClick={calcularFolhaServidor}
            disabled={calcServidor || !empresaAtual?.id}
            className="rounded-xl gap-1.5 font-body"
          >
            {calcServidor ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />}
            <span className="hidden sm:inline">Servidor</span>
          </Button>
          <RubricasDialog />
          <LancamentosDialog empresaId={empresaAtual?.id} competencia={competenciaDB} />
          <Simulador13Dialog empresaId={empresaAtual?.id} />
          <SimuladorWhatIf />
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                disabled={encerrarFolha.isPending || provisoria || !podeEncerrarFolha(resumo?.status?.fechamento)}
                className="rounded-xl gap-1.5 font-body border-destructive/30 text-destructive hover:bg-destructive/10"
              >
                {encerrarFolha.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                <span className="hidden sm:inline">Encerrar</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Encerrar folha de {competencia}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Total líquido: {formatCurrency(resumo?.liquido ?? 0)}. Após o encerramento, alterações exigem
                  reabertura com motivo e auditoria. A folha só fecha se não houver alertas críticos pendentes.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={() => encerrarFolha.mutate()}>Confirmar encerramento</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          {resumo?.id && podeReabrirFolha(resumo.status?.fechamento) && (
            <ReabrirFolhaDialog folhaId={resumo.id} competencia={competencia} empresaId={empresaAtual?.id} />
          )}
          {/* Folha provisória não fecha nem vai para o banco: precisa ser recalculada antes. */}
          {resumo?.id && !provisoria && <PagamentoBancarioWizard folhaId={resumo.id} />}
          {resumo?.id && !provisoria && <CNABDialog folhaId={resumo.id} />}
          {resumo?.id && <RelatorioContabilDialog folhaId={resumo.id} />}
        </div>

        <FolhaKPIs resumo={resumo} isLoading={isLoading} />

        {!isLoading && erroResumo && (
          <EstadoErroConsulta titulo="Não foi possível carregar a folha" onTentarNovamente={() => void refetch()} />
        )}

        {!isLoading && !erroResumo && (
          <FolhaDashboard competencia={competencia} empresaId={empresaAtual?.id} resumo={resumo} />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {resumo && <FolhaPipeline status={resumo.status} competencia={competencia} />}

<<<<<<< HEAD
            <RecalculoProvisorioCard empresaId={empresaAtual?.id} />
            <ForaDaFolhaAviso empresaId={empresaAtual?.id} />

||||||| 451674af61
=======
            <RecalculoProvisorioCard empresaId={empresaAtual?.id} />
            <LiquidoNegativoCard folhaId={resumo?.id} quantos={resumo?.liquidosNegativos ?? 0} />
            <FeriasSemAprovacaoAviso empresaId={empresaAtual?.id} competencia={competenciaDB} />
            <ForaDaFolhaAviso empresaId={empresaAtual?.id} />

>>>>>>> origin/claude/feat-lote3-261229-1055
            {!isLoading && resumo && (
              <FolhaValidationAlerts
                resumo={resumo}
                competencia={competencia}
                proventosAnteriores={proventosAnteriores ?? []}
              />
            )}

            {!isLoading && resumo && resumo.colaboradores > 0 && (
              <FolhaComposicao
                totalProventos={resumo.totalProventos}
                inss={resumo.inss}
                irrf={resumo.irrf}
                fgts={resumo.fgts}
                totalDescontos={resumo.totalDescontos}
                faixaInss="Progressiva"
                faixaIrrf="Progressiva"
              />
            )}
          </div>

          <div className="space-y-6">
            {!isLoading && <DivisorHoraCard competencia={competenciaDB} usados={resumo?.divisorHora} />}
            <FolhaESocialSync competencia={competencia} />
            <FolhaAuditTimeline competencia={competencia} empresaId={empresaAtual?.id} />
            <Card className="border rounded-2xl bg-primary/5">
              <CardContent className="p-4 flex items-center gap-3">
                <Shield className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-xs font-bold">Cálculo Auditado</p>
                  <p className="text-caption text-muted-foreground">Motor de cálculo validado pela Portaria 671 MTP.</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </PageLayout>
    </>
  );
}
