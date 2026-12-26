import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Spinner } from '@/components/ui/spinner';
import { usePeriodosAquisitivos } from '@/hooks/useColaboradorDetalhes';

export function AquisitivosTab({ colaboradorId }: { colaboradorId: string }) {
  const { data, isLoading } = usePeriodosAquisitivos(colaboradorId);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-heading">Períodos Aquisitivos de Férias</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Spinner />
        ) : !data?.length ? (
          <p className="text-sm text-muted-foreground">Nenhum período aquisitivo.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Período Aquisitivo</TableHead>
                <TableHead>Período Concessivo</TableHead>
                <TableHead>Saldo</TableHead>
                <TableHead>Faltas</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    {p.data_inicio} a {p.data_fim}
                  </TableCell>
                  <TableCell>até {p.data_limite_concessao || '—'}</TableCell>
                  <TableCell className="font-semibold">
                    {(p.dias_direito ?? 0) - (p.dias_descontados ?? 0)} dias
                  </TableCell>
                  <TableCell>{p.faltas_periodo}</TableCell>
                  <TableCell>
                    <StatusBadge status={p.status ?? '—'} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
