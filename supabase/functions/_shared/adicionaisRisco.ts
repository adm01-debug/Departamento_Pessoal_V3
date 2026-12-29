// Adicionais de risco do trabalho — espelho Deno de
// src/calculators/beneficios.ts (calcularPericulosidade / calcularInsalubridade).
// Edge functions não importam de src/: mudança no cálculo exige porte aqui.
//
// Antes deste arquivo nenhum motor lia `colaboradores.periculosidade` nem
// `colaboradores.insalubridade_grau`, embora a tela do cadastro anunciasse que
// os dois entravam na folha: quem trabalha em área insalubre ou perigosa
// recebia o pagamento sem os adicionais que a lei manda pagar.
import { roundCents } from './money.ts';
import { type Referencia, salarioMinimo } from './tabelasLegais.ts';

/** CLT art. 193, §1º — adicional de periculosidade é 30% do salário contratual. */
export function calcularPericulosidade(salarioBase: number): number {
  if (!Number.isFinite(salarioBase) || salarioBase <= 0) return 0;
  return roundCents(salarioBase * 0.3);
}

<<<<<<< HEAD
// CLT art. 192 — o adicional de insalubridade incide sobre o SALÁRIO MÍNIMO
// (não sobre o salário contratual): 10% no grau mínimo, 20% no médio, 40% no
// máximo. Mesma tabela por exercício de calcular-rescisao/motor.ts.
const SALARIO_MINIMO_POR_ANO: Record<string, number> = {
  '2024': 1412.0,
  '2025': 1518.0,
  '2026': 1621.0,
  '2027': 1743.0, // Decreto nº 13.219/2026
};

||||||| parent of 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
// CLT art. 192 — o adicional de insalubridade incide sobre o SALÁRIO MÍNIMO
// (não sobre o salário contratual): 10% no grau mínimo, 20% no médio, 40% no
// máximo. Mesma tabela por exercício de calcular-rescisao/motor.ts.
const SALARIO_MINIMO_POR_ANO: Record<string, number> = {
  '2024': 1412.0,
  '2025': 1518.0,
  '2026': 1621.0,
};

=======
// CLT art. 192 — o adicional de insalubridade incide sobre o SALÁRIO MÍNIMO da
// competência (./tabelasLegais.ts), não sobre o salário contratual: 10% no grau
// mínimo, 20% no médio, 40% no máximo.
>>>>>>> 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
export type GrauInsalubridade = '10' | '20' | '40';

const PERCENTUAL_POR_GRAU: Record<GrauInsalubridade, number> = {
  '10': 0.1,
  '20': 0.2,
  '40': 0.4,
};

/** Grau gravado em `colaboradores.insalubridade_grau`; qualquer outro valor = sem adicional. */
export function normalizarGrauInsalubridade(valor: string | null | undefined): GrauInsalubridade | null {
  if (valor === '10' || valor === '20' || valor === '40') return valor;
  return null;
}

export function calcularInsalubridade(
  grau: string | null | undefined,
  referencia: Referencia,
): number {
  const normalizado = normalizarGrauInsalubridade(grau);
  if (!normalizado) return 0;
  return roundCents(salarioMinimo(referencia) * PERCENTUAL_POR_GRAU[normalizado]);
}
