// Etapa 140 do QA: fonte única das regras de idade e de piso salarial usadas
// no cadastro. A regra de idade nasceu no validador do eSocial
// (src/schemas/esocial/naoPeriodicosValidators.ts) — aqui ela só é exportada e
// reaproveitada, sem uma terceira versão.

import { differenceInYears } from 'date-fns';
import { dataLocal } from '@/utils/dateLocal';

/** CF/88 art. 7º, XXXIII: proibido trabalho a menores de 16, salvo aprendiz a partir de 14. */
export const IDADE_MINIMA_TRABALHO = 14;
export const IDADE_MINIMA_SEM_APRENDIZ = 16;

export type FaixaIdade = 'proibida' | 'aprendiz' | 'livre';

/** Idade em anos completos na data de admissão. */
export function idadeNaAdmissao(
  nascimento: string | Date | null | undefined,
  admissao: string | Date | null | undefined
): number | null {
  if (!nascimento || !admissao) return null;
  const nasc = dataLocal(nascimento);
  const adm = dataLocal(admissao);
  if (isNaN(nasc.getTime()) || isNaN(adm.getTime())) return null;
  if (adm < nasc) return -1;
  return differenceInYears(adm, nasc);
}

export function faixaIdade(idade: number | null): FaixaIdade | null {
  if (idade === null) return null;
  if (idade < IDADE_MINIMA_TRABALHO) return 'proibida';
  if (idade < IDADE_MINIMA_SEM_APRENDIZ) return 'aprendiz';
  return 'livre';
}
