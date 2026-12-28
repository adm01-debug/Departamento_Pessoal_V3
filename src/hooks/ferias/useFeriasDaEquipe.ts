import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useEmpresas } from '@/hooks/useEmpresas';
import { supabase } from '@/integrations/supabase/client';
import { safeErrorMessage } from '@/utils/safeError';

const CHAVE = 'ferias-para-o-gestor';

/** Pedidos de férias de quem responde ao gestor: nome, datas e saldo. Salário e valor não vêm do banco. */
export function useFeriasDaEquipe() {
  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();

  const pedidos = useQuery({
    queryKey: [CHAVE, empresaAtual?.id],
    enabled: !!empresaAtual?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('ferias_para_o_gestor_decidir');
      if (error) throw error;
      return data ?? [];
    },
  });

  const decidir = useMutation({
    mutationFn: async (d: { id: string; aprovar: boolean; motivo?: string }) => {
      const { error } = await supabase.rpc('decidir_ferias_da_equipe', {
        p_ferias_id: d.id,
        p_aprovar: d.aprovar,
        p_motivo: d.motivo,
      });
      if (error) throw error;
    },
    onSuccess: (_, d) =>
      toast.success(d.aprovar ? 'Férias aprovadas. Agora é com o RH.' : 'Pedido recusado. A pessoa recebe o motivo.'),
    onError: (error) => toast.error(safeErrorMessage(error, 'Não foi possível registrar a decisão.')),
    // também depois de erro: "já foi decidido" quer dizer que a lista envelheceu
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: [CHAVE] }),
        qc.invalidateQueries({ queryKey: ['ausencias-da-equipe'] }),
      ]),
  });

  return { pedidos, decidir };
}
