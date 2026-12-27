import { useQuery } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { listarParaRecalcular } from '@/services/folha/recalculoProvisorio';
import { formatCompetencia } from '@/utils/format';

/**
 * Lista o que foi calculado sem a tabela oficial e precisa ser refeito.
 * Não aparece quando não há nada a refazer.
 */
export function RecalculoProvisorioCard({ empresaId }: { empresaId?: string }) {
  const { data, isError } = useQuery({
    queryKey: ['folha-recalculo-provisorio', empresaId],
    queryFn: () => listarParaRecalcular(empresaId!),
    enabled: !!empresaId,
    staleTime: 60 * 1000,
  });

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Não foi possível conferir os cálculos provisórios</AlertTitle>
        <AlertDescription>Atualize a página antes de fechar a folha.</AlertDescription>
      </Alert>
    );
  }
  if (!data?.length) return null;

  return (
    <Alert>
      <AlertTriangle className="h-4 w-4 text-warning" />
      <AlertTitle>Cálculos para refazer ({data.length})</AlertTitle>
      <AlertDescription>
        <p className="mb-2">Foram calculados sem a tabela oficial da competência.</p>
        <ul className="space-y-1">
          {data.map((i) => (
            <li key={`${i.tipo}-${i.id}`} className="flex flex-wrap items-center gap-2">
              <span className="font-medium">
                {i.tipo} {formatCompetencia(i.competencia)}
              </span>
              <span>{i.descricao}</span>
              <Badge variant={i.podeRecalcular ? 'warning' : 'secondary'}>
                {i.podeRecalcular ? 'Recalcular agora' : 'Aguardando a tabela oficial'}
              </Badge>
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
