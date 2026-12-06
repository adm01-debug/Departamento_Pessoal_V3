/**
 * admin-usuarios — convidar pessoa nova, desativar acesso de quem saiu e
 * liberar conta travada por erro de senha.
 *
 * Etapa 166 do plano de QA (docs/qa/04-PLANO.md, achado UI-07). Antes desta
 * função, dar acesso a alguém ou bloquear quem saiu só acontecia no painel do
 * Supabase: convidar e desativar usam a API de administração do Auth, que exige
 * a chave de serviço e por isso não pode morar no front.
 *
 * AUTORIZAÇÃO — a regra que importa aqui:
 *   - o papel vem SEMPRE do banco (`is_admin` com o user_id do JWT), nunca do
 *     corpo. Um campo `role` do cliente seria escalação de privilégio trivial.
 *   - convidar: o chamador precisa ser admin global; a RPC de vínculo
 *     (`admin_associar_usuario_empresa`) e a de papel (`admin_set_user_role`)
 *     repetem a checagem por dentro — defesa em profundidade.
 *   - desativar: **não apaga** `auth.users`. Apagar destrói a trilha de quem
 *     assinou documento e quem bateu ponto, que é justamente o que a auditoria
 *     trabalhista exige guardar. Usa ban_duration e revoga os papéis.
 *
 * A SERVICE_ROLE_KEY só existe no ambiente da função: nunca vai ao corpo, à
 * resposta ou ao log.
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { createErrorResponse, createValidationErrorResponse, enforceOrigin, handlePreflight, parseJsonBody } from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { isAdmin } from '../_shared/authz.ts';
import type { AdminClient } from '../_shared/authz.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rateLimit.ts';
import type { Database } from '../../../src/integrations/supabase/types.ts';

/** Teto de bloqueio: 100 anos, na prática "até alguém desbloquear à mão". */
const BAN_INFINITO = '876000h';

/**
 * Tipos de identificador de `login_lockouts`. Hoje `record_login_attempt` só
 * grava 'email' (migration 20260912142506), mas a coluna é livre: o default
 * cobre o caso real sem travar a tabela num único tipo.
 */
const IDENTIFICADOR_TIPOS = ['email', 'ip'] as const;

const CorpoSchema = z.discriminatedUnion('acao', [
  z
    .object({
      acao: z.literal('convidar'),
      email: z.string().email(),
      empresa_id: z.string().uuid(),
      role: z.enum(['admin', 'gestor', 'rh', 'supervisor', 'coordenador']).default('gestor'),
    })
    .strict(),
  z
    .object({
      acao: z.literal('desativar'),
      user_id: z.string().uuid(),
    })
    .strict(),
  z.object({ acao: z.literal('listar_bloqueios') }).strict(),
  z
    .object({
      acao: z.literal('desbloquear'),
      identifier: z.string().trim().min(3).max(320),
      identifier_type: z.enum(IDENTIFICADOR_TIPOS).default('email'),
    })
    .strict(),
]);

type Corpo = z.infer<typeof CorpoSchema>;

serve(async (req: Request): Promise<Response> => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;
  const forbidden = enforceOrigin(req);
  if (forbidden) return forbidden;

  if (req.method !== 'POST') {
    return createErrorResponse('Método não permitido', 405, 'METHOD_NOT_ALLOWED', undefined, req);
  }

  try {
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    if (!supabaseUrl || !anonKey || !serviceKey) {
      return createErrorResponse('Função sem configuração de ambiente', 503, 'NAO_CONFIGURADA', undefined, req);
    }

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return createErrorResponse('Autenticação obrigatória', 401, 'UNAUTHORIZED', undefined, req);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    const chamador = userData?.user;
    if (userErr || !chamador) {
      return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED', undefined, req);
    }

    // `Database` dá nome e argumentos de RPC reais ao TypeScript. Sem ele o
    // `rpc` é `undefined` e qualquer argumento (inclusive a coluna `tabela`
    // de audit_log) vira erro de tipo. authz.AdminClient é estruturalmente
    // mais frouxo de propósito -- o downcast é o caminho documentado lá.
    const admin = createClient<Database>(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Autorização primeiro, corpo depois: quem não é admin não chega nem a ter
    // o payload validado (não revela o formato do contrato).
    if (!(await isAdmin(admin as unknown as AdminClient, chamador.id))) {
      return createErrorResponse('Ação restrita a administrador', 403, 'FORBIDDEN', undefined, req);
    }

    const { body: bruto, errorResponse } = await parseJsonBody(req);
    if (errorResponse) return errorResponse;
    const parsed = CorpoSchema.safeParse(bruto);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const corpo: Corpo = parsed.data;

    const rate = await checkRateLimit(admin, {
      key: `admin-usuarios:${corpo.acao}:${chamador.id}`,
      limit: corpo.acao === 'convidar' ? 10 : corpo.acao === 'listar_bloqueios' ? 60 : 30,
      windowSec: 60,
    });
    if (!rate.allowed) return rateLimitResponse(rate, req);

    if (corpo.acao === 'convidar') return await convidar(admin, corpo, chamador.id, req);
    if (corpo.acao === 'listar_bloqueios') return await listarBloqueios(admin, req);
    if (corpo.acao === 'desbloquear') return await desbloquear(admin, corpo, chamador.id, req);
    return await desativar(admin, corpo, chamador.id, req);
  } catch (err) {
    // Sem detalhe do erro na resposta: pode carregar e-mail ou UUID de terceiro.
    console.error('[admin-usuarios] erro:', err instanceof Error ? err.message : 'desconhecido');
    return createErrorResponse('Erro interno', 500, 'INTERNAL_ERROR', undefined, req);
  }
});

async function convidar(
  admin: SupabaseClient<Database>,
  corpo: Extract<Corpo, { acao: 'convidar' }>,
  chamadorId: string,
  req: Request,
): Promise<Response> {
  const email = corpo.email.trim().toLowerCase();

  const { data: convite, error: erroConvite } = await admin.auth.admin.inviteUserByEmail(email);
  if (erroConvite || !convite?.user) {
    // "já cadastrado" é o caso mais comum e o usuário precisa entender que a
    // pessoa existe — sem isso o admin repete o convite em vão.
    const jaExiste = /already|registered|exists/i.test(erroConvite?.message ?? '');
    return createErrorResponse(
      jaExiste ? 'Este e-mail já tem conta; associe a empresa pela lista de usuários.' : 'Não foi possível enviar o convite',
      jaExiste ? 409 : 502,
      jaExiste ? 'USUARIO_EXISTENTE' : 'CONVITE_FALHOU',
      undefined,
      req,
    );
  }

  const novoId = convite.user.id;

  // Reaproveita as RPCs que já existem e já estão na allowlist do gateway, em
  // vez de escrever insert novo: a autorização e a auditoria ficam num lugar só.
  const vinculo = await admin.rpc('admin_associar_usuario_empresa', {
    p_user_id: novoId,
    p_empresa_id: corpo.empresa_id,
    p_is_default: true,
  });
  if (vinculo.error) return createErrorResponse('Convite enviado, mas o vínculo com a empresa falhou', 500, 'VINCULO_FALHOU', undefined, req);

  const papel = await admin.rpc('admin_set_user_role', { _target_user_id: novoId, _role: corpo.role });
  if (papel.error) return createErrorResponse('Convite enviado, mas a concessão de perfil falhou', 500, 'PAPEL_FALHOU', undefined, req);

  await admin.from('audit_log').insert({
    tabela: 'auth.users',
    registro_id: novoId,
    acao: 'INSERT',
    user_id: chamadorId,
    dados_novos: { email, empresa_id: corpo.empresa_id, role: corpo.role, acao: 'admin-usuarios/convidar' },
  });

  return new Response(JSON.stringify({ user_id: novoId, email, empresa_id: corpo.empresa_id, role: corpo.role }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function desativar(
  admin: SupabaseClient<Database>,
  corpo: Extract<Corpo, { acao: 'desativar' }>,
  chamadorId: string,
  req: Request,
): Promise<Response> {
  if (corpo.user_id === chamadorId) {
    return createErrorResponse('Você não pode desativar o próprio acesso', 409, 'AUTO_DESATIVACAO', undefined, req);
  }

  const { data: alvo, error: erroAlvo } = await admin.auth.admin.getUserById(corpo.user_id);
  if (erroAlvo || !alvo?.user) {
    return createErrorResponse('Usuário não encontrado', 404, 'NAO_ENCONTRADO', undefined, req);
  }

  // Não apagar: o histórico de assinatura e ponto aponta para este id.
  const { error: erroBloqueio } = await admin.auth.admin.updateUserById(corpo.user_id, {
    ban_duration: BAN_INFINITO,
  } as Record<string, unknown>);
  if (erroBloqueio) return createErrorResponse('Não foi possível bloquear o acesso', 502, 'BLOQUEIO_FALHOU', undefined, req);

  // Revoga os papéis pela RPC da etapa 164 (com as guardas de último admin
  // dentro do banco). Falha aqui não desfaz o bloqueio, mas precisa ser avisada.
  const { data: papeis } = await admin.from('user_roles').select('role').eq('user_id', corpo.user_id);
  const removidos: string[] = [];
  for (const linha of (papeis ?? []) as Array<{ role: string }>) {
    // A RPC da etapa 164 nasce nesta mesma PR (migration
    // 20261204090000_admin_remove_user_role) e ainda não está no
    // types.ts gerado nem no banco canônico. O retorno é tipado aqui para
    // o nome literal continuar explícito e o `deno check` passar antes do
    // apply; depois do apply basta regerar types.ts e apagar o cast.
    const remocao = admin.rpc as unknown as (
      fn: 'admin_remove_user_role',
      args: { _target_user_id: string; _role: string },
    ) => PromiseLike<{ data: unknown; error: unknown | null }>;
    const { error } = await remocao('admin_remove_user_role', {
      _target_user_id: corpo.user_id,
      _role: linha.role,
    });
    if (!error) removidos.push(linha.role);
  }

  await admin.from('audit_log').insert({
    tabela: 'auth.users',
    registro_id: corpo.user_id,
    acao: 'DELETE',
    user_id: chamadorId,
    dados_novos: { email: alvo.user.email ?? null, papeis_removidos: removidos, acao: 'admin-usuarios/desativar' },
  });

  return new Response(JSON.stringify({ user_id: corpo.user_id, bloqueado: true, papeis_removidos: removidos }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * Contas travadas pelo contador de erro de senha.
 *
 * `login_lockouts` só tem policy para service_role (nenhuma para
 * `authenticated`), logo a tela não consegue ler a tabela direto nem com o
 * JWT de admin — o caminho é por aqui.
 */
async function listarBloqueios(admin: SupabaseClient<Database>, req: Request): Promise<Response> {
  const { data, error } = await admin
    .from('login_lockouts')
    .select('id, identifier, identifier_type, attempts, is_locked, lockout_until, last_attempt')
    .order('last_attempt', { ascending: false })
    .limit(100);
  if (error) {
    return createErrorResponse('Não foi possível listar os bloqueios', 502, 'LISTAGEM_FALHOU', undefined, req);
  }
  return new Response(JSON.stringify({ bloqueios: data ?? [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * Zera o contador e solta a conta na hora.
 *
 * O identificador é normalizado igual a `record_login_attempt`
 * (`lower(trim(...))`): sem isso "Pessoa@Empresa.com" não casaria com a linha
 * gravada em minúsculas e o desbloqueio diria "não encontrado" com a conta
 * ainda travada.
 */
async function desbloquear(
  admin: SupabaseClient<Database>,
  corpo: Extract<Corpo, { acao: 'desbloquear' }>,
  chamadorId: string,
  req: Request,
): Promise<Response> {
  const identificador = corpo.identifier.trim().toLowerCase();

  const { data, error } = await admin
    .from('login_lockouts')
    .update({ attempts: 0, is_locked: false, lockout_until: null, updated_at: new Date().toISOString() })
    .eq('identifier', identificador)
    .eq('identifier_type', corpo.identifier_type)
    .select('id');
  if (error) {
    return createErrorResponse('Não foi possível desbloquear', 502, 'DESBLOQUEIO_FALHOU', undefined, req);
  }
  // Sem linha afetada não houve desbloqueio: devolver 200 faria a tela avisar
  // "liberado" com a conta do mesmo jeito travada.
  if (!data?.length) {
    return createErrorResponse('Nenhum bloqueio com este identificador', 404, 'NAO_ENCONTRADO', undefined, req);
  }

  await admin.from('audit_log').insert({
    tabela: 'login_lockouts',
    registro_id: data[0].id,
    acao: 'UPDATE',
    user_id: chamadorId,
    dados_novos: {
      identifier: identificador,
      identifier_type: corpo.identifier_type,
      acao: 'admin-usuarios/desbloquear',
    },
  });

  return new Response(JSON.stringify({ identifier: identificador, desbloqueado: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}
