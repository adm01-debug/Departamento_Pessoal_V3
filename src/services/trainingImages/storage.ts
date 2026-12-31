/**
 * ============================================================================
 * STORAGE — URLs assinadas (leitura) do bucket `training-images`.
 *
 * O bucket é PRIVADO. Nenhuma URL pública é produzida e nenhuma credencial
 * administrativa vive no frontend: as operações usam a sessão autenticada do
 * usuário e as políticas de Storage (escopo por `empresa_id` no primeiro
 * segmento do caminho).
 *
 * O upload pertence ao servidor (edge function training-image-*, service role):
 * o navegador só assina URLs de leitura de caminhos da própria empresa.
 * ============================================================================
 */
import { supabase } from '@/integrations/supabase/client';
import { TRAINING_IMAGES_URL_EXPIRA_SEGUNDOS } from './config';
import { TRAINING_IMAGES_BUCKET, validarCaminhoDaEmpresa } from './paths';

/**
 * Assina a URL de UM caminho. Devolve `null` (sem lançar) quando o caminho não
 * pertence à empresa, quando o bucket ainda não existe ou quando o objeto
 * sumiu — quem chama cai no fallback visual.
 */
export async function urlAssinadaDoCaminho(
  caminho: string | null | undefined,
  empresaId: string,
  expiraEmSegundos: number = TRAINING_IMAGES_URL_EXPIRA_SEGUNDOS
): Promise<string | null> {
  if (!validarCaminhoDaEmpresa(caminho, empresaId)) return null;
  try {
    const { data, error } = await supabase.storage
      .from(TRAINING_IMAGES_BUCKET)
      .createSignedUrl(caminho as string, expiraEmSegundos);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
}

/**
 * Assina vários caminhos de uma vez (uma chamada por objeto — o client atual
 * não expõe lote). Caminhos de outra empresa são simplesmente ignorados.
 */
export async function assinarCaminhosDaEmpresa(
  caminhos: readonly string[],
  empresaId: string,
  expiraEmSegundos: number = TRAINING_IMAGES_URL_EXPIRA_SEGUNDOS
): Promise<Map<string, string>> {
  const mapa = new Map<string, string>();
  const unicos = Array.from(new Set(caminhos.filter((caminho) => validarCaminhoDaEmpresa(caminho, empresaId))));
  await Promise.all(
    unicos.map(async (caminho) => {
      const url = await urlAssinadaDoCaminho(caminho, empresaId, expiraEmSegundos);
      if (url) mapa.set(caminho, url);
    })
  );
  return mapa;
}
