import type { Tables } from '@/integrations/supabase/types';
import { PageTitle } from '@/components/PageTitle';
import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { DataTableToolbar } from '@/components/ui/data-table-toolbar';
import { TableSkeleton } from '@/components/ui/module-skeleton';
import { ExameKPIs, ExameTable, ExameFormDialog, ExameTipoChart } from '@/components/exames';
import { supabase } from '@/integrations/supabase/client';
import { colaboradorService } from '@/services';
import { useEmpresas } from '@/hooks';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Stethoscope } from 'lucide-react';
import { validateTablePayload } from '@/schemas/validate';
import { lerTodasAsPaginas, type RespostaPagina } from '@/lib/paginacao';

type ExameRow = Tables<'exames'> & {
  colaborador: Pick<Tables<'colaboradores'>, 'nome_completo'> | null;
};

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

  // Chave por empresa (etapa 249): antes era ['exames'] global, então usuário
  // multiempresa via exame de outra empresa na primeira pintura. `exames` não
  // tem empresa_id — o filtro vai pelo vínculo com o colaborador.
  const { data: exames = [], isLoading } = useQuery({
    queryKey: ['exames', empresaAtual?.id],
    enabled: !!empresaAtual?.id,
    queryFn: () =>
      // Paginado: sem range a lista parava no teto de 1000 do PostgREST sem
      // erro; `id` desempata — data_exame se repete.
      lerTodasAsPaginas<ExameRow>(
        (inicio, fim) =>
          supabase
            .from('exames')
            .select('*, colaborador:colaboradores!inner(nome_completo, empresa_id)')
            .eq('colaborador.empresa_id', empresaAtual!.id)
            .order('data_exame', { ascending: false })
            .order('id')
            .range(inicio, fim) as unknown as PromiseLike<RespostaPagina<ExameRow>>,
        'exames',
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
      toast.success('Exame excluído!');
    },
  });

  const filtered = useMemo(
    () =>
      exames.filter((e) => {
        if (tipoFilter && tipoFilter !== 'all' && e.tipo !== tipoFilter) return false;
        if (resultadoFilter && resultadoFilter !== 'all' && e.resultado !== resultadoFilter) return false;
        if (search) {
          const nome = (e.colaborador?.nome_completo || '').toLowerCase();
          const medico = (e.medico || '').toLowerCase();
          const q = search.toLowerCase();
          if (!nome.includes(q) && !medico.includes(q)) return false;
        }
        return true;
      }),
    [exames, tipoFilter, resultadoFilter, search]
  );

  return (
    <>
      <PageTitle title="Exames / ASOs" description="Controle de exames ocupacionais" />
      <PageLayout
        title="Exames Ocupacionais"
        description="Controle de exames médicos obrigatórios — NR-7 / PCMSO"
        icon={<Stethoscope className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-accent"
      >
        <ExameKPIs data={exames} />

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="lg:col-span-3 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <DataTableToolbar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Buscar por colaborador ou médico..."
                filters={[
                  { key: 'tipo', label: 'Tipo', options: tipoOptions, value: tipoFilter, onChange: setTipoFilter },
                  {
                    key: 'resultado',
                    label: 'Resultado',
                    options: resultadoOptions,
                    value: resultadoFilter,
                    onChange: setResultadoFilter,
                  },
                ]}
                onClearFilters={() => {
                  setSearch('');
                  setTipoFilter('');
                  setResultadoFilter('');
                }}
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
              <ExameTable data={filtered} onExcluir={(id) => excluir.mutate(id)} onEditar={setEditando} />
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
            <ExameTipoChart data={exames} />
          </div>
        </div>
      </PageLayout>
    </>
  );
}
