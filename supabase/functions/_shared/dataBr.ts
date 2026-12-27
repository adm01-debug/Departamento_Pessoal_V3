// Coluna DATE ("2027-01-04") não tem fuso: passar por new Date() vira meia-noite
// UTC e, em São Paulo, imprime o dia anterior. Só timestamp converte de fuso.
export function dataBr(valor: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return new Date(valor).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}
