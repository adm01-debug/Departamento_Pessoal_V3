import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.112.4';
import { safePost } from './safe-fetch.ts';
import { sanitizarErro } from './sanitize.ts';
import { sendWhatsappEvolution, type EvolutionResult } from './outboundDelivery.ts';

// Canal de mensagem aos colaboradores. Decisão do dono (14/12/2026): toda
// mensagem a colaborador da PROMO BRINDES sai pelo WhatsApp do Zapp Web V2 —
// contato e grupo de trabalho. O Evolution (WhatsApp pessoal) deixa de ser o
// caminho principal e passa a ser reserva autorizada.
//
// O DP não fala Evolution do Zapp nem cria instância: chama a edge oficial
// `external-send-message` do Zapp (`project=departamento_pessoal`), que guarda
// o token da instância no Vault e tem ledger de idempotência por
// `request_id + destinatário`.

export type CanalMensagem = 'zapp' | 'evolution' | 'auto';

export interface EntregaWhatsapp extends EvolutionResult {
  /** Canal que de fato entregou (ou tentou, quando falhou). */
  canal: CanalMensagem;
  /** Por que o caminho principal não foi usado — nunca esconde a causa. */
  motivoFallback: string | null;
}

type ZappResult =
  | { ok: true; mensagemIdExterno: string | null }
  | { ok: false; configured: boolean; errorMessage: string };

interface ConfigCanal {
  canal: CanalMensagem;
  permitirWhatsappPessoal: boolean;
}

const CANAIS: readonly CanalMensagem[] = ['zapp', 'evolution', 'auto'];

function canalValido(valor: unknown): CanalMensagem {
  return typeof valor === 'string' && (CANAIS as readonly string[]).includes(valor)
    ? (valor as CanalMensagem)
    : 'auto';
}

/**
 * URL/segredo do canal do Zapp vêm do ambiente, nunca do banco do tenant.
 *
 * Contrato homologado com o Zapp Web V2 (edge `external-send-message`):
 * - `ZAPP_MENSAGENS_URL` = `<projeto-zapp>/functions/v1/external-send-message`.
 * - o VALOR de `ZAPP_MENSAGENS_SECRET` é a chave deste projeto (departamento_pessoal)
 *   registrada em `external_project_keys` do Zapp — ou, no legado, `EXTERNAL_SEND_SECRET`.
 *   Vai no header `x-cron-secret`.
 * - NUNCA usar `CRON_SECRET` nem a service_role do Zapp: são internos do Zapp e não
 *   são distribuídos a outros sistemas. Chave errada = 401 e a mensagem não sai.
 */
export function zappConfigurado(env: (chave: string) => string | undefined = (c) => Deno.env.get(c)): boolean {
  return Boolean(env('ZAPP_MENSAGENS_URL') && env('ZAPP_MENSAGENS_SECRET'));
}

export async function lerConfigCanal(admin: SupabaseClient, empresaId: string): Promise<ConfigCanal> {
  // Leitura por service_role: a coluna vive em whatsapp_config, cuja RLS é
  // admin/rh, e a edge roda sem usuário.
  const { data, error } = await admin
    .from('whatsapp_config')
    .select('canal_mensagem, permitir_whatsapp_pessoal')
    .eq('empresa_id', empresaId)
    .maybeSingle();
  if (error) throw error;
  const linha = data as { canal_mensagem?: string; permitir_whatsapp_pessoal?: boolean } | null;
  return {
    canal: canalValido(linha?.canal_mensagem),
    // Ausência de configuração não pode virar "envia no pessoal": o padrão do
    // banco é true, e só o RH desliga.
    permitirWhatsappPessoal: linha?.permitir_whatsapp_pessoal !== false,
  };
}

interface ZappEnvioBase {
  text: string;
  requestId: string;
  metadata?: Record<string, unknown>;
}

async function postZapp(
  corpo: Record<string, unknown>,
  env: (chave: string) => string | undefined,
): Promise<ZappResult> {
  // O segredo é a chave do projeto em `external_project_keys` do Zapp (header
  // `x-cron-secret`), não o `CRON_SECRET` interno do Zapp.
  const url = env('ZAPP_MENSAGENS_URL');
  const segredo = env('ZAPP_MENSAGENS_SECRET');
  if (!url || !segredo) return { ok: false, configured: false, errorMessage: 'zapp_nao_configurado' };

  try {
    // tag 'whatsapp': o destino vem do ambiente e o host é revalidado a cada
    // hop pelo guard de SSRF do safe-fetch.
    const res = await safePost(
      url,
      corpo,
      { tag: 'whatsapp', headers: { 'x-cron-secret': segredo }, timeoutMs: 8_000 },
    );
    const bruto = await res.text().catch(() => '');
    type ZappResposta = {
      ok?: boolean;
      delivered?: number;
      results?: Array<{ status?: string; message_id?: string; error_code?: string }>;
      error?: string;
    };
    let payload: ZappResposta | null = null;
    try {
      payload = bruto ? (JSON.parse(bruto) as ZappResposta) : null;
    } catch { /* resposta não-JSON é tratada como falha abaixo */ }

    if (res.ok && payload?.ok === true && (payload.delivered ?? 0) > 0) {
      const primeiro = payload.results?.find((r) => r?.status === 'sent');
      return { ok: true, mensagemIdExterno: primeiro?.message_id ?? null };
    }

    // `duplicate` é recibo: o ledger do Zapp já entregou esta chave antes.
    if (res.ok && payload?.results?.every((r) => r?.status === 'duplicate')) {
      return { ok: true, mensagemIdExterno: null };
    }

    const motivo = payload?.error
      ?? payload?.results?.find((r) => r?.status === 'failed')?.error_code
      ?? `zapp respondeu ${res.status}`;
    return { ok: false, configured: true, errorMessage: sanitizarErro(String(motivo), 200) };
  } catch (e) {
    return {
      ok: false,
      configured: true,
      errorMessage: e instanceof Error ? sanitizarErro(e.message) : 'Falha de rede ao chamar o Zapp',
    };
  }
}

/**
 * Destinatario do contato no contrato do Zapp: `collaborator_id` (id do DP
 * espelhado em `external_collaborators`) ou `email`. Telefone cru NAO e aceito
 * (a resposta e `telefone_nao_aceito`): a resolucao do numero fica no Zapp,
 * nunca no chamador.
 */
type DestinatarioZapp = { collaborator_id: string } | { email: string };

async function enviarPeloZapp(
  opts: ZappEnvioBase & { destinatario: DestinatarioZapp },
  env: (chave: string) => string | undefined,
): Promise<ZappResult> {
  return await postZapp({
    action: 'send',
    project: 'departamento_pessoal',
    audience: 'collaborator',
    text: opts.text,
    recipients: [opts.destinatario],
    request_id: opts.requestId,
    ...(opts.metadata ? { metadata: opts.metadata } : {}),
  }, env);
}

async function enviarPeloZappGrupo(
  opts: ZappEnvioBase & { grupoKey: string },
  env: (chave: string) => string | undefined,
): Promise<ZappResult> {
  return await postZapp({
    action: 'send',
    project: 'departamento_pessoal',
    audience: 'group',
    text: opts.text,
    group_keys: [opts.grupoKey],
    request_id: opts.requestId,
    ...(opts.metadata ? { metadata: opts.metadata } : {}),
  }, env);
}

function evolutionResultado(r: EvolutionResult): EntregaWhatsapp {
  return { ...r, canal: 'evolution', motivoFallback: null };
}

export interface EnvioColaborador {
  empresaId: string;
  telefone: string;
  /** Id do DP (`colaboradores.id`); preferido no contrato do Zapp. */
  colaboradorId?: string;
  /** E-mail corporativo; usado quando o id n?o est? dispon?vel. */
  email?: string;
  mensagem: string;
  /** Chave de idempotência estável do chamador (retry não duplica). */
  requestId?: string;
  metadata?: Record<string, unknown>;
  env?: (chave: string) => string | undefined;
}

/**
 * Entrega ao colaborador pelo canal configurado.
 * `auto` = Zapp primeiro; WhatsApp pessoal só como reserva, e só se o RH
 * permitir para a empresa. `zapp` falha fechado: nunca cai no pessoal.
 */
export async function entregarWhatsappColaborador(
  admin: SupabaseClient,
  opts: EnvioColaborador,
): Promise<EntregaWhatsapp> {
  const env = opts.env ?? ((c: string) => Deno.env.get(c));
  const config = await lerConfigCanal(admin, opts.empresaId);
  const requestId = opts.requestId ?? crypto.randomUUID();

  if (config.canal === 'evolution') {
    return evolutionResultado(
      await sendWhatsappEvolution(admin, {
        empresaId: opts.empresaId,
        telefone: opts.telefone,
        mensagem: opts.mensagem,
      }),
    );
  }

  const colaboradorId = (opts.colaboradorId ?? '').trim();
  if (!colaboradorId && !(opts.email ?? '').trim()) {
    // Sem id nem e-mail n?o h? como o Zapp achar o contato: falha claro em vez
    // de mandar telefone e receber `telefone_nao_aceito`.
    return {
      configured: zappConfigurado(env),
      status: 'failed',
      mensagemIdExterno: null,
      errorMessage: 'colaborador sem id ou e-mail para o Zapp',
      canal: 'zapp',
      motivoFallback: config.canal === 'auto' ? 'colaborador_sem_identificacao' : null,
    };
  }
  const destinatario: DestinatarioZapp = colaboradorId
    ? { collaborator_id: colaboradorId }
    : { email: (opts.email ?? '').trim() };

  const zapp = await enviarPeloZapp(
    { destinatario, text: opts.mensagem, requestId, metadata: opts.metadata },
    env,
  );
  if (zapp.ok) {
    return { configured: true, status: 'sent', mensagemIdExterno: zapp.mensagemIdExterno, errorMessage: null, canal: 'zapp', motivoFallback: null };
  }

  const motivo = zapp.errorMessage;
  const podeReserva = config.canal === 'auto' && config.permitirWhatsappPessoal;
  if (!podeReserva) {
    return {
      configured: zapp.configured,
      status: 'failed',
      mensagemIdExterno: null,
      errorMessage: motivo,
      canal: 'zapp',
      motivoFallback: config.canal === 'auto' ? 'whatsapp_pessoal_desautorizado' : null,
    };
  }

  const reserva = await sendWhatsappEvolution(admin, {
    empresaId: opts.empresaId,
    telefone: opts.telefone,
    mensagem: opts.mensagem,
  });
  if (reserva.status === 'sent') {
    return { ...reserva, canal: 'evolution', motivoFallback: motivo };
  }
  // As duas vias falharam: o erro precisa contar as duas, senão o RH vê só
  // metade do problema.
  return {
    configured: reserva.configured || zapp.configured,
    status: 'failed',
    mensagemIdExterno: null,
    errorMessage: `zapp: ${motivo}; whatsapp pessoal: ${reserva.errorMessage ?? 'falhou'}`,
    canal: 'evolution',
    motivoFallback: motivo,
  };
}

export interface EnvioGrupo {
  empresaId: string;
  grupoKey: string;
  mensagem: string;
  requestId?: string;
  metadata?: Record<string, unknown>;
  env?: (chave: string) => string | undefined;
}

/**
 * Entrega ao grupo de trabalho do time. Grupo só existe no Zapp: não há
 * reserva no WhatsApp pessoal, então falha é falha.
 */
export async function entregarWhatsappGrupo(
  _admin: SupabaseClient,
  opts: EnvioGrupo,
): Promise<EntregaWhatsapp> {
  const env = opts.env ?? ((c: string) => Deno.env.get(c));
  const requestId = opts.requestId ?? crypto.randomUUID();
  const zapp = await enviarPeloZappGrupo(
    { grupoKey: opts.grupoKey, text: opts.mensagem, requestId, metadata: opts.metadata },
    env,
  );
  if (zapp.ok) {
    return { configured: true, status: 'sent', mensagemIdExterno: zapp.mensagemIdExterno, errorMessage: null, canal: 'zapp', motivoFallback: null };
  }
  return {
    configured: zapp.configured,
    status: 'failed',
    mensagemIdExterno: null,
    errorMessage: zapp.errorMessage,
    canal: 'zapp',
    motivoFallback: null,
  };
}
