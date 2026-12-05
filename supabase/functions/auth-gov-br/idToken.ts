/**
 * QA-045(b): validacao do `id_token` do gov.br.
 *
 * Antes deste arquivo o callback usava so `access_token` contra o `/userinfo`
 * e o `nonce` gravado em `govbr_auth_state` nunca era conferido: a ligacao
 * entre a requisicao de autorizacao e o token recebido ficava apoiada apenas
 * no `state`. Aqui o `id_token` passa a ser a fonte da decisao de autenticar —
 * assinatura RS256/RS512 contra o JWKS do gov.br e claims `iss`, `aud`,
 * `exp`, `iat` e `nonce`. O `/userinfo` continua como fonte do perfil.
 */

export type JwkRsa = {
  kty: string;
  kid?: string;
  alg?: string;
  use?: string;
  n: string;
  e: string;
};

export type ResultadoIdToken =
  | { ok: true; claims: Record<string, unknown>; header: Record<string, unknown> }
  | { ok: false; erro: string };

const ALGORITMOS = new Set(['RS256', 'RS512']);
const TOLERANCIA_REL = 60; // segundos de folga para `exp`/`iat` (relogio do provedor)

function b64urlToBytes(s: string): BufferSource {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function b64urlToJson(s: string): Record<string, unknown> | null {
  try {
    const txt = new TextDecoder().decode(b64urlToBytes(s));
    const v = JSON.parse(txt);
    return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

/** Compara uma string com outra em tempo constante (evita vazar o nonce por timing). */
function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function chaveDoJwks(jwks: JwkRsa[], header: Record<string, unknown>): Promise<CryptoKey | null> {
  const kid = typeof header.kid === 'string' ? header.kid : '';
  const alg = typeof header.alg === 'string' ? header.alg : '';
  const candidatas = jwks.filter((k) =>
    k && k.kty === 'RSA' && (!kid || k.kid === kid) && (!k.alg || k.alg === alg) && k.use !== 'enc'
  );
  if (candidatas.length !== 1) return null;
  const k = candidatas[0];
  try {
    return await crypto.subtle.importKey(
      'jwk',
      { kty: 'RSA', n: k.n, e: k.e, alg, ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: alg === 'RS512' ? 'SHA-512' : 'SHA-256' },
      false,
      ['verify'],
    );
  } catch {
    return null;
  }
}

export type OpcoesValidacaoIdToken = {
  jwks: JwkRsa[];
  /** `client_id` que o token precisa ter em `aud`. */
  audiencia: string;
  /** Issuer exato do provedor (o gov.br publica com barra no fim). */
  emissor: string;
  /** `nonce` gravado junto ao `state` no inicio do fluxo. */
  nonceEsperado: string;
  /** Agora, em segundos (injetavel para teste). */
  agoraSeg?: number;
};

/**
 * Verifica assinatura e claims do `id_token`. Qualquer falha devolve `ok:false`
 * com motivo curto — quem chama decide o status HTTP, mas NUNCA emite sessao
 * quando `ok` e falso.
 */
export async function validarIdTokenGovBr(
  idToken: unknown,
  opcoes: OpcoesValidacaoIdToken,
): Promise<ResultadoIdToken> {
  if (typeof idToken !== 'string' || !idToken) return { ok: false, erro: 'id_token ausente' };
  const partes = idToken.split('.');
  if (partes.length !== 3) return { ok: false, erro: 'id_token malformado' };

  const header = b64urlToJson(partes[0]);
  const claims = b64urlToJson(partes[1]);
  if (!header || !claims) return { ok: false, erro: 'id_token malformado' };

  const alg = typeof header.alg === 'string' ? header.alg : '';
  if (!ALGORITMOS.has(alg)) return { ok: false, erro: `algoritmo nao suportado (${alg || 'ausente'})` };

  const chave = await chaveDoJwks(opcoes.jwks, header);
  if (!chave) return { ok: false, erro: 'chave de assinatura nao encontrada no JWKS' };

  let assinaturaOk: boolean;
  try {
    assinaturaOk = await crypto.subtle.verify(
      { name: 'RSASSA-PKCS1-v1_5' },
      chave,
      b64urlToBytes(partes[2]),
      new TextEncoder().encode(`${partes[0]}.${partes[1]}`),
    );
  } catch {
    assinaturaOk = false;
  }
  if (!assinaturaOk) return { ok: false, erro: 'assinatura do id_token invalida' };

  const agora = opcoes.agoraSeg ?? Math.floor(Date.now() / 1000);

  if (typeof claims.iss !== 'string' || claims.iss !== opcoes.emissor) {
    return { ok: false, erro: 'emissor do id_token nao confere' };
  }

  // `aud` pode vir como string ou lista; em qualquer caso o nosso client_id precisa estar nela.
  const aud = claims.aud;
  const audOk = typeof aud === 'string' ? aud === opcoes.audiencia
    : Array.isArray(aud) ? aud.includes(opcoes.audiencia)
    : false;
  if (!opcoes.audiencia || !audOk) return { ok: false, erro: 'audiencia do id_token nao confere' };

  if (typeof claims.exp !== 'number' || claims.exp + TOLERANCIA_REL < agora) {
    return { ok: false, erro: 'id_token expirado' };
  }
  if (typeof claims.iat === 'number' && claims.iat - TOLERANCIA_REL > agora) {
    return { ok: false, erro: 'id_token emitido no futuro' };
  }

  if (!opcoes.nonceEsperado || typeof claims.nonce !== 'string' || !iguais(claims.nonce, opcoes.nonceEsperado)) {
    return { ok: false, erro: 'nonce do id_token nao confere' };
  }

  return { ok: true, claims, header };
}
