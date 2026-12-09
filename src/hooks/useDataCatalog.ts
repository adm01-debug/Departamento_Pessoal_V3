/**
 * CATÁLOGO DE DADOS PESSOAIS (LGPD Art. 37) — leitura e escrita de
 * `public.dp_data_catalog`, a tabela que já existe no canônico com dado real e
 * que nenhuma linha do front alcançava.
 *
 * Papel: a escrita é de DPO/admin. O front descobre papel pelo `useAuth`
 * (`public.user_roles` via RPC `get_user_roles`), mas `dpo` não existe no enum
 * `app_role` — existe em `public.dp_user_role`, e é `public.dp_user_roles` que
 * a autorização do subsistema dp_* consulta (`dp_has_role()`, usada pelas
 * policies em `20261209210000_dp_autorizacao_por_papel.sql`). Por isso o papel
 * de governança é lido dessa mesma tabela, pela policy `own_roles`
 * (`user_id = auth.uid()`), em vez de inventar um terceiro mecanismo.
 */
import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { todayLocalISO } from '@/utils/dateLocal';
import { validateTablePayload } from '@/schemas/validate';
import {
  catalogoEdicaoSchema,
  catalogoEntradaSchema,
  exigeJustificativaDeRetencao,
  tabelaExisteNoBanco,
  type CatalogoEdicaoValores,
  type CatalogoEntradaValores,
} from '@/schemas/governancaDados';
import type { Database, Tables, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';

export type PapelGovernanca = Database['public']['Enums']['dp_user_role'];
export type EntradaCatalogo = Tables<'dp_data_catalog'>;

/** Entrada do catálogo com a informação que decide se ela pode ser apagada. */
export interface EntradaCatalogoComEstado extends EntradaCatalogo {
  /** `true` enquanto a tabela catalogada existir no schema canônico. */
  tabelaExiste: boolean;
}

export const CHAVE_CATALOGO = ['dp-data-catalog'] as const;

export const ERRO_SEM_PAPEL_DPO = 'Somente DPO ou administrador pode alterar o catálogo de dados pessoais.';

/** Papéis de governança que podem escrever no catálogo e na política de auditoria. */
const PAPEIS_DE_ESCRITA: readonly PapelGovernanca[] = ['dpo', 'admin'];

const PAPEIS_STALE_MS = 5 * 60 * 1000;

/**
 * Papéis de governança do usuário logado. FALHA FECHADA: enquanto carrega, em
 * erro ou sem papel, `podeEscrever` é `false` — nunca libera por omissão.
 */
export function usePapeisGovernanca() {
  const { user, isAdmin, isReady } = useAuth();
  const userId = user?.id;
  const consultaAtiva = isReady && !!userId;

  const { data, isPending, error } = useQuery({
    enabled: consultaAtiva,
    queryKey: ['dp-user-roles', userId],
    staleTime: PAPEIS_STALE_MS,
    queryFn: async (): Promise<PapelGovernanca[]> => {
      const agora = new Date().toISOString();
      const { data, error } = await supabase
        .from('dp_user_roles')
        .select('role')
        .eq('user_id', userId!)
        .eq('active', true)
        .or(`expires_at.is.null,expires_at.gt.${agora}`);
      if (error) throw error;
      return (data ?? []).map((linha) => linha.role);
    },
  });

  const papeis = useMemo(() => data ?? [], [data]);

  return {
    papeis,
    /**
     * `isAdmin` é o mesmo atalho documentado em `usePermissions`: admin do
     * `public.user_roles` é migrado para `dp_user_roles` por
     * `20261209210000_dp_autorizacao_por_papel.sql`, então o atalho não amplia
     * acesso — só evita negar a tela enquanto a consulta resolve.
     */
    podeEscrever: isAdmin || papeis.some((papel) => PAPEIS_DE_ESCRITA.includes(papel)),
    carregando: consultaAtiva && isPending,
    erro: error ? safeErrorMessage(error, 'Não foi possível verificar seu papel de governança.') : null,
    consultaAtiva,
  };
}

function exigirPapelDeEscrita(podeEscrever: boolean): void {
  if (!podeEscrever) throw new Error(ERRO_SEM_PAPEL_DPO);
}

function primeiraMensagem(erro: { issues: { message: string }[] }): string {
  return erro.issues[0]?.message ?? 'Valor fora do domínio.';
}

/** Campos do formulário que não são colunas de `dp_data_catalog`. */
function paraPayload(valores: CatalogoEntradaValores): TablesInsert<'dp_data_catalog'> {
  return {
    table_name: valores.table_name,
    column_name: valores.column_name,
    sensitivity: valores.sensitivity,
    lgpd_category: valores.lgpd_category,
    legal_basis: valores.legal_basis,
    data_subject: valores.data_subject,
    retention_days: valores.retention_days,
    encrypted: valores.encrypted,
    masking_rule: valores.mascarada ? valores.masking_rule : null,
    notes: valores.notes,
  };
}

/**
 * A justificativa de redução de retenção fica NO REGISTRO: sem gravá-la em
 * `notes`, a exigência seria um alerta de tela que não deixa rastro — e o que a
 * LGPD Art. 37 cobra é o registro da decisão.
 */
function anotarReducao(valores: CatalogoEdicaoValores): string | null {
  if (!exigeJustificativaDeRetencao(valores.retention_days_anterior, valores.retention_days)) {
    return valores.notes;
  }
  const registro = `[${todayLocalISO()}] Retenção reduzida de ${String(valores.retention_days_anterior)} para ${String(
    valores.retention_days
  )} dias: ${valores.justificativa}`;
  return valores.notes ? `${valores.notes}\n${registro}` : registro;
}

export function useDataCatalog() {
  const queryClient = useQueryClient();
  const { podeEscrever, carregando: carregandoPapeis, erro: erroPapeis } = usePapeisGovernanca();

  const catalogoQuery = useQuery({
    queryKey: CHAVE_CATALOGO,
    queryFn: async (): Promise<EntradaCatalogo[]> => {
      const { data, error } = await supabase
        .from('dp_data_catalog')
        .select('*')
        .order('table_name', { ascending: true })
        .order('column_name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const entradas = useMemo<EntradaCatalogoComEstado[]>(
    () => (catalogoQuery.data ?? []).map((e) => ({ ...e, tabelaExiste: tabelaExisteNoBanco(e.table_name) })),
    [catalogoQuery.data]
  );

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: CHAVE_CATALOGO });
  };

  const criarMutation = useMutation({
    mutationFn: async (valores: CatalogoEntradaValores) => {
      exigirPapelDeEscrita(podeEscrever);
      const parsed = catalogoEntradaSchema.safeParse(valores);
      if (!parsed.success) throw new Error(primeiraMensagem(parsed.error));
      const { error } = await supabase
        .from('dp_data_catalog')
        .insert(validateTablePayload('dp_data_catalog', paraPayload(parsed.data), 'useDataCatalog.criar'));
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar();
      toast.success('Entrada do catálogo criada');
    },
    onError: (erro: Error) => toast.error(safeErrorMessage(erro, 'Erro ao criar entrada do catálogo.')),
  });

  const atualizarMutation = useMutation({
    mutationFn: async ({ id, valores }: { id: string; valores: CatalogoEdicaoValores }) => {
      exigirPapelDeEscrita(podeEscrever);
      const parsed = catalogoEdicaoSchema.safeParse(valores);
      if (!parsed.success) throw new Error(primeiraMensagem(parsed.error));
      const payload: TablesUpdate<'dp_data_catalog'> = {
        ...paraPayload(parsed.data),
        notes: anotarReducao(parsed.data),
      };
      const { data, error } = await supabase
        .from('dp_data_catalog')
        .update(validateTablePayload('dp_data_catalog', payload, 'useDataCatalog.atualizar'))
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Entrada não encontrada ou sem permissão.');
    },
    onSuccess: () => {
      invalidar();
      toast.success('Entrada do catálogo atualizada');
    },
    onError: (erro: Error) => toast.error(safeErrorMessage(erro, 'Erro ao atualizar entrada do catálogo.')),
  });

  /**
   * Entrada cuja tabela ainda existe NÃO é apagada: o tratamento continua
   * acontecendo e o Data Map tem de refletir isso. O caminho é desativar a
   * auditoria daquela tabela (aba "Política de auditoria"); apagar só é
   * liberado para resíduo de tabela que não existe mais no schema.
   */
  const excluirMutation = useMutation({
    mutationFn: async ({ id, tableName }: { id: string; tableName: string }) => {
      exigirPapelDeEscrita(podeEscrever);
      if (tabelaExisteNoBanco(tableName)) {
        throw new Error(
          `A tabela ${tableName} ainda existe no banco: a entrada não pode ser apagada. Desative a auditoria dessa tabela em "Política de auditoria".`
        );
      }
      const { data, error } = await supabase.from('dp_data_catalog').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Entrada não encontrada ou sem permissão.');
    },
    onSuccess: () => {
      invalidar();
      toast.success('Entrada do catálogo excluída');
    },
    onError: (erro: Error) => toast.error(safeErrorMessage(erro, 'Erro ao excluir entrada do catálogo.')),
  });

  return {
    entradas,
    isLoading: catalogoQuery.isPending || carregandoPapeis,
    isError: catalogoQuery.isError,
    erro: catalogoQuery.error ? safeErrorMessage(catalogoQuery.error, 'Não foi possível carregar o catálogo.') : null,
    erroPapeis,
    refetch: () => {
      void catalogoQuery.refetch();
    },
    podeEscrever,
    criar: criarMutation.mutateAsync,
    atualizar: atualizarMutation.mutateAsync,
    excluir: excluirMutation.mutateAsync,
    isSalvando: criarMutation.isPending || atualizarMutation.isPending,
    isExcluindo: excluirMutation.isPending,
  };
}
