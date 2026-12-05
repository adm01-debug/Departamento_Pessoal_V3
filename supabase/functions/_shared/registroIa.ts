/**
 * QA-044: trilha de envio de dado pessoal ao provedor de IA.
 *
 * Rosto e documentos de identidade saiam para `api.deepseek.com` sem nenhum
 * registro — "quais dados pessoais foram enviados a terceiros e quando" nao
 * tinha resposta nem para o titular nem para a autoridade (LGPD art. 18, VII).
 * Aqui cada envio vira uma linha de `audit_log` (`tabela = 'envio_ia'`), com
 * o que saiu, quando, por quem e para qual provedor.
 *
 * Regra de ouro: o registro NUNCA guarda o conteudo. Nada de nome, CPF, base64
 * da foto ou URL assinada — so o tipo do documento, o host do provedor e o
 * identificador do registro de origem.
 */
import { AI_CHAT_URL, aiModel } from './aiProvider.ts';

/** Cliente minimo (evita importar supabase-js so para o tipo). */
type AdminLike = { from: (tabela: string) => any };

export type EnvioIa = {
  /** 'ocr' | 'biometria' | ... — o que motivou a chamada. */
  finalidade: string;
  /** Tipo declarado do documento, quando houver. */
  tipoDocumento?: string | null;
  /** id do colaborador/documento/registro de origem. Nao e o conteudo. */
  registroId?: string | null;
  empresaId?: string | null;
  /** Quem pediu o envio (usuario autenticado) ou null no portal anonimo. */
  usuarioId?: string | null;
};

export function provedorIa(): { host: string; model: string } {
  try {
    return { host: new URL(AI_CHAT_URL).hostname, model: aiModel() };
  } catch {
    return { host: 'desconhecido', model: 'desconhecido' };
  }
}

/**
 * Best-effort: a trilha nao pode derrubar o OCR nem o registro de ponto. Falha
 * aqui e logada e segue — o oposto (envio sem trilha) e o defeito que se esta
 * corrigindo, por isso quem chama passa os dados ANTES do fetch, nao depois.
 */
export async function registrarEnvioIa(admin: AdminLike, envio: EnvioIa): Promise<boolean> {
  const provedor = provedorIa();
  const { error } = await admin.from('audit_log').insert({
    tabela: 'envio_ia',
    acao: 'ENVIO_IA',
    registro_id: envio.registroId ?? null,
    empresa_id: envio.empresaId ?? null,
    user_id: envio.usuarioId ?? null,
    dados_novos: {
      finalidade: envio.finalidade,
      tipo_documento: envio.tipoDocumento ?? null,
      provedor: provedor.host,
      modelo: provedor.model,
      // Declaracao explicita do que NAO foi registrado.
      conteudo_pessoal: 'nao registrado',
    },
  });
  if (error) {
    console.error('[registroIa] falha ao gravar envio ao provedor:', error.message);
    return false;
  }
  return true;
}
