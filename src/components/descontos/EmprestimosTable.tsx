import { StatusBadge } from '@/components/ui/status-badge';
import { useState } from 'react';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { CheckCircle2, Pencil, PlusCircle, XCircle } from 'lucide-react';
import type { EmprestimoItem, EmprestimoPatch } from '@/types/descontos';
import { motivoBloqueioEdicaoEmprestimo, podeEditarEmprestimo } from './emprestimoEdicao';

export type EmprestimoUpdate = {
  id: string;
  patch: EmprestimoPatch;
};

export function EmprestimosTable({
  emprestimos,
  onCriar,
  fmt,
  onUpdate,
  updating = false,
  onEditar,
}: {
  emprestimos: EmprestimoItem[];
  onCriar?: () => void;
  fmt: (v: number | null) => string;
  onUpdate?: (v: EmprestimoUpdate) => void;
  updating?: boolean;
  /** Corrigir empréstimo ainda sem parcela paga (QA 173). */
  onEditar?: (e: EmprestimoItem) => void;
}) {
  // Quitar/Cancelar são finais (a coluna de ações só aparece para 'ativo'): exige confirmação.
  const [confirmacao, setConfirmacao] = useState<{
    id: string;
    nome: string;
    status: 'quitado' | 'cancelado';
  } | null>(null);

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Colaborador</TableHead>
            <TableHead>Instituição</TableHead>
            <TableHead>Valor Total</TableHead>
            <TableHead>Parcela</TableHead>
            <TableHead>Progresso</TableHead>
            <TableHead>Status</TableHead>
            {onUpdate && <TableHead className="text-right">Ações</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {emprestimos.map((e) => (
            <TableRow key={e.id}>
              <TableCell className="font-medium">{e.colaborador?.nome_completo}</TableCell>
              <TableCell>{e.instituicao_financeira || '-'}</TableCell>
              <TableCell>{fmt(e.valor_total)}</TableCell>
              <TableCell>{fmt(e.valor_parcela)}</TableCell>
              <TableCell className="w-[200px]">
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] uppercase font-bold text-muted-foreground">
                    <span>
                      {e.parcelas_pagas || 0} / {e.numero_parcelas}
                    </span>
                    <span>{Math.round(((e.parcelas_pagas || 0) / (e.numero_parcelas || 1)) * 100)}%</span>
                  </div>
                  <Progress value={((e.parcelas_pagas || 0) / (e.numero_parcelas || 1)) * 100} className="h-1" />
                </div>
              </TableCell>
              <TableCell>
                <StatusBadge status={e.status ?? '—'} />
              </TableCell>
              {onUpdate && (
                <TableCell className="text-right">
                  {e.status === 'ativo' && (
                    <div className="flex justify-end gap-2">
                      {onEditar && (
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Corrigir empréstimo"
                          title={podeEditarEmprestimo(e) ? 'Corrigir empréstimo' : motivoBloqueioEdicaoEmprestimo(e)}
                          className="h-8 w-8"
                          disabled={updating || !podeEditarEmprestimo(e)}
                          onClick={() => onEditar(e)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Registrar parcela paga"
                        title="Registrar parcela paga"
                        className="h-8 w-8"
                        disabled={updating || (e.parcelas_pagas || 0) >= e.numero_parcelas}
                        onClick={() => {
                          const pagas = Math.min((e.parcelas_pagas || 0) + 1, e.numero_parcelas);
                          onUpdate({
                            id: e.id,
                            patch:
                              pagas >= e.numero_parcelas
                                ? { parcelas_pagas: pagas, status: 'quitado' }
                                : { parcelas_pagas: pagas },
                          });
                        }}
                      >
                        <PlusCircle className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Quitar"
                        title="Quitar"
                        className="h-8 w-8 text-success hover:bg-success/10"
                        disabled={updating}
                        onClick={() =>
                          setConfirmacao({ id: e.id, nome: e.colaborador?.nome_completo ?? '', status: 'quitado' })
                        }
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Cancelar"
                        title="Cancelar"
                        className="h-8 w-8 text-destructive hover:bg-destructive/10"
                        disabled={updating}
                        onClick={() =>
                          setConfirmacao({ id: e.id, nome: e.colaborador?.nome_completo ?? '', status: 'cancelado' })
                        }
                      >
                        <XCircle className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
          {emprestimos.length === 0 && (
            <TableEmpty
              colSpan={onUpdate ? 7 : 6}
              titulo="Nenhum empréstimo registrado"
              descricao={onCriar ? undefined : 'Os empréstimos consignados aparecem aqui depois de cadastrados.'}
              acao={onCriar ? { label: 'Novo empréstimo', onClick: onCriar, icon: null } : undefined}
            />
          )}
        </TableBody>
      </Table>
      <AlertDialog open={!!confirmacao} onOpenChange={(o) => !o && setConfirmacao(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmacao?.status === 'quitado' ? 'Quitar empréstimo?' : 'Cancelar empréstimo?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmacao?.nome ? `Empréstimo de ${confirmacao.nome}. ` : ''}
              Esta ação encerra o empréstimo e não pode ser desfeita por esta tela.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirmacao && onUpdate) onUpdate({ id: confirmacao.id, patch: { status: confirmacao.status } });
                setConfirmacao(null);
              }}
            >
              {confirmacao?.status === 'quitado' ? 'Confirmar quitação' : 'Confirmar cancelamento'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
