import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts';
import { useEmpresas } from '@/hooks/useEmpresas';
import { supabase } from '@/integrations/supabase/client';
import { safeErrorMessage } from '@/utils/safeError';

const CHAVE = 'pedidos-da-equipe';
export type TipoDePedido = 'programacao_ferias' | 'ajuste_ponto' | 'hora_extra';

/** Gestor que não é do RH: não lê as tabelas de férias, ponto e saúde, só o que o banco lhe entrega da equipe. */
export function useSoGestor() {
  const { isAdmin, hasRole } = useAuth();
  return hasRole('gestor') && !isAdmin && !hasRole('rh');
}

/** O que espera a decisão do gestor direto. O motivo escrito pela pessoa não vem: fica com o RH. */
export function usePedidosDaEquipe(tipos: TipoDePedido[]) {
  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();

  const pedidos = useQuery({
    queryKey: [CHAVE, empresaAtual?.id],
    enabled: !!empresaAtual?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('pedidos_da_equipe');
      if (error) throw error;
      return data ?? [];
    },
    select: (lista) => lista.filter((p) => tipos.includes(p.tipo as TipoDePedido)),
  });

  const decidir = useMutation({
    mutationFn: async (d: { tipo: string; id: string; aprovar: boolean; motivo?: string }) => {
      const { error } = await supabase.rpc('decidir_pedido_da_equipe', {
        p_tipo: d.tipo,
        p_id: d.id,
        p_aprovar: d.aprovar,
        p_motivo: d.motivo,
      });
      if (error) throw error;
    },
    onSuccess: (_, d) => toast.success(d.aprovar ? 'Pedido aprovado.' : 'Pedido recusado.'),
    onError: (error) => toast.error(safeErrorMessage(error, 'Não foi possível registrar a decisão.')),
    // também depois de erro: "não espera a sua decisão" quer dizer que a lista envelheceu
    onSettled: () => qc.invalidateQueries({ queryKey: [CHAVE] }),
  });

  return { pedidos, decidir };
}
