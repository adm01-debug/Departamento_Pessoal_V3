import { supabase } from '@/integrations/supabase/client';

export const TAMANHO_PAGINA_EXCLUIDOS = 50;

export interface RegistroExcluido {
  id: number;
  tabela: string;
  registro_id: string | null;
  rotulo: string | null;
  excluido_em: string;
  excluido_por_nome: string;
  em_cascata: boolean;
  restauravel: boolean;
  restaurado_em: string | null;
}

export const registrosExcluidosService = {
  async listar(empresaId: string, tabela?: string, antesDe?: number): Promise<RegistroExcluido[]> {
    const { data, error } = await supabase.rpc('listar_registros_excluidos', {
      p_empresa_id: empresaId,
      p_tabela: tabela,
      p_antes_de: antesDe,
      p_limite: TAMANHO_PAGINA_EXCLUIDOS,
    });
    if (error) throw error;
    return data ?? [];
  },

  async restaurar(id: number): Promise<number> {
    const { data, error } = await supabase.rpc('restaurar_registro_excluido', { p_id: id });
    if (error) throw error;
    return data ?? 0;
  },
};
