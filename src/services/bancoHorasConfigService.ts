import { supabase } from '@/integrations/supabase/client';
import type { Insertable, Tables } from '@/integrations/supabase/database.types';
import { validateTablePayload } from '@/schemas/validate';

const ensure = <T>(d: T | null, e: string): T => {
  if (!d) throw new Error(`Nenhum registro de ${e} retornado.`);
  return d;
};

export const bancoHorasConfigService = {
  async buscar(empresaId: string): Promise<Tables<'banco_horas_config'> | null> {
    const { data, error } = await supabase
      .from('banco_horas_config')
      .select('*')
      .eq('empresa_id', empresaId)
      .maybeSingle();
    if (error) throw error;
    return data;
  },
  /**
   * Item ponto-jorn-0271: era read-then-write (busca -> update ou insert) sem
   * UNIQUE(empresa_id) no banco. Duas abas abertas na mesma empresa geravam
   * duas configuracoes, e o `maybeSingle()` do `buscar` passava a estourar —
   * a tela de banco de horas ficava sem abrir. O upsert com `onConflict`
   * precisa da constraint: migration `20261206230000` a cria (com dedupe dos
   * duplicados existentes) antes de o app usar este caminho.
   */
  async salvar(d: Insertable<'banco_horas_config'>): Promise<Tables<'banco_horas_config'>> {
    if (!d.empresa_id) throw new Error('empresa_id é obrigatório para salvar a configuração de banco de horas');
    const { data, error } = await supabase
      .from('banco_horas_config')
      .upsert(validateTablePayload('banco_horas_config', d, 'bancoHorasConfigService:banco_horas_config'), {
        onConflict: 'empresa_id',
      })
      .select()
      .maybeSingle();
    if (error) throw error;
    return ensure(data as Tables<'banco_horas_config'> | null, 'configuração banco de horas');
  },
};
