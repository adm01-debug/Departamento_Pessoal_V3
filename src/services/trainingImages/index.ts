/**
 * ============================================================================
 * CAMADA DE IMAGENS DO HUB DE TREINAMENTOS — API pública de LEITURA.
 *
 * Ponto único de importação:
 *
 *   import { TrainingCover } from '@/components/treinamentos/TrainingCover';
 *   import { carregarImagensDaEmpresa, resolverImagemDoMapa } from '@/services/trainingImages';
 *
 * O QUE ESTA CAMADA FAZ:
 *   • lê as capas já geradas no bucket privado `training-images` (por empresa);
 *   • resolve herança: turma/certificado usam a capa do CURSO de origem.
 *
 * O QUE ESTA CAMADA NÃO FAZ:
 *   • não gera imagem: a geração (fila, quota, provedor, OpenAI) vive no
 *     servidor, em supabase/functions/training-image-*;
 *   • não chama OpenAI nem qualquer API paga;
 *   • não envia arquivo ao Storage pelo navegador.
 * ============================================================================
 */
export {
  TRAINING_IMAGES_BUCKET,
  PASTA_POR_TIPO,
  EXTENSAO_PADRAO,
  chaveConteudo,
  empresaDoCaminho,
  montarCaminhoImagem,
  segmentoSeguro,
  validarCaminhoDaEmpresa,
} from './paths';

export {
  TRAINING_IMAGES_GC_MS,
  TRAINING_IMAGES_LIMITE_BYTES,
  TRAINING_IMAGES_MIME_TYPES,
  TRAINING_IMAGES_STALE_MS,
  TRAINING_IMAGES_URL_EXPIRA_SEGUNDOS,
  imagensDeTreinamentoHabilitadas,
} from './config';

export { assinarCaminhosDaEmpresa, urlAssinadaDoCaminho } from './storage';

export { MAPA_IMAGENS_VAZIO, carregarImagensDaEmpresa, resolverImagemDoMapa } from './service';

export type {
  TrainingContentType,
  TrainingCoverFormat,
  TrainingImageMap,
  TrainingImageRecord,
  TrainingImageStatus,
} from './types';
export { TRAINING_CONTENT_TYPES } from './types';
