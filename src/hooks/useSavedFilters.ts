import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { savedFiltersService } from '@/services/tabelas/adminService';
import { useAuth } from '@/hooks/useAuth';
import type { Tables } from '@/integrations/supabase/database.types';

/**
 * Filtros salvos por usuário e por tipo de entidade.
 *
 * Resgate: este hook existiu (`src/hooks/useSavedFilters.ts`, 166 linhas,
 * commit 4b4e63d30), foi reduzido depois a um esboço de `localStorage` de 31
 * linhas e apagado por 784098567 ("Refactor project structure"), junto com o
 * dropdown que o consumia. A tabela `public.saved_filters` continuou viva — a
 * migration que a criou em produção anota, na linha 54, "usada em
 * useSavedFilters.ts". Aqui ele volta falando com o serviço que já existia
 * (`savedFiltersService`) e com a regra do padrão no banco (etapa 237,
 * 20261210050000): um padrão por (user_id, entity_type), garantido por gatilho
 * e por índice único parcial.
 */
export type FiltroSalvo = Omit<Tables<'saved_filters'>, 'filters'> & {
  filters: Record<string, unknown>;
};

export interface NovoFiltroSalvo {
  name: string;
  filters: Record<string, unknown>;
  is_default?: boolean;
}

export function useSavedFilters(entityType: string) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const queryKey = useMemo(() => ['saved-filters', entityType, userId], [entityType, userId]);

  const {
    data: filtros,
    isLoading,
    error,
  } = useQuery({
    queryKey,
    // Sem usuário não existe filtro para ler: a tabela é por `user_id` e a RLS
    // devolveria zero linhas de qualquer forma.
    enabled: !!userId && !!entityType,
    queryFn: async (): Promise<FiltroSalvo[]> => {
      const linhas = await savedFiltersService.listar(userId!);
      return linhas
        .filter((l) => l.entity_type === entityType)
        .map((l) => ({ ...l, filters: (l.filters ?? {}) as Record<string, unknown> }));
    },
  });

  const lista = filtros ?? [];
  const filtroPadrao = lista.find((f) => f.is_default) ?? null;

  const invalidar = () => queryClient.invalidateQueries({ queryKey });

  const salvar = useMutation({
    mutationFn: async (entrada: NovoFiltroSalvo) => {
      if (!userId) throw new Error('Usuário não autenticado');
      await savedFiltersService.criar({
        user_id: userId,
        entity_type: entityType,
        name: entrada.name,
        filters: entrada.filters as Tables<'saved_filters'>['filters'],
        is_default: entrada.is_default ?? false,
      });
    },
    onSuccess: () => {
      invalidar();
      toast.success('Filtro salvo');
    },
    onError: (e: Error) => {
      // 23505 é `unique_filter_name_per_user_entity` (etapa 237): nome repetido
      // no mesmo par (usuário, entidade). A mensagem crua do Postgres não diz
      // isso para quem usa a tela.
      const duplicado =
        (e as { code?: string }).code === '23505' || /unique_filter_name_per_user_entity/.test(e.message);
      toast.error(duplicado ? 'Já existe um filtro com esse nome nesta tela' : `Erro ao salvar filtro: ${e.message}`);
    },
  });

  const sobrescrever = useMutation({
    mutationFn: async ({ id, filters }: { id: string; filters: Record<string, unknown> }) => {
      if (!userId) throw new Error('Usuário não autenticado');
      await savedFiltersService.atualizar(id, userId, {
        filters: filters as Tables<'saved_filters'>['filters'],
      });
    },
    onSuccess: () => {
      invalidar();
      toast.success('Filtro atualizado com os filtros atuais');
    },
    onError: (e: Error) => toast.error(`Erro ao atualizar filtro: ${e.message}`),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      if (!userId) throw new Error('Usuário não autenticado');
      await savedFiltersService.excluir(id, userId);
    },
    onSuccess: () => {
      invalidar();
      toast.success('Filtro removido');
    },
    onError: (e: Error) => toast.error(`Erro ao remover filtro: ${e.message}`),
  });

  const definirPadrao = useMutation({
    mutationFn: async (id: string) => {
      if (!userId) throw new Error('Usuário não autenticado');
      await savedFiltersService.definirPadrao(id, userId);
    },
    onSuccess: () => {
      invalidar();
      toast.success('Filtro padrão definido');
    },
    onError: (e: Error) => toast.error(`Erro ao definir padrão: ${e.message}`),
  });

  const limparPadrao = useMutation({
    mutationFn: async (id: string) => {
      if (!userId) throw new Error('Usuário não autenticado');
      await savedFiltersService.atualizar(id, userId, { is_default: false });
    },
    onSuccess: () => {
      invalidar();
      toast.success('Filtro deixou de ser o padrão');
    },
    onError: (e: Error) => toast.error(`Erro ao tirar o padrão: ${e.message}`),
  });

  return {
    filtros: lista,
    filtroPadrao,
    isLoading,
    error,
    salvarFiltro: salvar.mutate,
    sobrescreverFiltro: sobrescrever.mutate,
    excluirFiltro: excluir.mutate,
    definirPadrao: definirPadrao.mutate,
    limparPadrao: limparPadrao.mutate,
    isSalvando: salvar.isPending,
    isExcluindo: excluir.isPending,
    isAtualizando: sobrescrever.isPending || definirPadrao.isPending || limparPadrao.isPending,
  };
}
