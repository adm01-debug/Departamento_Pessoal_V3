/**
 * PAPÉIS DETERMINÍSTICOS NO DEV — nunca em produção.
 *
 * Os cenários E2E autenticados precisam de papéis específicos (`gestor` decide a
 * aprovação, `rh` valida o potencial). O papel REAL vem do RPC `get_user_roles`,
 * chamado pelo `AuthContext` com timeout de 5 s e fallback `['user']`. Quando
 * esse caminho não entrega o papel dentro do build de DEV, o cenário deixa de
 * exercitar a tela (o card "Aguardando gestor" perde Aprovar/Devolver) e o
 * teste falha por ambiente, não por defeito de produto.
 *
 * Este é o ÚNICO ponto de override, e ele só existe com
 * `import.meta.env.DEV === true`: nenhum build de produção pode ser convencido
 * a "conceder" papel por `localStorage`.
 *
 * Chave: `dp-dev-papeis` — JSON array, ex.: `["admin","gestor","rh"]`.
 */
import type { AppRole } from '@/contexts/AuthContext';

export const CHAVE_PAPEIS_DEV = 'dp-dev-papeis';

/** Enum canônico do banco (`user_roles`): qualquer outro valor é descartado. */
const PAPEIS_CONHECIDOS: ReadonlySet<string> = new Set(['admin', 'gestor', 'rh', 'user', 'supervisor', 'coordenador']);

/**
 * Papéis declarados pelo cenário de teste, ou `null` para seguir o RPC real.
 * Lista vazia/inválida é tratada como "sem override" — devolver `[]` rebaixaria
 * o usuário em vez de apenas não interferir.
 */
export function papeisDevOverride(): AppRole[] | null {
  if (import.meta.env.DEV !== true) return null;
  try {
    const bruto = window.localStorage.getItem(CHAVE_PAPEIS_DEV);
    if (!bruto) return null;
    const lista: unknown = JSON.parse(bruto);
    if (!Array.isArray(lista)) return null;
    const papeis = lista
      .map((valor) => String(valor).toLowerCase().trim())
      .filter((papel) => PAPEIS_CONHECIDOS.has(papel)) as AppRole[];
    return papeis.length > 0 ? papeis : null;
  } catch {
    return null;
  }
}
