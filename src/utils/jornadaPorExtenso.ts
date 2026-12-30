const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta'];
const UNIDADES = ['', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];

/** 42 → "42 (quarenta e duas) horas semanais". Meia hora ou fora de 20 a 49 sai só em número. */
export function jornadaPorExtenso(horas: number): string {
  const dezena = DEZENAS[Math.trunc(horas / 10)];
  if (!Number.isInteger(horas) || !dezena) return `${String(horas).replace('.', ',')} horas semanais`;
  const unidade = UNIDADES[horas % 10];
  return `${horas} (${unidade ? `${dezena} e ${unidade}` : dezena}) horas semanais`;
}
