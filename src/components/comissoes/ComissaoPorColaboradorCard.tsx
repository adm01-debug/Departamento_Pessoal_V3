import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/ui/empty-state';
import { SyncErrorState } from '@/components/ui/sync-error-state';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { chaveComissao, formatarTaxa, ORIGEM_LABEL, type ComissaoColaborador } from './tipos';

export function useComissaoPorColaborador(empresaId?: string) {
  return useQuery({
    queryKey: chaveComissao('por-colaborador', empresaId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('comissao_por_colaborador', { _empresa_id: empresaId! });
      if (error) throw error;
      return (data || []) as ComissaoColaborador[];
    },
    enabled: !!empresaId,
  });
}

export function ComissaoPorColaboradorCard({ empresaId }: { empresaId?: string }) {
  const [busca, setBusca] = useState('');
  const { data = [], isLoading, error, refetch } = useComissaoPorColaborador(empresaId);
  const termo = busca.trim().toLowerCase();
  const linhas = data.filter((l) => !termo || `${l.nome} ${l.cargo}`.toLowerCase().includes(termo));

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle className="font-display">Quanto cada pessoa ganha hoje</CardTitle>
        <CardDescription>A regra da pessoa vale acima da do cargo, que vale acima do padrão.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Spinner />
        ) : error ? (
          <SyncErrorState error={error} onRetry={() => void refetch()} entityName="as comissões" />
        ) : data.length === 0 ? (
          <EmptyState title="Nenhum colaborador" description="Cadastre colaboradores para ver a comissão de cada um." />
        ) : (
          <>
            <Input
              aria-label="Buscar colaborador"
              placeholder="Buscar por nome ou cargo"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="sm:w-80"
            />
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Colaborador</TableHead>
                  <TableHead>Cargo</TableHead>
                  <TableHead>Comissão</TableHead>
                  <TableHead>Origem</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map((l) => (
                  <TableRow key={l.colaborador_id}>
                    <TableCell>{l.nome}</TableCell>
                    <TableCell>{l.cargo}</TableCell>
                    <TableCell className="font-medium">{formatarTaxa(l.percentual)}</TableCell>
                    <TableCell>
                      <Badge variant={l.origem === 'pessoa' ? 'default' : 'secondary'}>{ORIGEM_LABEL[l.origem]}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {linhas.length === 0 && <p className="text-sm text-muted-foreground">Nada encontrado.</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}
