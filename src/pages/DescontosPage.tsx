import { formatCurrency } from '@/utils/format';
import { PageTitle } from '@/components/PageTitle';
import { useCallback, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks';
import type {
  EmprestimoComColaborador,
  EmprestimoItem,
  EmprestimoPatch,
  AdiantamentoItem,
  AdiantamentoStatus,
  NovoEmprestimoInput,
  NovoAdiantamentoInput,
} from '@/types/descontos';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { TrendingDown, Landmark, Wallet, Sparkles } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { FinancialSummaryCards } from '@/components/descontos/FinancialSummaryCards';
import { EmprestimosTable } from '@/components/descontos/EmprestimosTable';
import { AdiantamentosTable } from '@/components/descontos/AdiantamentosTable';
import { NewLoanDialog } from '@/components/descontos/NewLoanDialog';
import { EditarEmprestimoDialog } from '@/components/descontos/EditarEmprestimoDialog';
import { podeEditarEmprestimo } from '@/components/descontos/emprestimoEdicao';
import { NewAdvanceDialog } from '@/components/descontos/NewAdvanceDialog';
import { validateTablePayload } from '@/schemas/validate';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';

export default function DescontosPage() {
  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useAbaNaUrl('emprestimos', ['emprestimos', 'adiantamentos']);
  const [abaNovo, setAbaNovo] = useState<'emprestimo' | 'adiantamento' | null>(null);

  const abrirNovo = useCallback(
    (aba: 'emprestimo' | 'adiantamento') => {
      setActiveTab(aba === 'emprestimo' ? 'emprestimos' : 'adiantamentos');
      setAbaNovo(aba);
    },
    [setActiveTab]
  );
  const [emprestimoEmEdicao, setEmprestimoEmEdicao] = useState<EmprestimoItem | null>(null);

  const { data: colaboradores = [] } = useQuery({
    queryKey: ['colaboradores-descontos', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_colaboradores_pii_projetada')
        .select('id, nome_completo')
        .eq('empresa_id', empresaAtual?.id as string)
        .eq('status', 'ativo');
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const {
    data: emprestimos = [],
    isLoading: loadEmp,
    isError: erroEmp,
    refetch: refazerEmp,
  } = useQuery({
    queryKey: ['emprestimos-consignados', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('emprestimos_consignados')
        .select('*, colaborador:colaboradores(nome_completo)')
        .eq('empresa_id', empresaAtual?.id as string);
      if (error) throw error;
      return (data || []) as EmprestimoComColaborador[];
    },
    enabled: !!empresaAtual?.id,
  });

  const {
    data: adiantamentos = [],
    isLoading: loadAdi,
    isError: erroAdi,
    refetch: refazerAdi,
  } = useQuery({
    queryKey: ['adiantamentos-salariais', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('adiantamentos_salariais')
        .select('*, colaborador:colaboradores(nome_completo)')
        .eq('empresa_id', empresaAtual?.id as string);
      if (error) throw error;
      return (data || []) as AdiantamentoItem[];
    },
    enabled: !!empresaAtual?.id,
  });

  const criarEmprestimo = useMutation({
    mutationFn: async (values: NovoEmprestimoInput) => {
      const { error } = await supabase.from('emprestimos_consignados').insert(
        validateTablePayload(
          'emprestimos_consignados',
          {
            ...values,
            empresa_id: empresaAtual!.id,
            status: 'ativo',
          },
          'DescontosPage:emprestimos_consignados'
        )
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['emprestimos-consignados'] });
      toast.success('Empréstimo registrado com sucesso!');
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao registrar empréstimo.')),
  });

  const criarAdiantamento = useMutation({
    mutationFn: async (values: NovoAdiantamentoInput) => {
      // Via edge: aplica o teto de % do salário e 1 adiantamento por competência.
      await edgeFunctionsService.solicitarAdiantamentoSalarial({
        empresa_id: empresaAtual!.id,
        colaborador_id: values.colaborador_id,
        valor_centavos: Math.round(Number(values.valor_solicitado) * 100),
        competencia: values.competencia_desconto,
        motivo: values.motivo || undefined,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['adiantamentos-salariais'] });
      toast.success('Solicitação de adiantamento enviada!');
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao solicitar adiantamento.')),
  });

  const atualizarStatusAdiantamento = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: AdiantamentoStatus }) => {
      const { data, error } = await supabase
        .from('adiantamentos_salariais')
        .update(validateTablePayload('adiantamentos_salariais', { status }, 'DescontosPage:adiantamentos_salariais'))
        .eq('id', id)
        .eq('empresa_id', empresaAtual!.id)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('Adiantamento não atualizado: você não tem permissão ou o registro não existe mais.');
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['adiantamentos-salariais'] });
      toast.success('Status atualizado');
    },
  });

  const atualizarEmprestimo = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: EmprestimoPatch }) => {
      const { data, error } = await supabase
        .from('emprestimos_consignados')
        .update(validateTablePayload('emprestimos_consignados', patch, 'DescontosPage:emprestimos_consignados'))
        .eq('id', id)
        .eq('empresa_id', empresaAtual!.id)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('Empréstimo não atualizado: você não tem permissão ou o registro não existe mais.');
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['emprestimos-consignados'] });
      toast.success('Empréstimo atualizado');
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao atualizar empréstimo.')),
  });

  const fmt = (v: number | null) => formatCurrency(v ?? 0);

  const cn = (...inputs: unknown[]) => inputs.filter(Boolean).join(' ');

  return (
    <>
      <PageTitle
        title="Saúde Financeira"
        description="Gestão de consignados, adiantamentos e bem-estar do colaborador"
      />
      <PageLayout
        title="Hub de Descontos Estratégicos"
        description="Controle de margem consignável e conformidade com a Lei 10.820"
        icon={<TrendingDown className="h-5 w-5 text-primary-foreground" />}
      >
        <div className="flex items-center gap-2 mb-6 p-3 bg-primary/5 rounded-xl border border-primary/10">
          <Sparkles className="h-4 w-4 text-primary animate-pulse" />
          <span className="text-xs font-bold text-primary uppercase tracking-tighter">
            Financial Wellness Hub 10/10 Ativado
          </span>
        </div>

        <FinancialSummaryCards emprestimos={emprestimos} adiantamentos={adiantamentos} fmt={fmt} />

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">

          <div className="flex flex-wrap items-center justify-between gap-2">
            <TabsList className="bg-muted/50 p-1 rounded-xl">
              <TabsTrigger value="emprestimos" className="rounded-lg gap-2">

                <Landmark className="h-4 w-4" /> Empréstimos
              </TabsTrigger>
              <TabsTrigger value="adiantamentos" className="gap-2">
                <Wallet className="h-4 w-4" /> Adiantamentos
              </TabsTrigger>
            </TabsList>

            <div className="flex gap-2">
              {activeTab === 'emprestimos' ? (
                <NewLoanDialog
                  colaboradores={colaboradores}
                  emprestimos={emprestimos}
                  onSave={(v) => criarEmprestimo.mutate(v)}
                  abertoExterno={abaNovo === 'emprestimo'}
                  onAbrirExternoConsumido={() => setAbaNovo(null)}
                />
              ) : (
                <NewAdvanceDialog
                  colaboradores={colaboradores}
                  onSave={(v) => criarAdiantamento.mutate(v)}
                  abertoExterno={abaNovo === 'adiantamento'}
                  onAbrirExternoConsumido={() => setAbaNovo(null)}
                />
              )}
            </div>
          </div>

          <TabsContent value="emprestimos" className="space-y-4">
            <Card className="border-none shadow-xs overflow-hidden rounded-2xl">
              <CardContent className="p-0">
                {loadEmp ? (
                  <div className="p-12 flex justify-center">
                    <Spinner />
                  </div>
                ) : erroEmp ? (
                  <EstadoErroConsulta
                    variante="compacto"
                    titulo="Não foi possível carregar os empréstimos"
                    onTentarNovamente={() => void refazerEmp()}
                  />
                ) : (
                  <EmprestimosTable
                    emprestimos={emprestimos}
                    fmt={fmt}
                    onUpdate={(v) => atualizarEmprestimo.mutate(v)}
                    updating={atualizarEmprestimo.isPending}
                    onEditar={setEmprestimoEmEdicao}
                    onCriar={() => abrirNovo('emprestimo')}
                  />
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="adiantamentos" className="space-y-4">
            <Card className="border-none shadow-xs overflow-hidden rounded-2xl">
              <CardContent className="p-0">
                {loadAdi ? (
                  <div className="p-12 flex justify-center">
                    <Spinner />
                  </div>
                ) : erroAdi ? (
                  <EstadoErroConsulta
                    variante="compacto"
                    titulo="Não foi possível carregar os adiantamentos"
                    onTentarNovamente={() => void refazerAdi()}
                  />
                ) : (
                  <AdiantamentosTable
                    adiantamentos={adiantamentos}
                    fmt={fmt}
                    onUpdateStatus={(v) => atualizarStatusAdiantamento.mutate(v)}
                    cn={cn}
                    onCriar={() => abrirNovo('adiantamento')}
                  />
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <EditarEmprestimoDialog
          emprestimo={emprestimoEmEdicao}
          colaboradores={colaboradores}
          parcelas={emprestimos.map((e) => ({
            id: e.id,
            colaborador_id: e.colaborador_id,
            valor_parcela: Number(e.valor_parcela ?? 0),
            status: e.status,
          }))}
          open={!!emprestimoEmEdicao}
          onOpenChange={(v) => !v && setEmprestimoEmEdicao(null)}
          saving={atualizarEmprestimo.isPending}
          onSave={(id, patch) => {
            // O botão só abre com a trava satisfeita; conferir de novo evita corrida entre abas.
            const corrente = emprestimos.find((e) => e.id === id);
            if (!corrente || !podeEditarEmprestimo(corrente)) {
              toast.error('Empréstimo já tem parcela descontada: cancele e lance de novo.');
              setEmprestimoEmEdicao(null);
              return;
            }
            atualizarEmprestimo.mutate({ id, patch }, { onSuccess: () => setEmprestimoEmEdicao(null) });
          }}
        />
      </PageLayout>
    </>
  );
}
