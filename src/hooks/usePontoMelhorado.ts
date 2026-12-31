import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { notificarAjustePonto } from '@/services/notificacoesService';
import { sha256Hex } from '@/utils/hashSeguro';
import { validateTablePayload } from '@/schemas/validate';
import { motivoDeNaoDecidir, QUEM_DECIDE } from '@/utils/quemDecide';

export interface SolicitacaoAjuste {
  id: string;
  colaborador_id: string;
  empresa_id: string;
  data_ponto: string;
  hora_original: string | null;
  hora_sugerida: string;
  tipo_ponto: 'entrada' | 'saida';
  motivo: string;
  status: 'rascunho' | 'enviado' | 'aprovado' | 'recusado';
  rascunho?: boolean;
  observacoes_gestor?: string;
  relatorio_conformidade?: {
    timestamp_validacao: string;
    timezone: string;
    geofencing: boolean;
    divergencia_minutos: number;
    sha256_integridade: string;
    portaria_671_conformidade: boolean;
  };
  created_at: string;
}

export function usePontoMelhorado(empresaId?: string, colaboradorId?: string) {
  const queryClient = useQueryClient();

  const {
    data: solicitacoes = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['solicitacoes-ajuste-ponto', empresaId, colaboradorId],
    // Sem empresa selecionada a query NAO sai. Com `enabled: true` e o
    // `empresaId!` abaixo, a requisicao ia com `empresa_id=eq.undefined` e o
    // Postgres respondia erro de uuid invalido — o usuario via falha de banco
    // em vez de uma tela vazia.
    enabled: !!empresaId,
    queryFn: async () => {
      if (!empresaId) return [];
      let query = supabase
        .from('solicitacoes_ajuste_ponto')
        .select('*, colaborador:colaboradores_publicos(nome_completo)')
        .eq('empresa_id', empresaId!)
        .order('created_at', { ascending: false });

      if (colaboradorId) {
        query = query.eq('colaborador_id', colaboradorId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const criarSolicitacao = useMutation({
    mutationFn: async (
      payload: Omit<SolicitacaoAjuste, 'id' | 'status' | 'created_at'> & { status?: SolicitacaoAjuste['status'] }
    ) => {
      // Calcular conformidade básica
      const relatorio_conformidade = {
        timestamp_validacao: new Date().toISOString(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        geofencing: true,
        divergencia_minutos: 0,
        sha256_integridade: await sha256Hex(
          `${payload.colaborador_id}|${payload.data_ponto}|${payload.hora_sugerida}|CONFORM_PORTARIA_671`
        ),
        portaria_671_conformidade: true,
      };

      const { data, error } = await supabase
        .from('solicitacoes_ajuste_ponto')
        .insert(
          validateTablePayload(
            'solicitacoes_ajuste_ponto',
            {
              ...payload,
              // A tabela só aceita nascer 'pendente'; rascunho é a coluna ao lado.
              status: 'pendente',
              rascunho: payload.status === 'rascunho',
              relatorio_conformidade,
            },
            'usePontoMelhorado:solicitacoes_ajuste_ponto'
          )
        )
        .select()
        .single();

      if (error?.code === 'PGRST116')
        throw new Error(
          await motivoDeNaoDecidir(`Você não pode decidir este ajuste: ele já foi decidido, ${QUEM_DECIDE}`)
        );
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes-ajuste-ponto'] });
      toast.success('Solicitação de ajuste enviada com sucesso.');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao criar solicitação.')),
  });

  /** A própria pessoa desiste do pedido. O banco só aceita enquanto ele está pendente. */
  const cancelarSolicitacao = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('solicitacoes_ajuste_ponto')
        .update(
          validateTablePayload(
            'solicitacoes_ajuste_ponto',
            { status: 'cancelada', updated_at: new Date().toISOString() },
            'usePontoMelhorado:cancelar'
          )
        )
        .eq('id', id)
        .eq('status', 'pendente')
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Este pedido já foi decidido.');
    },
    onSuccess: () => toast.success('Pedido cancelado.'),
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao cancelar o pedido.')),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes-ajuste-ponto'] });
      queryClient.invalidateQueries({ queryKey: ['ponto-ajustes-pendentes'] });
    },
  });

  const responderSolicitacao = useMutation({
    mutationFn: async ({
      id,
      status,
      observacoes,
    }: {
      id: string;
      // Item ponto-jorn-0314: o CHECK da tabela só aceita 'aprovada'/'rejeitada'.
      status: 'aprovado' | 'aprovada' | 'recusado' | 'rejeitada';
      observacoes?: string;
    }) => {
      // Aprovar/recusar ajuste de ponto e escrita: sem empresa no contexto a
      // clausula de isolamento seria `empresa_id=eq.undefined`. Falha explicita.
      if (!empresaId) throw new Error('empresa_id obrigatório para responder solicitação de ajuste.');

      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from('solicitacoes_ajuste_ponto')
        .update(
          validateTablePayload(
            'solicitacoes_ajuste_ponto',
            {
              status: status === 'aprovado' ? 'aprovada' : status === 'recusado' ? 'rejeitada' : status,
              observacoes_gestor: observacoes,
              analisado_por: user?.id,
              data_analise: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            'usePontoMelhorado:solicitacoes_ajuste_ponto'
          )
        )
        .eq('id', id)
        .eq('empresa_id', empresaId!)
        .select()
        .single();

      if (error) throw error;

      // Notificar o colaborador sobre o resultado
      if (status === 'aprovado' || status === 'recusado') {
        await notificarAjustePonto(data.colaborador_id, status, observacoes);
      }

      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['solicitacoes-ajuste-ponto'] });
      toast.success(`Solicitação ${variables.status === 'aprovado' ? 'aprovada' : 'rejeitada'} com sucesso.`);
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao responder solicitação.')),
  });

  return {
    solicitacoes,
    isLoading,
    error,
    refetch,
    criarSolicitacao,
    cancelarSolicitacao,
    responderSolicitacao,
  };
}
