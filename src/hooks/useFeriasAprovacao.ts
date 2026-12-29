import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { feriasService } from '@/services';
import { useAuth } from '@/contexts';
import { useEmpresas } from './useEmpresas';
import { toast } from 'sonner';
import { useNotificacoes } from './useNotificacoes';
import { ehPontoIncompleto, type HorasSemPonto } from '@/services/reciboFeriasService';
import { safeErrorMessage } from '@/utils/safeError';

export function useFeriasAprovacao() {
  const { user } = useAuth();
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;
  const qc = useQueryClient();
  const { criarNotificacao } = useNotificacoes();

  const invalidate = () => qc.invalidateQueries({ queryKey: ['ferias', empresaId] });

  // Item ferias-afa-0139: as mutations passavam user?.id sem guarda e o service
  // gravava aprovador nulo. Sem usuário autenticado a operação é abortada.
  const exigirContexto = () => {
    if (!empresaId) throw new Error('Empresa não selecionada.');
    if (!user?.id) throw new Error('Sessão expirada — entre novamente para continuar.');
    return { empresaId, userId: user.id };
  };

  const aprovarGestor = useMutation({
    mutationFn: (id: string) => {
      const ctx = exigirContexto();
      return feriasService.aprovarGestor(id, ctx.empresaId, ctx.userId);
    },
    onSuccess: (_, id) => {
      invalidate();
      criarNotificacao({
        tipo: 'ferias_aprovada',
        titulo: 'Férias Aprovadas pelo Gestor',
        mensagem: 'Uma solicitação de férias foi aprovada pelo gestor e agora aguarda o RH.',
        entidade_tipo: 'ferias',
        entidade_id: id,
      });
      toast.success('Aprovação do gestor registrada com sucesso');
    },
    onError: (error) => toast.error(safeErrorMessage(error, 'Erro ao aprovar férias.')),
  });

  /** Aprovação parada até o RH informar as horas dos meses sem ponto. */
  const [pontoIncompleto, setPontoIncompleto] = useState<{ id: string; mensagem: string } | null>(null);

  const aprovarRH = useMutation({
    mutationFn: ({ id, horas }: { id: string; horas?: HorasSemPonto }) => {
      const ctx = exigirContexto();
      return feriasService.aprovarRH(id, ctx.empresaId, ctx.userId, horas);
    },
    onSuccess: (recibo, { id }) => {
      setPontoIncompleto(null);
      invalidate();
      if (recibo?.diasSemAprovar) {
        toast.warning(
          `${recibo.diasSemAprovar} dia(s) de ponto do período ainda sem aprovação ficaram fora da média das férias: confira antes de pagar.`,
          { duration: 15000 }
        );
      }
      criarNotificacao({
        tipo: 'ferias_aprovada',
        titulo: 'Férias Confirmadas!',
        mensagem: 'O RH aprovou as férias. O processo está concluído.',
        entidade_tipo: 'ferias',
        entidade_id: id,
      });
      toast.success('Aprovação do RH registrada. Férias confirmadas!');
    },
    onError: (error, { id }) => {
      if (ehPontoIncompleto(error)) setPontoIncompleto({ id, mensagem: error.message });
      else toast.error(safeErrorMessage(error, 'Erro ao aprovar férias.'));
    },
  });

  const enviarContabilidade = useMutation({
    mutationFn: (id: string) => {
      const ctx = exigirContexto();
      return feriasService.enviarContabilidade(id, ctx.empresaId, ctx.userId);
    },
    onSuccess: () => {
      invalidate();
      toast.success('Solicitação enviada para a contabilidade');
    },
    onError: (error) => toast.error(safeErrorMessage(error, 'Erro ao enviar para contabilidade.')),
  });

  const rejeitar = useMutation({
    mutationFn: (id: string) => {
      const ctx = exigirContexto();
      return feriasService.rejeitar(id, ctx.empresaId);
    },
    onSuccess: (_, id) => {
      invalidate();
      criarNotificacao({
        tipo: 'ferias_rejeitada',
        titulo: 'Férias Rejeitadas',
        mensagem: 'Uma solicitação de férias foi rejeitada.',
        entidade_tipo: 'ferias',
        entidade_id: id,
      });
      toast.warning('Solicitação de férias rejeitada');
    },
    onError: (error) => toast.error(safeErrorMessage(error, 'Erro ao rejeitar férias.')),
  });

  const cancelar = useMutation({
    mutationFn: (id: string) => {
      const ctx = exigirContexto();
      return feriasService.cancelar(id, ctx.empresaId, ctx.userId);
    },
    onSuccess: () => {
      invalidate();
      toast.info('Solicitação de férias cancelada');
    },
    onError: (error) => toast.error(safeErrorMessage(error, 'Erro ao cancelar férias.')),
  });

  return {
    aprovarGestor: aprovarGestor.mutateAsync,
    /** Se faltar ponto, não rejeita: abre o pedido das horas em `pontoIncompleto`. */
    aprovarRH: (id: string, horas?: HorasSemPonto) =>
      aprovarRH.mutateAsync({ id, horas }).catch((erro: unknown) => {
        if (!ehPontoIncompleto(erro)) throw erro;
      }),
    pontoIncompleto,
    cancelarPontoIncompleto: () => setPontoIncompleto(null),
    aprovandoRH: aprovarRH.isPending,
    enviarContabilidade: enviarContabilidade.mutateAsync,
    rejeitar: rejeitar.mutateAsync,
    cancelar: cancelar.mutateAsync,
    // Pendentes separados: o `isLoading` soma também as aprovações e não diz
    // se a rejeição ou o cancelamento está no ar (E117).
    rejeitando: rejeitar.isPending,
    cancelando: cancelar.isPending,
    isLoading:
      aprovarGestor.isPending ||
      aprovarRH.isPending ||
      enviarContabilidade.isPending ||
      rejeitar.isPending ||
      cancelar.isPending,
  };
}
