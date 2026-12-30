import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';

interface HistoryCreateContractDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: {
    data_inicio: string;
    cargo: string;
    departamento: string;
    tipo_contrato: string;
    salario: number | null;
    carga_horaria_semanal: number | null;
    motivo_alteracao: string;
  }) => Promise<unknown>;
}

const emptyForm = {
  data_inicio: '',
  cargo: '',
  departamento: '',
  tipo_contrato: '',
  salario: '',
  carga_horaria_semanal: '',
  motivo_alteracao: '',
};

// Mesmo formulário/mutation que já existia em HistoricoContratosTab.tsx —
// só muda de aba própria pra ação acionada pelo menu "+" da toolbar unificada.
export function HistoryCreateContractDialog({ open, onOpenChange, onSubmit }: HistoryCreateContractDialogProps) {
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();
  const idCampo5 = useId();
  const idCampo6 = useId();
  const idCampo7 = useId();

  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!form.data_inicio || !form.motivo_alteracao) {
      toast.error('Data e motivo são obrigatórios');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        ...form,
        salario: form.salario ? Number(form.salario) : null,
        carga_horaria_semanal: form.carga_horaria_semanal ? Number(form.carga_horaria_semanal) : null,
      });
      setForm(emptyForm);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Registrar Alteração Contratual</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <Label htmlFor={idCampo1}>Data Início *</Label>
            <Input
              type="date"
              value={form.data_inicio}
              onChange={(e) => setForm((f) => ({ ...f, data_inicio: e.target.value }))}
              id={idCampo1}
            />
          </div>
          <div>
            <Label htmlFor={idCampo2}>Cargo</Label>
            <Input
              value={form.cargo}
              onChange={(e) => setForm((f) => ({ ...f, cargo: e.target.value }))}
              id={idCampo2}
            />
          </div>
          <div>
            <Label htmlFor={idCampo3}>Departamento</Label>
            <Input
              value={form.departamento}
              onChange={(e) => setForm((f) => ({ ...f, departamento: e.target.value }))}
              id={idCampo3}
            />
          </div>
          <div>
            <Label htmlFor={idCampo4}>Tipo Contrato</Label>
            <Input
              value={form.tipo_contrato}
              onChange={(e) => setForm((f) => ({ ...f, tipo_contrato: e.target.value }))}
              id={idCampo4}
            />
          </div>
          <div>
            <Label htmlFor={idCampo5}>Salário</Label>
            <Input
              type="number"
              value={form.salario}
              onChange={(e) => setForm((f) => ({ ...f, salario: e.target.value }))}
              id={idCampo5}
            />
          </div>
          <div>
            <Label htmlFor={idCampo6}>Carga Horária Semanal</Label>
            <Input
              type="number"
              value={form.carga_horaria_semanal}
              onChange={(e) => setForm((f) => ({ ...f, carga_horaria_semanal: e.target.value }))}
              id={idCampo6}
            />
          </div>
          <div className="md:col-span-2">
            <Label htmlFor={idCampo7}>Motivo da Alteração *</Label>
            <Input
              value={form.motivo_alteracao}
              onChange={(e) => setForm((f) => ({ ...f, motivo_alteracao: e.target.value }))}
              id={idCampo7}
            />
          </div>
        </div>
        <div className="flex justify-end pt-1">
          <Button size="sm" className="rounded-lg px-4" onClick={handleSubmit} disabled={submitting}>
            Salvar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
