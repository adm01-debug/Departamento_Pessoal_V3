// Separa credencial recusada de falha do serviço de login. Só a primeira é gravada como
// tentativa; a segunda responde 503.

/** Todas têm a mesma resposta e a mesma contagem. */
const RECUSA_DE_CREDENCIAL = new Set([
  'invalid_credentials',
  'user_not_found',
  'email_not_confirmed',
  'user_banned',
]);

export function ehRecusaDeCredencial(erro: unknown): boolean {
  if (typeof erro !== 'object' || erro === null) return false;
  const { code, status } = erro as { code?: unknown; status?: unknown };
  if (typeof code === 'string' && code !== '') return RECUSA_DE_CREDENCIAL.has(code);
  // Formato antigo do serviço: 400 sem código.
  return status === 400;
}
