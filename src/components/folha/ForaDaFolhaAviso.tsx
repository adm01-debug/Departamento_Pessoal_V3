import { useQuery } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';

/** Pessoas ativas que a folha não calcula e alguém precisa resolver: sem tipo de contrato, e estagiários. */
export function ForaDaFolhaAviso({ empresaId }: { empresaId?: string }) {
  const { data, isError } = useQuery({
    queryKey: ['fora-da-folha', empresaId],
    queryFn: async () => {
      const ativos = () =>
        supabase
          .from('colaboradores')
          .select('id, nome_completo')
          .eq('empresa_id', empresaId!)
          .in('status', ['ativo', 'ferias']);
      const [semTipo, estagio] = await Promise.all([
        ativos().is('tipo_contrato', null),
        ativos().eq('tipo_contrato', 'estagiario'),
      ]);
      if (semTipo.error) throw semTipo.error;
      if (estagio.error) throw estagio.error;
      return { semTipo: semTipo.data ?? [], estagio: estagio.data ?? [] };
    },
    enabled: !!empresaId,
    staleTime: 60 * 1000,
  });

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Não foi possível conferir quem ficou fora da folha</AlertTitle>
        <AlertDescription>Atualize a página antes de fechar a folha.</AlertDescription>
      </Alert>
    );
  }
  if (!data || data.semTipo.length + data.estagio.length === 0) return null;

  const nomes = (lista: Array<{ nome_completo: string }>) => lista.map((c) => c.nome_completo).join(', ');
  return (
    <Alert>
      <AlertTriangle className="h-4 w-4 text-warning" />
      <AlertTitle>Fora da folha ({data.semTipo.length + data.estagio.length})</AlertTitle>
      <AlertDescription className="space-y-1">
        {data.semTipo.length > 0 && (
          <p>Sem tipo de contrato no cadastro: {nomes(data.semTipo)}. Preencha o cadastro e recalcule.</p>
        )}
        {data.estagio.length > 0 && <p>Estagiários, com a bolsa paga à parte: {nomes(data.estagio)}.</p>}
      </AlertDescription>
    </Alert>
  );
}
