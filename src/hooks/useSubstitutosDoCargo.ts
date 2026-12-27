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
    queryFn: async (): Promise<Substitutos> => {
      const [lista, cargo] = await Promise.all([
        supabase.from('cargos_substitutos').select('substituto_id, ordem').eq('cargo_id', cargoId!).order('ordem'),
        supabase.from('cargos').select('substituicao').eq('id', cargoId!).maybeSingle(),
      ]);
      if (lista.error) throw lista.error;
      if (cargo.error) throw cargo.error;
      return { ids: (lista.data ?? []).map((s) => s.substituto_id), juntos: cargo.data?.substituicao === 'juntos' };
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
