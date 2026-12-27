import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface Substitutos {
  ids: string[];
  juntos: boolean;
}

/** Quem responde pelo cargo na ausência de quem o ocupa. A troca é da lista inteira, de uma vez. */
export function useSubstitutosDoCargo(cargoId?: string) {
  const qc = useQueryClient();
  const queryKey = ['cargo-substitutos', cargoId];
  const consulta = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cargos_substitutos')
        .select('substituto_id, ordem')
        .eq('cargo_id', cargoId!)
        .order('ordem');
      if (error) throw error;
      return (data ?? []).map((s) => s.substituto_id);
    },
    enabled: !!cargoId,
  });
  const salvar = async (id: string, { ids, juntos }: Substitutos) => {
    const { error } = await supabase.rpc('definir_substitutos_do_cargo', {
      _cargo_id: id,
      _substitutos: ids,
      _juntos: juntos,
    });
    if (error) throw error;
    await qc.invalidateQueries({ queryKey: ['cargo-substitutos', id] });
  };
  return { ...consulta, salvar };
}
