import { supabase } from '@/integrations/supabase/client';
import type { DecimoTerceiroPago } from '../../supabase/functions/_shared/decimoTerceiroRescisao';

/** O que o próprio DP registrou como 13º pago no ano. `null` = nenhum registro: a tela pergunta. */
export interface DecimoTerceiroRegistrado extends DecimoTerceiroPago {
  /** De onde veio cada valor, para o RH conferir. */
  origem: string[];
  /** O registro existe, mas não fecha sozinho: a tela mostra e o RH responde. */
  aConferir?: string;
}

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const mesAno = (competencia: string) => competencia.slice(0, 7).split('-').reverse().join('/');

/** Lê a folha de 13º paga (holerites) e o adiantamento pago junto com as férias. */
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
  const origem: string[] = [];
  let primeira = 0;
  let segunda: { bruto: number; descontado: number } | undefined;
  let aConferir: string | undefined;

  for (const f of ferias.data ?? []) {
    const valor = Number(f.valor_adiantamento_13 ?? 0);
    if (valor <= 0 || f.cancelado) continue;
    const texto = `com as férias de ${mesAno(f.data_inicio)}: ${reais(valor)}`;
    if (f.pagamento_confirmado_em) {
      primeira += valor;
      origem.push(`1ª parcela, ${texto}`);
    } else {
      aConferir = `Adiantamento sem pagamento confirmado, ${texto}.`;
    }
  }
  if (porId.size > 0) {
    const holerites = await supabase
      .from('holerites')
      .select('folha_id, total_proventos, liquido, valor_inss, valor_irrf')
      .eq('colaborador_id', colaboradorId)
      .in('folha_id', [...porId.keys()]);
    if (holerites.error) throw holerites.error;
    for (const h of holerites.data ?? []) {
      const folha = porId.get(h.folha_id);
      const bruto = Number(h.total_proventos ?? 0);
      if (!folha || bruto <= 0) continue;
      const texto = `folha de ${mesAno(folha.competencia)}: ${reais(bruto)}`;
      // Paga até novembro é adiantamento, ainda que a folha se chame 2ª parcela.
      if (folha.tipo === '13_segunda' && folha.competencia.endsWith('-12')) {
        const recebido = Number(h.liquido ?? 0) + Number(h.valor_inss ?? 0) + Number(h.valor_irrf ?? 0);
        segunda = { bruto, descontado: bruto - recebido };
        origem.push(`2ª parcela, ${texto}`);
      } else {
        primeira += bruto;
        origem.push(`1ª parcela, ${texto}`);
      }
    }
  }
  if (origem.length === 0 && !aConferir) return null;
  if (segunda && primeira === 0) aConferir ??= 'A folha tem a 2ª parcela, mas não tem a 1ª.';
  // A 2ª parcela pode vir só com o que faltava ou com o 13º cheio e a 1ª em desconto.
  const cheia = segunda && primeira > 0 && segunda.descontado >= primeira - 0.05;
  const centavos = (v: number) => Math.round(v * 100) / 100;
  return {
    primeira: centavos(primeira),
    segunda: centavos((segunda?.bruto ?? 0) - (cheia ? primeira : 0)),
    origem,
    ...(aConferir ? { aConferir } : {}),
  };
}
