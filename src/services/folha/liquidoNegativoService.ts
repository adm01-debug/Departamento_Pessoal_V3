import { supabase } from '@/integrations/supabase/client';

export interface LiquidoNegativo {
  colaborador_id: string;
  nome: string;
  valor_liquido: number;
  /** Descontos que levaram ao negativo, do maior para o menor (sem INSS, IRRF e recibo de férias). */
  causas: Array<{ descricao: string; valor: number }>;
  /** O que o RH decidiu para este valor; vazio enquanto ninguém decidiu. */
  decisao: string | null;
  decidido_em: string | null;
}

export const liquidoNegativoService = {
  async listar(folhaId: string): Promise<LiquidoNegativo[]> {
    const { data, error } = await supabase.rpc('folha_liquidos_negativos', { p_folha_id: folhaId });
    if (error) throw error;
    return (data ?? []) as unknown as LiquidoNegativo[];
  },

  /** Guarda a decisão com quem decidiu, quando, o valor e os descontos. O banco confere a permissão. */
  async registrar(folhaId: string, colaboradorId: string, decisao: string): Promise<void> {
    const { error } = await supabase.rpc('registrar_liquido_negativo', {
      p_folha_id: folhaId,
      p_colaborador_id: colaboradorId,
      p_decisao: decisao,
    });
    if (error) throw error;
  },
};
