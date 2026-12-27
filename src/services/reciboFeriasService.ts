import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import type { Tables } from '@/integrations/supabase/types';

type DadosDoRecibo = Pick<
  Tables<'ferias'>,
  'colaborador_id' | 'periodo_aquisitivo_id' | 'salario_base' | 'dias_gozo' | 'data_inicio'
> & { dias_abono?: number | null };

/**
 * Calcula e grava o recibo de férias no servidor, com a média de horas extras do
 * período aquisitivo e os dependentes do cadastro. Só RH e administrador podem.
 */
export async function gravarReciboFerias(id: string, ferias: DadosDoRecibo): Promise<void> {
  await edgeFunctionsService.calcularFerias({
    ferias_id: id,
    colaborador_id: ferias.colaborador_id,
    periodo_aquisitivo_id: ferias.periodo_aquisitivo_id ?? undefined,
    salario_base: Number(ferias.salario_base),
    dias_ferias: ferias.dias_gozo,
    dias_abono: ferias.dias_abono ?? 0,
    competencia: ferias.data_inicio.slice(0, 7),
  });
}
