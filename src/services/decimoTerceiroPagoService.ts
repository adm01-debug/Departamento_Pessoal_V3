import { supabase } from '@/integrations/supabase/client';
import type { DecimoTerceiroPago } from '../../supabase/functions/_shared/decimoTerceiroRescisao';

/** O que o próprio DP registrou como 13º pago no ano. `null` = nenhum registro: a tela pergunta. */
export interface DecimoTerceiroRegistrado extends DecimoTerceiroPago {
  /** De onde veio cada valor, para o RH conferir. */
  origem: string[];
}

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const mesAno = (competencia: string) => competencia.slice(0, 7).split('-').reverse().join('/');

/**
 * Lê a folha de 13º paga (holerites) e o adiantamento pago junto com as férias.
 * O bruto de cada holerite é líquido + INSS + IRRF: vale tanto quando a 2ª parcela
 * vem só com o que faltava quanto quando vem cheia, com o adiantamento em desconto.
 */
export async function lerDecimoTerceiroPago(
  colaboradorId: string,
  empresaId: string,
  ano: number
): Promise<DecimoTerceiroRegistrado | null> {
  const [folhas, ferias] = await Promise.all([
    supabase
      .from('folhas_pagamento')
      .select('id, tipo, competencia')
      .eq('empresa_id', empresaId)
      .eq('status', 'paga')
      .in('tipo', ['13_primeira', '13_segunda'])
      .gte('competencia', `${ano}-01`)
      .lte('competencia', `${ano}-12`),
    supabase
      .from('ferias')
      .select('data_inicio, valor_adiantamento_13, pagamento_confirmado_em, cancelado')
      .eq('empresa_id', empresaId)
      .eq('colaborador_id', colaboradorId)
      .gte('data_inicio', `${ano}-01-01`)
      .lte('data_inicio', `${ano}-12-31`),
  ]);
  if (folhas.error) throw folhas.error;
  if (ferias.error) throw ferias.error;

  const porId = new Map((folhas.data ?? []).map((f) => [f.id, f]));
  const partes: { valor: number; texto: string; segunda: boolean }[] = [];
  if (porId.size > 0) {
    const holerites = await supabase
      .from('holerites')
      .select('folha_id, liquido, valor_inss, valor_irrf')
      .eq('colaborador_id', colaboradorId)
      .in('folha_id', [...porId.keys()]);
    if (holerites.error) throw holerites.error;
    for (const h of holerites.data ?? []) {
      const folha = porId.get(h.folha_id);
      const valor = Number(h.liquido ?? 0) + Number(h.valor_inss ?? 0) + Number(h.valor_irrf ?? 0);
      if (!folha || valor <= 0) continue;
      const segunda = folha.tipo === '13_segunda';
      partes.push({
        valor,
        segunda,
        texto: `${segunda ? '2ª' : '1ª'} parcela, folha de ${mesAno(folha.competencia)}: ${reais(valor)}`,
      });
    }
  }
  for (const f of ferias.data ?? []) {
    const valor = Number(f.valor_adiantamento_13 ?? 0);
    if (valor <= 0 || f.cancelado || !f.pagamento_confirmado_em) continue;
    partes.push({
      valor,
      segunda: false,
      texto: `1ª parcela, com as férias de ${mesAno(f.data_inicio)}: ${reais(valor)}`,
    });
  }
  if (partes.length === 0) return null;
  return {
    valor: Math.round(partes.reduce((soma, p) => soma + p.valor, 0) * 100) / 100,
    quitado: partes.some((p) => p.segunda),
    origem: partes.map((p) => p.texto),
  };
}
