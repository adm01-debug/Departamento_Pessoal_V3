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
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useEmpresas } from '@/hooks/useEmpresas';
import { useIdempotencyKey } from '@/hooks/useIdempotencyKey';
import { useDataAccessLog } from '@/hooks/useDataAccessLog';
import { useStepUpMfa, AAL2_REQUIRED_CODE } from '@/hooks/useStepUpMfa';
import { safeErrorMessage } from '@/utils/safeError';
import { EdgeFunctionInvokeError } from '@/services/edgeFunctionsService';
import { mensagemFechamento, codigoDoErro } from '@/utils/folha/mensagensFechamento';
import { formatCurrency } from '@/utils/format';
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
} from '@/components/folha';
import { buildFolhaResumo, type FolhaCabecalhoResumo, type FolhaResumo } from './folhaResumo';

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
function useFolhaResumo(competencia: string, empresaId?: string) {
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
          folha_itens(
            folha_id,
            total_proventos,
            total_descontos,
            inss_mes,
            irrf_mes,
            fgts_mes
          )
        `
        )
        .eq('empresa_id', empresaId!)
        .eq('competencia', competenciaDB)
        .eq('tipo', 'mensal')
        .maybeSingle();

      if (error) throw error;

      return buildFolhaResumo(data as FolhaCabecalhoResumo | null);
    },
    enabled: !!empresaId,
    staleTime: 2 * 60 * 1000,
  });
}

/* ─── Main Page ─── */
export default function FolhaPagamentoPage() {
  const { empresaAtual } = useEmpresas();
  const navigate = useNavigate();
  const competencias = useMemo(() => gerarCompetencias(), []);
  const [competencia, setCompetencia] = useState(getCompetenciaAtual());
  const { data: resumo, isLoading, refetch } = useFolhaResumo(competencia, empresaAtual?.id);
  const queryClient = useQueryClient();
  const [calcServidor, setCalcServidor] = useState(false);

  useDataAccessLog('folhas_pagamento', resumo?.id, empresaAtual?.id);

  const { key: idemKey, reset: idemReset } = useIdempotencyKey();
  const stepUp = useStepUpMfa();
  const [mesComp, anoComp] = competencia.split('/');
  const competenciaDB = `${anoComp}-${mesComp}`;
  const stepUp = useStepUpMfa();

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

  const confirmarStepUp = async (codigo: string) => {
    const elevado = await stepUp.verify(codigo);
    if (!elevado) return;
    toast.success('Verificação concluída. Calculando a folha...');
    await calcularFolhaServidor();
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
      const orientacao = mensagemFechamento(codigoDoErro(error));
      toast.error(orientacao?.mensagem ?? safeErrorMessage(error, 'Erro na operação da folha.'));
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
        actions={
          <div className="flex items-center gap-2 flex-wrap">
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
            <MfaStepUpDialog
              open={stepUp.pending}
              loading={stepUp.loading}
              error={stepUp.error}
              onCancel={stepUp.cancel}
              onConfirm={confirmarStepUp}
            />
            <Simulador13Dialog />
            <SimuladorWhatIf />
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={encerrarFolha.isPending || resumo?.status?.fechamento === 'fechado'}
                  className="rounded-xl gap-1.5 font-body border-destructive/30 text-destructive hover:bg-destructive/10"
                >
                  {encerrarFolha.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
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
            {resumo?.id && <PagamentoBancarioWizard folhaId={resumo.id} />}
            {resumo?.id && <CNABDialog folhaId={resumo.id} />}
            {resumo?.id && <RelatorioContabilDialog folhaId={resumo.id} />}
          </div>
        }
      >
        <FolhaKPIs resumo={resumo} isLoading={isLoading} />

        {!isLoading && <FolhaDashboard competencia={competencia} empresaId={empresaAtual?.id} resumo={resumo} />}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            {resumo && <FolhaPipeline status={resumo.status} competencia={competencia} />}

            {!isLoading && resumo && <FolhaValidationAlerts resumo={resumo} competencia={competencia} />}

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
            <FolhaESocialSync competencia={competencia} />
            <FolhaAuditTimeline competencia={competencia} />
            <Card className="border border-border/30 rounded-2xl bg-primary/5">
              <CardContent className="p-4 flex items-center gap-3">
                <Shield className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-xs font-bold">Cálculo Auditado</p>
                  <p className="text-[10px] text-muted-foreground">Motor de cálculo validado pela Portaria 671 MTP.</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </PageLayout>

      <Dialog open={stepUp.state.aberto} onOpenChange={(aberto) => !aberto && stepUp.fechar()}>
        <DialogContent className="sm:max-w-md">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void stepUp.confirmar();
            }}
          >
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Lock className="h-4 w-4" /> Verificação em duas etapas
              </DialogTitle>
              <DialogDescription>
                Calcular a folha altera o valor de todos os holerites. Informe o código do aplicativo autenticador
                para continuar.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-4">
              <Label htmlFor="stepup-codigo">Código de 6 dígitos</Label>
              <Input
                id="stepup-codigo"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={stepUp.state.codigo}
                onChange={(e) => stepUp.alterarCodigo(e.target.value)}
                aria-invalid={!!stepUp.state.erro}
              />
              {stepUp.state.erro && <p className="text-xs text-destructive">{stepUp.state.erro}</p>}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={stepUp.fechar}>
                Cancelar
              </Button>
              <Button type="submit" disabled={stepUp.state.enviando || stepUp.state.codigo.replace(/\s/g, '').length < 6}>
                {stepUp.state.enviando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Confirmar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
