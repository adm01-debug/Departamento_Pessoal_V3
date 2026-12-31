/**
 * ============================================================================
 * IMAGENS DO HUB DE TREINAMENTOS — tipos compartilhados.
 *
 * Uma ÚNICA camada para as quatro áreas (Catálogo, Trilhas, Turmas e
 * Certificados). Nada aqui conhece React, OpenAI ou Supabase: são contratos.
 *
 * PRINCÍPIOS
 *  • `empresa_id` é parte OBRIGATÓRIA de qualquer identificação — o isolamento
 *    multiempresa começa no tipo, não na consulta.
 *  • A geração de capa vive no servidor (supabase/functions/training-image-*);
 *    estes tipos descrevem apenas o que o navegador LÊ do banco.
 * ============================================================================
 */

/** Tipos de conteúdo reconhecidos pela camada de imagens. */
export type TrainingContentType = 'course' | 'learning_path' | 'training_session' | 'certificate';

/** Lista canônica (usada em validação, testes e no CHECK da migration). */
export const TRAINING_CONTENT_TYPES: readonly TrainingContentType[] = [
  'course',
  'learning_path',
  'training_session',
  'certificate',
] as const;

/** Como a capa é enquadrada na UI. Não altera a imagem original. */
export type TrainingCoverFormat = 'quadrada' | 'faixa' | 'miniatura';

/**
 * Situação de uma imagem registrada. `disabled` existe para deixar explícito o
 * estado desta fase (integração desligada) sem inventar pendências eternas.
 */
export type TrainingImageStatus = 'pending' | 'processing' | 'succeeded' | 'failed' | 'disabled';

/** Linha persistida em `public.training_images` (referência da imagem). */
export interface TrainingImageRecord {
  id: string;
  empresa_id: string;
  content_type: TrainingContentType;
  content_id: string;
  source_content_id: string | null;
  storage_path: string;
  status: TrainingImageStatus;
  provider: string;
  model: string | null;
  /** Hash do conteúdo no momento da geração; edição do cadastro permite nova capa. */
  content_hash: string | null;
  attempts: number;
  last_error: string | null;
  prompt_version: string | null;
  requested_at: string;
  completed_at: string | null;
  updated_at: string;
}

/** Mapa `tipo:id → URL assinada` usado pelos cards. */
export type TrainingImageMap = ReadonlyMap<string, string>;
