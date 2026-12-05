import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** Mesmo recorte de status que `esocialService.buscarEstatisticas`. */
export interface ResumoComplianceESocialDados {
  processados: number;
  rejeitados: number;
  pendentes: number;
}

/**
 * Resumo dos eventos eSocial da empresa para o card de compliance do Dashboard
 * Executivo. Lê a contagem por status direto (`esocial_eventos`), sem trazer as
 * linhas: o card só precisa dos três números.
 */
export function useResumoComplianceESocial(empresaId: string | undefined) {
  return useQuery<ResumoComplianceESocialDados>({
    queryKey: ['resumo-compliance-esocial', empresaId],
    enabled: !!empresaId,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const contar = async (status: string) => {
        const { count, error } = await supabase
          .from('esocial_eventos')
          .select('id', { count: 'exact', head: true })
          .eq('empresa_id', empresaId!)
          .eq('status', status);
        if (error) throw error;
        return count ?? 0;
      };

      const [processados, rejeitados, pendentes] = await Promise.all([
        contar('enviado'),
        contar('erro'),
        contar('pendente'),
      ]);

      return { processados, rejeitados, pendentes };
    },
  });
}
