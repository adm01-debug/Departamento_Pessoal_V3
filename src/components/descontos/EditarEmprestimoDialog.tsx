import { useState } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MARGEM_CONSIGNAVEL_TELA } from './NewLoanDialog';
import {
  emprestimoParaForm,
  podeEditarEmprestimo,
  useMargemConsignavel,
  type EmprestimoFormState,
} from './emprestimoEdicao';
import { MargemConsignavelPainel } from './MargemConsignavelPainel';
import type { ColaboradorResumoBasico, EmprestimoItem, EmprestimoPatch } from '@/types/descontos';

interface EditarEmprestimoDialogProps {
  emprestimo: EmprestimoItem | null;
  parcelas: Array<{ id: string; colaborador_id: string; valor_parcela: number; status: string | null }>;
  colaboradores: ColaboradorResumoBasico[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (
    id: string,
    patch: Pick<
      EmprestimoPatch,
      'instituicao_financeira' | 'valor_total' | 'valor_parcela' | 'numero_parcelas' | 'data_inicio'
    >
  ) => void;
  saving?: boolean;
}

/**
 * Corrige valor, prazo ou instituição de um empréstimo recém-lançado (QA 173).
 * Reaproveita o cálculo de margem consignável da tela de cadastro.
 */
// `key` remonta o formulário a cada empréstimo, sem sincronizar estado por efeito.
export function EditarEmprestimoDialog(props: EditarEmprestimoDialogProps) {
  return <EditarEmprestimoDialogForm {...props} key={props.emprestimo?.id ?? 'vazio'} />;
}

function EditarEmprestimoDialogForm({
  emprestimo,
  parcelas,
  colaboradores,
  open,
  onOpenChange,
  onSave,
  saving = false,
}: EditarEmprestimoDialogProps) {
  const [form, setForm] = useState<EmprestimoFormState>(() => emprestimoParaForm(emprestimo ?? {}));
  const margem = useMargemConsignavel(form, parcelas, MARGEM_CONSIGNAVEL_TELA, emprestimo?.id ?? null);

  const permitido = !!emprestimo && podeEditarEmprestimo(emprestimo);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Corrigir Empréstimo Consignado</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="edit-emprestimo-colaborador">Colaborador</Label>
            <Select value={form.colaborador_id} disabled>
              <SelectTrigger id="edit-emprestimo-colaborador">
                <SelectValue placeholder="Selecione o colaborador" />
              </SelectTrigger>
              <SelectContent>
                {colaboradores.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome_completo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-emprestimo-instituicao-financeira">Instituição Financeira</Label>
            <Input
              id="edit-emprestimo-instituicao-financeira"
              value={form.instituicao_financeira}
              onChange={(e) => setForm((p) => ({ ...p, instituicao_financeira: e.target.value }))}
              placeholder="Ex: Banco do Brasil"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-emprestimo-valor-total-r">Valor Total (R$)</Label>
              <Input
                id="edit-emprestimo-valor-total-r"
                type="number"
                min={0.01}
                step="0.01"
                value={form.valor_total}
                onChange={(e) => setForm((p) => ({ ...p, valor_total: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-emprestimo-numero-de-parcelas">Número de Parcelas</Label>
              <Input
                id="edit-emprestimo-numero-de-parcelas"
                type="number"
                min={1}
                step={1}
                value={form.numero_parcelas}
                onChange={(e) => setForm((p) => ({ ...p, numero_parcelas: e.target.value }))}
              />
            </div>
          </div>

          {form.colaborador_id && (
            <div
              className={`p-3 rounded-lg border flex flex-col gap-2 ${margem.marginData.isValid ? 'bg-success/5 border-success/20' : 'bg-destructive/5 border-destructive/20'}`}
            >
              <MargemConsignavelPainel
                margemTela={MARGEM_CONSIGNAVEL_TELA}
                marginData={margem.marginData}
                parcelasAtivas={margem.parcelasAtivas}
                colaboradorCarregado={margem.colaboradorCarregado}
                erroColaborador={margem.erroColaborador}
                semSalario={margem.semSalario}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="edit-emprestimo-data-de-inicio">Data de Início</Label>
            <Input
              id="edit-emprestimo-data-de-inicio"
              type="date"
              value={form.data_inicio}
              onChange={(e) => setForm((p) => ({ ...p, data_inicio: e.target.value }))}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button>
            disabled={!permitido || !margem.podeSalvar || saving}
            onClick={() => {
              if (!emprestimo) return;
              const valorTotal = Number(form.valor_total);
              const numeroParcelas = Number(form.numero_parcelas);
              onSave(emprestimo.id, {
                instituicao_financeira: form.instituicao_financeira,
                valor_total: valorTotal,
                numero_parcelas: numeroParcelas,
                valor_parcela: valorTotal / numeroParcelas,
                data_inicio: form.data_inicio,
              });
            }}
          >
            {saving ? 'Salvando...' : 'Salvar correção'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
