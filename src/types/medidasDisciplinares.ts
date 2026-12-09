import type { Database } from '@/integrations/supabase/types';

type Tables = Database['public']['Tables'];

export type MedidaDisciplinarRow = Tables['medidas_disciplinares']['Row'];
export type MedidaDisciplinarInsert = Tables['medidas_disciplinares']['Insert'];
export type MedidaDisciplinarUpdate = Tables['medidas_disciplinares']['Update'];

export type MedidaWorkflowLogRow = Tables['medidas_disciplinares_workflow_log']['Row'];
export type MedidaIntegracaoRow = Tables['medidas_disciplinares_integracao']['Row'];
export type MedidaContestacaoAnexoRow = Tables['medidas_disciplinares_contestacao_anexos']['Row'];

/**
 * Evento eSocial gerado pela medida (S-2206 suspensão / S-2299 justa causa).
 * Só as colunas que a tela mostra: estado, lote/protocolo, recibo e erro.
 */
export type MedidaESocialEventoRow = Pick<
  Tables['esocial_eventos']['Row'],
  | 'id'
  | 'tipo_evento'
  | 'status'
  | 'competencia'
  | 'protocolo'
  | 'recibo'
  | 'id_recibo'
  | 'erros'
  | 'data_envio'
  | 'created_at'
>;

/** Retorno da RPC `enfileirar_esocial_medida_disciplinar` (idempotente por medida). */
export interface MedidaESocialEnfileiramento {
  ok: boolean;
  evento_id?: string;
  /** Tipo do evento criado (`S-2206`/`S-2299`); ausente quando reaproveitado. */
  tipo?: string;
  /** `true` quando o evento já existia e nada foi duplicado. */
  reused?: boolean;
  /** Código de erro devolvido pelo banco quando `ok` é `false`. */
  erro?: string;
}

/** Resumo do colaborador embutido nas consultas de medidas. */
export interface ColaboradorResumoMedida {
  nome_completo: string | null;
}

/** Linha de medida disciplinar com o join de colaborador. */
export type MedidaDisciplinarComColaborador = MedidaDisciplinarRow & {
  colaborador: ColaboradorResumoMedida | null;
};

/** Retorno da RPC `sugerir_proxima_medida`. */
export interface SugestaoProximaMedida {
  tipo_sugerido: string;
  justificativa: string;
  historico_12m: Record<string, number>;
}

/** Retorno da Edge Function `gerar-medida-disciplinar-pdf`. */
export interface MedidaPdfResultado {
  path: string;
  hash: string;
  signed_url: string;
}

/** Retorno genérico (jsonb) das RPCs de workflow de medidas. */
export type MedidaWorkflowResultado = Database['public']['Functions'] extends {
  medida_aprovar: { Returns: infer R };
}
  ? R
  : unknown;
