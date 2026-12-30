/**
 * useAlertasCriticosFerias — CLT Art. 137 e Art. 145.
 *
 * Consulta a view `v_ferias_alertas_criticos` (security_invoker, RLS das
 * tabelas-base) para expor ao RH os períodos aquisitivos que já viraram
 * dobra ou estão a ≤ 60 dias do limite de concessão, e as férias pagas
 * com menos de 2 dias de antecedência.
 *
 * Severidades vindas do banco:
 *   DOBRA_VENCIDA              — limite de concessão ultrapassado (Art. 137: dobra)
 *   DOBRA_IMINENTE_30          — ≤ 30 dias para o limite
 *   DOBRA_IMINENTE_60          — ≤ 60 dias para o limite
 *   PAGAMENTO_ATRASADO_ART_145 — pagamento com < 2 dias de antecedência
 *   OK                         — sem risco (não é exibido)
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks/useEmpresas';

export const SEVERIDADES_CRITICAS_FERIAS = [
  'DOBRA_VENCIDA',
  'DOBRA_IMINENTE_30',
  'DOBRA_IMINENTE_60',
  'PAGAMENTO_ATRASADO_ART_145',
] as const;

export type SeveridadeCriticaFerias = (typeof SEVERIDADES_CRITICAS_FERIAS)[number];

export interface AlertaCriticoFerias {
  periodo_aquisitivo_id: string | null;
  colaborador_id: string | null;
  empresa_id: string | null;
  colaborador: string | null;
  aquisitivo_inicio: string | null;
  aquisitivo_fim: string | null;
  data_limite_concessao: string | null;
  dias_direito: number | null;
  em_dobra: boolean | null;
  perdeu_direito: boolean | null;
  dias_para_limite: number | null;
  severidade: SeveridadeCriticaFerias;
}

/** Ordem de gravidade para ordenação estável na tela. */
const PESO_SEVERIDADE: Record<SeveridadeCriticaFerias, number> = {
  DOBRA_VENCIDA: 0,
  PAGAMENTO_ATRASADO_ART_145: 1,
  DOBRA_IMINENTE_30: 2,
  DOBRA_IMINENTE_60: 3,
};

export function ordenarAlertasCriticos(linhas: AlertaCriticoFerias[]): AlertaCriticoFerias[] {
  return [...linhas].sort((a, b) => {
    const peso = PESO_SEVERIDADE[a.severidade] - PESO_SEVERIDADE[b.severidade];
    if (peso !== 0) return peso;
    return (a.dias_para_limite ?? 0) - (b.dias_para_limite ?? 0);
  });
}

export interface ResumoAlertasCriticos {
  total: number;
  emDobra: number;
  iminentes: number;
  pagamentoAtrasado: number;
}

export function resumirAlertasCriticos(linhas: AlertaCriticoFerias[]): ResumoAlertasCriticos {
  return {
    total: linhas.length,
    emDobra: linhas.filter((l) => l.severidade === 'DOBRA_VENCIDA').length,
    iminentes: linhas.filter((l) => l.severidade === 'DOBRA_IMINENTE_30' || l.severidade === 'DOBRA_IMINENTE_60')
      .length,
    pagamentoAtrasado: linhas.filter((l) => l.severidade === 'PAGAMENTO_ATRASADO_ART_145').length,
  };
}

export function useAlertasCriticosFerias() {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;

  return useQuery({
    queryKey: ['ferias', 'alertas-criticos', empresaId],
    enabled: !!empresaId,
    staleTime: 60_000,
    queryFn: async (): Promise<AlertaCriticoFerias[]> => {
      const { data, error } = await supabase
        .from('v_ferias_alertas_criticos')
        .select('*')
        .eq('empresa_id', empresaId!)
        .neq('severidade', 'OK')
        .limit(500);
      if (error) throw error;
      return ordenarAlertasCriticos((data ?? []) as AlertaCriticoFerias[]);
    },
  });
}
