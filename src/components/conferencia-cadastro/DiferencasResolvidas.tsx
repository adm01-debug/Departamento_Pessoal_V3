import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Diferenca, NomesPorId } from '@/services/conferenciaCadastroService';
import { CAMPO_AMOSTRA, nomeDaOrigem, nomeDoCampo, valorLegivel } from './camposCadastro';

/** Registro do que o RH decidiu: o valor, de onde veio, quem escolheu e quando. */
export function DiferencasResolvidas({ diferencas, nomes }: { diferencas: Diferenca[]; nomes: NomesPorId }) {
  return (
    <Card>
      <CardContent className="overflow-x-auto p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pessoa</TableHead>
              <TableHead>Campo</TableHead>
              <TableHead>Valor escolhido</TableHead>
              <TableHead>Origem</TableHead>
              <TableHead>Quem</TableHead>
              <TableHead>Quando</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {diferencas.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="font-medium">{nomes[d.colaborador_id] ?? 'Pessoa arquivada'}</TableCell>
                <TableCell>{nomeDoCampo(d.campo)}</TableCell>
                <TableCell>
                  {d.campo === CAMPO_AMOSTRA ? 'Está certo' : valorLegivel(d.campo, d.valor_escolhido, nomes)}
                </TableCell>
                <TableCell>
                  {d.origem_escolhida === 'outro' ? 'Outro valor' : nomeDaOrigem(d.origem_escolhida ?? '')}
                </TableCell>
                <TableCell>{d.escolhido_por_email ?? 'Sem e-mail registrado'}</TableCell>
                <TableCell>{d.escolhido_em ? new Date(d.escolhido_em).toLocaleString('pt-BR') : ''}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
