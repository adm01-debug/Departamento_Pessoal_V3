import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StatusBadge } from '@/components/ui/status-badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CheckCircle2, XCircle, Ban } from 'lucide-react';
import type { AdiantamentoItem, AdiantamentoStatus } from '@/types/descontos';
import { podeCancelarAdiantamento } from './adiantamentoEdicao';
import { dataLocal } from '@/utils/dateLocal';

export function AdiantamentosTable({
  adiantamentos,
  onCriar,
  fmt,
  onUpdateStatus,
  cn,
}: {
  onCriar?: () => void;
  adiantamentos: AdiantamentoItem[];
  fmt: (v: number | null) => string;
  onUpdateStatus: (v: { id: string; status: AdiantamentoStatus }) => void;
  cn: (...inputs: unknown[]) => string;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Colaborador</TableHead>
          <TableHead>Data Solicitação</TableHead>
          <TableHead>Valor</TableHead>
          <TableHead>Competência</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Ações</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {adiantamentos.map((a) => (
          <TableRow key={a.id}>
            <TableCell className="font-medium">{a.colaborador?.nome_completo}</TableCell>
            <TableCell>{dataLocal(a.data_solicitacao ?? '').toLocaleDateString('pt-BR')}</TableCell>
            <TableCell>{fmt(a.valor_solicitado)}</TableCell>
            <TableCell>{a.competencia_desconto}</TableCell>
            <TableCell>
              <StatusBadge status={a.status ?? 'pendente'} />
            </TableCell>
            <TableCell className="text-right">
              {a.status === 'pendente' && (
                <div className="flex justify-end gap-2">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Aprovar"
                    className="h-8 w-8 text-success hover:bg-success/10"
                    onClick={() => onUpdateStatus({ id: a.id, status: 'aprovado' })}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Rejeitar"
                    className="h-8 w-8 text-destructive hover:bg-destructive/10"
                    onClick={() => onUpdateStatus({ id: a.id, status: 'rejeitado' })}
                  >
                    <XCircle className="h-4 w-4" />
                  </Button>
                </div>
              )}
              {podeCancelarAdiantamento(a) && (
                <ConfirmDialog
                  titulo="Cancelar adiantamento aprovado?"
                  descricao={
                    <>
                      O adiantamento de <strong>{fmt(a.valor_solicitado)}</strong> de{' '}
                      {a.colaborador?.nome_completo ?? 'colaborador'} deixa de ser descontado na competência{' '}
                      <strong>{a.competencia_desconto}</strong>. A solicitação e a aprovação continuam no histórico,
                      marcadas como canceladas.
                    </>
                  }
                  textoConfirmar="Cancelar adiantamento"
                  textoCancelar="Manter aprovado"
                  onConfirm={() => onUpdateStatus({ id: a.id, status: 'cancelado' })}
                  trigger={
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Cancelar adiantamento aprovado"
                      className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Ban className="h-4 w-4" />
                    </Button>
                  }
                />
              )}
            </TableCell>
          </TableRow>
        ))}
        {adiantamentos.length === 0 && (
          <TableEmpty
            colSpan={6}
            titulo="Nenhuma solicitação de adiantamento"
            descricao={onCriar ? undefined : 'As solicitações de adiantamento aparecem aqui depois de enviadas.'}
            acao={onCriar ? { label: 'Novo adiantamento', onClick: onCriar, icon: null } : undefined}
          />
        )}
      </TableBody>
    </Table>
  );
}
