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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useDepartamentos } from '@/hooks/useDepartamentos';
import { useColaboradores } from '@/hooks/useColaboradores';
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

const SEM_VINCULO = '__sem_vinculo__';

const normalizarId = (v?: string | null) => (v && v !== SEM_VINCULO ? v : null);

export function NovoDepartamentoDialog({ open, onOpenChange, departamento }: Props) {
  const { criar, atualizar, empresaId } = useDepartamentos();
  const { departamentos: todosDepartamentos } = useDepartamentos({ pageSize: 100 });
  const departamentos = todosDepartamentos ?? [];
  const { colaboradores: todosColaboradores } = useColaboradores();
  const colaboradores = todosColaboradores ?? [];
  const [saving, setSaving] = useState(false);
  // Formulário derivado do departamento em edição; ressincroniza a cada abertura do diálogo.
  const [form, setForm] = useSyncedState(
    departamento,
    (d) => ({
      nome: d?.nome || '',
      ativo: d?.ativo !== false,
      departamento_pai_id: d?.departamento_pai_id || '',
      gestor_id: d?.gestor_id || '',
      responsavel_id: d?.responsavel_id || '',
    }),
    open
  );

  // Só departamentos da mesma empresa podem ser "pai" (E069). O próprio
  // departamento e seus descendentes saem da lista: escolher um deles criaria
  // um ciclo e a árvore do organograma sumiria com o ramo.
  const opcoesPai = (() => {
    const porId = new Map(departamentos.map((d) => [d.id, d]));
    const bloqueados = new Set<string>();
    if (departamento?.id) {
      bloqueados.add(departamento.id);
      let mudou = true;
      while (mudou) {
        mudou = false;
        porId.forEach((d) => {
          if (d.departamento_pai_id && bloqueados.has(d.departamento_pai_id) && !bloqueados.has(d.id)) {
            bloqueados.add(d.id);
            mudou = true;
          }
        });
      }
    }
    return departamentos.filter((d) => !bloqueados.has(d.id));
  })();

  const handleSave = async () => {
    if (!form.nome.trim()) {
      toast.error('Informe o nome do departamento');
      return;
    }
    const paiId = normalizarId(form.departamento_pai_id);
    if (paiId && departamento?.id && !opcoesPai.some((d) => d.id === paiId)) {
      toast.error('O departamento pai não pode ser o próprio departamento nem um subordinado a ele.');
      return;
    }
    const dados = {
      nome: form.nome,
      ativo: form.ativo,
      departamento_pai_id: paiId,
      gestor_id: normalizarId(form.gestor_id),
      responsavel_id: normalizarId(form.responsavel_id),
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

          <div className="space-y-2">
            <Label htmlFor="novo-dep-pai">Departamento pai</Label>
            <Select
              value={form.departamento_pai_id || SEM_VINCULO}
              onValueChange={(v) => setForm((p) => ({ ...p, departamento_pai_id: v }))}
            >
              <SelectTrigger id="novo-dep-pai">
                <SelectValue placeholder="Nenhum (unidade raiz)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SEM_VINCULO}>Nenhum (unidade raiz)</SelectItem>
                {opcoesPai.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Define abaixo de qual departamento este aparece no organograma.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="novo-dep-gestor">Gestor</Label>
              <Select
                value={form.gestor_id || SEM_VINCULO}
                onValueChange={(v) => setForm((p) => ({ ...p, gestor_id: v }))}
              >
                <SelectTrigger id="novo-dep-gestor">
                  <SelectValue placeholder="Sem gestor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_VINCULO}>Sem gestor</SelectItem>
                  {colaboradores.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nome_completo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="novo-dep-responsavel">Responsável</Label>
              <Select
                value={form.responsavel_id || SEM_VINCULO}
                onValueChange={(v) => setForm((p) => ({ ...p, responsavel_id: v }))}
              >
                <SelectTrigger id="novo-dep-responsavel">
                  <SelectValue placeholder="Sem responsável" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_VINCULO}>Sem responsável</SelectItem>
                  {colaboradores.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nome_completo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
