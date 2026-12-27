import { useQuery } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { formatDateLocalISO } from '@/utils/dateLocal';
import { formatDate } from '@/utils/format';

/**
 * Pedidos de férias que tocam o mês e ainda não foram aprovados. Sem aprovar, a folha
 * paga o salário cheio. Aparece antes do cálculo, para o RH resolver a tempo.
 */
export function FeriasSemAprovacaoAviso({ empresaId, competencia }: { empresaId?: string; competencia: string }) {
  const { data, isError } = useQuery({
    queryKey: ['ferias-sem-aprovacao', empresaId, competencia],
    queryFn: async () => {
      const [ano, mes] = competencia.split('-').map(Number);
      const ultimoDia = formatDateLocalISO(new Date(ano, mes, 0));
      const { data: linhas, error } = await supabase
        .from('ferias')
        .select(
          'id, data_inicio, data_fim, cancelado, colaborador:colaboradores!ferias_colaborador_id_fkey(nome_completo)'
        )
        .eq('empresa_id', empresaId!)
        .in('status', ['solicitada', 'em_analise', 'pendente_aprovacao'])
        .gte('data_fim', `${competencia}-01`)
        .lte('data_inicio', ultimoDia);
      if (error) throw error;
      return (linhas ?? []).filter((f) => f.cancelado !== true);
    },
    enabled: !!empresaId,
    staleTime: 60 * 1000,
  });

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Não foi possível conferir os pedidos de férias</AlertTitle>
        <AlertDescription>Atualize a página antes de calcular a folha.</AlertDescription>
      </Alert>
    );
  }
  if (!data?.length) return null;

  return (
    <Alert>
      <AlertTriangle className="h-4 w-4 text-warning" />
      <AlertTitle>Férias sem aprovação neste mês ({data.length})</AlertTitle>
      <AlertDescription className="space-y-2">
        <p>Sem aprovar, o salário destas pessoas sai cheio na folha.</p>
        <ul className="space-y-1">
          {data.map((f) => (
            <li key={f.id}>
              <span className="font-medium">
                {(f.colaborador as { nome_completo?: string } | null)?.nome_completo ?? 'Sem nome'}
              </span>
              : {formatDate(f.data_inicio)} a {formatDate(f.data_fim)}
            </li>
          ))}
        </ul>
        <Link to="/ferias" className="font-medium text-primary underline">
          Aprovar ou recusar em Férias
        </Link>
      </AlertDescription>
    </Alert>
  );
}
