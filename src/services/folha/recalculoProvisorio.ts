/**
 * O que precisa ser recalculado porque foi calculado sem a tabela oficial da
 * competência.
 *
 *  - Folha e rescisão gravam a marca de provisório no próprio cálculo; a marca
 *    some quando são recalculadas.
 *  - Férias não têm onde gravar a marca: o INSS guardado é conferido com a
 *    tabela da competência do gozo. Isso também pega as férias de janeiro
 *    pedidas em dezembro, calculadas com a tabela do ano anterior.
 *
 * Só leitura. Item pago ou fechado aparece do mesmo jeito: a diferença existe e
 * quem decide como acertar é o RH.
 */
import { calcularINSS } from '@/calculators/impostos';
import { conferirTabelas, TabelaLegalAusenteError } from '@/calculators/tabelas';
import { supabase } from '@/integrations/supabase/client';
import { roundCents } from '@/lib/money';
import { tabelasProvisoriasDe } from '@/utils/folha/folhaProvisoria';

/** Primeira competência que pode ter sido calculada antes da tabela oficial. */
export const PRIMEIRA_COMPETENCIA = '2027-01';

export interface ItemRecalcular {
  tipo: 'Folha' | 'Férias' | 'Rescisão';
  id: string;
  descricao: string;
  /** 'AAAA-MM' */
  competencia: string;
  /** `true` = a tabela oficial já saiu e o cálculo pode ser refeito. */
  podeRecalcular: boolean;
}

/** A tabela oficial de INSS da competência já foi publicada? */
export function tabelaPublicada(competencia: string): boolean {
  try {
    return conferirTabelas(competencia, ['INSS']).length === 0;
  } catch (e) {
    if (e instanceof TabelaLegalAusenteError) return false;
    throw e;
  }
}

interface FeriasGravada {
  valor_ferias: number | null;
  valor_terco: number | null;
  descontos_inss: number | null;
}

/** O INSS gravado é diferente do que a tabela oficial da competência manda? */
export function inssDasFeriasDiverge(f: FeriasGravada, competencia: string): boolean {
  const base = roundCents(Number(f.valor_ferias ?? 0) + Number(f.valor_terco ?? 0));
  if (base <= 0) return false;
  return Math.abs(calcularINSS(base, competencia) - Number(f.descontos_inss ?? 0)) > 0.005;
}

export async function listarParaRecalcular(empresaId: string): Promise<ItemRecalcular[]> {
  const [folhas, ferias, rescisoes] = await Promise.all([
    supabase
      .from('folhas_pagamento')
      .select('id, competencia, folha_itens(detalhes)')
      .eq('empresa_id', empresaId)
      .gte('competencia', PRIMEIRA_COMPETENCIA)
      .order('competencia'),
    supabase
      .from('ferias')
      .select(
        'id, data_inicio, status, cancelado, valor_ferias, valor_terco, descontos_inss, colaborador:colaboradores!ferias_colaborador_id_fkey(nome_completo)'
      )
      .eq('empresa_id', empresaId)
      .gte('data_inicio', `${PRIMEIRA_COMPETENCIA}-01`)
      .order('data_inicio'),
    supabase
      .from('desligamentos')
      .select(
        'id, data_desligamento, detalhes_calculo, colaborador:colaboradores!desligamentos_colaborador_id_fkey(nome_completo)'
      )
      .eq('empresa_id', empresaId)
      .gte('data_desligamento', `${PRIMEIRA_COMPETENCIA}-01`)
      .order('data_desligamento'),
  ]);
  for (const r of [folhas, ferias, rescisoes]) if (r.error) throw r.error;

  const itens: ItemRecalcular[] = [];
  for (const f of folhas.data ?? []) {
    const provisorios = (f.folha_itens ?? []).filter((i) => tabelasProvisoriasDe(i.detalhes).length > 0).length;
    if (provisorios === 0) continue;
    itens.push({
      tipo: 'Folha',
      id: f.id,
      competencia: f.competencia,
      descricao: `${provisorios} ${provisorios === 1 ? 'holerite provisório' : 'holerites provisórios'}`,
      podeRecalcular: tabelaPublicada(f.competencia),
    });
  }
  for (const f of ferias.data ?? []) {
    if (f.cancelado === true || ['cancelada', 'rejeitada', 'reprovada'].includes(f.status ?? '')) continue;
    const competencia = f.data_inicio.slice(0, 7);
    const publicada = tabelaPublicada(competencia);
    if (publicada && !inssDasFeriasDiverge(f, competencia)) continue;
    itens.push({
      tipo: 'Férias',
      id: f.id,
      competencia,
      descricao: f.colaborador?.nome_completo ?? 'Colaborador',
      podeRecalcular: publicada,
    });
  }
  for (const d of rescisoes.data ?? []) {
    const marca = (d.detalhes_calculo as { tabelasProvisorias?: unknown } | null)?.tabelasProvisorias;
    if (!Array.isArray(marca) || marca.length === 0) continue;
    const competencia = d.data_desligamento.slice(0, 7);
    itens.push({
      tipo: 'Rescisão',
      id: d.id,
      competencia,
      descricao: d.colaborador?.nome_completo ?? 'Colaborador',
      podeRecalcular: tabelaPublicada(competencia),
    });
  }
  return itens;
}
