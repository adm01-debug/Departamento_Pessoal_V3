import { supabase } from '@/integrations/supabase/client';
import { bitrixBreaker, resendBreaker, genericBreaker } from '@/lib/circuitBreaker';
import { retryWithIdempotency } from '@/lib/retry';
import { CSRF_HEADER_NAME, getCsrfToken } from '@/lib/csrf';
import { loggerService } from '@/services/loggerService';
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

export class EdgeFunctionInvokeError extends Error {
  readonly status?: number;
  readonly code?: string;

  constructor(message: string, options: { status?: number; code?: string; cause?: unknown } = {}) {
    super(message, { cause: options.cause });
    this.name = 'EdgeFunctionInvokeError';
    this.status = options.status;
    this.code = options.code;
  }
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
        // createErrorResponse (_shared/contract.ts) responde `{ error: { code, message } }`.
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

const GERAR_GUIAS_TIPO = {
  darf: 'DARF',
  gps: 'GPS',
  fgts: 'FGTS',
  fgts_digital: 'FGTS_DIGITAL',
  todos: 'TODAS',
} as const;

export const edgeFunctionsService = {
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

  /** Processa ponto do período — retry com idempotência. */
  processarPonto: async (params: { empresaId: string; dataInicio: string; dataFim: string }) => {
    // Chave por CLIQUE: um novo processamento deliberado deve reapurar (novas
    // batidas podem ter entrado); a chave estável só serve para deduplicar
    // retries dentro desta mesma tentativa.
    const idemKey = `processar-ponto:${params.empresaId}:${params.dataInicio}:${params.dataFim}:${crypto.randomUUID()}`;
    return retryWithIdempotency({
      // A chave viaja no body — sem ela o beginIdempotency do edge não enxerga
      // os retries desta tentativa (mesmo padrão de calcularFolha).
      fn: () => handleInvoke('processar-ponto', { body: { ...params, idempotency_key: idemKey } }),
      idempotencyKey: idemKey,
    });
  },

  /** Calcula férias — retry com idempotência. */
  calcularFerias: async (params: {
    salario_base: number;
    dias_ferias?: number;
    dias_abono?: number;
    dependentes_irrf?: number;
    colaborador_id?: string;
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
  }) => handleInvoke<{ resultado?: RescisaoResult }>('calcular-rescisao', { body: params }),

  /** Exportação server-side */
  exportarDados: async (params: { tabela: string; formato: 'csv' | 'json'; filtros?: Record<string, unknown> }) =>
    handleInvoke('exportacao', { body: params }),

  /** Health check do sistema */
  healthcheck: async () => handleInvoke('healthcheck', { body: {} }),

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

  /** Sincronizar Bitrix24 */
  sincronizarBitrix: async (params: {
    action: 'sync_departamentos' | 'sync_colaboradores' | 'sync_cargos' | 'sync_all' | 'status';
  }) => handleInvoke('sincronizar-bitrix', { body: params }, bitrixBreaker),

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

  /** Verifica conexão com banco externo */
  checkExternalDb: async () =>
    handleInvoke('external-db-bridge', { body: { action: 'select', table: 'empresas', limit: 1 } }),
};
