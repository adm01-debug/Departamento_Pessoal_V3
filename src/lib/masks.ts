// src/lib/masks.ts
// ATENCAO: esta funcao FORMA o CPF para exibicao/digitacao, nao esconde nada.
// O mascaramento para LGPD fica em `src/utils/piiMask.ts` (`maskCpfDisplay`).
// O nome antigo (`maskCPF`) era ambiguo e convivia com outra `maskCPF` em
// `encryptionService.ts` que fazia o oposto — quem a chamasse acreditando
// esconder o documento o exibia inteiro (etapa 262).
export function formatarCpfDigitacao(value: string): string {
  return value
    .replace(/\D/g, '')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})/, '$1-$2')
    .slice(0, 14);
}

export function maskCNPJ(value: string): string {
  return value
    .replace(/\D/g, '')
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})/, '$1-$2')
    .slice(0, 18);
}

export function maskPhone(value: string): string {
  const cleaned = value.replace(/\D/g, '');
  if (cleaned.length <= 10) {
    return cleaned.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
  }
  return cleaned
    .replace(/(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d)/, '$1-$2')
    .slice(0, 15);
}

export function maskCEP(value: string): string {
  return value
    .replace(/\D/g, '')
    .replace(/(\d{5})(\d)/, '$1-$2')
    .slice(0, 9);
}

export function maskPIS(value: string): string {
  return value
    .replace(/\D/g, '')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{5})(\d)/, '$1.$2')
    .replace(/(\d{2})(\d{1})/, '$1-$2')
    .slice(0, 14);
}

export function maskCurrency(value: string | number): string {
  const num = typeof value === 'string' ? parseFloat(value.replace(/\D/g, '')) / 100 : value;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function maskDate(value: string): string {
  return value
    .replace(/\D/g, '')
    .replace(/(\d{2})(\d)/, '$1/$2')
    .replace(/(\d{2})(\d)/, '$1/$2')
    .slice(0, 10);
}

export function unmask(value: string): string {
  return value.replace(/\D/g, '');
}

export function maskRG(value: string): string {
  return value
    .replace(/\D/g, '')
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1})/, '$1-$2')
    .slice(0, 12);
}

export function maskCTPS(value: string): string {
  return value
    .replace(/\D/g, '')
    .replace(/(\d{7})(\d)/, '$1/$2')
    .slice(0, 12);
}

// Aliases - formatarXXX
export const formatarCPF = formatarCpfDigitacao;
/** @deprecated Use `formatarCpfDigitacao`. Este nome nao mascara nada. */
export const maskCPF = formatarCpfDigitacao;
export const formatarCNPJ = maskCNPJ;
export const formatarTelefone = maskPhone;
export const formatarCEP = maskCEP;
export const formatarPIS = maskPIS;
export const formatarRG = maskRG;

// Validators
export function validateCPF(cpf: string): boolean {
  const cleaned = cpf.replace(/\D/g, '');
  if (cleaned.length !== 11 || /^(\d)\1{10}$/.test(cleaned)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(cleaned.charAt(i), 10) * (10 - i);
  let rest = 11 - (sum % 11);
  if (rest === 10 || rest === 11) rest = 0;
  if (rest !== parseInt(cleaned.charAt(9), 10)) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(cleaned.charAt(i), 10) * (11 - i);
  rest = 11 - (sum % 11);
  if (rest === 10 || rest === 11) rest = 0;
  return rest === parseInt(cleaned.charAt(10), 10);
}

export function validatePIS(pis: string): boolean {
  const cleaned = pis.replace(/\D/g, '');
  if (cleaned.length !== 11) return false;
  const weights = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(cleaned.charAt(i), 10) * weights[i];
  const rest = 11 - (sum % 11);
  const digit = rest === 10 || rest === 11 ? 0 : rest;
  return digit === parseInt(cleaned.charAt(10), 10);
}

export function validateRG(rg: string): boolean {
  const cleaned = rg.replace(/\D/g, '');
  return cleaned.length >= 5 && cleaned.length <= 14;
}

export function getRGFormatInfo(): string {
  return 'Formato varia por estado. Geralmente 2 dígitos + 3 dígitos + 3 dígitos + 1 dígito verificador.';
}

export function validateTituloEleitor(titulo: string): boolean {
  const cleaned = titulo.replace(/\D/g, '');
  return cleaned.length === 12;
}

export function validateCNH(cnh: string): boolean {
  const cleaned = cnh.replace(/\D/g, '');
  return cleaned.length === 11;
}

export function validateCNPJ(cnpj: string): boolean {
  const cleaned = cnpj.replace(/\D/g, '');
  if (cleaned.length !== 14 || /^(\d)\1{13}$/.test(cleaned)) return false;
  let sum = 0;
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  for (let i = 0; i < 12; i++) sum += parseInt(cleaned.charAt(i), 10) * w1[i];
  let rest = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  if (rest !== parseInt(cleaned.charAt(12), 10)) return false;
  sum = 0;
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  for (let i = 0; i < 13; i++) sum += parseInt(cleaned.charAt(i), 10) * w2[i];
  rest = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  return rest === parseInt(cleaned.charAt(13), 10);
}

// Masks object for MaskedInput component
export const masks = {
  cpf: formatarCpfDigitacao,
  cnpj: maskCNPJ,
  telefone: maskPhone,
  cep: maskCEP,
  moeda: maskCurrency,
  data: maskDate,
  hora: (v: string) =>
    v
      .replace(/\D/g, '')
      .replace(/(\d{2})(\d)/, '$1:$2')
      .slice(0, 5),
  pis: maskPIS,
};

export const placeholders: Record<string, string> = {
  cpf: '000.000.000-00',
  cnpj: '00.000.000/0000-00',
  telefone: '(00) 00000-0000',
  cep: '00000-000',
  moeda: 'R$ 0,00',
  data: 'dd/mm/aaaa',
  hora: '00:00',
  pis: '000.00000.00-0',
};

export type MaskType = keyof typeof masks;
