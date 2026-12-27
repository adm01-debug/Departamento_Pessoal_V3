import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import type { Tables } from '@/integrations/supabase/types';

type DadosDoRecibo = Pick<
  Tables<'ferias'>,
  'colaborador_id' | 'periodo_aquisitivo_id' | 'salario_base' | 'dias_gozo' | 'data_inicio'
> & { dias_abono?: number | null };

/** Soma das horas dos meses do período aquisitivo anteriores ao ponto. */
export type HorasSemPonto = { he50: number; he100: number; noturno: number };

export interface ReciboFerias {
  /** Dias de ponto do período ainda sem aprovação: ficaram fora da média. */
  diasSemAprovar?: number;
}

/**
 * Calcula e grava o recibo de férias no servidor, com a média de horas extras do
 * período aquisitivo e os dependentes do cadastro. Só RH e administrador podem.
 * Faltando meses de ponto, o servidor recusa até o RH informar as horas deles.
 */
export async function gravarReciboFerias(
  id: string,
  ferias: DadosDoRecibo,
  horasSemPonto?: HorasSemPonto
): Promise<ReciboFerias> {
  const resposta = await edgeFunctionsService.calcularFerias({
    ferias_id: id,
    colaborador_id: ferias.colaborador_id,
    periodo_aquisitivo_id: ferias.periodo_aquisitivo_id ?? undefined,
    salario_base: Number(ferias.salario_base),
    dias_ferias: ferias.dias_gozo,
    dias_abono: ferias.dias_abono ?? 0,
    competencia: ferias.data_inicio.slice(0, 7),
    ...(horasSemPonto ? { horas_sem_ponto: horasSemPonto } : {}),
  });
  const corpo = (resposta as { data?: { dias_sem_aprovar?: number } } | undefined)?.data;
  return { diasSemAprovar: corpo?.dias_sem_aprovar ?? 0 };
}

/** O servidor pediu as horas dos meses sem ponto; a mensagem dele explica quais. */
export const ehPontoIncompleto = (erro: unknown): erro is Error & { code: string } =>
  erro instanceof Error && (erro as { code?: string }).code === 'PONTO_INCOMPLETO';
