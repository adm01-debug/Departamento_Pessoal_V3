import type { Tables } from '@/integrations/supabase/types';
import { PageTitle } from '@/components/PageTitle';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { DataTableToolbar } from '@/components/ui/data-table-toolbar';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { TableSkeleton } from '@/components/ui/module-skeleton';
import { ExameKPIs, ExameTable, ExameFormDialog, ExameTipoChart } from '@/components/exames';
import { supabase } from '@/integrations/supabase/client';
import { colaboradorService } from '@/services';
import { useDebounce, useEmpresas } from '@/hooks';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Stethoscope } from 'lucide-react';
import { validateTablePayload } from '@/schemas/validate';
import { lerTodasAsPaginas, type RespostaPagina } from '@/lib/paginacao';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

type ExameRow = Tables<'exames'> & {
  colaborador: Pick<Tables<'colaboradores'>, 'nome_completo'> | null;
};

// Projeção mínima para os agregados (KPIs e gráfico): sem relacionamento e só
// com as colunas que eles leem.
type ExameAgregado = Pick<Tables<'exames'>, 'tipo' | 'resultado' | 'data_validade'>;

const PAGE_SIZE = 25;

const tipoOptions = [
  { value: 'admissional', label: 'Admissional' },
  { value: 'periodico', label: 'Periódico' },
  { value: 'retorno_trabalho', label: 'Retorno ao Trabalho' },
  { value: 'mudanca_funcao', label: 'Mudança de Função' },
  { value: 'demissional', label: 'Demissional' },
];

const resultadoOptions = [
  { value: 'apto', label: 'Apto' },
  { value: 'inapto', label: 'Inapto' },
  { value: 'apto_restricao', label: 'Apto c/ Restrição' },
];

export default function ExamesPage() {
  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [tipoFilter, setTipoFilter] = useState('');
  const [resultadoFilter, setResultadoFilter] = useState('');
  const [editando, setEditando] = useState<Tables<'exames'> | null>(null);
  const [page, setPage] = useState(1);
  const busca = useDebounce(search, 300);

  // Recorte no servidor (etapa 249): a página traz PAGE_SIZE linhas e a
  // contagem exata. Antes a tela baixava a lista inteira em blocos de 1000 e
  // filtrava no cliente. `exames` não tem empresa_id — o filtro vai pelo
  // vínculo com o colaborador.
  const {
    data: pagina,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['exames', empresaAtual?.id, page, tipoFilter, resultadoFilter, busca],
    enabled: !!empresaAtual?.id,
    queryFn: async () => {
      let consulta = supabase
        .from('exames')
        .select(
          'id, colaborador_id, tipo, data_exame, data_validade, medico, crm, resultado, colaborador:colaboradores!inner(nome_completo, empresa_id)',
          { count: 'exact' }
        )
        .eq('colaborador.empresa_id', empresaAtual!.id);
      if (tipoFilter && tipoFilter !== 'all') consulta = consulta.eq('tipo', tipoFilter);
      if (resultadoFilter && resultadoFilter !== 'all') consulta = consulta.eq('resultado', resultadoFilter);
      const termo = busca.trim().replace(/[,()%*\\]/g, ' ');
      if (termo) {
        consulta = consulta.or(`medico.ilike.%${termo}%,colaborador.nome_completo.ilike.%${termo}%`);
      }
      const { data, error, count } = await consulta
        .order('data_exame', { ascending: false })
        .order('id')
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
      if (error) throw error;
      return { linhas: (data ?? []) as unknown as ExameRow[], total: count ?? 0 };
    },
  });

  const exames = pagina?.linhas ?? [];
  const total = pagina?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a página fica fora do range depois de excluir a última linha ou trocar de empresa; sem o clamp a tabela mostra vazio.
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  // KPIs e gráfico leem o conjunto inteiro, mas só de colunas sem
  // relacionamento — projeção mínima em vez do `select('*')` com join.
  const { data: agregados = [] } = useQuery({
    queryKey: ['exames-agregados', empresaAtual?.id],
    enabled: !!empresaAtual?.id,
    queryFn: () =>
      lerTodasAsPaginas<ExameAgregado>(
        (inicio, fim) =>
          supabase
            .from('exames')
            .select('tipo, resultado, data_validade, colaborador:colaboradores!inner(empresa_id)')
            .eq('colaborador.empresa_id', empresaAtual!.id)
            .order('id')
            .range(inicio, fim) as unknown as PromiseLike<RespostaPagina<ExameAgregado>>,
        'exames'
      ),
  });

  const { data: colaboradores = [] } = useQuery({
    queryKey: ['colaboradores', empresaAtual?.id],
    queryFn: () => colaboradorService.list(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  const criar = useMutation({
    mutationFn: async (d: {
      colaborador_id: string;
      tipo: string;
      data_exame?: string;
      data_validade?: string;
      medico?: string;
      crm?: string;
      resultado?: string;
    }) => {
      const { error } = await supabase.from('exames').insert(
        validateTablePayload(
          'exames',
          {
            colaborador_id: d.colaborador_id,
            tipo: d.tipo,
            data_exame: d.data_exame || null,
            data_validade: d.data_validade || null,
            medico: d.medico || null,
            crm: d.crm || null,
            resultado: d.resultado || null,
          },
          'ExamesPage:exames'
        )
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exames', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['exames-agregados', empresaAtual?.id] });
      toast.success('Exame registrado com sucesso!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao salvar exame.')),
  });

  const atualizar = useMutation({
    mutationFn: async ({
      id,
      d,
    }: {
      id: string;
      d: {
        colaborador_id: string;
        tipo: string;
        data_exame?: string;
        data_validade?: string;
        medico?: string;
        crm?: string;
        resultado?: string;
      };
    }) => {
      const { error } = await supabase
        .from('exames')
        .update(
          validateTablePayload(
            'exames',
            {
              colaborador_id: d.colaborador_id,
              tipo: d.tipo,
              data_exame: d.data_exame || null,
              data_validade: d.data_validade || null,
              medico: d.medico || null,
              crm: d.crm || null,
              resultado: d.resultado || null,
            },
            'ExamesPage:exames:update'
          )
        )
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exames', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['exames-agregados', empresaAtual?.id] });
      toast.success('Exame atualizado com sucesso!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao atualizar exame.')),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('exames').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exames', empresaAtual?.id] });
      qc.invalidateQueries({ queryKey: ['exames-agregados', empresaAtual?.id] });
      toast.success('Exame excluído!');
    },
  });

  if (isError)
    return <EstadoErroConsulta titulo="Não foi possível carregar os exames" onTentarNovamente={() => void refetch()} />;

  return (
    <>
      <PageTitle title="Exames" description="Controle de exames ocupacionais" />
      <PageLayout
        title="Exames"
        description="Controle de exames médicos obrigatórios — NR-7 / PCMSO"
        icon={<Stethoscope className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-accent"
      >
        <ExameKPIs data={agregados} />

        <div className="space-y-4">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-start justify-between gap-3">
              <DataTableToolbar
                search={search}
                onSearchChange={(v) => {
                  setSearch(v);
                  setPage(1);
                }}
                searchPlaceholder="Buscar por colaborador ou médico..."
                className="mb-0 w-full sm:flex-1"
                filters={[
                  {
                    key: 'tipo',
                    label: 'Tipo',
                    options: tipoOptions,
                    value: tipoFilter,
                    onChange: (v) => {
                      setTipoFilter(v);
                      setPage(1);
                    },
                  },
                  {
                    key: 'resultado',
                    label: 'Resultado',
                    options: resultadoOptions,
                    value: resultadoFilter,
                    onChange: (v) => {
                      setResultadoFilter(v);
                      setPage(1);
                    },
                  },
                ]}
                onClearFilters={() => {
                  setSearch('');
                  setTipoFilter('');
                  setResultadoFilter('');
                  setPage(1);
                }}
                className="mb-0 w-full sm:flex-1"
              />
              <ExameFormDialog
                colaboradores={colaboradores}
                onSubmit={(form, onSaved) => criar.mutate(form, { onSuccess: onSaved })}
                isPending={criar.isPending}
              />
            </div>

            {isLoading ? (
              <TableSkeleton rows={5} columns={7} />
            ) : (
              <>
                <ExameTable
                  data={exames}
                  onExcluir={(id) => excluir.mutateAsync(id).catch(() => undefined)}
                  onEditar={setEditando}
                />
                <DataTablePagination
                  currentPage={page}
                  totalPages={totalPages}
                  totalItems={total}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPage}
                />
              </>
            )}
            <ExameFormDialog
              colaboradores={colaboradores}
              open={!!editando}
              onOpenChange={(o) => !o && setEditando(null)}
              initial={editando ?? undefined}
              title="Editar Exame / Registrar Resultado"
              onSubmit={(form, onSaved) =>
                editando && atualizar.mutate({ id: editando.id, d: form }, { onSuccess: onSaved })
              }
              isPending={atualizar.isPending}
            />
          </div>

          <div>
            <ExameTipoChart data={agregados} />
          </div>
        </div>
      </PageLayout>
    </>
  );
}
