// Contagem de avos. Uma conta para o 13º (mês do calendário) e outra para as
// férias (mês a partir da admissão). Nas duas, 15 dias já valem o mês, e o
// último dia trabalhado conta. Tela e Edge usam este arquivo.

type Dia = { ano: number; mes: number; dia: number };

const diasNoMes = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();
const ordem = (d: Dia) => Date.UTC(d.ano, d.mes - 1, d.dia) / 86_400_000;
const partes = (d: Date): Dia => ({ ano: d.getFullYear(), mes: d.getMonth() + 1, dia: d.getDate() });

/**
 * Avos do 13º: cada mês do CALENDÁRIO com 15 dias ou mais de contrato vale 1/12
 * (Lei nº 4.090/1962, art. 1º, §2º; Decreto nº 10.854/2021, art. 76, §2º).
 * Saída em 15/06 vale junho: são 15 dias trabalhados.
 */
export function avosMesCivil(inicio: Date, fim: Date): number {
  const de = partes(inicio);
  const ate = partes(fim);
  let avos = 0;
  for (let ano = de.ano, mes = de.mes; ano < ate.ano || (ano === ate.ano && mes <= ate.mes); ) {
    const primeiro = ano === de.ano && mes === de.mes ? de.dia : 1;
    const ultimo = ano === ate.ano && mes === ate.mes ? ate.dia : diasNoMes(ano, mes);
    if (ultimo - primeiro + 1 >= 15) avos++;
    if (++mes > 12) {
      mes = 1;
      ano++;
    }
  }
  return avos;
}

/**
 * Avos de férias: meses contados a partir da admissão, e sobra superior a 14
 * dias vale mais um (CLT, art. 146, parágrafo único).
 */
export function avosDesdeInicio(inicio: Date, fim: Date): number {
  const de = partes(inicio);
  const ate = partes(fim);
  if (ordem(ate) < ordem(de)) return 0;
  // O dia seguinte ao último trabalhado fecha a conta: 10/01 a 09/02 é um mês.
  const depois = new Date(Date.UTC(ate.ano, ate.mes - 1, ate.dia + 1));
  const fecha: Dia = { ano: depois.getUTCFullYear(), mes: depois.getUTCMonth() + 1, dia: depois.getUTCDate() };
  const aniversario = (meses: number): Dia => {
    const total = de.ano * 12 + (de.mes - 1) + meses;
    const ano = Math.floor(total / 12);
    const mes = (total % 12) + 1;
    return { ano, mes, dia: Math.min(de.dia, diasNoMes(ano, mes)) };
  };
  let meses = (fecha.ano - de.ano) * 12 + (fecha.mes - de.mes);
  if (ordem(aniversario(meses)) > ordem(fecha)) meses--;
  return ordem(fecha) - ordem(aniversario(meses)) >= 15 ? meses + 1 : meses;
}
