import { lerDivisores, type DivisorPorData } from '@/calculators/tabelas';
import { supabase } from '@/integrations/supabase/client';

/**
 * Chave em `configuracoes` que guarda o percentual do adicional noturno.
 * CLT art. 73 fixa o piso em 20%; a CCT da categoria pode elevar (30%, 40%).
 * Sem linha cadastrada a folha usa 20%, que é o valor histórico do sistema —
 * nenhuma competência já paga muda de resultado.
 */
export const CHAVE_PERCENTUAL_NOTURNO = 'folha.percentual_adicional_noturno';
export const PERCENTUAL_NOTURNO_PADRAO = 20;

/** Tipo da linha em `parametros_fiscais` que guarda o divisor da hora. */
export const TIPO_DIVISOR_HORA = 'divisor_hora';

/** Converte o texto da `configuracoes` em percentual utilizável (1–100). */
export function normalizarPercentualNoturno(valor: unknown): number {
  const n = typeof valor === 'number' ? valor : Number(valor);
  if (!Number.isFinite(n) || n <= 0 || n > 100) return PERCENTUAL_NOTURNO_PADRAO;
  return n;
}

export const parametrosFolhaService = {
  /** Percentual vigente (ou o piso legal de 20%). */
  async percentualNoturno(): Promise<number> {
    const { data, error } = await supabase
      .from('configuracoes')
      .select('valor')
      .eq('chave', CHAVE_PERCENTUAL_NOTURNO)
      .maybeSingle();
    // Falha de leitura não pode travar a folha: cai no piso legal.
    if (error || !data) return PERCENTUAL_NOTURNO_PADRAO;
    return normalizarPercentualNoturno(data.valor);
  },

  /**
   * Divisor da hora por data (`parametros_fiscais`). Diferente do percentual
   * acima, falha de leitura para o cálculo: usar 220 calado pagaria hora extra a
   * menos se o divisor já tiver mudado.
   */
  async divisores(): Promise<DivisorPorData[]> {
    const { data, error } = await supabase
      .from('parametros_fiscais')
      .select('vigencia_inicio, valor_fixo')
      .eq('tipo', TIPO_DIVISOR_HORA)
      .eq('ativo', true);
    if (error) throw error;
    return lerDivisores(data);
  },
};
