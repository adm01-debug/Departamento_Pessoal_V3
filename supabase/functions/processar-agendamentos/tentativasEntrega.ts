import type { SupabaseClient } from "npm:@supabase/supabase-js@2.112.4";

// Etapa 209 (QA O5 / IN-18) — o envio de relatório agendado não tinha limite de
// tentativas: no catch, index.ts reagendava sempre para +5 minutos. Um
// agendamento com e-mail errado era retentado para sempre, enchendo
// log_envio_relatorios, e ninguém ficava sabendo que aquele relatório nunca
// chegava.
//
// A fila de notificações ao lado já tinha o desenho certo (`MAX_TENTATIVAS = 5`
// e backoff em filaNotificacoes.ts); este módulo aplica o mesmo teto ao caminho
// de relatórios, usando o log que já existe como contador — sem coluna nova e
// sem DDL em produção.
//
// `log_envio_relatorios.status` tem CHECK que aceita só ('sucesso','erro',
// 'pendente'), então o desfecho terminal grava 'erro' com o detalhe na
// `mensagem`; inventar 'erro_permanente' faria o INSERT falhar em silêncio.

/** Mesmo teto da fila de notificações (filaNotificacoes.ts). */
export const MAX_FALHAS_CONSECUTIVAS = 5;

/** Primeiro intervalo de espera depois de uma falha. */
export const BACKOFF_BASE_MS = 5 * 60_000;

/** Teto do backoff: 5 → 10 → 20 → 40 → 80 minutos. */
export const BACKOFF_TETO_MS = 80 * 60_000;

/** Quantas linhas de log ler para achar o último sucesso. */
export const LOG_LOOKBACK = 50;

/**
 * Espera antes da próxima tentativa, crescendo em dobro até o teto.
 * `falhas` é o número de falhas consecutivas já contadas, incluindo a atual.
 */
export function backoffMs(falhas: number): number {
  const expoente = Math.max(0, Math.trunc(falhas) - 1);
  return Math.min(BACKOFF_BASE_MS * 2 ** expoente, BACKOFF_TETO_MS);
}

export interface DecisaoFalha {
  /** Sem novas tentativas: o agendamento deve ser desativado. */
  terminal: boolean;
  /** Quando tentar de novo; `null` no caso terminal. */
  reagendarEm: Date | null;
  /** Texto que vai em `log_envio_relatorios.mensagem`. */
  mensagem: string;
}

/**
 * Decide o desfecho de uma falha de entrega.
 *
 * `falhasConsecutivas` conta as falhas ANTERIORES desde o último sucesso; a
 * falha atual é somada aqui. Na 5ª o agendamento para.
 */
export function decidirFalha(
  falhasConsecutivas: number,
  agora: Date,
  motivo: string,
): DecisaoFalha {
  const anteriores = Number.isFinite(falhasConsecutivas) ? Math.max(0, Math.trunc(falhasConsecutivas)) : 0;
  const total = anteriores + 1;
  if (total >= MAX_FALHAS_CONSECUTIVAS) {
    return {
      terminal: true,
      reagendarEm: null,
      mensagem: `Erro permanente após ${total} tentativas; agendamento desativado. Último erro: ${motivo}`,
    };
  }
  return {
    terminal: false,
    reagendarEm: new Date(agora.getTime() + backoffMs(total)),
    mensagem: total > 1 ? `${motivo} (tentativa ${total} de ${MAX_FALHAS_CONSECUTIVAS})` : motivo,
  };
}

type ClienteLog = SupabaseClient;

/**
 * Falhas consecutivas desde o último envio bem-sucedido.
 *
 * Lê o log de trás para frente e para no primeiro 'sucesso'. Em erro de leitura
 * devolve 0: sem contador confiável, reagendar é mais seguro do que desativar
 * o agendamento de um cliente.
 */
export async function contarFalhasConsecutivas(
  supabase: ClienteLog,
  agendamentoId: string,
): Promise<number> {
  const { data, error } = await supabase
    .from("log_envio_relatorios")
    .select("status")
    .eq("agendamento_id", agendamentoId)
    .order("created_at", { ascending: false })
    .limit(LOG_LOOKBACK);
  if (error) return 0;
  const linhas = Array.isArray(data) ? data : [];
  let falhas = 0;
  for (const linha of linhas) {
    const status = (linha as { status?: unknown } | null)?.status;
    if (status === "sucesso") break;
    if (status === "erro") falhas++;
  }
  return falhas;
}

type ClienteNotificacao = SupabaseClient;

export interface AlvoDesativacao {
  empresaId: string | null;
  agendamentoId: string;
  nome: string;
  emailDestinatario: string;
}

/**
 * Avisa o RH/admin da empresa que um agendamento foi desativado por falha
 * permanente de entrega.
 *
 * Desativar em silêncio surpreenderia o cliente, então a notificação é parte da
 * regra e não um extra. Grava uma vez por agendamento e dia (dedupe igual ao do
 * alerta de coletor de ponto). Devolve quantas notificações entraram; nunca
 * lança — falha de aviso não pode derrubar o ciclo do agendador.
 */
export async function notificarAgendamentoDesativado(
  supabase: ClienteNotificacao,
  alvo: AlvoDesativacao,
  motivo: string,
  hoje: Date = new Date(),
): Promise<number> {
  if (!alvo.empresaId) return 0;
  try {
    const { data: vinculos } = await supabase
      .from("user_empresas")
      .select("user_id")
      .eq("empresa_id", alvo.empresaId);
    const ids = (Array.isArray(vinculos) ? vinculos : [])
      .map((v) => (v as { user_id?: unknown }).user_id)
      .filter((v): v is string => typeof v === "string");
    if (ids.length === 0) return 0;

    const { data: papeis } = await supabase
      .from("user_roles")
      .select("user_id,role")
      .in("user_id", ids)
      .in("role", ["admin", "rh"]);
    const destinatarios = Array.from(new Set(
      (Array.isArray(papeis) ? papeis : [])
        .map((p) => (p as { user_id?: unknown }).user_id)
        .filter((v): v is string => typeof v === "string"),
    ));
    if (destinatarios.length === 0) return 0;

    const dataReferencia = hoje.toISOString().slice(0, 10);
    const linhas = destinatarios.map((userId) => ({
      user_id: userId,
      empresa_id: alvo.empresaId,
      tipo: "relatorio",
      titulo: "Relatório agendado desativado por falha de entrega",
      mensagem: `O relatório "${alvo.nome}" não pôde ser entregue a ${alvo.emailDestinatario} ` +
        `e foi desativado. Último erro: ${motivo}. Corrija o destinatário e reative o agendamento.`,
      entidade_tipo: "relatorios_agendados",
      entidade_id: alvo.agendamentoId,
      data_referencia: dataReferencia,
      lida: false,
    }));
    const { error } = await supabase.from("notificacoes").insert(linhas);
    if (error) return 0;
    return linhas.length;
  } catch {
    return 0;
  }
}
