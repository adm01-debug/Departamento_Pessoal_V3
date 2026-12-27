import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { chaveComissao, type ComissaoColaborador } from './tipos';

export function useComissaoPorColaborador(empresaId?: string) {
  return useQuery({
    queryKey: chaveComissao('por-colaborador', empresaId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('comissao_por_colaborador', { _empresa_id: empresaId! });
      if (error) throw error;
      return (data || []) as unknown as ComissaoColaborador[];
    },
    enabled: !!empresaId,
  });
}
