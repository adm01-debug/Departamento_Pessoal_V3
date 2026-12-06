/**
 * colaboradores-api (RB-006, evento #39 / V4-14): leitura ASSINADA de
 * colaboradores, departamentos e cargos do DP V3 pelos outros sistemas, no
 * lugar da chave de administrador do DP (Sentinela, Hello #636, Estoki #694).
 *
 * Mesma assinatura da malha de eventos (kit do promo-tarefas, RB-004):
 *   x-timestamp: <segundos>   x-webhook-signature: sha256=<HMAC-SHA256 hex de "<x-timestamp>.<corpo>">
 * janela de 5 min; vários segredos separados por vírgula = rotação; sem
 * segredo a edge recusa tudo.
 *
 * Corpo (POST, JSON):
 *   { "acao": "colaboradores", "empresa_id"?, "desde"?, "apos_id"?, "limite"? (1–500),
 *     "ids"? (até 100 uuids), "apenas_ativos"? }
 *   { "acao": "departamentos" | "cargos", "empresa_id"? }
 * Resposta: { ok: true, acao, itens: [...], proxima?: { desde, apos_id } }.
 * O recorte é o mesmo do evento (função `colaborador_contrato`): sem CPF,
 * salário, endereço, telefone, conta ou PIX.
 */
import { json, lerPostAssinado, UUID } from '../_shared/promo-tarefas/http.ts';

export const LIMITE_PADRAO = 200;
export const LIMITE_MAXIMO = 500;
export const MAX_IDS = 100;

export type Pedido =
  | {
      acao: 'colaboradores';
      empresa_id: string | null;
      desde: string | null;
      apos_id: string | null;
      limite: number;
      ids: string[] | null;
      apenas_ativos: boolean;
    }
  | { acao: 'departamentos' | 'cargos'; empresa_id: string | null };

const CAMPOS: Record<string, string[]> = {
  colaboradores: ['acao', 'empresa_id', 'desde', 'apos_id', 'limite', 'ids', 'apenas_ativos'],
  departamentos: ['acao', 'empresa_id'],
  cargos: ['acao', 'empresa_id'],
};

function uuidOuNulo(v: unknown): string | null | undefined {
  if (v === undefined || v === null) return null;
  return typeof v === 'string' && UUID.test(v) ? v.toLowerCase() : undefined;
}

/** Contrato estrito: campo desconhecido ou fora do formato = 400. */
export function lerPedido(corpo: Record<string, unknown>): { pedido: Pedido } | { erro: string } {
  const acao = corpo.acao;
  if (typeof acao !== 'string' || !(acao in CAMPOS)) return { erro: 'acao_invalida' };
  const extra = Object.keys(corpo).find((k) => !CAMPOS[acao].includes(k));
  if (extra) return { erro: `campo_desconhecido:${extra}` };

  const empresa_id = uuidOuNulo(corpo.empresa_id);
  if (empresa_id === undefined) return { erro: 'empresa_id_invalido' };
  if (acao !== 'colaboradores') return { pedido: { acao: acao as 'departamentos' | 'cargos', empresa_id } };

  let desde: string | null = null;
  if (corpo.desde !== undefined && corpo.desde !== null) {
    if (typeof corpo.desde !== 'string' || Number.isNaN(Date.parse(corpo.desde))) return { erro: 'desde_invalido' };
    desde = corpo.desde;
  }
  const apos_id = uuidOuNulo(corpo.apos_id);
  if (apos_id === undefined) return { erro: 'apos_id_invalido' };
  if (apos_id && !desde) return { erro: 'apos_id_sem_desde' };

  let limite = LIMITE_PADRAO;
  if (corpo.limite !== undefined && corpo.limite !== null) {
    if (typeof corpo.limite !== 'number' || !Number.isInteger(corpo.limite) || corpo.limite < 1 || corpo.limite > LIMITE_MAXIMO) {
      return { erro: 'limite_invalido' };
    }
    limite = corpo.limite;
  }

  let ids: string[] | null = null;
  if (corpo.ids !== undefined && corpo.ids !== null) {
    if (!Array.isArray(corpo.ids) || corpo.ids.length === 0 || corpo.ids.length > MAX_IDS) return { erro: 'ids_invalidos' };
    const lidos = corpo.ids.map((v) => uuidOuNulo(v));
    if (lidos.some((v) => !v)) return { erro: 'ids_invalidos' };
    ids = lidos as string[];
  }

  if (corpo.apenas_ativos !== undefined && typeof corpo.apenas_ativos !== 'boolean') return { erro: 'apenas_ativos_invalido' };

  return {
    pedido: { acao: 'colaboradores', empresa_id, desde, apos_id, limite, ids, apenas_ativos: corpo.apenas_ativos === true },
  };
}

/** Nome da função SQL (service_role) e argumentos de cada ação. */
export function chamadaDoPedido(p: Pedido): { fn: string; args: Record<string, unknown> } {
  if (p.acao !== 'colaboradores') return { fn: `${p.acao}_leitura`, args: { p_empresa_id: p.empresa_id } };
  return {
    fn: 'colaboradores_leitura',
    args: {
      p_empresa_id: p.empresa_id,
      p_desde: p.desde,
      p_apos_id: p.apos_id,
      p_limite: p.limite,
      p_ids: p.ids,
      p_apenas_ativos: p.apenas_ativos,
    },
  };
}

export interface ClienteRpc {
  // deno-lint-ignore no-explicit-any
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: any; error: any }>;
}

export function criarHandler(opts: {
  segredos: string[];
  cliente: ClienteRpc;
  agoraMs?: () => number;
  logErro?: (...args: unknown[]) => void;
}): (req: Request) => Promise<Response> {
  return async (req) => {
    const lido = await lerPostAssinado(req, opts.segredos, opts.agoraMs?.());
    if ('resposta' in lido) return lido.resposta;
    const r = lerPedido(lido.corpo);
    if ('erro' in r) return json({ erro: r.erro }, 400);

    const { fn, args } = chamadaDoPedido(r.pedido);
    const { data, error } = await opts.cliente.rpc(fn, args);
    if (error) {
      (opts.logErro ?? console.error)('colaboradores-api: falha na leitura', fn, error?.message ?? error);
      return json({ erro: 'falha_na_leitura' }, 500);
    }
    const itens = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
    const resposta: Record<string, unknown> = { ok: true, acao: r.pedido.acao, itens };
    // Página cheia: devolve o cursor da próxima (lista por ids não pagina).
    if (r.pedido.acao === 'colaboradores' && !r.pedido.ids && itens.length === r.pedido.limite) {
      const ultimo = itens[itens.length - 1];
      resposta.proxima = { desde: ultimo.atualizado_em, apos_id: ultimo.colaborador_id };
    }
    return json(resposta);
  };
}
