import { lerDivisores, lerJornadas, type DivisorPorData, type JornadaPorData } from '@/calculators/tabelas';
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

/** Tipo da linha em `parametros_fiscais` que guarda a jornada semanal. */
export const TIPO_JORNADA_SEMANAL = 'jornada_semanal';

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
   * Divisor da hora por data (`parametros_fiscais`; sem linha, a tabela legal).
   * Diferente do percentual acima, falha de leitura para o cálculo: divisor
   * errado calado pagaria a hora a menos.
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

  /** O banco confere quem pede (administrador ou RH de todas as empresas), exige o motivo e registra. */
  async definirDivisor(aPartirDe: string, horas: number, motivo: string): Promise<void> {
    const { error } = await supabase.rpc('definir_divisor_hora', {
      p_a_partir_de: aPartirDe,
      p_horas: horas,
      p_motivo: motivo,
    });
    if (error) throw error;
  },

  /** Jornada semanal por data (`parametros_fiscais`; sem linha, 44 horas). */
  async jornadas(): Promise<JornadaPorData[]> {
    const { data, error } = await supabase
      .from('parametros_fiscais')
      .select('vigencia_inicio, valor_fixo')
      .eq('tipo', TIPO_JORNADA_SEMANAL)
      .eq('ativo', true);
    if (error) throw error;
    return lerJornadas(data);
  },

  /** O banco confere quem pede (administrador ou RH de todas as empresas), exige o motivo e registra. */
  async definirJornada(aPartirDe: string, horas: number, motivo: string): Promise<void> {
    const { error } = await supabase.rpc('definir_jornada_padrao', {
      p_a_partir_de: aPartirDe,
      p_horas: horas,
      p_motivo: motivo,
    });
    if (error) throw error;
  },
};
