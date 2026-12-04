// Etapa 139 do QA: um único validador de dígito verificador para CPF e PIS/PASEP.
// Antes o repositório tinha quatro implementações (uma morta em
// src/hooks/validators.ts) e o PIS não era validado em lugar nenhum — CPF/PIS
// inválidos só eram recusados meses depois, no CNAB ou no eSocial.
// Importação, CNAB, eSocial e os schemas apontam para cá.

/** Só os dígitos, sem formatação. */
export function somenteDigitos(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined) return '';
  return String(valor).replace(/\D/g, '');
}

/** Valida CPF pelos dois dígitos verificadores (módulo 11). */
export function validarCPF(cpf: string | null | undefined): boolean {
  const limpo = somenteDigitos(cpf);
  if (limpo.length !== 11 || /^(\d)\1{10}$/.test(limpo)) return false;
  let soma = 0;
  for (let i = 0; i < 9; i++) soma += parseInt(limpo[i], 10) * (10 - i);
  let resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  if (resto !== parseInt(limpo[9], 10)) return false;
  soma = 0;
  for (let i = 0; i < 10; i++) soma += parseInt(limpo[i], 10) * (11 - i);
  resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  return resto === parseInt(limpo[10], 10);
}

/**
 * Valida PIS/PASEP/NIT: 11 dígitos, peso 3,2,9,8,7,6,5,4,3,2 e módulo 11.
 * O dígito verificador é 11 menos o resto (0 quando o resultado é 10 ou 11).
 */
export function validarPIS(pis: string | null | undefined): boolean {
  const limpo = somenteDigitos(pis);
  if (limpo.length !== 11 || /^(\d)\1{10}$/.test(limpo)) return false;
  const pesos = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let soma = 0;
  for (let i = 0; i < 10; i++) soma += parseInt(limpo[i], 10) * pesos[i];
  const resto = soma % 11;
  const digito = resto < 2 ? 0 : 11 - resto;
  return digito === parseInt(limpo[10], 10);
}

/**
 * Normaliza CPF para 11 dígitos com zero à esquerda (planilhas perdem o zero).
 * Mantém o comportamento do importador, que já usava esta regra em produção.
 */
export function normalizarCPF(cpf: string | number | null | undefined): string {
  if (cpf === null || cpf === undefined) return '';
  return String(cpf).replace(/\D/g, '').padStart(11, '0');
}
