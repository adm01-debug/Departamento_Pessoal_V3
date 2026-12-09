/**
 * ADMINISTRAÇÃO DE PAPÉIS DO SUBSISTEMA dp_* — regras de negócio puras de
 * `public.dp_user_roles`, a tabela que `public.dp_has_role(p_role dp_user_role)`
 * consulta e que decide o acesso de TODO o subsistema dp_*.
 *
 * Medido no canônico `frjbfeamybqsejlvmqbl` em 09/12/2026: a tabela existe com
 * ZERO linhas, e é por isso que hoje `dp_has_role()` devolve `false` para
 * todos — nenhuma policy nem view dp_* concede nada a ninguém. A tabela viva de
 * papéis é `public.user_roles` (12 linhas, enum `app_role`, administrada em
 * `src/components/settings/UserRolesTab.tsx`); a carga de `user_roles` para
 * `dp_user_roles` é feita por
 * `supabase/migrations/20261209210000_dp_autorizacao_por_papel.sql`.
 *
 * Aqui ficam só funções puras: a UI e o hook as usam para decidir, e os testes
 * cobrem cada regra sem precisar de banco.
 */
import { formatDateLocalISO } from '@/utils/dateLocal';
import type { Database } from '@/integrations/supabase/types';

/** Enum real `public.dp_user_role` (CREATE TYPE no canônico, linha 114). */
export type PapelDp = Database['public']['Enums']['dp_user_role'];

/** Hierarquia declarada no `COMMENT ON TYPE`: colaborador < gestor < rh < auditoria < admin < dpo. */
export const PAPEIS_DP = [
  'colaborador',
  'gestor',
  'rh',
  'auditoria',
  'admin',
  'dpo',
] as const satisfies readonly PapelDp[];

/** `Record<PapelDp, ...>` é a trava: papel novo no enum não compila sem rótulo. */
export const PAPEL_LABEL: Record<PapelDp, string> = {
  colaborador: 'Colaborador',
  gestor: 'Gestor',
  rh: 'RH',
  auditoria: 'Auditoria',
  admin: 'Administrador',
  dpo: 'DPO',
};

export const PAPEL_DESCRICAO: Record<PapelDp, string> = {
  colaborador: 'Vê apenas os próprios dados.',
  gestor: 'Vê a equipe sob sua gestão.',
  rh: 'Opera o Departamento Pessoal e lê o catálogo de dados pessoais.',
  auditoria: 'Lê trilha de auditoria e catálogo, sem alterar nada.',
  admin: 'Administra papéis de acesso do subsistema dp_*.',
  dpo: 'Encarregado de dados: único papel que escreve no catálogo LGPD.',
};

/**
 * Único papel que escreve no catálogo LGPD (`public.dp_data_catalog`).
 * LGPD Art. 41: o registro das atividades de tratamento é responsabilidade do
 * encarregado — administrar acesso não é a mesma competência que declarar
 * finalidade e base legal de um dado pessoal.
 */
export const PAPEL_ESCRITA_CATALOGO_LGPD: PapelDp = 'dpo';

/** Papel exigido para conceder, revogar ou reativar papel. */
export const PAPEL_ADMINISTRADOR: PapelDp = 'admin';

export const ERRO_CONCEDER_EXIGE_ADMIN = 'Somente quem tem o papel de administrador pode conceder papéis de acesso.';
export const ERRO_REVOGAR_EXIGE_ADMIN = 'Somente quem tem o papel de administrador pode revogar papéis de acesso.';
export const ERRO_REVOGAR_PROPRIO_ADMIN =
  'Você não pode revogar o seu próprio papel de administrador: pediria a outro administrador para fazer isso.';
export const ERRO_ULTIMO_ADMIN =
  'Este é o último administrador ativo: revogá-lo deixaria o sistema sem ninguém para conceder papéis.';
export const ERRO_PAPEL_JA_ATIVO = 'Este usuário já tem esse papel ativo.';
export const ERRO_PAPEL_JA_REVOGADO = 'Este papel já está revogado.';
export const ERRO_PAPEL_JA_VIGENTE = 'Este papel já está vigente: não há o que reativar.';
export const ERRO_USUARIO_OBRIGATORIO = 'Informe o usuário que recebe o papel.';

/** Shape mínimo que as regras usam — qualquer linha de `dp_user_roles` serve. */
export interface AtribuicaoPapel {
  user_id: string;
  role: PapelDp;
  active: boolean;
  expires_at: string | null;
}

/**
 * Papel vigente = `active` E não vencido. É o MESMO predicado que o front usa
 * para ler os próprios papéis (`expires_at.is.null,expires_at.gt.now`), porque
 * papel vencido que ainda conta em tela é permissão fantasma.
 */
export function papelVigente(atribuicao: Pick<AtribuicaoPapel, 'active' | 'expires_at'>, agora: Date): boolean {
  if (!atribuicao.active) return false;
  if (atribuicao.expires_at === null) return true;
  const vencimento = new Date(atribuicao.expires_at).getTime();
  return Number.isNaN(vencimento) ? false : vencimento > agora.getTime();
}

/** `user_id` distintos com papel de administrador vigente. */
export function administradoresVigentes(atribuicoes: readonly AtribuicaoPapel[], agora: Date): string[] {
  const ids = atribuicoes.filter((a) => a.role === PAPEL_ADMINISTRADOR && papelVigente(a, agora)).map((a) => a.user_id);
  return Array.from(new Set(ids));
}

/** Papéis vigentes de um usuário, na ordem da hierarquia do enum. */
export function papeisVigentesDoUsuario(
  atribuicoes: readonly AtribuicaoPapel[],
  userId: string,
  agora: Date
): PapelDp[] {
  const papeis = new Set(atribuicoes.filter((a) => a.user_id === userId && papelVigente(a, agora)).map((a) => a.role));
  return PAPEIS_DP.filter((papel) => papeis.has(papel));
}

/** Só o DPO escreve no catálogo LGPD — ver `PAPEL_ESCRITA_CATALOGO_LGPD`. */
export function podeEscreverCatalogoLgpd(papeis: readonly PapelDp[]): boolean {
  return papeis.includes(PAPEL_ESCRITA_CATALOGO_LGPD);
}

/**
 * Motivo que impede a revogação, ou `null` quando pode revogar.
 *
 * Ordem das regras: já revogado → próprio admin → último admin. As duas
 * últimas existem para que a tela não consiga produzir um banco sem
 * administrador, estado em que ninguém mais concede papel a ninguém.
 */
export function motivoBloqueioRevogacao(params: {
  alvo: AtribuicaoPapel;
  usuarioCorrente: string | null;
  atribuicoes: readonly AtribuicaoPapel[];
  agora: Date;
}): string | null {
  const { alvo, usuarioCorrente, atribuicoes, agora } = params;
  if (!papelVigente(alvo, agora)) return ERRO_PAPEL_JA_REVOGADO;
  if (alvo.role !== PAPEL_ADMINISTRADOR) return null;
  if (usuarioCorrente !== null && alvo.user_id === usuarioCorrente) return ERRO_REVOGAR_PROPRIO_ADMIN;
  if (administradoresVigentes(atribuicoes, agora).length <= 1) return ERRO_ULTIMO_ADMIN;
  return null;
}

/**
 * Motivo que impede conceder, ou `null`. Papel inativo da mesma dupla
 * (user_id, role) não bloqueia: a UNIQUE (user_id, role) de `dp_user_roles`
 * manda reativar a linha existente em vez de inserir outra.
 */
export function motivoBloqueioConcessao(params: {
  userId: string;
  papel: PapelDp;
  atribuicoes: readonly AtribuicaoPapel[];
  agora: Date;
}): string | null {
  const { userId, papel, atribuicoes, agora } = params;
  if (userId.trim() === '') return ERRO_USUARIO_OBRIGATORIO;
  const existente = atribuicoes.find((a) => a.user_id === userId && a.role === papel);
  if (existente && papelVigente(existente, agora)) return ERRO_PAPEL_JA_ATIVO;
  return null;
}

/** Nota de histórico anexada em cada revogação/reativação, no padrão do catálogo. */
export function notaDeHistorico(params: {
  acao: 'concedido' | 'revogado' | 'reativado';
  autor: string | null;
  quando: Date;
  anterior: string | null;
}): string {
  const dia = formatDateLocalISO(params.quando);
  const registro = `[${dia}] ${params.acao} por ${params.autor ?? 'usuário não identificado'}`;
  return params.anterior && params.anterior.trim() !== '' ? `${params.anterior}\n${registro}` : registro;
}
