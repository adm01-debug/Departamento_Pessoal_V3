// Direito à cota do salário-família (Portaria Interministerial MPS/MF 13/2026, art. 4º).
// Vale a remuneração que seria devida no mês, com tudo que integra o salário de
// contribuição, menos 13º e 1/3 de férias (§3º), sem depender dos dias trabalhados
// (§2º): falta não ajuda a entrar no limite, e mês de férias conta o salário cheio.
import { roundCents, somaCents } from './money.ts';
import { type Referencia, tabelaSalarioFamilia } from './tabelasLegais.ts';

/** Salário e férias já estão no salário cheio; o 1/3 de férias não conta. */
const FORA_DA_SOMA = ['1000', '1050', '1051'];

export function salarioFamilia(
  dependentes: number,
  salarioBase: number,
  eventos: Array<{ codigo: string; tipo: string; valor: number; incideInss?: boolean }>,
  referencia: Referencia
): number {
  if (dependentes <= 0) return 0;
  const { cota, limite } = tabelaSalarioFamilia(referencia);
  const variaveis = eventos.filter(
    (e) => e.tipo === 'provento' && e.incideInss !== false && !FORA_DA_SOMA.includes(e.codigo)
  );
  const remuneracao = somaCents([salarioBase, ...variaveis.map((e) => e.valor)]);
  return remuneracao <= limite ? roundCents(cota * dependentes) : 0;
}
