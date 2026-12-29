import { useMemo } from 'react';
import { currentCompetenciaLocal } from '@/utils/dateLocal';
import { calculoFerias, type CalculoFeriasResult } from '@/utils/calculoFerias';

interface Params {
  salarioBase: number;
  diasFerias: number;
  diasAbono?: number;
  dependentesIrrf?: number;
  /** Per?odo aquisitivo em dobra (art. 137 CLT). */
  emDobra?: boolean;
  enabled?: boolean;
}

/**
 * Preview de cálculo de férias em tempo real para uso no FeriasForm.
 * Não bate no servidor — usa o motor canônico local (`@/calculators/beneficios`)
 * que é o mesmo referenciado pela função `gerar_rubricas_ferias` no banco.
 */
export function useCalculoFeriasPreview({
  salarioBase,
  diasFerias,
  diasAbono = 0,
  dependentesIrrf = 0,
  emDobra = false,
  enabled = true,
}: Params): CalculoFeriasResult | null {
  const competencia = currentCompetenciaLocal();
  return useMemo(() => {
    if (!enabled) return null;
    if (!salarioBase || salarioBase <= 0) return null;
    if (!diasFerias || diasFerias <= 0) return null;
    try {
      return calculoFerias.calcular({ salarioBase, diasFerias, diasAbono, dependentesIrrf, emDobra, competencia });
    } catch {
      return null;
    }
  }, [enabled, salarioBase, diasFerias, diasAbono, dependentesIrrf, emDobra, competencia]);
}
