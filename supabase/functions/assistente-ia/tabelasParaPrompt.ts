// Tabelas legais citadas pelo assistente: saem da mesma fonte única da folha.
// Antes eram texto fixo e o IRRF já estava desatualizado (isenção de 2.259,20).
import { INSS, IRRF, SALARIO_MINIMO, type Vigencia } from '../_shared/tabelasLegais.ts';

const reais = (v: number) =>
  `R$${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (v: number) => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

/** Tabela publicada que vale na data; sem ela, o texto diz que falta em vez de citar a anterior. */
function vigente<T>(vigencias: Vigencia<T>[], hoje: string): Vigencia<T> | undefined {
  return vigencias.find((v) => v.de <= hoje && hoje <= v.ate && v.valor !== null);
}

export function tabelasParaPrompt(hoje: string): string {
  const inss = vigente(INSS, hoje);
  const irrf = vigente(IRRF, hoje);
  const minimo = vigente(SALARIO_MINIMO, hoje);
  const linhas = [
    inss?.valor
      ? `- INSS (${inss.norma}): ${inss.valor.faixas.map((f) => `ate ${reais(f.limite)} = ${pct(f.aliquota)}`).join(' | ')}`
      : `- INSS: a tabela oficial de ${hoje.slice(0, 4)} ainda nao foi publicada. Diga isso e nao calcule com a do ano anterior.`,
  ];
  if (irrf?.valor) {
    const faixas = irrf.valor.faixas.map((f) => {
      const ate = f.limite === Infinity ? 'acima' : `ate ${reais(f.limite)}`;
      return `${ate} = ${f.aliquota === 0 ? 'isento' : `${pct(f.aliquota)} (deduzir ${reais(f.deducao)})`}`;
    });
    linhas.push(
      `- IRRF (${irrf.norma}): ${faixas.join(' | ')}. ` +
        `Desconto simplificado ${reais(irrf.valor.simplificado)}; dependente ${reais(irrf.valor.dependente)}.`
    );
    const r = irrf.valor.reducao;
    if (r) {
      linhas.push(
        `- Reducao do IRRF: rendimento ate ${reais(r.isentoAte)} nao paga; ate ${reais(r.reduzAte)} abate ` +
          `${reais(r.a)} menos ${String(r.b).replace('.', ',')} x rendimento do mes. Vale tambem no 13o.`
      );
    }
  }
  if (minimo?.valor) linhas.push(`- Salario minimo (${minimo.norma}): ${reais(minimo.valor)}`);
  return linhas.join('\n');
}
