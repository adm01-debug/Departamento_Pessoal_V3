/**
 * POLÍTICA DE AUDITORIA POR TABELA — leitura e escrita de
 * `public.dp_audit_config` (LGPD Art. 37 e 39), a outra tabela do subsistema
 * dp_* que existe no canônico com dado real e não tinha porta de entrada.
 *
 * O que cada linha significa está no `COMMENT ON TABLE` do canônico: ela diz o
 * que auditar (leitura, escrita, DDL) para uma tabela, e o `enabled` é o que o
 * procedimento do pgaudit lê para decidir onde colar o `SECURITY LABEL`.
 *
 * Papel de escrita: o mesmo do catálogo (DPO/admin), por `usePapeisGovernanca`.
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { validateTablePayload } from '@/schemas/validate';
import { auditoriaConfigSchema, tabelaExisteNoBanco, type AuditoriaConfigValores } from '@/schemas/governancaDados';
import { ERRO_SEM_PAPEL_DPO, usePapeisGovernanca } from '@/hooks/useDataCatalog';
import type { Tables, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';

export type ConfigAuditoria = Tables<'dp_audit_config'>;

export const CHAVE_AUDIT_CONFIG = ['dp-audit-config'] as const;

export const ERRO_TABELA_INEXISTENTE = 'Não existe tabela com esse nome no banco: nada a auditar.';

export function useAuditConfig() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { podeEscrever, carregando: carregandoPapeis, erro: erroPapeis } = usePapeisGovernanca();

  const configQuery = useQuery({
    queryKey: CHAVE_AUDIT_CONFIG,
    queryFn: async (): Promise<ConfigAuditoria[]> => {
      const { data, error } = await supabase
        .from('dp_audit_config')
        .select('*')
        .order('table_name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: CHAVE_AUDIT_CONFIG });
  };

  /** Autoria real da configuração — a coluna existe para responder "quem ligou isso". */
  const autor = user?.email ?? user?.id ?? null;

  const validar = (valores: AuditoriaConfigValores): AuditoriaConfigValores => {
    if (!podeEscrever) throw new Error(ERRO_SEM_PAPEL_DPO);
    const parsed = auditoriaConfigSchema.safeParse(valores);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Valor fora do domínio.');
    return parsed.data;
  };

  const criarMutation = useMutation({
    mutationFn: async (valores: AuditoriaConfigValores) => {
      const dados = validar(valores);
      if (!tabelaExisteNoBanco(dados.table_name)) throw new Error(ERRO_TABELA_INEXISTENTE);
      const payload: TablesInsert<'dp_audit_config'> = {
        table_name: dados.table_name,
        audit_reads: dados.audit_reads,
        audit_writes: dados.audit_writes,
        audit_ddl: dados.audit_ddl,
        enabled: dados.enabled,
        notes: dados.notes,
        ...(autor ? { configured_by: autor } : {}),
      };
      const { error } = await supabase
        .from('dp_audit_config')
        .insert(validateTablePayload('dp_audit_config', payload, 'useAuditConfig.criar'));
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar();
      toast.success('Tabela incluída na política de auditoria');
    },
    onError: (erro: Error) => toast.error(safeErrorMessage(erro, 'Erro ao incluir tabela na política.')),
  });

  const atualizarMutation = useMutation({
    mutationFn: async ({ id, valores }: { id: string; valores: AuditoriaConfigValores }) => {
      const dados = validar(valores);
      const payload: TablesUpdate<'dp_audit_config'> = {
        audit_reads: dados.audit_reads,
        audit_writes: dados.audit_writes,
        audit_ddl: dados.audit_ddl,
        enabled: dados.enabled,
        notes: dados.notes,
        // Sem trigger de updated_at nesta tabela: quem e quando só continua
        // verdadeiro se a própria escrita atualizar as duas colunas.
        configured_at: new Date().toISOString(),
        ...(autor ? { configured_by: autor } : {}),
      };
      const { data, error } = await supabase
        .from('dp_audit_config')
        .update(validateTablePayload('dp_audit_config', payload, 'useAuditConfig.atualizar'))
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Configuração não encontrada ou sem permissão.');
    },
    onSuccess: () => {
      invalidar();
      toast.success('Política de auditoria atualizada');
    },
    onError: (erro: Error) => toast.error(safeErrorMessage(erro, 'Erro ao atualizar a política de auditoria.')),
  });

  return {
    configs: configQuery.data ?? [],
    isLoading: configQuery.isPending || carregandoPapeis,
    isError: configQuery.isError,
    erro: configQuery.error
      ? safeErrorMessage(configQuery.error, 'Não foi possível carregar a política de auditoria.')
      : null,
    erroPapeis,
    refetch: () => {
      void configQuery.refetch();
    },
    podeEscrever,
    criar: criarMutation.mutateAsync,
    atualizar: atualizarMutation.mutateAsync,
    isSalvando: criarMutation.isPending || atualizarMutation.isPending,
    /** `table_name` da linha em gravação — a tela desabilita só a linha tocada. */
    tabelaEmGravacao: atualizarMutation.isPending ? atualizarMutation.variables?.valores.table_name : undefined,
  };
}
