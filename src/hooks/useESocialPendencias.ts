import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from './useEmpresas';
import { formatDateLocalISO, todayLocalISO } from '@/utils/dateLocal';

export interface PendenciaAfastamento {
  id: string;
  data_fim_prevista: string;
}

export interface PendenciaAso {
  id: string;
  data_validade: string;
}

const JANELA_AFASTAMENTO_DIAS = 7;
const JANELA_ASO_DIAS = 30;

function somarDias(base: Date, dias: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() + dias);
  return formatDateLocalISO(d);
}

/**
 * Contagens de pendências que exigem evento eSocial. Devolve apenas numeros e
 * datas de corte — nenhum dado pessoal do colaborador sai daqui, para nao
 * exigir registro de acesso a PII.
 */
export function useESocialPendencias() {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;
  const hoje = todayLocalISO();

  const afastamentosQuery = useQuery({
    queryKey: ['esocial-pendencias-afastamentos', empresaId, hoje],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('afastamentos')
        .select('id, data_fim_prevista')
        .eq('empresa_id', empresaId!)
        .eq('status', 'ativo')
        .is('data_fim_real', null)
        .gte('data_fim_prevista', hoje)
        .lte('data_fim_prevista', somarDias(new Date(), JANELA_AFASTAMENTO_DIAS))
        .order('data_fim_prevista', { ascending: true });
      if (error) throw error;
      return (data ?? []) as PendenciaAfastamento[];
    },
    enabled: !!empresaId,
  });

  const asosQuery = useQuery({
    queryKey: ['esocial-pendencias-asos', empresaId, hoje],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('asos')
        .select('id, data_validade')
        .eq('empresa_id', empresaId!)
        .not('status', 'in', '(arquivado,cancelado)')
        .gte('data_validade', hoje)
        .lte('data_validade', somarDias(new Date(), JANELA_ASO_DIAS))
        .order('data_validade', { ascending: true });
      if (error) throw error;
      return (data ?? []) as PendenciaAso[];
    },
    enabled: !!empresaId,
  });

  return {
    afastamentos: afastamentosQuery.data ?? [],
    asos: asosQuery.data ?? [],
    isLoading: afastamentosQuery.isLoading || asosQuery.isLoading,
    isError: afastamentosQuery.isError || asosQuery.isError,
    janelaAfastamento: JANELA_AFASTAMENTO_DIAS,
    janelaAso: JANELA_ASO_DIAS,
  };
}
