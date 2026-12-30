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
import { useCargos } from '@/hooks/useCargos';
import { FormSelect } from '@/components/forms/FormSelect';
import { UFS } from '@/constants/ufs';
import { ExpedienteDoDepartamento, type Expediente } from './ExpedienteDoDepartamento';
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
  const { cargos } = useCargos({ pageSize: 100 });
  const [saving, setSaving] = useState(false);
  // Formulário derivado do departamento em edição; ressincroniza a cada abertura do diálogo.
  const [form, setForm] = useSyncedState(
    departamento,
    (d) => ({
      nome: d?.nome || '',
      cargo_chefe_id: d?.cargo_chefe_id ?? null,
      cidade: d?.cidade ?? '',
      uf: d?.uf ?? '',
      expediente: {
        dias: d?.expediente_dias ?? [],
        entrada: d?.expediente_entrada?.slice(0, 5) ?? '',
        saida: d?.expediente_saida?.slice(0, 5) ?? '',
        intervalo: d?.expediente_intervalo_minutos?.toString() ?? '',
      } as Expediente,
      ativo: d?.ativo !== false,
    }),
    open
  );

  const handleSave = async () => {
    if (!form.nome.trim()) {
      toast.error('Informe o nome do departamento');
      return;
    }
    const cidade = form.cidade.trim();
    if (Boolean(cidade) !== Boolean(form.uf)) {
      toast.error('Informe a cidade e o estado, ou deixe os dois em branco.');
      return;
    }
    const { expediente, ...resto } = form;
    const dados = {
      ...resto,
      cidade: cidade || null,
      uf: form.uf || null,
      expediente_dias: expediente.dias.length > 0 ? expediente.dias : null,
      expediente_entrada: expediente.entrada || null,
      expediente_saida: expediente.saida || null,
      expediente_intervalo_minutos: expediente.intervalo === '' ? null : Number(expediente.intervalo),
    };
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
        await atualizar({ id: departamento.id, data: dados });
      } else {
        await criar(dados);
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[520px]">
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

          <FormSelect
            label="Cargo que chefia"
            value={form.cargo_chefe_id ?? 'nenhum'}
            options={[
              { value: 'nenhum', label: 'Sem chefe definido' },
              ...cargos
                .filter((c) => c.ativo !== false || c.id === form.cargo_chefe_id)
                .map((c) => ({ value: c.id, label: c.nome })),
            ]}
            onChange={(v) => setForm((p) => ({ ...p, cargo_chefe_id: v === 'nenhum' ? null : v }))}
            description="Quem ocupa o cargo vira o responsável. Se a pessoa mudar, o responsável muda junto."
          />

          <div className="grid grid-cols-[1fr_120px] gap-4">
            <div className="space-y-2">
              <Label htmlFor="novo-dep-cidade">Cidade</Label>
              <Input
                id="novo-dep-cidade"
                value={form.cidade}
                onChange={(e) => setForm((p) => ({ ...p, cidade: e.target.value }))}
                placeholder="Define os feriados municipais"
              />
            </div>
            <FormSelect
              label="Estado"
              value={form.uf || 'nenhum'}
              options={[{ value: 'nenhum', label: '—' }, ...UFS.map((uf) => ({ value: uf, label: uf }))]}
              onChange={(v) => setForm((p) => ({ ...p, uf: v === 'nenhum' ? '' : v }))}
            />
          </div>

          <ExpedienteDoDepartamento
            value={form.expediente}
            onChange={(expediente) => setForm((p) => ({ ...p, expediente }))}
          />

          <div className="flex items-center justify-between rounded-xl border border-border p-3">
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
