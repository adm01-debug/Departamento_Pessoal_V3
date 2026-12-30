import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { SituacaoCadastro } from '@/services/conferenciaCadastroService';
import { nomeDoCampo, valorLegivel } from './camposCadastro';

const Faltas = ({ campos, variante }: { campos: string[]; variante: 'destructive' | 'secondary' }) =>
  campos.length === 0 ? (
    <span className="text-muted-foreground">Nada</span>
  ) : (
    <div className="flex flex-wrap gap-1">
      {campos.map((campo) => (
        <Badge key={campo} variant={variante}>
          {nomeDoCampo(campo)}
        </Badge>
      ))}
    </div>
  );

/** Quem ainda não pode ficar ativo aparece primeiro. */
export function CadastrosIncompletos({ pessoas }: { pessoas: SituacaoCadastro[] }) {
  return (
    <Card>
      <CardContent className="overflow-x-auto p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pessoa</TableHead>
              <TableHead>Situação</TableHead>
              <TableHead>Falta para ativar</TableHead>
              <TableHead>Falta completar</TableHead>
              <TableHead className="text-right">Ação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pessoas.map((p) => (
              <TableRow key={p.colaborador_id}>
                <TableCell className="font-medium">{p.nome_completo}</TableCell>
                <TableCell>{valorLegivel('status', p.status, {})}</TableCell>
                <TableCell>
                  <Faltas campos={p.falta_para_ativar} variante="destructive" />
                </TableCell>
                <TableCell>
                  <Faltas campos={p.falta_completar} variante="secondary" />
                </TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="outline" asChild>
                    <Link to={`/colaboradores/editar/${p.colaborador_id}`} aria-label={`Completar ${p.nome_completo}`}>
                      Completar
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
