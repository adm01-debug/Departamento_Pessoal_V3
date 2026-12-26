import { StatusBadge } from '@/components/ui/status-badge';
import { competenciaTexto } from '@/utils/format';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CheckCircle, Download } from 'lucide-react';
import type { Tables } from '@/integrations/supabase/types';

/** O status da DCTFWeb é singular/plural da declaração, não da guia. */
const ROTULOS_DCTF: Record<string, string> = {
  paga: 'Paga',
  gerada: 'Gerada',
  enviada: 'Enviada',
  processada: 'Processada',
  pendente: 'Pendente',
};

function formatCurrency(v: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
}

interface DctfTableProps {
  data: Tables<'dctfweb_declaracoes'>[];
}

export function DctfTable({ data }: DctfTableProps) {
  return (
    <Card className="rounded-2xl overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/30">
            <TableHead className="font-display">Competência</TableHead>
            <TableHead className="font-display">Status</TableHead>
            <TableHead className="font-display">Data Envio</TableHead>
            <TableHead className="font-display text-right">Valor Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="text-center text-muted-foreground py-8 font-body">
                Nenhuma declaração DCTFWeb
              </TableCell>
            </TableRow>
          ) : (
            data.map((d) => (
              <TableRow key={d.id} className="hover:bg-accent/30 transition-colors">
                <TableCell className="font-body font-medium">{competenciaTexto(d.competencia)}</TableCell>
                <TableCell>
                  <StatusBadge status={d.status ?? 'pendente'} label={ROTULOS_DCTF[d.status ?? '']} />
                </TableCell>
                <TableCell className="font-body text-sm">
                  {d.data_transmissao ? new Date(d.data_transmissao).toLocaleDateString('pt-BR') : '—'}
                </TableCell>
                <TableCell className="font-body font-semibold text-right tabular-nums">
                  {d.total_debitos ? formatCurrency(Number(d.total_debitos)) : '—'}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </Card>
  );
}

function baixarSefip(competencia: string, conteudo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `SEFIP_${competencia}.re`;
  a.click();
  URL.revokeObjectURL(url);
}

interface SefipTableProps {
  data: Tables<'sefip_arquivos'>[];
}

export function SefipTable({ data }: SefipTableProps) {
  return (
    <Card className="rounded-2xl overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/30">
            <TableHead className="font-display">Competência</TableHead>
            <TableHead className="font-display">Status</TableHead>
            <TableHead className="font-display">Arquivo</TableHead>
            <TableHead className="font-display text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="text-center text-muted-foreground py-8 font-body">
                Nenhum arquivo SEFIP
              </TableCell>
            </TableRow>
          ) : (
            data.map((s) => (
              <TableRow key={s.id} className="hover:bg-accent/30 transition-colors">
                <TableCell className="font-body font-medium">{competenciaTexto(s.competencia)}</TableCell>
                <TableCell>
                  <StatusBadge status={s.status ?? 'pendente'} />
                </TableCell>
                <TableCell className="font-body text-sm">
                  {s.conteudo ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle className="h-4 w-4 text-success" aria-hidden />
                      Disponível
                    </span>
                  ) : (
                    '—'
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {s.conteudo && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="rounded-lg text-xs "
                      onClick={() => baixarSefip(s.competencia, s.conteudo ?? '')}
                    >
                      <Download className="h-3 w-3 mr-1" />
                      Baixar
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </Card>
  );
}
