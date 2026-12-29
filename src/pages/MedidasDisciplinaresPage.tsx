import { PageTitle } from '@/components/PageTitle';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { DataTableToolbar } from '@/components/ui/data-table-toolbar';
import { TableSkeleton } from '@/components/ui/module-skeleton';
import {
  MedidasKPIs,
  MedidasTimeline,
  MedidasTable,
  MedidasGravityScale,
  MedidasKanban,
  MedidaContestacaoDialog,
  GerarLinkCienciaDialog,
  MedidaEditarDialog,
  MedidaIntegracoesDialog,
  MedidaFormFields,
  initialForm,
  tipoLabels,
} from '@/components/medidas-disciplinares';
import type { MedidaDisciplinarComColaborador } from '@/types/medidasDisciplinares';
import { motivoRecusaDiasSuspensao } from '@/schemas/medidasIntegracao';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { MutationButton } from '@/components/ui/MutationButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { medidasDisciplinaresService } from '@/services';
import { colaboradorService } from '@/services';
import { useEmpresas } from '@/hooks';
import { toast } from 'sonner';
import type { MedidaFormState } from '@/components/medidas-disciplinares/medidaFormConstants';
import { safeErrorMessage } from '@/utils/safeError';
import { safeHref } from '@/utils/safeUrl';
import { Plus, AlertTriangle } from 'lucide-react';
import { dataLocal } from '@/utils/dateLocal';

const tipoOptions = Object.entries(tipoLabels).map(([value, label]) => ({ value, label }));

export default function MedidasDisciplinaresPage() {
  const [aba, setAba] = useAbaNaUrl('lista', ['lista', 'kanban']);
  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [editarMedida, setEditarMedida] = useState<MedidaDisciplinarComColaborador | null>(null);
  const [search, setSearch] = useState('');
  const [tipoFilter, setTipoFilter] = useState('');
  const [contestMedida, setContestMedida] = useState<MedidaDisciplinarComColaborador | null>(null);
  const [integracoesMedida, setIntegracoesMedida] = useState<MedidaDisciplinarComColaborador | null>(null);
  const [linkMedida, setLinkMedida] = useState<Record<string, unknown> | null>(null);

  const { user } = useAuth();

  const { data: userRoles = [] } = useQuery({
    queryKey: ['user-roles-current', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_user_roles', { _user_id: user!.id });
      if (error) throw error;
      return (data ?? []) as string[];
    },
    enabled: !!user?.id,
  });
  const isRHOrAdmin = (userRoles as string[]).some((r: string) => r === 'admin' || r === 'rh');

  const {
    data: medidas = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['medidas-disciplinares', empresaAtual?.id],
    queryFn: () => medidasDisciplinaresService.listar(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  const { data: colaboradores = [] } = useQuery({
    queryKey: ['colaboradores', empresaAtual?.id],
    queryFn: () => colaboradorService.list(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  const { data: sugestao } = useQuery({
    queryKey: ['medida-sugestao', form.colaborador_id, empresaAtual?.id],
    queryFn: () => medidasDisciplinaresService.sugerirProxima(form.colaborador_id, empresaAtual!.id),
    enabled: isRHOrAdmin && !!form.colaborador_id && !!empresaAtual?.id && open,
    staleTime: 60_000,
  });

  const criar = useMutation({
    mutationFn: (d: MedidaFormState) => {
      if (!empresaAtual?.id) {
        throw new Error('Selecione uma empresa antes de registrar a medida.');
      }
      // Teto do Art. 474 da CLT: barrado aqui também, não só no input, porque
      // suspensão acima de 30 dias faz a integração de folha/ponto falhar
      // depois, quando a medida já estiver aplicada.
      const recusa = motivoRecusaDiasSuspensao(d.tipo, d.dias_suspensao);
      if (recusa) throw new Error(recusa);
      return medidasDisciplinaresService.criar({
        colaborador_id: d.colaborador_id,
        tipo: d.tipo,
        descricao: d.descricao,
        data_ocorrencia: d.data_ocorrencia,
        empresa_id: empresaAtual.id,
        dias_suspensao: d.dias_suspensao ? Number(d.dias_suspensao) : null,
        artigo_clt: d.artigo_clt || null,
        gravidade: d.gravidade || null,
        data_conhecimento_fato: d.data_conhecimento_fato || null,
        testemunha_1_nome: d.testemunha_1_nome || null,
        testemunha_1_cpf: d.testemunha_1_cpf || null,
        testemunha_2_nome: d.testemunha_2_nome || null,
        testemunha_2_cpf: d.testemunha_2_cpf || null,
        documento_url: d.documento_url || null,
        recusa_assinatura: d.recusa_assinatura || false,
        motivo_recusa: d.motivo_recusa || null,
      });
    },

    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['medidas-disciplinares'] });
      setOpen(false);
      setForm(initialForm);
      toast.success('Medida registrada com sucesso!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao registrar medida disciplinar.')),
  });

  const gerarPDF = useMutation({
    mutationFn: (id: string) => medidasDisciplinaresService.gerarPDF(id),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['medidas-disciplinares'] });
      toast.success('Documento gerado com sucesso!');
      if (data.signed_url) window.open(data.signed_url, '_blank', 'noopener,noreferrer');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Falha ao gerar documento.')),
  });

  // O documento fica no bucket privado `medidas-disciplinares`: a URL assinada
  // devolvida na geração expira em 1h. Sem este caminho, reabrir a advertência
  // de ontem só era possível regerando o arquivo — o que troca o
  // `pdf_hash_sha256` da via que o colaborador assinou.
  const abrirDocumento = useMutation({
    mutationFn: (path: string) => medidasDisciplinaresService.obterSignedUrl(path),
    onSuccess: (url) => {
      if (!url) throw new Error('O banco não devolveu o link do documento.');
      window.open(safeHref(url), '_blank', 'noopener,noreferrer');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Falha ao abrir o documento da medida.')),
  });

  const marcarCiencia = useMutation({
    mutationFn: (id: string) =>
      medidasDisciplinaresService.atualizar(
        id,
        {
          colaborador_ciente: true,
          data_ciencia: new Date().toISOString(),
        },
        empresaAtual!.id
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['medidas-disciplinares'] });
      toast.success('Ciência registrada!');
    },
  });

  const excluir = useMutation({
    mutationFn: (id: string) => medidasDisciplinaresService.excluir(id, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['medidas-disciplinares'] });
      toast.success('Registro excluído!');
    },
  });

  const filtered = useMemo(
    () =>
      medidas.filter((m) => {
        if (tipoFilter && tipoFilter !== 'all' && m.tipo !== tipoFilter) return false;
        if (search) {
          const nome = (m.colaborador?.nome_completo || '').toLowerCase();
          if (!nome.includes(search.toLowerCase())) return false;
        }
        return true;
      }),
    [medidas, tipoFilter, search]
  );

  const stats = useMemo(
    () => ({
      total: medidas.length,
      advertenciasVerbais: medidas.filter((m) => m.tipo === 'advertencia_verbal').length,
      advertenciasEscritas: medidas.filter((m) => m.tipo === 'advertencia_escrita').length,
      suspensoes: medidas.filter((m) => m.tipo === 'suspensao').length,
      justaCausa: medidas.filter((m) => m.tipo === 'justa_causa').length,
      pendenteCiencia: medidas.filter((m) => !m.colaborador_ciente && !m.recusa_assinatura).length,
      recusas: medidas.filter((m) => m.recusa_assinatura).length,
      ultimosMeses: medidas.filter((m) => {
        const d = dataLocal(m.data_ocorrencia);
        const now = new Date();
        return d >= new Date(now.getFullYear(), now.getMonth() - 3, 1);
      }).length,
    }),
    [medidas]
  );

  return (
    <>
      <PageTitle title="Medidas Disciplinares" description="Controle de medidas disciplinares" />
      <PageLayout
        title="Medidas Disciplinares"
        description="Advertências, suspensões e ações disciplinares com embasamento legal CLT"
        icon={<AlertTriangle className="h-5 w-5 text-primary-foreground" />}
        gradient="from-destructive to-warning"
      >
        <MedidasKPIs stats={stats} />

        {/* Sem registros a grade só desenharia um buraco: a linha do tempo
            devolve nada e a escala de gravidade mostraria apenas zeros, que os
            indicadores acima já trazem. */}
        {medidas.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
            <div className="lg:col-span-2">
              <MedidasTimeline medidas={medidas} onMarcarCiencia={(id) => marcarCiencia.mutate(id)} />
            </div>
            <div>
              <MedidasGravityScale medidas={medidas} />
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
          <DataTableToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Buscar colaborador..."
            filters={[{ key: 'tipo', label: 'Tipo', options: tipoOptions, value: tipoFilter, onChange: setTipoFilter }]}
            onClearFilters={() => {
              setTipoFilter('');
              setSearch('');
            }}
          />
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="rounded-xl shrink-0">
                <Plus className="h-4 w-4 mr-1" />
                Nova Medida
              </Button>
            </DialogTrigger>
            <DialogContent size="md" className="max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Registrar Medida Disciplinar</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <MedidaFormFields form={form} setForm={setForm} colaboradores={colaboradores} sugestao={sugestao} />

                <MutationButton
                  mutation={criar}
                  className="w-full rounded-xl"
                  onClick={() => criar.mutate(form)}
                  disabled={
                    !form.colaborador_id ||
                    !form.data_ocorrencia ||
                    !form.descricao ||
                    !!motivoRecusaDiasSuspensao(form.tipo, form.dias_suspensao)
                  }
                >
                  Registrar Medida Disciplinar
                </MutationButton>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Tabs value={aba} onValueChange={setAba} className="mt-4">
          <TabsList>
            <TabsTrigger value="lista">Lista</TabsTrigger>
            <TabsTrigger value="kanban">Workflow (Kanban)</TabsTrigger>
          </TabsList>
          <TabsContent value="lista" className="mt-4">
            {isLoading ? (
              <TableSkeleton rows={6} columns={9} />
            ) : isError ? (
              <EstadoErroConsulta
                titulo="Não foi possível carregar as medidas disciplinares"
                onTentarNovamente={() => void refetch()}
              />
            ) : (
              <MedidasTable
                data={filtered}
                onMarcarCiencia={(id) => marcarCiencia.mutate(id)}
                onExcluir={(id) => excluir.mutateAsync(id).catch(() => undefined)}
                onGerarPDF={(id) => gerarPDF.mutate(id)}
                onAbrirDocumento={(path) => abrirDocumento.mutate(path)}
                onAbrirContestacao={(m) => setContestMedida(m)}
                onGerarLinkCiencia={isRHOrAdmin ? (m) => setLinkMedida(m) : undefined}
                onAbrirIntegracoes={(m) => setIntegracoesMedida(m)}
                onEditar={(m) => setEditarMedida(m)}
                onCriar={() => setOpen(true)}
                gerandoPDFId={gerarPDF.isPending ? (gerarPDF.variables as string) : null}
              />
            )}
          </TabsContent>
          <TabsContent value="kanban" className="mt-4">
            <MedidasKanban />
          </TabsContent>
        </Tabs>

        <MedidaEditarDialog
          medida={editarMedida}
          colaboradores={colaboradores}
          open={!!editarMedida}
          onOpenChange={(v) => !v && setEditarMedida(null)}
        />

        <MedidaIntegracoesDialog
          medida={integracoesMedida}
          open={!!integracoesMedida}
          onOpenChange={(v) => !v && setIntegracoesMedida(null)}
          isRHOrAdmin={isRHOrAdmin}
        />

        <GerarLinkCienciaDialog
          medidaId={(linkMedida?.id as string) ?? null}
          colaboradorNome={(linkMedida?.colaborador as { nome_completo?: string } | undefined)?.nome_completo ?? null}
          open={!!linkMedida}
          onOpenChange={(v: boolean) => !v && setLinkMedida(null)}
        />

        <MedidaContestacaoDialog
          medida={contestMedida}
          open={!!contestMedida}
          onOpenChange={(v) => !v && setContestMedida(null)}
          isRHOrAdmin={isRHOrAdmin}
          colaboradorUserId={
            contestMedida ? (colaboradores.find((c) => c.id === contestMedida?.colaborador_id)?.user_id ?? null) : null
          }
        />
      </PageLayout>
    </>
  );
}
