/**
 * ============================================================================
 * SERVIÇO DE IMAGENS — leitura e herança das capas já geradas.
 *
 * DUAS RESPONSABILIDADES, UM MÓDULO:
 *   1. `carregarImagensDaEmpresa` — LER as capas já existentes (uma consulta por
 *      empresa, gated pela flag `VITE_TRAINING_IMAGES`; sem flag, zero rede).
 *   2. `resolverImagemDoMapa` — HERANÇA: turma/certificado usam a imagem do
 *      CURSO quando não têm capa própria (nunca geram imagem por turma).
 *
 * A GERAÇÃO de capa não vive aqui: fila, quota, provedor e OpenAI ficam no
 * servidor (supabase/functions/training-image-*). O navegador só lê.
 * ============================================================================
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { imagensDeTreinamentoHabilitadas } from './config';
import { chaveConteudo, validarCaminhoDaEmpresa } from './paths';
import { assinarCaminhosDaEmpresa } from './storage';
import type { TrainingContentType, TrainingImageMap, TrainingImageRecord } from './types';

/** Mapa imutável vazio — evita recriar referência em cada render. */
export const MAPA_IMAGENS_VAZIO: TrainingImageMap = new Map<string, string>();

/**
 * Imagem de um conteúdo, considerando herança:
 *   turma/certificado → capa do próprio registro → capa do CURSO de origem.
 * A ordem importa: uma capa específica sempre ganha da herdada.
 */
export function resolverImagemDoMapa(
  mapa: TrainingImageMap,
  contentType: TrainingContentType,
  contentId: string | null | undefined,
  origemId?: string | null
): string | null {
  if (contentId) {
    const propria = mapa.get(chaveConteudo(contentType, contentId));
    if (propria) return propria;
  }
  if (origemId && (contentType === 'training_session' || contentType === 'certificate')) {
    const herdada = mapa.get(chaveConteudo('course', origemId));
    if (herdada) return herdada;
  }
  return null;
}

/** Linhas cruas da tabela (tipagem manual: a migration ainda não está no types.ts). */
type LinhaImagem = Pick<
  TrainingImageRecord,
  'content_type' | 'content_id' | 'source_content_id' | 'storage_path' | 'status'
>;

/**
 * Carrega as capas concluídas da empresa e devolve `Map<'tipo:id', urlAssinada>`.
 *
 * FALHA FECHADA E SILENCIOSA: sem flag, sem empresa, com tabela ausente, RLS
 * negando ou URL não assinável, o resultado é um mapa vazio — os cards seguem
 * com o fallback visual, sem erro de console e sem loading infinito.
 */
export async function carregarImagensDaEmpresa(empresaId: string | null | undefined): Promise<TrainingImageMap> {
  if (!empresaId || !imagensDeTreinamentoHabilitadas()) return MAPA_IMAGENS_VAZIO;

  try {
    const { data, error } = await (supabase as unknown as SupabaseClient)
      .from('training_images')
      .select('content_type, content_id, source_content_id, storage_path, status')
      .eq('empresa_id', empresaId)
      .eq('status', 'succeeded');
    if (error) return MAPA_IMAGENS_VAZIO;

    const linhas = ((data ?? []) as LinhaImagem[]).filter(
      (linha) => linha?.storage_path && validarCaminhoDaEmpresa(linha.storage_path, empresaId)
    );
    if (linhas.length === 0) return MAPA_IMAGENS_VAZIO;

    const urls = await assinarCaminhosDaEmpresa(
      linhas.map((linha) => linha.storage_path),
      empresaId
    );

    const mapa = new Map<string, string>();
    for (const linha of linhas) {
      const url = urls.get(linha.storage_path);
      if (!url) continue;
      mapa.set(chaveConteudo(linha.content_type, String(linha.content_id)), url);
      // Turmas e certificados herdam a capa do curso de origem.
      if (linha.source_content_id) {
        mapa.set(chaveConteudo('course', String(linha.source_content_id)), url);
      }
    }
    return mapa.size > 0 ? mapa : MAPA_IMAGENS_VAZIO;
  } catch {
    return MAPA_IMAGENS_VAZIO;
  }
}
