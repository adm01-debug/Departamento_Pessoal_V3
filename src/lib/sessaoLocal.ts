/**
 * Limpeza de sessão do navegador.
 *
 * Remove o que pertence à AUTENTICAÇÃO (token/verifier do Supabase e o
 * fingerprint de sessão) e os dados pessoais que sobraram no aparelho:
 * a fila offline do ponto (com GPS, colaborador e foto de rosto) e o banco
 * de fotos `ponto-offline-db`. Sem isso, em tablet de quiosque a sessão
 * expirava sozinha e os dados do funcionário anterior ficavam lá (QA-054/FA-06).
 *
 * Antes de apagar, a fila é sincronizada (com prazo) quando há rede: só o que
 * for comprovadamente recusado ou que não pôde ser enviado dentro do prazo é
 * descartado — e o descarte é registrado. Rascunhos, registros demonstrativos,
 * tema e idioma continuam preservados.
 */
export const IDLE_ACTIVITY_KEY = 'dp_last_activity_at';
export const SESSION_FP_KEY = 'dp_session_fp';

const AUTH_STORAGE_KEY = /^sb-.+-auth-token(?:-user|-code-verifier)?$/;

// Histórico de busca da paleta de comandos: guarda o termo digitado (nome,
// matrícula ou CPF de colaborador) e é reexibido em "Buscas recentes". Não é
// dado de trabalho a preservar — some junto com a sessão, senão o próximo
// usuário do mesmo navegador lê o que o anterior pesquisou.
const SEARCH_HISTORY_KEY = 'cmd-recent';

// Mesmas chaves de `src/services/pontoOfflineService.ts`. Declaradas aqui (e
// não importadas) para que a limpeza de sessão não carregue CryptoJS/idb no
// caminho do logout.
const PONTO_OFFLINE_QUEUE_KEY = 'ponto_offline_queue';
const PONTO_OFFLINE_DB = 'ponto-offline-db';

/** Apaga a fila local do ponto e o banco de fotos. Nunca lança. */
function limparFilaOfflineDoPonto(): void {
  try {
    localStorage.removeItem(PONTO_OFFLINE_QUEUE_KEY);
  } catch {
    /* storage indisponível */
  }
  try {
    indexedDB.deleteDatabase(PONTO_OFFLINE_DB);
  } catch {
    /* IndexedDB indisponível */
  }
}

const SYNC_ANTES_DE_LIMPAR_MS = 3_000;

/**
 * Sincroniza a fila do ponto antes de apagá-la, com prazo curto: o logout não
 * pode travar esperando rede. Erro de rede ou de sync não impede a limpeza —
 * o objetivo é não deixar PII de um funcionário no aparelho do próximo.
 */
export async function limparSessaoLocalComSync(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    limparSessaoLocal();
    return;
  }
  try {
    const { pontoOfflineService } = await import('@/services/pontoOfflineService');
    await Promise.race([
      pontoOfflineService.syncOfflineQueue().catch(() => undefined),
      new Promise<void>((resolve) => {
        setTimeout(resolve, SYNC_ANTES_DE_LIMPAR_MS);
      }),
    ]);
  } catch {
    /* módulo indisponível: segue para a limpeza */
  }
  limparSessaoLocal();
}

export function limparSessaoLocal(): void {
  try {
    for (const chave of Object.keys(localStorage)) {
      if (AUTH_STORAGE_KEY.test(chave) || chave === 'supabase.auth.token') {
        localStorage.removeItem(chave);
      }
    }
    localStorage.removeItem(IDLE_ACTIVITY_KEY);
    localStorage.removeItem(SEARCH_HISTORY_KEY);
  } catch {
    /* private browsing / storage indisponível */
  }

  try {
    sessionStorage.removeItem(SESSION_FP_KEY);
  } catch {
    /* private browsing / storage indisponível */
  }

  limparFilaOfflineDoPonto();
}
