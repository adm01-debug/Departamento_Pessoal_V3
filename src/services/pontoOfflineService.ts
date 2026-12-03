import { supabase } from '@/integrations/supabase/client';
import CryptoJS from 'crypto-js';
import { loggerService } from './loggerService';

const PONTO_OFFLINE_STORAGE_KEY = 'ponto_offline_queue';

function getCryptoKey(): string {
  const sessionData = sessionStorage.getItem('sb-session-id') || '';
  const userAgent = navigator.userAgent || '';
  return CryptoJS.SHA256(`ponto-offline:${sessionData}:${userAgent}`).toString().slice(0, 32);
}
const LEGACY_KEY = 'lovable-ponto-secure-v1';

function decryptQueue(stored: string): OfflineRegistro[] {
  try {
    const bytes = CryptoJS.AES.decrypt(stored, getCryptoKey());
    return JSON.parse(bytes.toString(CryptoJS.enc.Utf8));
  } catch {
    try {
      const bytes = CryptoJS.AES.decrypt(stored, LEGACY_KEY);
      return JSON.parse(bytes.toString(CryptoJS.enc.Utf8));
    } catch {
      return [];
    }
  }
}

function encryptQueue(queue: OfflineRegistro[]): string {
  return CryptoJS.AES.encrypt(JSON.stringify(queue), getCryptoKey()).toString();
}

/** Remove da fila atual apenas os registros enviados nesta sincronização. */
function removerEnviados(idsEnviados: string[]): { restante: OfflineRegistro[]; restanteIds: string[] } {
  const stored = localStorage.getItem(PONTO_OFFLINE_STORAGE_KEY);
  const atual = stored ? decryptQueue(stored) : [];
  const restante = atual.filter((r) => !idsEnviados.includes(r.id));
  return { restante, restanteIds: restante.map((r) => r.id) };
}

/**
 * Regrava a fila lendo o localStorage no momento da gravação: o que outra aba
 * enfileirou durante o await é preservado, e os registros que falharam no lote voltam.
 */
async function gravarFilaPreservando(idsEnviados: string[], falhas: OfflineRegistro[]) {
  const stored = localStorage.getItem(PONTO_OFFLINE_STORAGE_KEY);
  const atual = stored ? decryptQueue(stored) : [];
  const novas = atual.filter((r) => !idsEnviados.includes(r.id));
  const idsNovos = new Set(novas.map((r) => r.id));
  const restante = [...novas, ...falhas.filter((f) => !idsNovos.has(f.id))];
  if (restante.length === 0) {
    localStorage.removeItem(PONTO_OFFLINE_STORAGE_KEY);
  } else {
    localStorage.setItem(PONTO_OFFLINE_STORAGE_KEY, encryptQueue(restante));
  }
}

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
}

interface OfflineSyncResponse {
  success: boolean | number;
  success_count?: number;
  error_count?: number;
  errors?: number;
  details?: { id: string }[];
  /** Batidas recusadas porque o colaborador registra no relógio da unidade (não voltam à fila). */
  rejected_usa_relogio?: { id?: string }[];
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

  generateIntegrityHash: (
    data: Pick<OfflineRegistro, 'empresa_id' | 'colaborador_id' | 'timestamp' | 'tipo' | 'dispositivoId'>
  ) => {
    const payload = `${data.empresa_id}|${data.colaborador_id}|${data.timestamp}|${data.tipo}|${data.dispositivoId}`;
    return CryptoJS.SHA256(payload).toString();
  },

  queueRegistro: async (registro: Omit<OfflineRegistro, 'id'>) => {
    const db = await pontoOfflineService.openDB();
    const id = crypto.randomUUID();
    const hash = registro.hash || pontoOfflineService.generateIntegrityHash(registro);
    const entryWithId: OfflineRegistro = { ...registro, id, hash };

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
        queue = decryptQueue(stored);
      } catch (e) {
        queue = [];
      }
    }

    queue.push(entryWithId);
    const encrypted = encryptQueue(queue);
    localStorage.setItem(PONTO_OFFLINE_STORAGE_KEY, encrypted);

    // Disparar evento customizado para notificar abas
    window.dispatchEvent(new Event('ponto-offline-updated'));

    return entryWithId;
  },

  syncOfflineQueue: async () => {
    const stored = localStorage.getItem(PONTO_OFFLINE_STORAGE_KEY);
    if (!stored) return { synced: 0, errors: 0 };

    let queue: OfflineRegistro[];
    try {
      queue = decryptQueue(stored);
      if (!queue.length && stored) throw new Error('empty');
    } catch (e) {
      localStorage.removeItem(PONTO_OFFLINE_STORAGE_KEY);
      return { synced: 0, errors: 1 };
    }

    if (queue.length === 0) return { synced: 0, errors: 0 };

    let synced = 0;
    let errors = 0;
    let recusadasRelogio = 0;
    const remaining: OfflineRegistro[] = [];
    // Ids enviados neste lote: o que sair da fila é exatamente isso (nunca o que chegou depois).
    const idsEnviados = queue.map((r) => r.id);

    // Notificar monitoramento sobre início do sync
    const startSyncTime = Date.now();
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

    // 1. Enviar lote para a Edge Function de processamento
    try {
      const { data, error } = (await supabase.functions.invoke('processar-ponto-offline', {
        body: { registros: queueWithPhotos },
      })) as { data: OfflineSyncResponse; error: { message: string } | null };

      if (error) throw error;

      if (data.success) {
        synced = data.success_count ?? Number(data.success);
        recusadasRelogio = data.rejected_usa_relogio?.length ?? 0;
        errors = Math.max(0, (data.error_count || data.errors || 0) - recusadasRelogio);

        // Se houver erros específicos de registros, mantemos apenas os que falharam na fila
        if (data.details && data.details.length > 0) {
          const failedIds = data.details.map((d) => d.id);
          queue.forEach((item) => {
            if (failedIds.includes(item.id)) remaining.push(item);
          });
        }
      }
    } catch (err: unknown) {
      loggerService.error(
        '[OfflineSync] Falha na comunicação com o servidor',
        { queueLength: queue.length },
        err instanceof Error ? err : new Error(String(err))
      );
      return { synced: 0, errors: queue.length };
    }
    // Notificar monitoramento sobre conclusão
    await (await import('./pontoMonitorService')).pontoMonitorService.trackOfflineSync(synced, errors);

    // Falhas conhecidas do lote: precisam voltar à fila mesmo que outra aba já tenha regravado.
    if (remaining.length === 0 && (synced > 0 || errors > 0 || recusadasRelogio > 0)) {
      // Reler a fila: batidas enfileiradas durante o await acima não podem ser apagadas.
      const { restante, restanteIds } = removerEnviados(idsEnviados);
      for (const id of idsEnviados) {
        await db.delete('photos', id);
      }
      if (restante.length === 0) {
        localStorage.removeItem(PONTO_OFFLINE_STORAGE_KEY);
      } else {
        localStorage.setItem(PONTO_OFFLINE_STORAGE_KEY, encryptQueue(restante));
      }
      await limparFotosOrfas(db, restanteIds);
    } else if (remaining.length > 0) {
      // Limpar fotos apenas dos itens sincronizados
      const failedIds = remaining.map((r) => r.id);
      for (const item of queue) {
        if (!failedIds.includes(item.id)) {
          await db.delete('photos', item.id);
        }
      }
      await gravarFilaPreservando(idsEnviados, remaining);
    }
    return { synced, errors, recusadasRelogio };
  },

  getQueueSize: () => {
    const stored = localStorage.getItem(PONTO_OFFLINE_STORAGE_KEY);
    if (!stored) return 0;
    try {
      const queue = decryptQueue(stored);
      return queue.length;
    } catch (e) {
      return 0;
    }
  },
};
