// IP do cliente para rate limiting e auditoria.
//
// Medido em 23/12/2026 nas Edge Functions hospedadas do Supabase:
//   - `x-forwarded-for` chega como "IP real, ..., proxy interno". O ULTIMO item
//     e um intermediario que muda a cada chamada: usado como chave, o rate limit
//     por IP nunca acumula (2.953 de 3.127 logins em 30 dias foram gravados assim).
//   - `cf-connecting-ip` traz o IP real. A Cloudflare fica na frente e responde
//     403 a quem tenta envia-lo, entao o cliente nao consegue forja-lo.
//   - Um `x-forwarded-for` enviado pelo cliente nao altera o primeiro item.
// Sem nenhum dos dois: 'unknown' (bucket compartilhado, fail-closed).

/**
 * IP real de quem chamou. Use para chaves de rate limit e campos de auditoria
 * (ip_address, ip_assinatura). NUNCA use `body.ipAddress`.
 */
export function getClientIp(req: Request): string {
  const cf = req.headers.get('cf-connecting-ip')?.trim();
  if (cf) return cf;
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}
