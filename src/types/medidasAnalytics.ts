/**
 * Contrato de ANALYTICS DE REINCIDÊNCIA de medidas disciplinares.
 *
 * A RPC `medidas_analytics_reincidencia(p_empresa_id, p_data_inicio, p_data_fim)`
 * devolve `jsonb` — o schema gerado só sabe dizer `Json`
 * (`src/integrations/supabase/types.ts:25461-25468`). O shape abaixo é o do corpo
 * versionado da função (`supabase/migrations/20261209200000_versiona_funcoes_orfas.sql:383-495`,
 * idêntico ao vivo em `frjbfeamybqsejlvmqbl`), declarado aqui para a tela não
 * trafegar `Json` solto.
 *
 * IMPORTANTE — a função NÃO filtra `status_workflow`: o CTE `base` conta toda
 * medida com `data_ocorrencia` na janela, rascunho e rejeitada incluídos. Por
 * isso o retorno dela é tratado como "panorama do que foi REGISTRADO" e a
 * reincidência (regra de negócio: só medida aplicada conta) é apurada em
 * `useMedidasAnalytics` sobre as medidas com status `aplicada`.
 */

/** Janela analisada, ecoada pela função a partir dos argumentos. */
export interface MedidasAnalyticsPeriodo {
  inicio: string;
  fim: string;
}

/** Totais da janela (CTE `resumo`; sempre presente, mesmo com zero medidas). */
export interface MedidasAnalyticsResumo {
  total_medidas: number;
  colaboradores_envolvidos: number;
  colaboradores_reincidentes: number;
  total_suspensoes: number;
  total_justas_causas: number;
}

/** Linha do CTE `por_colaborador`. */
export interface MedidasAnalyticsColaborador {
  colaborador_id: string;
  nome_completo: string | null;
  setor: string;
  gestor_nome: string | null;
  total: number;
  advertencia_verbal: number;
  advertencia_escrita: number;
  suspensao: number;
  justa_causa: number;
  graves: number;
  ultima_ocorrencia: string | null;
  reincidente: boolean;
}

/** Linha do CTE `por_setor` (setor = `colaboradores.departamento`, vazio → "Sem setor"). */
export interface MedidasAnalyticsSetor {
  setor: string;
  total: number;
  colaboradores_envolvidos: number;
  reincidentes: number;
  suspensoes: number;
  justas_causas: number;
}

/** Linha do CTE `por_gestor` (gestor = `colaboradores.gestor_ferias_id`, nulo → "Sem gestor"). */
export interface MedidasAnalyticsGestor {
  gestor_nome: string;
  total: number;
  colaboradores_envolvidos: number;
  reincidentes: number;
  suspensoes: number;
  justas_causas: number;
}

/** Célula do heatmap mensal (`mes` no formato `YYYY-MM`). */
export interface MedidasAnalyticsHeatmapCelula {
  mes: string;
  tipo: string;
  total: number;
}

/** Retorno completo da RPC `medidas_analytics_reincidencia`. */
export interface MedidasAnalyticsReincidencia {
  periodo: MedidasAnalyticsPeriodo;
  resumo: MedidasAnalyticsResumo;
  por_colaborador: MedidasAnalyticsColaborador[];
  por_setor: MedidasAnalyticsSetor[];
  por_gestor: MedidasAnalyticsGestor[];
  heatmap: MedidasAnalyticsHeatmapCelula[];
}
