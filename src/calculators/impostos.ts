// INSS, IRRF e FGTS na tela.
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
  referencia: Referencia,
  inssDescontado?: number
): number {
  if (isPensaoAlimenticia) return 0; // rendimento isento — sem incidência de IRRF
  return calcIRRF(salarioBruto, dependentes, referencia, outrasDeducoes, inssDescontado);
}

export function calcularFGTS(salarioBruto: number): number {
  if (!(salarioBruto > 0)) return 0; // captura também NaN/negativos
  // IN RFB 2110/2022: truncar (não arredondar) na 2ª casa decimal
  return Math.trunc(salarioBruto * ALIQUOTA_FGTS * 100) / 100;
}
