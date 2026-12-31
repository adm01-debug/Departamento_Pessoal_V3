/** Adicional noturno: piso de 20% (CLT, art. 73); a convenção pode elevar. Chave em `configuracoes`. */
export const CHAVE_NOTURNO = 'folha.percentual_adicional_noturno';
export function percentualNoturno(valor: unknown): number {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 && n <= 100 ? n : 20;
}
