import type { Tables } from '@/integrations/supabase/types';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Plus } from 'lucide-react';

const tiposExame = [
  { value: 'admissional', label: 'Admissional' },
  { value: 'periodico', label: 'Periódico' },
  { value: 'retorno_trabalho', label: 'Retorno ao Trabalho' },
  { value: 'mudanca_funcao', label: 'Mudança de Função' },
  { value: 'demissional', label: 'Demissional' },
];

const resultados = [
  { value: 'apto', label: 'Apto' },
  { value: 'inapto', label: 'Inapto' },
  { value: 'apto_restricao', label: 'Apto com Restrição' },
];

interface ExameFormDialogProps {
  colaboradores: Pick<Tables<'colaboradores'>, 'id' | 'nome_completo'>[];
  /** `onSaved` deve ser chamado só após salvar com sucesso: fecha e limpa o formulário. */
  onSubmit: (
    form: {
      colaborador_id: string;
      tipo: string;
      data_exame: string;
      data_validade: string;
      medico: string;
      crm: string;
      resultado: string;
    },
    onSaved: () => void
  ) => void;
  isPending?: boolean;
  /** Modo edição (controlado): valores iniciais, estado de abertura e título. */
  initial?: { [K in keyof typeof emptyForm]?: string | null };
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title?: string;
}

const emptyForm = {
  colaborador_id: '',
  tipo: '',
  data_exame: '',
  data_validade: '',
  medico: '',
  crm: '',
  resultado: '',
};

export function ExameFormDialog({
  colaboradores,
  onSubmit,
  isPending,
  initial,
  open: openProp,
  onOpenChange,
  title,
}: ExameFormDialogProps) {
  const [openState, setOpenState] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : openState;
  const setOpen = (o: boolean) => (controlled ? onOpenChange?.(o) : setOpenState(o));

  // Modo edição: ao receber um novo registro, preenche o formulário com seus valores.
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    if (initial) {
      const base = { ...emptyForm };
      for (const k of Object.keys(base) as (keyof typeof emptyForm)[]) base[k] = initial[k] ?? '';
      setForm(base);
    }
  }

  // Validade anterior à data do exame viola o CHECK exames_validade_coerente no banco.
  const validadeInvalida = !!form.data_exame && !!form.data_validade && form.data_validade < form.data_exame;

  const handleSubmit = () => {
    // Fecha só quando o pai confirmar o sucesso; em erro o diálogo fica aberto com os dados digitados.
    onSubmit(form, () => {
      setForm(emptyForm);
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!controlled && (
        <DialogTrigger asChild>
          <Button size="sm" className="rounded-xl shrink-0">
            <Plus className="h-4 w-4 mr-1" />
            Novo Exame
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display">{title ?? 'Registrar Exame Ocupacional'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="exame-colaborador">Colaborador *</Label>
            <Select value={form.colaborador_id} onValueChange={(v) => setForm((p) => ({ ...p, colaborador_id: v }))}>
              <SelectTrigger id="exame-colaborador">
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

          <div>
            <Label htmlFor="exame-tipo-de-exame">Tipo de Exame *</Label>
            <Select value={form.tipo} onValueChange={(v) => setForm((p) => ({ ...p, tipo: v }))}>
              <SelectTrigger id="exame-tipo-de-exame">
                <SelectValue placeholder="Selecione o tipo" />
              </SelectTrigger>
              <SelectContent>
                {tiposExame.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="exame-data-do-exame">Data do Exame</Label>
              <Input
                id="exame-data-do-exame"
                type="date"
                value={form.data_exame}
                onChange={(e) => setForm((p) => ({ ...p, data_exame: e.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="exame-validade">Validade</Label>
              <Input
                id="exame-validade"
                type="date"
                value={form.data_validade}
                onChange={(e) => setForm((p) => ({ ...p, data_validade: e.target.value }))}
              />
            </div>
          </div>
          {validadeInvalida && (
            <p className="text-sm text-destructive">A validade não pode ser anterior à data do exame.</p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="exame-medico-responsavel">Médico Responsável</Label>
              <Input
                id="exame-medico-responsavel"
                value={form.medico}
                onChange={(e) => setForm((p) => ({ ...p, medico: e.target.value }))}
                placeholder="Dr. Nome"
              />
            </div>
            <div>
              <Label htmlFor="exame-crm">CRM</Label>
              <Input
                id="exame-crm"
                value={form.crm}
                onChange={(e) => setForm((p) => ({ ...p, crm: e.target.value }))}
                placeholder="12345/UF"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="exame-resultado">Resultado</Label>
            <Select value={form.resultado} onValueChange={(v) => setForm((p) => ({ ...p, resultado: v }))}>
              <SelectTrigger id="exame-resultado">
                <SelectValue placeholder="Selecione o resultado" />
              </SelectTrigger>
              <SelectContent>
                {resultados.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button>
            className="w-full rounded-xl"
            onClick={handleSubmit}
            disabled={!form.colaborador_id || !form.tipo || validadeInvalida || isPending}
          >
            {controlled ? 'Salvar Alterações' : 'Registrar Exame'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
