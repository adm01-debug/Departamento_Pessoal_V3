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
import { ExpedienteDoDepartamento } from './ExpedienteDoDepartamento';
import { FormSelect } from '@/components/forms/FormSelect';
import { UFS } from '@/constants/ufs';
import { useCargos } from '@/hooks/useCargos';

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  departamento?: Departamento | null;
}
export function NovoDepartamentoDialog({ open, onOpenChange, departamento }: Props) {
  const { criar, atualizar, empresaId } = useDepartamentos();
  const { cargos } = useCargos();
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

  // Horario do departamento: so vale para o ponto quando esta inteiro.
  const [expediente, setExpediente] = useSyncedState(
    departamento,
    (d) => ({
      dias: (d?.expediente_dias ?? []) as number[],
      entrada: (d?.expediente_entrada ?? '').slice(0, 5),
      saida: (d?.expediente_saida ?? '').slice(0, 5),
      intervalo: d?.expediente_intervalo_minutos == null ? '' : String(d.expediente_intervalo_minutos),
    }),
    open
  );

  // Cargo que chefia e cidade: a cidade so vale com o estado.
  const [chefia, setChefia] = useSyncedState(
    departamento,
    (d) => ({
      cargo_chefe_id: d?.cargo_chefe_id ?? '',
      cidade: d?.cidade ?? '',
      uf: d?.uf ?? '',
    }),
    open
  );

  // Vazio vai como null: a constraint do banco exige a semana fechada ou nada.
  const expedienteData = () => ({
    expediente_dias: expediente.dias.length > 0 ? expediente.dias : null,
    expediente_entrada: expediente.entrada || null,
    expediente_saida: expediente.saida || null,
    expediente_intervalo_minutos: expediente.intervalo === '' ? null : Number(expediente.intervalo),
    cargo_chefe_id: chefia.cargo_chefe_id || null,
    cidade: chefia.cidade.trim() || null,
    uf: chefia.uf || null,
  });

  const handleSave = async () => {
    if (!form.nome.trim()) {
      toast.error('Informe o nome do departamento');
      return;
    }
    // Cidade e estado andam juntos: uma sem a outra deixaria o cadastro pela metade.
    if ((chefia.cidade.trim() === '') !== (chefia.uf === '')) {
      toast.error('Informe a cidade e o estado juntos.');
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
        await atualizar({
          id: departamento.id,
          data: { nome: form.nome.trim(), ativo: form.ativo, ...expedienteData() },
        });
      } else {
        await criar({ ...form, ...expedienteData() });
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
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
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

          <ExpedienteDoDepartamento value={expediente} onChange={setExpediente} />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-2 sm:col-span-3">
              <FormSelect
                label="Cargo que chefia"
                value={chefia.cargo_chefe_id}
                onChange={(v) => setChefia((p) => ({ ...p, cargo_chefe_id: v }))}
                options={[{ value: '', label: 'Não define' }, ...cargos.map((c) => ({ value: c.id, label: c.nome }))]}
              />
              <p className="text-xs text-muted-foreground">
                Com uma pessoa nesse cargo, ela é o responsável; sem ninguém ou com duas, fica vazio.
              </p>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="dep-cidade">Cidade</Label>
              <Input
                id="dep-cidade"
                value={chefia.cidade}
                onChange={(e) => setChefia((p) => ({ ...p, cidade: e.target.value }))}
                placeholder="Ex: Rio Verde"
              />
            </div>
            <div className="space-y-2">
              <FormSelect
                label="Estado"
                value={chefia.uf}
                onChange={(v) => setChefia((p) => ({ ...p, uf: v }))}
                options={[{ value: '', label: '—' }, ...UFS.map((u) => ({ value: u, label: u }))]}
              />
            </div>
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
