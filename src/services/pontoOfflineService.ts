import { supabase } from '@/integrations/supabase/client';
import { cifrarCompativel, decifrarCompativel } from '@/utils/cofreLocal';
import { sha256Hex } from '@/utils/hashSeguro';
import { loggerService } from './loggerService';

const PONTO_OFFLINE_STORAGE_KEY = 'ponto_offline_queue';

/**
 * Mesmo limite de `processar-ponto-offline/index.ts` (413 PAYLOAD_TOO_LARGE
 * acima de 100 registros). Os dois números andam juntos: subir aqui sem subir
 * lá troca o envio por 413.
 */
export const TAMANHO_LOTE = 100;

async function getCryptoKey(): Promise<string> {
  const sessionData = sessionStorage.getItem('sb-session-id') || '';
  const userAgent = navigator.userAgent || '';
  return (await sha256Hex(`ponto-offline:${sessionData}:${userAgent}`)).slice(0, 32);
}
// seguranca--0034 (C49): chave da versao anterior do cofre local. NAO e chave
// de leitura do sistema — existe apenas para a virada. Toda fila legivel com
// ela e RE-CIFRADA com a chave derivada da sessao na primeira leitura
// (`migrarFilaLegada`), e o dado sai do aparelho protegido so por essa chave
// derivavel (que nunca vai para o servidor) na proxima gravação.
const LEGACY_KEY = 'lovable-ponto-secure-v1';

async function decryptQueue(stored: string): Promise<OfflineRegistro[]> {
  const chaveAtual = await getCryptoKey();
  try {
    return JSON.parse(await decifrarCompativel(stored, chaveAtual));
  } catch {
    try {
      const fila = JSON.parse(await decifrarCompativel(stored, LEGACY_KEY)) as OfflineRegistro[];
      // Re-cifra imediatamente: a partir daqui a fila deixa de depender da
      // chave legada (que estava no bundle, logo e publica).
      await migrarFilaLegada(fila, chaveAtual);
      return fila;
    } catch {
      return [];
    }
  }
}

/** Re-grava a fila com a chave da sessao. Falha de storage nao derruba a leitura. */
async function migrarFilaLegada(fila: OfflineRegistro[], chaveAtual: string): Promise<void> {
  try {
    localStorage.setItem(PONTO_OFFLINE_STORAGE_KEY, await cifrarCompativel(JSON.stringify(fila), chaveAtual));
    loggerService.warn('Fila offline de ponto migrada da chave legada', { registros: fila.length });
  } catch (e) {
    loggerService.error(
      'Falha ao migrar fila offline da chave legada',
      { registros: fila.length },
      e instanceof Error ? e : new Error(String(e))
    );
  }
}

async function encryptQueue(queue: OfflineRegistro[]): Promise<string> {
  return cifrarCompativel(JSON.stringify(queue), await getCryptoKey());
}

/**
 * Validade máxima de um registro na fila local (QA-054/FA-07). O aparelho que
 * nunca sincroniza não pode acumular foto de rosto e GPS para sempre.
 * Depois disto o registro é descartado e o descarte é logado (sem CPF/foto).
 */
export const RETENCAO_MAX_DIAS = 7;
export const RETENCAO_MAX_TENTATIVAS = 20;

/**
 * Decide o que sai da fila por validade. Função pura: o descarte é decidido aqui
 * e executado por quem chama, para que o teste não dependa de storage.
 * A data de referência é `criado_em`; registros gravados antes deste campo
 * existir caem no `timestamp` da batida, que nunca é posterior à entrada na
 * fila — o limite continua conservador.
 *
 * Batida recusada por permissão não vence: fica guardada, com o motivo, até quem
 * pode registrar entrar no aparelho. Passado o prazo, sai só a foto e a localização
 * dela (`semAnexo`), que é o que não pode acumular no aparelho.
 */
export function separarExpirados(
  fila: OfflineRegistro[],
  agoraMs: number = Date.now()
): { validos: OfflineRegistro[]; expirados: OfflineRegistro[]; semAnexo: string[] } {
  const limiteMs = RETENCAO_MAX_DIAS * 24 * 60 * 60 * 1000;
  const validos: OfflineRegistro[] = [];
  const expirados: OfflineRegistro[] = [];
  const semAnexo: string[] = [];
  for (const r of fila) {
    const referencia = Date.parse(r.criado_em || r.timestamp);
    const velho = Number.isFinite(referencia) && agoraMs - referencia > limiteMs;
    const tentativasDemais = (r.tentativas ?? 0) >= RETENCAO_MAX_TENTATIVAS;
    if (r.recusa) {
      const temAnexo = r.has_photo_in_idb || !!r.foto_base64 || r.latitude !== undefined || r.longitude !== undefined;
      validos.push(velho && temAnexo ? semFotoNemLocal(r) : r);
      if (velho && temAnexo) semAnexo.push(r.id);
    } else if (velho || tentativasDemais) expirados.push(r);
    else validos.push(r);
  }
  return { validos, expirados, semAnexo };
}

function semFotoNemLocal({
  latitude: _lat,
  longitude: _lng,
  precisao: _prec,
  foto_base64: _foto,
  has_photo_in_idb: _idb,
  ...r
}: OfflineRegistro): OfflineRegistro {
  return r;
}

/** Códigos de recusa que dependem de quem está logado, não da batida. */
const RECUSA_POR_PERMISSAO = new Set(['FORBIDDEN', 'TENANT_MISMATCH']);

/**
 * Item ponto-jorn-0278: teto de registros na fila local. Sem limite, um aparelho
 * que nunca sincroniza enche o localStorage e o `setItem` passa a lançar
 * QuotaExceededError, perdendo a batida silenciosamente. Ao estourar, os mais
 * antigos saem (a retenção de 7 dias já os descartaria) e o descarte é logado.
 */
export const FILA_MAX_REGISTROS = 500;

const PONTO_OFFLINE_QUARENTENA_PREFIX = 'ponto_offline_queue_corrompida_';
const QUARENTENA_MAX = 3;

/**
 * Guarda o blob ilegível em uma chave de quarentena antes de descartar a fila.
 * A marcação de ponto é obrigação legal: em vez de apagar em silêncio, preservamos
 * o conteúdo bruto para o suporte recuperar. Loga só o tamanho — o blob pode ter
 * CPF e foto (LGPD). Mantém no máximo `QUARENTENA_MAX` blobs para não estourar o
 * `localStorage`.
 */
function preservarFilaIlegivel(blob: string) {
  loggerService.error(
    '[OfflineSync] Fila local ilegível — preservada em quarentena',
    { bytes: blob.length },
    new Error('ponto_offline_queue não pôde ser descriptografada')
  );
  try {
    const chaves = Object.keys(localStorage)
      .filter((k) => k.startsWith(PONTO_OFFLINE_QUARENTENA_PREFIX))
      .sort();
    for (const antiga of chaves.slice(0, Math.max(0, chaves.length - (QUARENTENA_MAX - 1)))) {
      localStorage.removeItem(antiga);
    }
    localStorage.setItem(`${PONTO_OFFLINE_QUARENTENA_PREFIX}${Date.now()}`, blob);
  } catch (e) {
    loggerService.error(
      '[OfflineSync] Não foi possível gravar a quarentena da fila local',
      { bytes: blob.length },
      e instanceof Error ? e : new Error(String(e))
    );
  }
}

const PONTO_OFFLINE_LOCK_KEY = 'ponto_offline_sync_lock';
const PONTO_OFFLINE_WEB_LOCK = 'ponto-offline-sync';
const PONTO_OFFLINE_FILA_LOCK = 'ponto-offline-fila';
const LOCK_LEASE_MS = 60_000;
const LOCK_OWNER = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
let syncEmAndamento = false;
let ultimaVezNaFila: Promise<unknown> = Promise.resolve();

/**
 * Um ler-alterar-gravar da fila por vez, na aba (e entre abas, com Web Locks). Cifrar é assíncrono:
 * sem isto, a gravação de uma leitura velha apaga a batida feita no intervalo.
 * Não envolver chamada de rede nem chamar de dentro de outra trava da fila.
 */
function comFilaTravada<A extends unknown[], T>(fn: (...args: A) => Promise<T>) {
  return (...args: A): Promise<T> => {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (locks?.request) return locks.request(PONTO_OFFLINE_FILA_LOCK, () => fn(...args)) as Promise<T>;
    const vez = ultimaVezNaFila.then(() => fn(...args));
    ultimaVezNaFila = vez.catch(() => undefined);
    return vez;
  };
}

/**
 * Lock de origem para a fila: `localStorage` é compartilhado por todas as abas, então
 * o guard `isSyncing` de cada componente não basta. Lease curta e reivindicável quando
 * expira, senão uma aba fechada no meio travaria o sync para sempre.
 */
function adquirirLock(): boolean {
  const now = Date.now();
  const raw = localStorage.getItem(PONTO_OFFLINE_LOCK_KEY);
  if (raw) {
    try {
      const lock = JSON.parse(raw) as { owner: string; expiresAt: number };
      if (lock.expiresAt > now && lock.owner !== LOCK_OWNER) return false;
    } catch {
      // lock ilegível: treat como expirado, será sobrescrito abaixo
    }
  }
  localStorage.setItem(PONTO_OFFLINE_LOCK_KEY, JSON.stringify({ owner: LOCK_OWNER, expiresAt: now + LOCK_LEASE_MS }));
  // Confirma que ninguém sobrescreveu depois da nossa escrita.
  return (JSON.parse(localStorage.getItem(PONTO_OFFLINE_LOCK_KEY) || '{}') as { owner?: string }).owner === LOCK_OWNER;
}

function liberarLock() {
  try {
    const raw = localStorage.getItem(PONTO_OFFLINE_LOCK_KEY);
    if (raw && (JSON.parse(raw) as { owner: string }).owner === LOCK_OWNER) {
      localStorage.removeItem(PONTO_OFFLINE_LOCK_KEY);
    }
  } catch {
    localStorage.removeItem(PONTO_OFFLINE_LOCK_KEY);
  }
}

/** Remove da fila atual apenas os registros enviados nesta sincronização. */
async function removerEnviados(idsEnviados: string[]): Promise<{ restante: OfflineRegistro[]; restanteIds: string[] }> {
  const stored = localStorage.getItem(PONTO_OFFLINE_STORAGE_KEY);
  const atual = stored ? await decryptQueue(stored) : [];
  const restante = atual.filter((r) => !idsEnviados.includes(r.id));
  return { restante, restanteIds: restante.map((r) => r.id) };
}

/** Relê a fila e tira dela só o que foi enviado, junto com as fotos. */
const removerDaFilaEFotos = comFilaTravada(
  async (
    db: { keys?: (store: string) => Promise<IDBValidKey[]>; delete: (store: string, key: string) => Promise<void> },
    idsEnviados: string[]
  ) => {
    const { restante, restanteIds } = await removerEnviados(idsEnviados);
    // Limpar fotos do IndexedDB apenas dos itens enviados
    for (const id of idsEnviados) {
      if (restanteIds.includes(id)) continue;
      await db.delete('photos', id);
    }
    if (restante.length === 0) {
      localStorage.removeItem(PONTO_OFFLINE_STORAGE_KEY);
    } else {
      localStorage.setItem(PONTO_OFFLINE_STORAGE_KEY, await encryptQueue(restante));
    }
    await limparFotosOrfas(db, restanteIds);
  }
);

/**
 * Regrava a fila lendo o localStorage no momento da gravação: o que outra aba
 * enfileirou durante o await é preservado, e os registros que falharam no lote voltam.
 */
const gravarFilaPreservando = comFilaTravada(
  async (
    idsEnviados: string[],
    falhas: OfflineRegistro[],
    recusas: Map<string, NonNullable<OfflineRegistro['recusa']>>
  ) => {
    const stored = localStorage.getItem(PONTO_OFFLINE_STORAGE_KEY);
    const atual = stored ? await decryptQueue(stored) : [];
    const novas = atual.filter((r) => !idsEnviados.includes(r.id));
    const idsNovos = new Set(novas.map((r) => r.id));
    // Volta a versão que está na fila, não a do lote: a do lote leva a foto embutida
    // e devolveria foto e GPS que a saída do sistema acabou de retirar.
    const naFila = new Map(atual.map((r) => [r.id, r]));
    const restante = [...novas, ...falhas.filter((f) => !idsNovos.has(f.id)).map((f) => naFila.get(f.id) ?? f)].map(
      (r) => (recusas.has(r.id) ? { ...r, recusa: recusas.get(r.id) } : r)
    );
    if (restante.length === 0) {
      localStorage.removeItem(PONTO_OFFLINE_STORAGE_KEY);
    } else {
      localStorage.setItem(PONTO_OFFLINE_STORAGE_KEY, await encryptQueue(restante));
    }
  }
);

/** Apaga do IndexedDB as fotos de registros que não estão mais na fila. */
async function limparFotosOrfas(
  db: { keys?: (store: string) => Promise<IDBValidKey[]>; delete: (store: string, key: string) => Promise<void> },
  restanteIds: string[]
) {
  if (typeof db.keys !== 'function') return;
  const todas = (await db.keys('photos')) as string[];
  for (const key of todas) {
    if (!restanteIds.includes(key)) await db.delete('photos', key);
  }
}

export interface OfflineRegistro {
  id: string;
  tipo: 'entrada' | 'saida_almoco' | 'retorno_almoco' | 'saida';
  colaborador_id: string;
  empresa_id: string;
  timestamp: string;
  latitude?: number;
  longitude?: number;
  precisao?: number;
  dispositivoId: string;
  hash?: string;
  foto_base64?: string | null;
  has_photo_in_idb?: boolean;
  /** ISO do momento em que entrou na fila (base da validade máxima). */
  criado_em?: string;
  /** Quantas sincronizações já tentaram enviar este registro. */
  tentativas?: number;
  /** O servidor recusou por permissão: motivo mostrado na tela até alguém tratar. */
  recusa?: { motivo: string; em: string };
}

interface OfflineSyncResponse {
  success: boolean | number;
  success_count?: number;
  error_count?: number;
  errors?: number;
  details?: { id: string; error?: string; code?: string }[];
  /** Batidas recusadas porque o colaborador registra no relógio da unidade (não voltam à fila). */
  rejected_usa_relogio?: { id?: string }[];
  /** Batidas recusadas pelo relógio do servidor (futuro, formato inválido ou além de 30 dias) — não voltam à fila. */
  rejected_fora_da_janela?: { id?: string; code?: string }[];
  /** QA 204: payload fora do schema (campo errado, UUID malformado, tipo desconhecido) — recusa definitiva, não volta à fila. */
  rejected_invalid_payload?: { id?: string; code?: string; campo?: string }[];
  /** Viraram pedido de ajuste: saem da fila e esperam o RH ou o gestor. */
  aguardando_aprovacao?: { id?: string }[];
  /** Batidas antigas gravadas, mas marcadas para o RH conferir. */
  marcadas_para_conferencia?: { id?: string; atraso_horas?: number }[];
}

/** Aviso ao usuário quando batidas offline foram recusadas por ele usar o relógio da unidade. */
export function avisoRecusaRelogio(qtd: number): string {
  return `${qtd} batida(s) feita(s) sem internet não foram aceitas: seu ponto é registrado no relógio da unidade.`;
}

/**
 * Variante para o quiosque: a fila offline é compartilhada por vários colaboradores
 * e sincroniza em segundo plano, então quem lê o aviso na tela não é necessariamente
 * quem teve a batida recusada. Texto neutro, sem segunda pessoa.
 */
export function avisoRecusaRelogioQuiosque(qtd: number): string {
  return `${qtd} batida(s) offline não foram aceitas: o ponto desses colaboradores é registrado no relógio da unidade.`;
}

/**
 * Aviso ao usuário quando batidas offline caíram fora da janela aceita pelo
 * relógio do servidor (aparelho adiantado ou batida velha demais). Elas não
 * voltam para a fila: reenviar nunca passaria.
 */
export function avisoBatidaForaDaJanela(qtd: number): string {
  return `${qtd} batida(s) feita(s) sem internet não foram aceitas: a data/hora do aparelho ficou fora do prazo aceito (até 30 dias atrás e sem adiantar o relógio). Fale com o RH.`;
}

/** Variante para o quiosque: fila compartilhada, quem lê o aviso não é quem bateu. */
export function avisoBatidaForaDaJanelaQuiosque(qtd: number): string {
  return `${qtd} batida(s) offline não foram aceitas por estarem fora da janela de horário permitida.`;
}

/** Batida da própria pessoa feita sem internet: o horário é do aparelho, então alguém confere antes de valer. */
export function avisoBatidaAguardandoAprovacao(qtd: number): string {
  return `${qtd} batida(s) feita(s) sem internet foram enviadas para aprovação. Entram no ponto quando o RH ou o gestor aprovar.`;
}

/** Variante para o quiosque do aviso de batida retroativa. */
export function avisoBatidaRetroativaQuiosque(qtd: number): string {
  return `${qtd} batida(s) offline foram registradas com atraso e ficaram marcadas para conferência do RH.`;
}

/** Aviso quando batidas antigas foram gravadas, mas marcadas para conferência do RH. */
export function avisoBatidaRetroativa(qtd: number): string {
  return `${qtd} batida(s) sincronizada(s) com mais de 72 horas de atraso foram registradas e marcadas para conferência do RH.`;
}

/**
 * Lê a fila que vai ser enviada, aplicando a validade antes. Devolve a leitura
 * anterior ao descarte, como o envio sempre fez.
 */
const lerFilaParaEnvio = comFilaTravada(async (): Promise<{ queue: OfflineRegistro[]; ilegivel?: boolean }> => {
  const stored = localStorage.getItem(PONTO_OFFLINE_STORAGE_KEY);
  if (!stored) return { queue: [] };

  const lida = await decryptQueue(stored);
  if (!lida.length) {
    preservarFilaIlegivel(stored);
    localStorage.removeItem(PONTO_OFFLINE_STORAGE_KEY);
    return { queue: [], ilegivel: true };
  }

  // Validade máxima: o que passou de 7 dias (ou 20 tentativas) sai da fila.
  // O descarte é logado sem CPF/foto; a foto correspondente vai junto.
  const { validos, expirados, semAnexo } = separarExpirados(lida);
  if (semAnexo.length > 0) {
    localStorage.setItem(PONTO_OFFLINE_STORAGE_KEY, await encryptQueue(validos));
    try {
      const db = await pontoOfflineService.openDB();
      for (const id of semAnexo) await db.delete('photos', id);
    } catch {
      /* IndexedDB indisponível: o registro já não aponta para a foto */
    }
  }
  if (expirados.length > 0) {
    loggerService.error(
      '[OfflineSync] Registros descartados por validade maxima',
      { quantidade: expirados.length, dias: RETENCAO_MAX_DIAS, tentativas: RETENCAO_MAX_TENTATIVAS },
      new Error('ponto_offline_queue: registros fora da validade')
    );
    if (validos.length === 0) localStorage.removeItem(PONTO_OFFLINE_STORAGE_KEY);
    else localStorage.setItem(PONTO_OFFLINE_STORAGE_KEY, await encryptQueue(validos));
    try {
      const db = await pontoOfflineService.openDB();
      for (const r of expirados) await db.delete('photos', r.id);
    } catch {
      /* IndexedDB indisponível: o metadado já saiu, a foto órfã não é usada */
    }
  }
  return { queue: expirados.length > 0 && validos.length === 0 ? [] : lida };
});

/**
 * Corpo da sincronização, já sob o lock de origem. Fica fora do objeto exportado
 * para que `syncOfflineQueue` seja só o invólucro que adquire e libera o lock.
 */
async function executarSync(): Promise<{
  synced: number;
  errors: number;
  recusadasRelogio: number;
  foraDaJanela: number;
  retroativas: number;
  aguardandoAprovacao?: number;
  filaIlegivel?: boolean;
}> {
  if (!localStorage.getItem(PONTO_OFFLINE_STORAGE_KEY)) {
    return { synced: 0, errors: 0, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0 };
  }

  const { queue, ilegivel } = await lerFilaParaEnvio();
  if (ilegivel) {
    return { synced: 0, errors: 1, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0, filaIlegivel: true };
  }
  if (queue.length === 0) return { synced: 0, errors: 0, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0 };

  const idsEnviados = queue.map((r) => r.id);

  let synced = 0;
  let errors = 0;
  let recusadasRelogio = 0;
  let foraDaJanela = 0;
  let retroativas = 0;
  let aguardandoAprovacao = 0;
  const remaining: OfflineRegistro[] = [];
  const recusas = new Map<string, NonNullable<OfflineRegistro['recusa']>>();

  // Notificar monitoramento sobre início do sync
  await (
    await import('./pontoMonitorService')
  ).pontoMonitorService.logEvent('OFFLINE_SYNC_START', {
    queueSize: queue.length,
    timestamp: new Date().toISOString(),
  });

  // Re-anexar fotos do IndexedDB antes do sync
  const db = await pontoOfflineService.openDB();
  const queueWithPhotos = await Promise.all(
    queue.map(async (item) => {
      if (item.has_photo_in_idb) {
        const photo = await db.get('photos', item.id);
        return { ...item, foto_base64: photo };
      }
      return item;
    })
  );

  // 1. Enviar lote para a Edge Function de processamento.
  // A edge recusa (>100) com 413 e a fila inteira voltava sempre — QA 314 (CEN-23).
  // Sequencial e nunca Promise.all: a edge tem rate limit de 30 req/min e
  // paralelizar transformaria o 413 em 429.
  const fatias: OfflineRegistro[][] = [];
  for (let i = 0; i < queueWithPhotos.length; i += TAMANHO_LOTE) {
    fatias.push(queueWithPhotos.slice(i, i + TAMANHO_LOTE));
  }

  // Lote que falhou no transporte volta inteiro para a fila, junto com todas as
  // fatias que ainda não foram enviadas -- nunca perder batida por erro de rede.
  const falhaDeTransporte = (err: unknown, naoEnviados: OfflineRegistro[]) => {
    loggerService.error(
      '[OfflineSync] Falha na comunicação com o servidor',
      { queueLength: queue.length, naoEnviados: naoEnviados.length },
      err instanceof Error ? err : new Error(String(err))
    );
    remaining.push(...naoEnviados);
    errors += naoEnviados.length;
  };

  for (let f = 0; f < fatias.length; f++) {
    const fatia = fatias[f];
    let data: OfflineSyncResponse;
    try {
      const resposta = (await supabase.functions.invoke('processar-ponto-offline', {
        body: { registros: fatia },
      })) as { data: OfflineSyncResponse; error: { message: string } | null };
      if (resposta.error) throw resposta.error;
      data = resposta.data;
    } catch (err: unknown) {
      falhaDeTransporte(err, fatias.slice(f).flat());
      break;
    }

    if (!data?.success) {
      errors += fatia.length;
      remaining.push(...fatia);
      continue;
    }

    const paraAprovar = data.aguardando_aprovacao?.length ?? 0;
    aguardandoAprovacao += paraAprovar;
    synced += (data.success_count ?? Number(data.success)) - paraAprovar;
    recusadasRelogio += data.rejected_usa_relogio?.length ?? 0;
    foraDaJanela += data.rejected_fora_da_janela?.length ?? 0;
    retroativas += data.marcadas_para_conferencia?.length ?? 0;
    // Recusas definitivas (relógio da unidade, fora da janela ou payload inválido)
    // NÃO voltam à fila e não contam como erro: o servidor as recusou de propósito.
    const recusasDefinitivas =
      (data.rejected_usa_relogio?.length ?? 0) +
      (data.rejected_fora_da_janela?.length ?? 0) +
      (data.rejected_invalid_payload?.length ?? 0);
    errors += Math.max(0, (data.error_count || data.errors || 0) - recusasDefinitivas);

    // Mantém na fila apenas os registros desta fatia que falharam de verdade.
    const definitivas = new Set(
      [
        ...(data.rejected_usa_relogio ?? []),
        ...(data.rejected_fora_da_janela ?? []),
        ...(data.rejected_invalid_payload ?? []),
      ]
        .map((r) => r.id)
        .filter((id): id is string => !!id)
    );
    const failedIds = new Set((data.details ?? []).map((d) => d.id));
    for (const d of data.details ?? []) {
      if (d.code && RECUSA_POR_PERMISSAO.has(d.code)) {
        recusas.set(d.id, { motivo: d.error || 'Sem permissão para registrar', em: new Date().toISOString() });
      }
    }
    for (const item of fatia) {
      if (failedIds.has(item.id) && !definitivas.has(item.id)) remaining.push(item);
    }
  }

  const paraAprovacao = aguardandoAprovacao > 0 ? { aguardandoAprovacao } : {};
  if (synced === 0 && errors > 0 && remaining.length === fatias.flat().length) {
    // Nada entrou: a fila fica como está, só com o motivo de quem foi recusado.
    if (recusas.size > 0) await gravarFilaPreservando(idsEnviados, remaining, recusas);
    await (await import('./pontoMonitorService')).pontoMonitorService.trackOfflineSync(synced, errors);
    window.dispatchEvent(new Event('ponto-offline-updated'));
    return { synced, errors, recusadasRelogio, foraDaJanela, retroativas };
  }
  // Notificar monitoramento sobre conclusão
  await (await import('./pontoMonitorService')).pontoMonitorService.trackOfflineSync(synced, errors);

  if (
    remaining.length === 0 &&
    (synced > 0 || errors > 0 || recusadasRelogio > 0 || foraDaJanela > 0 || aguardandoAprovacao > 0)
  ) {
    await removerDaFilaEFotos(db, idsEnviados);
  } else if (remaining.length > 0) {
    // Limpar fotos apenas dos itens sincronizados
    const failedIds = remaining.map((r) => r.id);
    for (const item of queue) {
      if (!failedIds.includes(item.id)) {
        await db.delete('photos', item.id);
      }
    }
    await gravarFilaPreservando(idsEnviados, remaining, recusas);
  }
  window.dispatchEvent(new Event('ponto-offline-updated'));
  return { synced, errors, recusadasRelogio, foraDaJanela, retroativas, ...paraAprovacao };
}

export const pontoOfflineService = {
  openDB: async () => {
    const { openDB } = await import('idb');
    return openDB('ponto-offline-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('photos')) {
          db.createObjectStore('photos');
        }
      },
    });
  },

  generateIntegrityHash: async (
    data: Pick<OfflineRegistro, 'empresa_id' | 'colaborador_id' | 'timestamp' | 'tipo' | 'dispositivoId'>
  ): Promise<string> => {
    const payload = `${data.empresa_id}|${data.colaborador_id}|${data.timestamp}|${data.tipo}|${data.dispositivoId}`;
    return sha256Hex(payload);
  },

  queueRegistro: comFilaTravada(async (registro: Omit<OfflineRegistro, 'id'>) => {
    const db = await pontoOfflineService.openDB();
    const id = crypto.randomUUID();
    const hash = registro.hash || (await pontoOfflineService.generateIntegrityHash(registro));
    const entryWithId: OfflineRegistro = {
      ...registro,
      id,
      hash,
      criado_em: registro.criado_em || new Date().toISOString(),
      tentativas: registro.tentativas ?? 0,
    };

    // Armazenar foto no IndexedDB se existir (sem limite prático de tamanho)
    if (registro.foto_base64) {
      try {
        await db.put('photos', registro.foto_base64, id);
        // Não salvar o base64 no localStorage para economizar espaço
        entryWithId.foto_base64 = null;
        entryWithId.has_photo_in_idb = true;
      } catch (e) {
        loggerService.error(
          'Falha ao salvar foto no IndexedDB',
          { registroId: id },
          e instanceof Error ? e : undefined
        );
      }
    }

    // Recuperar fila atual do IndexedDB
    const tx = db.transaction('photos', 'readwrite');
    const store = tx.objectStore('photos');

    // Salvar o registro (metadados) em uma chave especial ou novo store
    // Para manter compatibilidade com o resto do código sem mudar a versão do DB agora:
    const stored = localStorage.getItem(PONTO_OFFLINE_STORAGE_KEY);
    let queue: OfflineRegistro[] = [];

    if (stored) {
      try {
        queue = await decryptQueue(stored);
      } catch (e) {
        preservarFilaIlegivel(stored);
        queue = [];
      }
    }

    queue.push(entryWithId);
    if (queue.length > FILA_MAX_REGISTROS) {
      const descartados = queue.length - FILA_MAX_REGISTROS;
      // Batida recusada por permissão é a última a sair: ela espera alguém tratar.
      // A que acabou de ser feita nunca sai: a tela já vai dizer que foi salva.
      let aDescartar = descartados;
      queue = queue.filter((r) => r === entryWithId || r.recusa || aDescartar-- <= 0);
      // Só sobraram recusadas além da nova: sai a mais antiga delas.
      if (aDescartar > 0) queue = queue.slice(aDescartar);
      loggerService.error(
        '[OfflineSync] Fila local acima do teto; registros mais antigos descartados',
        { descartados, teto: FILA_MAX_REGISTROS },
        new Error('ponto_offline_queue: teto de registros')
      );
    }
    const encrypted = await encryptQueue(queue);
    try {
      localStorage.setItem(PONTO_OFFLINE_STORAGE_KEY, encrypted);
    } catch (e) {
      // Cota esgotada: reduz a fila pela metade, tenta de novo e, se ainda
      // falhar, devolve erro ao chamador em vez de fingir que salvou.
      loggerService.error(
        '[OfflineSync] localStorage sem cota ao gravar a fila',
        { registros: queue.length },
        e instanceof Error ? e : new Error(String(e))
      );
      const reduzida = queue.slice(-Math.max(1, Math.floor(FILA_MAX_REGISTROS / 2)));
      localStorage.setItem(PONTO_OFFLINE_STORAGE_KEY, await encryptQueue(reduzida));
    }

    // Disparar evento customizado para notificar abas
    window.dispatchEvent(new Event('ponto-offline-updated'));

    return entryWithId;
  }),

  syncOfflineQueue: async (): Promise<{
    synced: number;
    errors: number;
    recusadasRelogio: number;
    foraDaJanela: number;
    retroativas: number;
    aguardandoAprovacao?: number;
    ignorado?: boolean;
    filaIlegivel?: boolean;
  }> => {
    // Mesma aba: `localStorage` é síncrono mas a checagem+escrita do lock não é atômica
    // entre awaits, então uma chamada local concorrente também precisa ser barrada.
    if (syncEmAndamento)
      return { synced: 0, errors: 0, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0, ignorado: true };
    syncEmAndamento = true;
    const executarComLockDeOrigem = async () => {
      // Outra aba já está sincronizando a mesma fila (localStorage compartilhado).
      if (!adquirirLock())
        return { synced: 0, errors: 0, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0, ignorado: true };
      try {
        return await executarSync();
      } finally {
        liberarLock();
      }
    };
    try {
      // Item ponto-jorn-0285: navigator.locks serializa as abas de verdade
      // (o lock em localStorage só reduz a corrida). Navegador sem a API cai
      // no lock de origem.
      const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
      if (locks?.request) {
        return await locks.request(PONTO_OFFLINE_WEB_LOCK, executarComLockDeOrigem);
      }
      return await executarComLockDeOrigem();
    } finally {
      syncEmAndamento = false;
    }
  },

  /**
   * Saída do sistema: a batida pendente continua no aparelho para ser enviada no
   * próximo acesso, mas sem foto de rosto e sem localização. Devolve quantas ficaram.
   */
  reterSomenteBatidas: comFilaTravada(async (): Promise<number> => {
    let retidas = 0;
    const stored = localStorage.getItem(PONTO_OFFLINE_STORAGE_KEY);
    if (stored) {
      const fila = await decryptQueue(stored);
      if (fila.length === 0) {
        preservarFilaIlegivel(stored);
        localStorage.removeItem(PONTO_OFFLINE_STORAGE_KEY);
      } else {
        const minima = fila.map(semFotoNemLocal);
        localStorage.setItem(PONTO_OFFLINE_STORAGE_KEY, await encryptQueue(minima));
        retidas = minima.length;
      }
    }
    try {
      // `clear` e não `deleteDatabase`: com conexão aberta nesta aba o delete fica
      // bloqueado e trava a próxima abertura do banco.
      const db = await pontoOfflineService.openDB();
      await db.clear('photos');
    } catch {
      /* IndexedDB indisponível: não há foto guardada */
    }
    return retidas;
  }),

  getQueueSize: async (): Promise<number> => {
    const stored = localStorage.getItem(PONTO_OFFLINE_STORAGE_KEY);
    if (!stored) return 0;
    try {
      const queue = await decryptQueue(stored);
      return queue.length;
    } catch (e) {
      return 0;
    }
  },

  /** Batidas recusadas por permissão que esperam alguém tratar. */
  getRecusadas: async (): Promise<OfflineRegistro[]> => {
    const stored = localStorage.getItem(PONTO_OFFLINE_STORAGE_KEY);
    return stored ? (await decryptQueue(stored)).filter((r) => r.recusa) : [];
  },
};
