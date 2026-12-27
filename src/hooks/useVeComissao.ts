import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks/useEmpresas';

/** Se a pessoa vê a comissão da empresa atual. Quem decide é o banco; sem resposta, não mostra. */
export function useVeComissao(consultar: boolean): boolean {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;
  const { data } = useQuery({
    queryKey: ['comissao-menu', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('comissao_pode_ver', { _empresa_id: empresaId! });
      if (error) throw error;
      return data === true;
    },
    enabled: consultar && !!empresaId,
    staleTime: 5 * 60_000,
    retry: false,
  });
  return consultar && data === true;
}
