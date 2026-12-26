/**
 * Limpeza de sessão do navegador.
 *
 * Remove o que pertence à AUTENTICAÇÃO (token/verifier do Supabase e o
 * fingerprint de sessão) e os dados pessoais que sobraram no aparelho: a foto
 * de rosto e o GPS da fila offline do ponto (QA-054/FA-06).
 *
 * A batida em si nunca é apagada aqui: é registro de jornada. O que não puder
 * ser enviado na saída fica na fila só com colaborador, tipo e horário, sob a
 * validade máxima da própria fila. Rascunhos, registros demonstrativos, tema e
 * idioma continuam preservados.
 */
export const IDLE_ACTIVITY_KEY = 'dp_last_activity_at';
export const SESSION_FP_KEY = 'dp_session_fp';

const AUTH_STORAGE_KEY = /^sb-.+-auth-token(?:-user|-code-verifier)?$/;

// Histórico de busca da paleta de comandos: guarda o termo digitado (nome,
// matrícula ou CPF de colaborador) e é reexibido em "Buscas recentes". Não é
// dado de trabalho a preservar — some junto com a sessão, senão o próximo
// usuário do mesmo navegador lê o que o anterior pesquisou.
const SEARCH_HISTORY_KEY = 'cmd-recent';

// Mesmo prefixo/banco de `src/services/pontoOfflineService.ts`. Declarados aqui (e
// não importados) para que a limpeza de sessão não carregue a cifra/idb no bundle
// inicial. O prefixo cobre a fila e a quarentena de fila ilegível.
const PONTO_OFFLINE_PREFIXO = 'ponto_offline_queue';
const PONTO_OFFLINE_DB = 'ponto-offline-db';

const PRAZO_SAIDA_MS = 3_000;

/** Espera a promessa por no máximo 3 s; prazo vencido ou erro devolvem undefined. */
export async function comPrazo<T>(promessa: Promise<T>): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promessa.catch(() => undefined),
      new Promise<undefined>((resolve) => {
        timer = setTimeout(() => resolve(undefined), PRAZO_SAIDA_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Chamar ANTES de `signOut`, enquanto o token ainda vale: tenta enviar a fila do
 * ponto e guarda, sem foto e sem GPS, o que não foi. Devolve quantas batidas
 * ficaram no aparelho. Nunca lança e nunca trava a saída.
 */
export async function enviarOuGuardarBatidas(): Promise<number> {
  try {
    const { pontoOfflineService } = await import('@/services/pontoOfflineService');
    if (navigator.onLine !== false) await comPrazo(pontoOfflineService.syncOfflineQueue());
    return (await comPrazo(pontoOfflineService.reterSomenteBatidas())) ?? 0;
  } catch {
    // Módulo indisponível (aparelho sem rede e sem cache): a fila fica como está;
    // a foto sai direto pelo banco, que ninguém abriu nesta página.
    try {
      indexedDB.deleteDatabase(PONTO_OFFLINE_DB);
    } catch {
      /* IndexedDB indisponível */
    }
    return 0;
  }
}

/** `localStorage.clear()` que poupa as batidas de ponto ainda não enviadas. */
export function limparArmazenamentoExcetoBatidas(): void {
  for (const chave of Object.keys(localStorage)) {
    if (!chave.startsWith(PONTO_OFFLINE_PREFIXO)) localStorage.removeItem(chave);
  }
}

export async function limparSessaoLocalComSync(): Promise<void> {
  await enviarOuGuardarBatidas();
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
}
