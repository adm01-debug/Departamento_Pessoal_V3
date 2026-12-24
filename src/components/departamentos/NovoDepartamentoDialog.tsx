import type { Departamento } from '@/types/entities';
import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Spinner } from '@/components/ui/spinner';
import { useDepartamentos } from '@/hooks/useDepartamentos';
import { departamentoService } from '@/services/departamentoService';
import { safeErrorMessage } from '@/utils/safeError';
import { useSyncedState } from '@/hooks/useSyncedState';
import { toast } from 'sonner';
import { Building2, Save } from 'lucide-react';

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  departamento?: Departamento | null;
}

export function NovoDepartamentoDialog({ open, onOpenChange, departamento }: Props) {
  const { criar, atualizar, empresaId } = useDepartamentos();
  const [saving, setSaving] = useState(false);
  // Formulário derivado do departamento em edição; ressincroniza a cada abertura do diálogo.
  const [form, setForm] = useSyncedState(
    departamento,
    (d) => ({
      nome: d?.nome || '',
      ativo: d?.ativo !== false,
    }),
    open
  );

  const handleSave = async () => {
    if (!form.nome.trim()) {
      toast.error('Informe o nome do departamento');
      return;
    }
    setSaving(true);
    try {
      if (departamento?.id) {
        // Inativação bloqueada enquanto houver colaboradores vinculados ao departamento.
        if (empresaId && departamento.ativo !== false && !form.ativo) {
          let vinculados: number;
          try {
            vinculados = await departamentoService.contarColaboradoresVinculados(departamento.nome, empresaId);
          } catch (err) {
            toast.error(safeErrorMessage(err, 'Não foi possível verificar os colaboradores vinculados.'));
            return;
          }
          if (vinculados > 0) {
            toast.error(
              `Não é possível inativar "${departamento.nome}": ${vinculados} colaborador(es) ainda vinculado(s). Transfira-os para outro departamento antes.`
            );
            return;
          }
        }
        await atualizar({ id: departamento.id, data: form });
      } else {
        await criar(form);
      }
      onOpenChange(false);
    } catch (e) {
      // toast já tratado no hook
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <Building2 className="h-5 w-5 text-primary" />
            {departamento ? 'Editar Departamento' : 'Novo Departamento'}
          </DialogTitle>
          <DialogDescription>Cadastre uma unidade ou centro de custo da empresa.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="novo-dep-nome">Nome *</Label>
            <Input
              id="novo-dep-nome"
              value={form.nome}
              onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
              placeholder="Ex: Recursos Humanos"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border/40 p-3">
            <div>
              <Label htmlFor="novo-dep-departamento-ativo" className="font-bold">
                Departamento ativo
              </Label>
              <p className="text-xs text-muted-foreground">Inativos não aparecem em novos cadastros</p>
            </div>
            <Switch
              id="novo-dep-departamento-ativo"
              checked={form.ativo}
              onCheckedChange={(v) => setForm((p) => ({ ...p, ativo: v }))}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={saving} className="gap-2 rounded-xl shadow-glow">
            {saving ? <Spinner size="sm" /> : <Save className="h-4 w-4" />}
            {departamento ? 'Salvar' : 'Criar Departamento'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
