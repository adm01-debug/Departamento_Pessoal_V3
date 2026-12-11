/**
 * manutencao-observabilidade — porta de entrada das rotinas de manutenção e
 * das duas tabelas de trilha que nenhuma tela alcançava.
 *
 * POR QUE ESTA FUNÇÃO EXISTE
 * --------------------------
 * Três objetos do banco não têm caminho pelo navegador, e nenhum deles é
 * alcançável sem a chave de serviço (medido no canônico em 09/12/2026):
 *
 *   • `purgar_ferias_reconciliacao_logs_antigos()` e
 *     `cleanup_ciencia_rate_limits()` — EXECUTE só para `service_role`
 *     (20261209200000_versiona_funcoes_orfas.sql:647-653). `supabase.rpc`
 *     com o JWT do usuário devolve 42501.
 *   • `auditoria_acesso_bancario` — RLS ligada, sem policy de SELECT e sem
 *     GRANT de SELECT para `authenticated`. A única policy é de INSERT, e a
 *     20261003100000 a restringe a `service_role`: o navegador não lê nem
 *     escreve, por decisão de segurança (evitar forja de trilha).
 *   • `ninebox_permissoes_homologacao` — RLS ligada, ZERO policies e sem
 *     GRANT para `authenticated`.
 *
 * AUTORIZAÇÃO — o papel vem SEMPRE do banco (`is_admin` com o user_id do JWT),
 * nunca do corpo. Executar rotina de manutenção exige admin; ler as trilhas
 * também, porque a service_role atravessa o RLS e aqui não há tenant a aplicar.
 *
 * O QUE ESTA FUNÇÃO NÃO FAZ: nenhuma rotina roda por conta própria. Não há
 * agendador aqui, nem execução em resposta a leitura — expurgo só acontece em
 * `executar_rotina`, que o painel só chama depois de confirmação explícita do
 * usuário. O cron do banco continua sendo o caminho automático, e é dele que
 * vem a "última execução automática" mostrada na tela.
 *
 * A SERVICE_ROLE_KEY só existe no ambiente da função: nunca vai ao corpo, à
 * resposta ou ao log.
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import {
  createErrorResponse,
  createValidationErrorResponse,
  enforceOrigin,
  handlePreflight,
  parseJsonBody,
} from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { isAdmin } from '../_shared/authz.ts';
import type { AdminClient } from '../_shared/authz.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rateLimit.ts';
import { getClientIp } from '../_shared/clientIp.ts';
import type { Database } from '../../../src/integrations/supabase/types.ts';

/** Rotinas executáveis. Qualquer outro nome é recusado pelo zod, antes do banco. */
const ROTINAS = ['purgar_ferias_reconciliacao_logs_antigos', 'cleanup_ciencia_rate_limits'] as const;
type Rotina = (typeof ROTINAS)[number];

/** Job de cron que roda cada rotina — a origem da última execução automática. */
const JOB_DE_CRON: Record<Rotina, string> = {
  purgar_ferias_reconciliacao_logs_antigos: 'purgar_ferias_reconciliacao_logs_diario',
  cleanup_ciencia_rate_limits: 'cleanup-ciencia-rate-limits',
};

/** `acao` das linhas de `auditoria` que registram execução pelo painel. */
const ACAO_EXECUCAO = 'EXECUCAO_ROTINA_MANUTENCAO';
/** `acao` das linhas que registram quem abriu a trilha de acesso bancário. */
const ACAO_CONSULTA_BANCARIO = 'CONSULTA_TRILHA_ACESSO_BANCARIO';

/** Teto de linhas por leitura de trilha — a tela pagina por período, não por scroll infinito. */
const LIMITE_LINHAS = 200;

const CorpoSchema = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('estado') }).strict(),
  z.object({ acao: z.literal('acesso_bancario'), limite: z.number().int().min(1).max(LIMITE_LINHAS).optional() }).strict(),
  z.object({ acao: z.literal('ninebox_homologacao') }).strict(),
  z.object({ acao: z.literal('executar_rotina'), rotina: z.enum(ROTINAS) }).strict(),
]);

type Corpo = z.infer<typeof CorpoSchema>;

type Admin = SupabaseClient<Database>;

function json(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
}

export async function handler(req: Request): Promise<Response> {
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

    const admin = createClient<Database>(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Autorização antes do corpo: quem não é admin não chega a ter o payload
    // validado (não revela o contrato). Vale para LEITURA também — a
    // service_role atravessa o RLS, então não existe aqui "ler só o meu".
    if (!(await isAdmin(admin as unknown as AdminClient, chamador.id))) {
      return createErrorResponse('Ação restrita a administrador', 403, 'FORBIDDEN', undefined, req);
    }

    const { body: bruto, errorResponse } = await parseJsonBody(req);
    if (errorResponse) return errorResponse;
    const parsed = CorpoSchema.safeParse(bruto);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const corpo: Corpo = parsed.data;

    const rate = await checkRateLimit(admin, {
      key: `manutencao-observabilidade:${corpo.acao}:${chamador.id}`,
      // Executar é a ação com efeito: teto baixo. Leitura pode repetir.
      limit: corpo.acao === 'executar_rotina' ? 5 : 60,
      windowSec: 60,
    });
    if (!rate.allowed) return rateLimitResponse(rate, req);

    if (corpo.acao === 'estado') return await estado(admin, req);
    if (corpo.acao === 'acesso_bancario') {
      return await acessoBancario(admin, corpo.limite ?? LIMITE_LINHAS, chamador.id, getClientIp(req), req);
    }
    if (corpo.acao === 'ninebox_homologacao') return await nineboxHomologacao(admin, req);
    return await executarRotina(admin, corpo.rotina, chamador.id, getClientIp(req), req);
  } catch (err) {
    // Sem detalhe do erro na resposta: pode carregar UUID de terceiro.
    console.error('[manutencao-observabilidade] erro:', err instanceof Error ? err.message : 'desconhecido');
    return createErrorResponse('Erro interno', 500, 'INTERNAL_ERROR', undefined, req);
  }
}

// Só sobe o servidor quando executado como função (não durante os testes).
if (import.meta.main) serve(handler);

interface UltimaExecucaoManual {
  quando: string;
  por: string | null;
  linhas_afetadas: number | null;
}

/**
 * Estado das rotinas: o que o cron registrou e o que o painel registrou.
 *
 * As duas origens aparecem separadas de propósito. "Rodou hoje às 07:15 pelo
 * cron" e "um admin rodou agora" são fatos diferentes, e juntar os dois num
 * único "última execução" esconderia o expurgo manual.
 */
async function estado(admin: Admin, req: Request): Promise<Response> {
  const cron = await admin.rpc('get_cron_jobs_health');
  if (cron.error) {
    return createErrorResponse('Não foi possível ler a saúde dos jobs de cron', 502, 'CRON_INDISPONIVEL', undefined, req);
  }
  const jobs = cron.data ?? [];

  const manuais = await admin
    .from('auditoria')
    .select('entidade_id, created_at, usuario_id, dados_novos')
    .eq('acao', ACAO_EXECUCAO)
    .order('created_at', { ascending: false })
    .limit(100);
  if (manuais.error) {
    return createErrorResponse('Não foi possível ler o histórico de execuções', 502, 'AUDITORIA_INDISPONIVEL', undefined, req);
  }

  const porRotina = new Map<string, UltimaExecucaoManual>();
  for (const linha of manuais.data ?? []) {
    const id = linha.entidade_id ?? '';
    if (!id || porRotina.has(id)) continue;
    const dados = (linha.dados_novos ?? null) as { linhas_afetadas?: number | null } | null;
    porRotina.set(id, {
      quando: linha.created_at,
      por: linha.usuario_id,
      linhas_afetadas: typeof dados?.linhas_afetadas === 'number' ? dados.linhas_afetadas : null,
    });
  }

  const rotinas = ROTINAS.map((id) => {
    const job = jobs.find((j) => j.jobname === JOB_DE_CRON[id]);
    return {
      id,
      job_cron: JOB_DE_CRON[id],
      cron_ativo: job?.active ?? null,
      cron_schedule: job?.schedule ?? null,
      cron_ultima_execucao: job?.last_run ?? null,
      cron_ultimo_status: job?.last_status ?? null,
      cron_ultimo_erro: job?.last_error ?? null,
      ultima_execucao_manual: porRotina.get(id) ?? null,
    };
  });

  // `head: true` com `count`: conta sem trazer linha — a contagem é só para a
  // tela saber se a trilha está vazia antes de o admin abri-la.
  const bancario = await admin
    .from('auditoria_acesso_bancario')
    .select('id', { count: 'exact', head: true });
  const ninebox = await admin
    .from('ninebox_permissoes_homologacao')
    .select('user_id', { count: 'exact', head: true });

  return json({
    rotinas,
    acesso_bancario_total: bancario.error ? null : (bancario.count ?? 0),
    ninebox_total: ninebox.error ? null : (ninebox.count ?? 0),
  });
}

/**
 * Trilha de acesso a dado bancário — LEITURA e nada mais.
 *
 * Registrar quem olhou: a linha vai para `public.auditoria` com
 * `CONSULTA_TRILHA_ACESSO_BANCARIO`. NÃO vai para
 * `auditoria_acesso_bancario`: aquela tabela registra leitura de conta
 * bancária DESCRIPTOGRAFADA (comentário da 20261013152000:659), e abrir a
 * trilha de metadados não é isso. Misturar as duas coisas tornaria a própria
 * trilha ilegível como prova.
 */
async function acessoBancario(
  admin: Admin,
  limite: number,
  chamadorId: string,
  ip: string,
  req: Request,
): Promise<Response> {
  const { data, error } = await admin
    .from('auditoria_acesso_bancario')
    .select('id, action, table_name, record_id, campos, ip_address, user_id, created_at')
    .order('created_at', { ascending: false })
    .limit(limite);
  if (error) {
    return createErrorResponse('Não foi possível ler a trilha de acesso bancário', 502, 'TRILHA_INDISPONIVEL', undefined, req);
  }

  const linhas = data ?? [];
  // A trilha é de auditoria: se o registro do acesso falhar, a leitura não é
  // entregue. Entregar sem registrar é exatamente o furo que a LGPD cobra.
  const registro = await admin.from('auditoria').insert({
    acao: ACAO_CONSULTA_BANCARIO,
    entidade: 'auditoria_acesso_bancario',
    usuario_id: chamadorId,
    ip_address: ip,
    descricao: `Admin consultou a trilha de acesso a dado bancário (${linhas.length} linha(s) devolvidas).`,
    dados_novos: { linhas_devolvidas: linhas.length },
  });
  if (registro.error) {
    console.error('[manutencao-observabilidade] registro de consulta falhou:', registro.error.message);
    return createErrorResponse(
      'A consulta não foi entregue porque o registro do acesso falhou',
      502,
      'REGISTRO_ACESSO_FALHOU',
      undefined,
      req,
    );
  }

  return json({ linhas });
}

async function nineboxHomologacao(admin: Admin, req: Request): Promise<Response> {
  const { data, error } = await admin
    .from('ninebox_permissoes_homologacao')
    .select('user_id, habilitado, criado_em, expira_em')
    .order('criado_em', { ascending: false })
    .limit(LIMITE_LINHAS);
  if (error) {
    return createErrorResponse('Não foi possível ler as permissões de homologação', 502, 'NINEBOX_INDISPONIVEL', undefined, req);
  }
  return json({ linhas: data ?? [] });
}

/**
 * Executa UMA rotina, agora, por pedido explícito de um admin.
 *
 * `purgar_ferias_reconciliacao_logs_antigos` devolve integer (linhas
 * apagadas); `cleanup_ciencia_rate_limits` é void e devolve null — a resposta
 * diz qual é o caso em `devolve_contagem`, para a tela não inventar "0 linhas"
 * onde o banco não contou nada.
 */
async function executarRotina(
  admin: Admin,
  rotina: Rotina,
  chamadorId: string,
  ip: string,
  req: Request,
): Promise<Response> {
  const executadoEm = new Date().toISOString();

  if (rotina === 'purgar_ferias_reconciliacao_logs_antigos') {
    const { data, error } = await admin.rpc('purgar_ferias_reconciliacao_logs_antigos');
    if (error) {
      console.error('[manutencao-observabilidade] purgar falhou:', error.message);
      return createErrorResponse('A rotina de expurgo falhou e nada foi apagado', 502, 'ROTINA_FALHOU', undefined, req);
    }
    const linhas = typeof data === 'number' ? data : null;
    await registrarExecucao(admin, rotina, chamadorId, ip, linhas);
    return json({ rotina, devolve_contagem: true, linhas_afetadas: linhas, executado_em: executadoEm });
  }

  const { error } = await admin.rpc('cleanup_ciencia_rate_limits');
  if (error) {
    console.error('[manutencao-observabilidade] cleanup falhou:', error.message);
    return createErrorResponse('A rotina de limpeza falhou', 502, 'ROTINA_FALHOU', undefined, req);
  }
  await registrarExecucao(admin, rotina, chamadorId, ip, null);
  return json({ rotina, devolve_contagem: false, linhas_afetadas: null, executado_em: executadoEm });
}

/**
 * Registro da execução na trilha. Falha aqui NÃO desfaz a execução (já
 * aconteceu no banco) e não pode ser escondida: vai para o log do servidor,
 * e a próxima leitura de `estado` mostrará a rotina sem última execução
 * manual — o que é verdade, porque o registro não existe.
 */
async function registrarExecucao(
  admin: Admin,
  rotina: Rotina,
  chamadorId: string,
  ip: string,
  linhasAfetadas: number | null,
): Promise<void> {
  const { error } = await admin.from('auditoria').insert({
    acao: ACAO_EXECUCAO,
    entidade: 'rotina_manutencao',
    entidade_id: rotina,
    usuario_id: chamadorId,
    ip_address: ip,
    descricao: `Rotina ${rotina} executada manualmente por admin.`,
    dados_novos: { rotina, linhas_afetadas: linhasAfetadas },
  });
  if (error) {
    console.error('[manutencao-observabilidade] registro de execução falhou:', error.message);
  }
}
