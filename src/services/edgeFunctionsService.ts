import { supabase } from '@/integrations/supabase/client';
import { resendBreaker, genericBreaker } from '@/lib/circuitBreaker';
import { retryWithIdempotency } from '@/lib/retry';
import { CSRF_HEADER_NAME, getCsrfToken } from '@/lib/csrf';
import { loggerService } from '@/services/loggerService';
import { functionUrl } from '@/lib/functionsUrl';
import type { RescisaoResult } from '@/utils/rescisaoCalc';

// NOTA: não enviamos headers customizados (ex.: 'x-request-id') nas invocações de
// edge functions. O CORS das funções (supabase/functions/_shared/contract.ts) só
// permite: authorization, x-client-info, apikey, content-type, x-hub-signature-256,
// idempotency-key e x-csrf-token.
// Um header fora dessa lista faz o preflight (OPTIONS) cross-origin falhar e
// derruba TODAS as chamadas no browser. Correlação, se necessária, deve ir no body.

interface InvokeOptions {
  body?: unknown;
  headers?: Record<string, string>;
  method?: string;
}

/** Item de `error.fields[]` do contrato 422 (_shared/contract.ts). */
export interface EdgeFunctionErrorField {
  field: string;
  message: string;
}

export class EdgeFunctionInvokeError extends Error {
  readonly status?: number;
  readonly code?: string;
  /**
   * Lista de campos do 422 `VALIDATION_ERROR`. Sem ela o formulário recebia só
   * a mensagem genérica e não tinha como destacar o campo que o servidor
   * recusou (`useServerValidation` nunca entrava no ramo de validação).
   */
  readonly fields?: EdgeFunctionErrorField[];

  constructor(
    message: string,
    options: { status?: number; code?: string; cause?: unknown; fields?: EdgeFunctionErrorField[] } = {}
  ) {
    super(message, { cause: options.cause });
    this.name = 'EdgeFunctionInvokeError';
    this.status = options.status;
    this.code = options.code;
    this.fields = options.fields;
  }
}

/** Só aceita o formato do contrato: array de `{ field, message }` não vazios. */
export function lerCamposDoErro(valor: unknown): EdgeFunctionErrorField[] | undefined {
  if (!Array.isArray(valor)) return undefined;
  const campos = valor.flatMap((item) => {
    if (typeof item !== 'object' || item === null) return [];
    const { field, message } = item as Record<string, unknown>;
    if (typeof field !== 'string' || !field || typeof message !== 'string' || !message) return [];
    return [{ field, message }];
  });
  return campos.length > 0 ? campos : undefined;
}

export function isDefinitiveIdempotencyFailure(error: unknown): boolean {
  if (!(error instanceof EdgeFunctionInvokeError)) return false;
  if (error.code === 'IDEMPOTENCY_PREVIOUS_FAILURE') return true;
  if (error.code === 'IDEMPOTENCY_IN_PROGRESS' || error.code === 'IDEMPOTENCY_STATE_INDETERMINATE') return false;
  return (
    error.status !== undefined && error.status >= 400 && error.status < 500 && ![408, 425, 429].includes(error.status)
  );
}

// 4xx definitivo (regra de negócio, validação, permissão) prova que a função está de pé:
// não pode contar como falha no circuit breaker compartilhado. 408/429 seguem contando.
const isClientRejection = (status?: number): boolean =>
  status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429;

const handleInvoke = async <T>(name: string, options: InvokeOptions, breaker = genericBreaker): Promise<T> => {
  try {
    let clientError: EdgeFunctionInvokeError | undefined;
    // Etapa 305: envia o par cookie x header mesmo quando o chamador passou
    // headers próprios (que substituem o `global.headers` do client).
    const csrfToken = getCsrfToken();
    const invokeOptions = (
      csrfToken
        ? {
            ...options,
            headers: { ...options.headers, [CSRF_HEADER_NAME]: csrfToken },
          }
        : options
    ) as Parameters<typeof supabase.functions.invoke>[1];
    const result = await breaker.execute(async () => {
      const { data, error, response } = await supabase.functions.invoke(name, invokeOptions);
      if (error) {
        let payload: unknown;
        if (response) {
          try {
            payload = await response.clone().json();
          } catch {
            payload = undefined;
          }
        }
        const record = typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : null;
        // createErrorResponse (_shared/contract.ts) responde `{ error: { code, message, fields? } }`.
        const nested =
          record && typeof record.error === 'object' && record.error !== null
            ? (record.error as Record<string, unknown>)
            : null;
        const invokeError = new EdgeFunctionInvokeError(
          (record && typeof record.error === 'string' && record.error) ||
            (nested && typeof nested.message === 'string' && nested.message) ||
            error.message ||
            `Erro ao chamar função ${name}`,
          {
            status: response?.status,
            code:
              record && typeof record.code === 'string'
                ? record.code
                : nested && typeof nested.code === 'string'
                  ? nested.code
                  : undefined,
            cause: error,
            fields: nested ? lerCamposDoErro(nested.fields) : undefined,
          }
        );
        if (isClientRejection(invokeError.status)) {
          clientError = invokeError;
          return undefined as T;
        }
        throw invokeError;
      }
      return data as T;
    });
    if (clientError) throw clientError;
    return result;
  } catch (e: unknown) {
    if (e instanceof EdgeFunctionInvokeError) throw e;
    const msg = e instanceof Error ? e.message : `Falha crítica na comunicação com ${name}`;
    throw new Error(msg, { cause: e });
  }
};

// ─── Pagamento em lote (CNAB / PIX) ─────────────────────────────────────────
// As edges `cnab-remessa` e `pix-lote` são as detentoras das travas de dinheiro:
// AAL2, teto de itens/valor, sequencial atômico, segregação de funções, dupla
// aprovação e auditoria bloqueante com hash. Elas NÃO devolvem o arquivo
// formatado — reservam o sequencial, persistem e auditam; a formatação continua
// no cliente (`cnabService`). QA-068 entrega só o contrato; o ponto de chamada do
// diálogo passa a usar isto na etapa 069, atrás de `VITE_PAGAMENTO_VIA_EDGE`.

export interface ItemCnabRemessa {
  colaborador_id?: string | null;
  folha_item_id?: string | null;
  nome_favorecido: string;
  /** Somente dígitos (11 = CPF, 14 = CNPJ) — a edge recusa máscara. */
  cpf_cnpj_favorecido: string;
  banco_favorecido?: string | null;
  agencia_favorecido?: string | null;
  conta_favorecido?: string | null;
  valor_centavos: number;
  /** `YYYY-MM-DD` — a edge recusa outro formato. */
  data_pagamento: string;
  tipo_pagamento?: string | null;
  seu_numero?: string | null;
}

export interface CnabRemessaResult {
  success: boolean;
  id: string;
  sequencial_arquivo: number;
  total_itens: number;
  total_centavos: number;
  integrity_hash: string;
}

export type TipoChavePix = 'cpf' | 'cnpj' | 'email' | 'telefone' | 'evp' | 'aleatoria';

export interface ItemPixLote {
  colaborador_id?: string | null;
  tipo_chave: TipoChavePix;
  chave_pix: string;
  valor_centavos: number;
  descricao?: string;
}

export interface PixLoteCriado {
  success: boolean;
  lote_id: string;
  exige_dupla_aprovacao: boolean;
  integrity_hash: string;
}

export interface PixLoteAprovacao {
  success: boolean;
  status: 'aprovado' | 'aprovado_parcial';
  aprovacoes: number;
}

/**
 * Códigos das duas edges traduzidos para o que o RH precisa ler. A mensagem da
 * edge é técnica; o usuário não pode ver "SEGREGATION_OF_DUTIES" na tela.
 */
const MENSAGENS_PAGAMENTO: Record<string, string> = {
  AAL2_REQUIRED: 'É necessário concluir a verificação em duas etapas (MFA) antes de gerar o pagamento.',
  AMOUNT_ABOVE_LIMIT: 'O valor total do lote passa do limite permitido. Divida o pagamento em lotes menores.',
  LIMIT_EXCEEDED: 'O lote tem itens demais. Divida o pagamento em lotes menores.',
  SEGREGATION_OF_DUTIES: 'Quem criou o lote não pode aprová-lo. Peça a aprovação a outro responsável.',
  ALREADY_APPROVED: 'Você já aprovou este lote.',
  ROLLBACK_FAILED:
    'O pagamento não foi concluído e o lote ficou em estado inconsistente. Acione o suporte com o código do erro.',
};

export function mensagemPagamento(error: unknown): string {
  if (error instanceof EdgeFunctionInvokeError) {
    if (error.code && MENSAGENS_PAGAMENTO[error.code]) return MENSAGENS_PAGAMENTO[error.code];
    if (error.status === 401) return 'Sua sessão expirou. Entre novamente para autorizar o pagamento.';
    if (error.status === 403) {
      return 'Sua conta não tem permissão para autorizar este pagamento.';
    }
    if (error.message) return error.message;
  }
  return error instanceof Error ? error.message : 'Não foi possível concluir o pagamento.';
}

const GERAR_GUIAS_TIPO = {
  darf: 'DARF',
  gps: 'GPS',
  fgts: 'FGTS',
  fgts_digital: 'FGTS_DIGITAL',
  todos: 'TODAS',
} as const;

/** Alerta de leitura em massa de dado pessoal (`pii_access_alerts`). */
export type AlertaPii = {
  id: string;
  user_id: string;
  usuario_nome: string | null;
  tabela: string;
  acao: string;
  janela: string;
  total_registros: number;
  created_at: string;
};

/** Linha de `login_lockouts` devolvida pela ação `listar_bloqueios`. */
export type BloqueioLogin = {
  id: string;
  identifier: string;
  identifier_type: string;
  attempts: number;
  is_locked: boolean;
  lockout_until: string | null;
  last_attempt: string;
};

/** Perfis que a tela de Usuários pode conceder no convite. */
export type PerfilConvidavel = 'admin' | 'gestor' | 'rh' | 'supervisor' | 'coordenador';

/** Última execução registrada em `auditoria` para uma rotina de manutenção. */
export type UltimaExecucaoRotina = {
  quando: string;
  por: string | null;
  linhas_afetadas: number | null;
};

/** Estado de uma rotina de manutenção: o cron do banco e o painel, separados. */
export type EstadoRotinaManutencao = {
  id: string;
  job_cron: string;
  cron_ativo: boolean | null;
  cron_schedule: string | null;
  cron_ultima_execucao: string | null;
  cron_ultimo_status: string | null;
  cron_ultimo_erro: string | null;
  ultima_execucao_manual: UltimaExecucaoRotina | null;
};

export type EstadoManutencao = {
  rotinas: EstadoRotinaManutencao[];
  /** `null` quando a contagem falhou — não é zero. */
  acesso_bancario_total: number | null;
  ninebox_total: number | null;
};

export type ResultadoRotinaManutencao = {
  rotina: string;
  /** `false` para função `void`: a tela não pode exibir "0 linhas" nesse caso. */
  devolve_contagem: boolean;
  linhas_afetadas: number | null;
  executado_em: string;
};

/** Linha de `dp_retention_policy` (política automática de retenção do `dp_audit_log`). */
export type PoliticaRetencaoAuditoriaEdge = {
  id: string;
  table_name: string;
  retention_days: number;
  action: string;
  dry_run: boolean;
  enabled: boolean;
  last_run_at: string | null;
  last_run_count: number | null;
  notes: string | null;
  target_columns: string[] | null;
};

/** Linha crua de `auditoria_acesso_bancario` (a máscara é aplicada no cliente). */
export type LinhaAcessoBancarioEdge = {
  id: string;
  action: string;
  table_name: string;
  record_id: string | null;
  campos: string[] | null;
  ip_address: string | null;
  user_id: string | null;
  created_at: string | null;
};

/** Linha de `ninebox_permissoes_homologacao`. */
export type LinhaNineboxEdge = {
  user_id: string;
  habilitado: boolean;
  criado_em: string;
  expira_em: string;
};

export const edgeFunctionsService = {
  /**
   * Convida uma pessoa nova (e-mail do Supabase Auth) e já cria o vínculo com
   * a empresa e o perfil inicial. A autorização é do banco: a função confere
   * `is_admin` com o JWT do chamador antes de qualquer ação.
   */
  convidarUsuario: async (params: { email: string; empresaId: string; role: PerfilConvidavel }) =>
    handleInvoke<{ user_id: string; email: string; empresa_id: string; role: PerfilConvidavel }>('admin-usuarios', {
      body: { acao: 'convidar', email: params.email, empresa_id: params.empresaId, role: params.role },
    }),

  /**
   * Bloqueia o acesso da pessoa. Não apaga o usuário: o histórico de assinatura
   * e de ponto aponta para o id e precisa sobreviver à saída.
   */
  desativarUsuario: async (params: { userId: string }) =>
    handleInvoke<{ user_id: string; bloqueado: boolean; papeis_removidos: string[] }>('admin-usuarios', {
      body: { acao: 'desativar', user_id: params.userId },
    }),

  /**
   * Contas travadas pelo contador de erro de senha. `login_lockouts` só tem
   * policy para service_role, então a tela não lê a tabela direto — nem com o
   * JWT de admin.
   */
  listarBloqueiosLogin: async () =>
    handleInvoke<{ bloqueios: BloqueioLogin[] }>('admin-usuarios', {
      body: { acao: 'listar_bloqueios' },
    }),

  /** Zera o contador e solta a conta na hora. */
  desbloquearLogin: async (params: { identifier: string; identifierType?: 'email' | 'ip' }) =>
    handleInvoke<{ identifier: string; desbloqueado: boolean }>('admin-usuarios', {
      body: {
        acao: 'desbloquear',
        identifier: params.identifier,
        identifier_type: params.identifierType ?? 'email',
      },
    }),

  /**
   * Política automática de retenção do `dp_audit_log` (os jobs do pg_cron
   * que chamam `dp_run_retention`). `dp_retention_policy` só tem policy de
   * `service_role`, então nem admin lê a tabela direto — nem com o JWT.
   */
  listarRetencaoAuditoria: async () =>
    handleInvoke<{ politicas: PoliticaRetencaoAuditoriaEdge[] }>('admin-retencao-auditoria', {
      body: { acao: 'listar' },
    }),

  /**
   * Alertas de leitura em massa de dado pessoal (LGPD art. 37).
   * `pii_access_alerts` está com RLS ligada e ZERO policies — a tabela só é
   * alcançável pelo service_role, dentro da função `auditoria` (que já exige
   * papel de RH/admin na empresa).
   */
  listarAlertasPii: async (params: { empresaId: string; limit?: number }) =>
    handleInvoke<{ alertas: AlertaPii[] }>('auditoria', {
      body: {
        action: 'alertas_pii',
        empresaId: params.empresaId,
        data: params.limit ? { limit: params.limit } : undefined,
      },
    }),

  /**
   * Contrata um empréstimo consignado. O valor da parcela e o teto de margem
   * (35% do salário) são calculados no servidor, em centavos inteiros — a tela
   * nunca manda parcela nem valor total, só o principal, a taxa e o prazo.
   */
  contratarConsignado: async (params: {
    empresaId: string;
    colaboradorId: string;
    convenioId?: string | null;
    instituicaoFinanceira: string;
    valorPrincipalCentavos: number;
    taxaJurosMensal: number;
    prazoMeses: number;
    observacoes?: string;
    /**
     * Chave estável por INTENÇÃO (ver `useIdempotencyKey`). A RPC
     * `qa145_criar_consignado_com_margem` serializa pedidos simultâneos do
     * mesmo colaborador por advisory lock, mas NÃO protege o retry que chega
     * depois do commit — e `emprestimos_consignados` só tem PK(id), sem
     * índice único que barre a duplicata. Com a chave, a edge reapresenta a
     * resposta anterior em vez de contratar um segundo empréstimo.
     */
    idempotencyKey?: string;
  }) =>
    handleInvoke<{
      success: boolean;
      id: string;
      parcela_centavos: number;
      valor_total_centavos: number;
    }>('emprestimo-consignado', {
      ...(params.idempotencyKey ? { headers: { 'Idempotency-Key': params.idempotencyKey } } : {}),
      body: {
        empresa_id: params.empresaId,
        colaborador_id: params.colaboradorId,
        convenio_id: params.convenioId ?? null,
        instituicao_financeira: params.instituicaoFinanceira,
        valor_principal_centavos: params.valorPrincipalCentavos,
        taxa_juros_mensal: params.taxaJurosMensal,
        prazo_meses: params.prazoMeses,
        ...(params.observacoes ? { observacoes: params.observacoes } : {}),
      },
    }),

  /** Dispara alertas automáticos no tenant selecionado. */
  dispararAlertasDP: async (empresaId: string) =>
    handleInvoke<{
      success: boolean;
      email_delivery: 'accepted' | 'not_configured' | 'no_recipients' | 'rejected' | 'not_needed';
      alertas_processados: number;
    }>('alertas-dp', { body: { empresaId } }),

  /**
   * Envia um relatório compatível com o contrato canônico da Edge Function.
   *
   * A função deliberadamente aceita um único destinatário: o backend valida
   * que ele pertence ao tenant, o que não é possível manter com uma lista de
   * strings sem multiplicar as verificações de autorização.
   */
  enviarRelatorioEmail: async (params: {
    tipoRelatorio:
      'lista_colaboradores' | 'folha_resumo' | 'ferias_proximas' | 'afastamentos_ativos' | 'indicadores_dp';
    formato: 'csv' | 'json';
    emailDestinatario: string;
    empresaId: string;
    competencia?: string;
  }) =>
    handleInvoke(
      'enviar-relatorio',
      {
        body: {
          tipoRelatorio: params.tipoRelatorio,
          formato: params.formato,
          emailDestinatario: params.emailDestinatario,
          parametros: {
            empresaId: params.empresaId,
            ...(params.competencia ? { competencia: params.competencia } : {}),
          },
        },
      },
      resendBreaker
    ),

  /** Gera guias DARF/GPS/FGTS via edge function — retry com idempotência. */
  gerarGuias: async (params: {
    empresaId: string;
    competencia: string;
    tipo: 'darf' | 'gps' | 'fgts' | 'fgts_digital' | 'todos';
  }) => {
    const idemKey = `gerar-guias:${params.empresaId}:${params.competencia}:${params.tipo}`;
    return retryWithIdempotency({
      // Contrato da edge (BodySchema strict em supabase/functions/gerar-guias/index.ts):
      // snake_case + tipo em maiúsculas ('todos' → 'TODAS').
      fn: () =>
        handleInvoke('gerar-guias', {
          body: {
            empresa_id: params.empresaId,
            competencia: params.competencia,
            tipo: GERAR_GUIAS_TIPO[params.tipo],
          },
        }),
      idempotencyKey: idemKey,
      onRetry: (a, d, e) => loggerService.warn('gerarGuias retry', { attempt: a, delayMs: d, error: e }),
    });
  },

  /** Gera guia FGTS Digital (GFD) via edge dedicada — retry com idempotência. */
  gerarGuiaFgtsDigital: async (params: {
    empresaId: string;
    competencia: string; // AAAA-MM
    tipo: 'mensal' | 'rescisorio' | 'complementar';
    valorTotalCentavos: number;
    vencimento: string; // AAAA-MM-DD
  }) => {
    const idemKey = `fgts-digital:${params.empresaId}:${params.competencia}:${params.tipo}`;
    return retryWithIdempotency<{ id: string; protocolo?: string } | undefined>({
      // Contrato snake_case da edge (BodySchema em supabase/functions/fgts-digital/index.ts).
      fn: () =>
        handleInvoke<{ success: boolean; id: string; protocolo: string; payload_sha256: string }>('fgts-digital', {
          // A chave viaja no header: a edge reapresenta a resposta anterior em
          // vez de reinserir a guia quando o retry chega depois do commit.
          headers: { 'Idempotency-Key': idemKey },
          body: {
            empresa_id: params.empresaId,
            competencia: params.competencia,
            tipo: params.tipo,
            valor_total_centavos: params.valorTotalCentavos,
            vencimento: params.vencimento,
          },
        }),
      idempotencyKey: idemKey,
      onRetry: (a, d, e) => loggerService.warn('gerarGuiaFgtsDigital retry', { attempt: a, delayMs: d, error: e }),
    });
  },

  /**
   * Gera a declaração DCTFWeb da competência (edge `dctfweb`): valida a
   * competência, soma os débitos em centavos, bloqueia duplicidade por
   * (empresa, competência) nos status ativos e audita com hash do payload.
   *
   * Sem retry automático: a edge não tem janela de idempotência por chave —
   * a trava é o índice único, que já devolve a declaração existente como
   * `duplicada: true`. Reenviar às cegas só trocaria o 201 por esse 200.
   */
  gerarDctfWeb: async (params: {
    empresaId: string;
    competencia: string; // AAAA-MM
    totalRemuneracaoCentavos: number;
    totalFgtsCentavos: number;
    debitos: { codigoReceita: string; descricao: string; valorCentavos: number }[];
  }) =>
    // Contrato snake_case da edge (bodySchema em supabase/functions/dctfweb/index.ts).
    handleInvoke<{
      success: boolean;
      id: string;
      total_debitos_centavos?: number;
      payload_sha256?: string;
      status?: string;
      duplicada?: boolean;
    }>('dctfweb', {
      body: {
        empresa_id: params.empresaId,
        competencia: params.competencia,
        total_remuneracao_centavos: params.totalRemuneracaoCentavos,
        total_fgts_centavos: params.totalFgtsCentavos,
        debitos: params.debitos.map((d) => ({
          codigo_receita: d.codigoReceita,
          descricao: d.descricao,
          valor_centavos: d.valorCentavos,
        })),
      },
    }),

  /** Processa ponto do período — retry com idempotência.
   *  QA-239: o lote é fatiado no servidor (200 pares dia × colaborador por
   *  invocação). Repetimos enquanto a resposta trouxer `proximo`, senão o
   *  período ficaria apurado só até a primeira fatia. */
  processarPonto: async (params: { empresaId: string; dataInicio: string; dataFim: string }) => {
    // Chave por CLIQUE: um novo processamento deliberado deve reapurar (novas
    // batidas podem ter entrado); a chave estável só serve para deduplicar
    // retries dentro desta mesma tentativa.
    const idemKey = `processar-ponto:${params.empresaId}:${params.dataInicio}:${params.dataFim}:${crypto.randomUUID()}`;
    const primeira = await retryWithIdempotency({
      // A chave viaja no body — sem ela o beginIdempotency do edge não enxerga
      // os retries desta tentativa (mesmo padrão de calcularFolha).
      fn: () => handleInvoke('processar-ponto', { body: { ...params, idempotency_key: idemKey } }),
      idempotencyKey: idemKey,
    });
    const resposta = primeira as { concluido?: boolean; proximo?: { dataRef: string; cursor: string | null } } | null;
    if (!resposta || resposta.concluido !== false || !resposta.proximo) return primeira;

    let proximo = resposta.proximo;
    let acumulado = resposta;
    // Teto de fatias: 31 dias × 50.000 colaboradores / 200 = 7.750. Acima disso
    // a função está devolvendo cursor inválido e parar é melhor que girar.
    for (let fatia = 0; fatia < 8000; fatia++) {
      const chaveFatia = `${idemKey}:${fatia}`;
      const r = (await retryWithIdempotency({
        fn: () =>
          handleInvoke('processar-ponto', {
            body: { ...params, ...proximo, idempotency_key: chaveFatia },
          }),
        idempotencyKey: chaveFatia,
      })) as { concluido?: boolean; proximo?: { dataRef: string; cursor: string | null } } | null;
      if (!r) throw new Error('processar-ponto: resposta vazia na retomada do lote');
      acumulado = { ...acumulado, ...r };
      if (r.concluido !== false || !r.proximo) return acumulado;
      proximo = r.proximo;
    }
    throw new Error('processar-ponto: lote não concluiu dentro do teto de fatias');
  },

  /** Calcula férias — retry com idempotência. */
  calcularFerias: async (params: {
    salario_base: number;
    dias_ferias?: number;
    dias_abono?: number;
    dependentes_irrf?: number;
    colaborador_id?: string;
    periodo_aquisitivo_id?: string;
    /** Com o id, a função grava o resultado na solicitação de férias. */
    ferias_id?: string;
    /** AAAA-MM do gozo: define a tabela de INSS e IRRF. */
    competencia?: string;
    /** Horas dos meses do período anteriores ao ponto, informadas pelo RH. */
    horas_sem_ponto?: { he50: number; he100: number; noturno: number };
  }) => {
    const idemKey = `calcular-ferias:${params.colaborador_id ?? 'anon'}:${Date.now()}`;
    return retryWithIdempotency({
      fn: () => handleInvoke('calcular-ferias', { body: params }),
      idempotencyKey: idemKey,
    });
  },

  /** Calcula folha via edge function server-side com resiliência + idempotência.
   *  A `idempotencyKey` viaja no body (o CORS já aceita header, mas body é mais robusto
   *  contra proxies que removem headers custom em preflights antigos). */
  calcularFolha: async (params: { empresaId: string; competencia: string; idempotencyKey?: string }) =>
    handleInvoke('calcular-folha', {
      body: {
        empresa_id: params.empresaId,
        competencia: params.competencia,
        ...(params.idempotencyKey ? { idempotency_key: params.idempotencyKey } : {}),
      },
    }),

  /** Calcula rescisão via edge function */
  calcularRescisao: async (params: {
    salario_base: number;
    data_admissao: string;
    data_desligamento: string;
    tipo_rescisao: string;
    aviso_previo: string;
    saldo_fgts: number;
    ferias_vencidas: boolean;
    dependentes_irrf: number;
    dias_aviso_nao_cumpridos?: number;
    data_fim_contrato?: string;
    termino_iniciativa?: 'empregador' | 'empregado' | 'natural';
    data_pagamento?: string;
    /** Art. 480 CLT: perdas reais apuradas do empregador (teto = art. 479). */
    indenizacao_art_480_prejuizo?: number;
    /** 13º do ano já pago; obrigatório para não pagar de novo. */
    decimo_terceiro_pago: { primeira: number; segunda: number };
  }) => handleInvoke<{ resultado?: RescisaoResult }>('calcular-rescisao', { body: params }),

  /**
   * Exportação server-side. O contrato da edge é `{ action, format, empresaId,
   * filters }` (supabase/functions/exportacao/index.ts:14-23); o payload antigo
   * em português era rejeitado com 400 e nenhuma tela chegava a chamar.
   */
  exportarDados: async (params: {
    action: 'colaboradores' | 'folha';
    format?: 'csv' | 'json';
    empresaId?: string;
    filters?: { status?: string; competencia?: string };
  }) => handleInvoke('exportacao', { body: params }),

  /**
   * Health check do sistema. A edge `healthcheck` responde **somente GET**
   * (`supabase/functions/healthcheck/index.ts:11`) enquanto `functions.invoke`
   * é sempre POST — toda sonda do cabeçalho, do dashboard e de
   * `/admin/diagnostico-migracao` voltava 405 e o cartão "Status do Sistema"
   * caía em erro. `fetch` direto no mesmo gateway (`functionUrl` já resolve o
   * proxy do dev server) usa o contrato real da função.
   *
   * Sem `genericBreaker` de propósito: a sonda é observação de saúde — se ela
   * abrisse o breaker compartilhado, uma indisponibilidade detectada passaria a
   * bloquear as chamadas reais que o breaker protege.
   */
  healthcheck: async () => {
    const headers: Record<string, string> = {
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
    };
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;

    const resposta = await fetch(functionUrl('healthcheck'), { method: 'GET', headers });
    const corpo: unknown = await resposta.json().catch(() => undefined);
    if (!resposta.ok) {
      const detalhe = corpo as { error?: { code?: string; message?: string } } | undefined;
      throw new EdgeFunctionInvokeError(detalhe?.error?.message || `Falha no healthcheck (HTTP ${resposta.status})`, {
        status: resposta.status,
        code: detalhe?.error?.code,
      });
    }
    return corpo;
  },

  /** Limpeza de dados expirados */
  limpezaDados: async () => handleInvoke('limpeza', { body: {} }),

  /**
   * Backup server-side em arquivo (bucket `backups`, SHA-256 conferido). A edge
   * `backup` só contava linhas e respondia "concluído". holerites e documentos
   * ficam fora: no canônico não têm empresa_id, e a exportação é por empresa.
   */
  backupServidor: async (empresaId: string) =>
    handleInvoke('backup-automatico', {
      body: {
        action: 'run',
        empresaId,
        tables: [
          'colaboradores',
          'folhas_pagamento',
          'ferias',
          'afastamentos',
          'departamentos',
          'cargos',
          'admissoes',
          'desligamentos',
          'batidas_ponto',
          'beneficios',
          'esocial_eventos',
          'guias_fgts',
          'guias_inss',
        ],
      },
    }),

  /** OCR de documentos via AI (bucket restrito a documentos/documentos-admissao) */
  ocrDocumento: async (params: {
    bucket: 'documentos' | 'documentos-admissao';
    filePath: string;
    documentType?: 'cpf' | 'rg' | 'ctps' | 'comprovante_endereco';
  }) => handleInvoke('OCR', { body: params }),

  /** Métricas do sistema */
  metricas: async (empresaId: string) => handleInvoke('metricas', { body: { empresaId } }),

  /** Notificações */
  enviarNotificacao: async (params: {
    action: 'enviar' | 'listar';
    empresaId?: string;
    tipo?: string;
    destinatarios?: { user_id: string }[];
    assunto?: string;
    conteudo?: string;
  }) => handleInvoke('notificacao', { body: params }),

  /** Processar agendamentos de relatórios */
  processarAgendamentos: async () => handleInvoke('processar-agendamentos', { body: {} }),

  /** Gerar holerite server-side */
  gerarHolerite: async (params: { colaboradorId: string; competencia: string }) =>
    handleInvoke('gerar-holerite', { body: params }),

  /** Assinatura digital */
  assinaturaDigital: async (params: {
    action: 'verificar' | 'assinar' | 'listar';
    tokenId?: string;
    /** Token do link de admissão: obrigatório em verificar e assinar. */
    token?: string;
    admissaoId?: string;
    assinaturaBase64?: string;
    ipAddress?: string;
  }) => handleInvoke('assinaturaDigital', { body: params }),

  /** Cache de dados */
  cache: async (params: {
    action: 'get' | 'set' | 'invalidate' | 'query_cached' | 'stats';
    key?: string;
    ttlSeconds?: number;
    table?: string;
    query?: Record<string, unknown>;
  }) => handleInvoke('cache', { body: params }),

  /** Criptografia */
  criptografia: async (params: {
    action: 'encrypt' | 'decrypt' | 'hash' | 'generate_token';
    data?: unknown;
    password?: string;
  }) => handleInvoke('criptografia', { body: params }),

  /** Importação de dados */
  importacao: async (params: {
    action: 'validar' | 'importar' | 'template';
    tabela: string;
    formato?: 'csv' | 'json';
    csvContent?: string;
    dados?: unknown;
    empresaId?: string;
  }) => handleInvoke('importacao', { body: params }),

  /** Verifica rate limit */
  checkRateLimit: async (key: string, limit = 100, windowSeconds = 60) =>
    handleInvoke('rateLimit', { body: { key, limit, window_seconds: windowSeconds } }),

  /** Solicita adiantamento salarial: o backend aplica o teto % do salário e 1 por competência. */
  solicitarAdiantamentoSalarial: async (params: {
    empresa_id: string;
    colaborador_id: string;
    valor_centavos: number;
    competencia: string;
    motivo?: string;
  }) => handleInvoke<{ success: boolean; id: string }>('adiantamento-salarial', { body: params }),

  /**
   * Reserva e audita uma remessa CNAB. Não devolve o arquivo: devolve o
   * `sequencial_arquivo` que o cliente usa para numerar o header/trailer.
   * `idempotencyKey` deve ser estável por (empresa, folha) para que um clique
   * repetido não gere duas remessas.
   */
  cnabRemessa: async (params: {
    empresaId: string;
    bancoCodigo: string;
    itens: ItemCnabRemessa[];
    idempotencyKey?: string;
  }) =>
    handleInvoke<CnabRemessaResult>('cnab-remessa', {
      body: {
        empresa_id: params.empresaId,
        banco_codigo: params.bancoCodigo,
        itens: params.itens,
        ...(params.idempotencyKey ? { idempotency_key: params.idempotencyKey } : {}),
      },
    }),

  /** Cria o lote PIX. A aprovação é sempre de outra pessoa (segregação de funções). */
  pixLote: async (params: {
    empresaId: string;
    itens: ItemPixLote[];
    valorTotalCentavos: number;
    idempotencyKey?: string;
  }) =>
    handleInvoke<PixLoteCriado>('pix-lote', {
      body: {
        action: 'criar',
        empresa_id: params.empresaId,
        itens: params.itens,
        valor_total_centavos: params.valorTotalCentavos,
        ...(params.idempotencyKey ? { idempotency_key: params.idempotencyKey } : {}),
      },
    }),

  /** Aprova um lote PIX já criado. Acima do limite, são necessárias duas aprovações. */
  aprovarPixLote: async (params: { loteId: string }) =>
    handleInvoke<PixLoteAprovacao>('pix-lote', { body: { action: 'aprovar', lote_id: params.loteId } }),

  /** Verifica conexão com banco externo */
  checkExternalDb: async () =>
    handleInvoke('external-db-bridge', { body: { action: 'select', table: 'empresas', limit: 1 } }),

  /**
   * Estado das rotinas de manutenção (cron do banco + execuções pelo painel) e
   * a contagem das duas trilhas que o navegador não lê. Exige admin na edge.
   */
  estadoManutencao: async () =>
    handleInvoke<EstadoManutencao>('manutencao-observabilidade', { body: { acao: 'estado' } }),

  /**
   * Executa UMA rotina de manutenção agora. Só é chamada depois de confirmação
   * explícita na tela: a edge não tem agendador e nada aqui roda sozinho.
   */
  executarRotinaManutencao: async (params: { rotina: string }) =>
    handleInvoke<ResultadoRotinaManutencao>('manutencao-observabilidade', {
      body: { acao: 'executar_rotina', rotina: params.rotina },
    }),

  /**
   * Trilha de acesso a dado bancário. `auditoria_acesso_bancario` não tem
   * GRANT de SELECT para `authenticated`, por isso a leitura é pela edge — que
   * registra em `auditoria` quem abriu, e só então devolve as linhas.
   */
  listarAcessoBancario: async (params: { limite?: number } = {}) =>
    handleInvoke<{ linhas: LinhaAcessoBancarioEdge[] }>('manutencao-observabilidade', {
      body: { acao: 'acesso_bancario', ...(params.limite ? { limite: params.limite } : {}) },
    }),

  /** Permissões de homologação do Nine Box (tabela com RLS ligada e zero policies). */
  listarNineboxHomologacao: async () =>
    handleInvoke<{ linhas: LinhaNineboxEdge[] }>('manutencao-observabilidade', {
      body: { acao: 'ninebox_homologacao' },
    }),
};
