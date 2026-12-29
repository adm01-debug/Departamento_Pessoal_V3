<<<<<<< HEAD
// Cálculos base: INSS, IRRF, FGTS
import type { FAIXAS_INSS_2026, FAIXAS_IRRF_2026 } from './tabelas';
import {
  DEDUCAO_DEPENDENTE_IRRF,
  ALIQUOTA_FGTS,
  TETO_INSS_2026,
  INSS_POR_ANO,
  IRRF_POR_ANO,
  IRRF_2026_ISENCAO_ATE,
  IRRF_2026_REDUCAO_ATE,
  IRRF_2026_REDUCAO_MAX,
  IRRF_2026_REDUCAO_A,
  IRRF_2026_REDUCAO_B,
} from './tabelas';

// Etapa 111 do QA: a mesma mensagem e o mesmo comportamento de
// `supabase/functions/_shared/inss.ts` — tabela de outro exercício nunca é usada.
||||||| parent of 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
// Cálculos base: INSS, IRRF, FGTS
import {
  FAIXAS_INSS_2026,
  FAIXAS_IRRF_2026,
  DEDUCAO_DEPENDENTE_IRRF,
  ALIQUOTA_FGTS,
  TETO_INSS_2026,
  INSS_POR_ANO,
  IRRF_POR_ANO,
  IRRF_2026_ISENCAO_ATE,
  IRRF_2026_REDUCAO_ATE,
  IRRF_2026_REDUCAO_MAX,
  IRRF_2026_REDUCAO_A,
  IRRF_2026_REDUCAO_B,
} from './tabelas';

// Etapa 111 do QA: a mesma mensagem e o mesmo comportamento de
// `supabase/functions/_shared/inss.ts` — tabela de outro exercício nunca é usada.
=======
// INSS, IRRF e FGTS na tela.
>>>>>>> 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
//
// O cálculo de INSS e IRRF é o MESMO arquivo da Edge
// (`supabase/functions/_shared/inss.ts` e `irrf.ts`), com a tabela da
// competência vinda de `_shared/tabelasLegais.ts`. Antes eram dois motores com
// duas tabelas, e a tela ainda aceitava trocar a tabela pela do banco, o que a
// Edge não fazia: o mesmo salário podia dar dois impostos.
import { calcularINSS } from '../../supabase/functions/_shared/inss';
import { calcIRRF } from '../../supabase/functions/_shared/irrf';
import { ALIQUOTA_FGTS, type Referencia } from './tabelas';

export { calcularINSS };
export { tabelaInss as tabelaINSS, tabelaIrrf as tabelaIRRF } from '../../supabase/functions/_shared/tabelasLegais';

export function calcularIRRF(
  salarioBruto: number,
  dependentes = 0,
  outrasDeducoes = 0,
  // Pensão alimentícia recebida é isenta de IRRF (Art. 6°, XXXIII, Lei 7.713/88)
  isPensaoAlimenticia = false,
  referencia: Referencia
): number {
  if (isPensaoAlimenticia) return 0; // rendimento isento — sem incidência de IRRF
  return calcIRRF(salarioBruto, dependentes, referencia, outrasDeducoes);
}

export function calcularFGTS(salarioBruto: number): number {
  if (!(salarioBruto > 0)) return 0; // captura também NaN/negativos
  // IN RFB 2110/2022: truncar (não arredondar) na 2ª casa decimal
  return Math.trunc(salarioBruto * ALIQUOTA_FGTS * 100) / 100;
}
