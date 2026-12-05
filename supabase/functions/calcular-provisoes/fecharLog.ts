// Etapa 199 do QA (ER-23): o log de execução de `calcular-provisoes` abria
// com 'PROCESSANDO' e só era fechado no caminho de sucesso — cálculo que falhava
// deixava a linha "em processamento" para sempre. Isolado em módulo próprio
// para ser testável sem subir o servidor HTTP do index.
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { captureException } from '../_shared/sentry.ts';
import { tryWrite } from '../_shared/db-write.ts';

export const LIMITE_MENSAGEM = 500;

/** Mensagem saneada para `provisao_logs.erro_mensagem` (sem stack nem payload). */
export function mensagemCurta(error: unknown): string {
  const bruta = error instanceof Error
    ? error.message
    : (error && typeof error === 'object' && 'message' in error)
      ? String((error as { message: unknown }).message ?? '')
      : String(error ?? '');
  const limpa = bruta.replace(/\s+/g, ' ').trim();
  return limpa.length > LIMITE_MENSAGEM
    ? `${limpa.slice(0, LIMITE_MENSAGEM - 3)}...`
    : limpa || 'Erro sem mensagem';
}

/**
 * Fecha o log em 'ERRO'. Nunca lança: se nem o fechamento gravar, a resposta
 * de erro original ainda precisa chegar ao usuário.
 */
export async function fecharLogComErro(logId: string | null, error: unknown): Promise<void> {
  if (!logId) return;
  try {
    const client = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    await tryWrite('provisao_logs:update-erro', client.from('provisao_logs').update({
      status: 'ERRO',
      erro_mensagem: mensagemCurta(error),
      metadados: { end_time: new Date().toISOString() },
    }).eq('id', logId));
  } catch (falha) {
    try { captureException(falha, { fn: 'calcular-provisoes:fechar-log' }); } catch { /* noop */ }
  }
}
