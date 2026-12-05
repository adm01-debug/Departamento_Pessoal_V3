import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { validateTablePayload } from '@/schemas/validate';
import { safeErrorMessage } from '@/utils/safeError';
import type { Tables, TablesInsert } from '@/integrations/supabase/types';

/** As quatro colunas que `portal_notificacoes_settings` realmente tem. */
export type PreferenciasNotificacao = Pick<
  Tables<'portal_notificacoes_settings'>,
  'email_alertas' | 'push_alertas' | 'alertar_ferias' | 'alertar_holerite'
>;

export const PREFERENCIAS_NOTIFICACAO_PADRAO: PreferenciasNotificacao = {
  email_alertas: true,
  push_alertas: true,
  alertar_ferias: true,
  alertar_holerite: true,
};

export const PREFERENCIAS_NOTIFICACAO_QUERY_KEY = 'portal-settings';

/**
 * Preferência de notificação do próprio usuário logado, gravada em
 * `portal_notificacoes_settings`. Existe porque a aba Notificações das
 * Configurações e a do Portal mostram o mesmo dado: sem um único caminho de
 * leitura/escrita, as duas telas divergem.
 *
 * Sem linha ainda? O formulário mostra os padrões ligados; a primeira mudança
 * faz o `upsert` e cria a linha. `userId` nulo = sem consulta: quem chama já
 * sabe de quem é a preferência (o próprio usuário logado).
 */
export function usePreferenciasNotificacao(userId?: string | null) {
  const queryClient = useQueryClient();
  const alvo = userId ?? null;

  const query = useQuery({
    queryKey: [PREFERENCIAS_NOTIFICACAO_QUERY_KEY, alvo],
    enabled: !!alvo,
    queryFn: async (): Promise<PreferenciasNotificacao> => {
      const { data, error } = await supabase
        .from('portal_notificacoes_settings')
        .select('email_alertas, push_alertas, alertar_ferias, alertar_holerite')
        .eq('user_id', alvo!)
        .maybeSingle();
      if (error) throw error;
      return data ? { ...PREFERENCIAS_NOTIFICACAO_PADRAO, ...data } : PREFERENCIAS_NOTIFICACAO_PADRAO;
    },
  });

  const mutation = useMutation({
    mutationFn: async (patch: Partial<PreferenciasNotificacao>) => {
      if (!alvo) throw new Error('Sessão expirada: entre novamente para salvar suas preferências.');
      const { error } = await supabase
        .from('portal_notificacoes_settings')
        .upsert(
          validateTablePayload(
            'portal_notificacoes_settings',
            { user_id: alvo, ...query.data, ...patch },
            'usePreferenciasNotificacao:portal_notificacoes_settings'
          ) as TablesInsert<'portal_notificacoes_settings'>
        );
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [PREFERENCIAS_NOTIFICACAO_QUERY_KEY] });
      toast.success('Preferências de notificação atualizadas!');
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Não foi possível salvar as preferências.')),
  });

  return {
    preferencias: query.data ?? PREFERENCIAS_NOTIFICACAO_PADRAO,
    carregando: query.isLoading,
    erro: query.isError ? query.error : null,
    recarregar: () => void query.refetch(),
    salvar: (patch: Partial<PreferenciasNotificacao>) => mutation.mutate(patch),
    salvando: mutation.isPending,
  };
}
