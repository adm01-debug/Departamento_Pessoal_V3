import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import type { Tables } from '@/integrations/supabase/types';
import { formatDate } from '@/utils/format';

type DadosDoRecibo = Pick<
  Tables<'ferias'>,
  'colaborador_id' | 'periodo_aquisitivo_id' | 'salario_base' | 'dias_gozo' | 'data_inicio'
> & { dias_abono?: number | null };

export interface ReciboFerias {
  /** Só vem quando o ponto não cobre o período aquisitivo; `null` = pessoa sem ponto nenhum. */
  pontoDesde?: string | null;
}

/**
 * Calcula e grava o recibo de férias no servidor, com a média de horas extras do
 * período aquisitivo e os dependentes do cadastro. Só RH e administrador podem.
 */
export async function gravarReciboFerias(id: string, ferias: DadosDoRecibo): Promise<ReciboFerias> {
  const resposta = await edgeFunctionsService.calcularFerias({
    ferias_id: id,
    colaborador_id: ferias.colaborador_id,
    periodo_aquisitivo_id: ferias.periodo_aquisitivo_id ?? undefined,
    salario_base: Number(ferias.salario_base),
    dias_ferias: ferias.dias_gozo,
    dias_abono: ferias.dias_abono ?? 0,
    competencia: ferias.data_inicio.slice(0, 7),
  });
  const corpo = (resposta as { data?: { ponto_incompleto_desde?: string | null } } | undefined)?.data;
  return corpo && 'ponto_incompleto_desde' in corpo ? { pontoDesde: corpo.ponto_incompleto_desde ?? null } : {};
}

/** Aviso para quem aprova, ou `null` quando o ponto cobre o período inteiro. */
export function avisoPontoIncompleto({ pontoDesde }: ReciboFerias): string | null {
  if (pontoDesde === undefined) return null;
  return pontoDesde
    ? `O ponto desta pessoa começa em ${formatDate(pontoDesde)}. Horas extras anteriores não entraram na média das férias: confira antes de pagar.`
    : 'Esta pessoa não tem ponto no sistema. A média de horas extras das férias saiu zero: confira antes de pagar.';
}
