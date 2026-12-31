export const BUCKET = 'documentos';

export type RegistroEmPapel = {
  colaborador_id: string;
  assinado_em: string;
  anexo: string;
  registrado_em: string;
  registrado_por: string;
  quemRegistrou: string;
};

export const chave = (empresaId?: string, documentoId?: string) => ['sst-regimento-papel', empresaId, documentoId];
