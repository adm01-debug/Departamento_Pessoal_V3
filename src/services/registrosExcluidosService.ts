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
  motivo: string | null;
}

/** Cadastros que saem com motivo; a mesma lista de `tabelas_que_pedem_motivo` no banco. */
export type TabelaArquivavel =
  | 'periodos_aquisitivos'
  | 'competencias_config'
  | 'clinicas_partners_servicos'
  | 'clinicas_partners_horarios'
  | 'documentos'
  | 'premiacoes_campanhas';

export const registrosExcluidosService = {
  /** Tira o registro das telas; a linha inteira e o motivo ficam guardados e o RH pode restaurar. */
  async arquivar(tabela: TabelaArquivavel, id: string, motivo: string): Promise<void> {
    const { error } = await supabase.rpc('arquivar_registro', { p_tabela: tabela, p_id: id, p_motivo: motivo });
    if (error) throw error;
  },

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
