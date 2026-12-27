import { useState, useMemo, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Info, AlertCircle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { todayLocalISO } from '@/utils/dateLocal';
import type { ColaboradorResumoBasico, NovoEmprestimoInput } from '@/types/descontos';
import { useMargemConsignavel, type ParcelaAtivaEmprestimo } from './emprestimoEdicao';
import { MargemConsignavelPainel } from './MargemConsignavelPainel';
// A barra de margem mora no painel acima, mas está na régua global do sistema:
// `duration-progresso` (1200ms) + `ease-out` + o marcador
// `barra-progresso-preenchimento`, o gancho do `prefers-reduced-motion`.

/**
 * Teto que esta tela aplica sobre o salário base: a faixa de empréstimo da Lei
 * 10.820. Precisa ficar <= MARGEM_CONSIGNAVEL_BANCO, senão a tela libera um
 * registro que o banco recusa e o usuário leva erro depois de confirmar.
 */
export const MARGEM_CONSIGNAVEL_TELA = 0.3;

/**
 * Espelho do teto do backstop no banco — trigger trg_consignado_valida_margem,
 * hoje na migration 20261119110000. Existe para o teste de coerência travar a
 * dupla; a tela não usa este valor.
 *
 * Era 0.35 e virou 0.30: 35% é a margem TOTAL da Lei 10.820 art. 1º §1º, da
 * qual 5% são exclusivos do cartão de crédito consignado. A faixa do
 * empréstimo é 30%, que é o que esta tela sempre aplicou. Os 35% seguem
 * corretos em src/calculators, onde o cálculo é o da margem total.
 */
export const MARGEM_CONSIGNAVEL_BANCO = 0.3;

export function NewLoanDialog({
  colaboradores,
  emprestimos = [],
  onSave,
  abertoExterno,
  onAbrirExternoConsumido,
}: {
  colaboradores: ColaboradorResumoBasico[];
  /** Empréstimos já carregados da empresa: as parcelas ativas consomem a mesma margem. */
  emprestimos?: Array<Omit<ParcelaAtivaEmprestimo, 'id'> & { id?: string }>;
  onSave: (v: NovoEmprestimoInput) => void;
  /** Abertura pedida por fora (E121: botão do estado vazio da tabela). */
  abertoExterno?: boolean;
  onAbrirExternoConsumido?: () => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (abertoExterno) {
      setOpen(true);
      onAbrirExternoConsumido?.();
    }
  }, [abertoExterno, onAbrirExternoConsumido]);
  const [form, setForm] = useState({
    colaborador_id: '',
    instituicao_financeira: '',
    valor_total: '',
    numero_parcelas: '',
    data_inicio: todayLocalISO(),
  });

  const margem = useMargemConsignavel(
    form,
    (emprestimos as ParcelaAtivaEmprestimo[]).map((e, i) => ({ ...e, id: e.id ?? String(i) })),
    MARGEM_CONSIGNAVEL_TELA
  );
  const { marginData, parcelasAtivas, colaboradorCarregado, erroColaborador, semSalario, valoresValidos } = margem;

  const handleSubmit = () => {
    if (!marginData.isValid || !valoresValidos) return;
    const valor_parcela = Number(form.valor_total) / Number(form.numero_parcelas);
    onSave({
      ...form,
      valor_total: Number(form.valor_total),
      numero_parcelas: Number(form.numero_parcelas),
      valor_parcela,
    });
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 rounded-xl">
          <Plus className="h-4 w-4" /> Novo Empréstimo
        </Button>
      </DialogTrigger>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Registrar Empréstimo Consignado
            <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wider">
              Compliance L10.820
            </Badge>
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="novo-emprestimo-colaborador">Colaborador</Label>
            <Select value={form.colaborador_id} onValueChange={(v) => setForm((p) => ({ ...p, colaborador_id: v }))}>
              <SelectTrigger id="novo-emprestimo-colaborador">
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
            <Label htmlFor="novo-emprestimo-instituicao-financeira">Instituição Financeira</Label>
            <Input
              id="novo-emprestimo-instituicao-financeira"
              value={form.instituicao_financeira}
              onChange={(e) => setForm((p) => ({ ...p, instituicao_financeira: e.target.value }))}
              placeholder="Ex: Banco do Brasil"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="novo-emprestimo-valor-total-r">Valor Total (R$)</Label>
              <Input
                id="novo-emprestimo-valor-total-r"
                type="number"
                min={0.01}
                step="0.01"
                value={form.valor_total}
                onChange={(e) => setForm((p) => ({ ...p, valor_total: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="novo-emprestimo-numero-de-parcelas">Número de Parcelas</Label>
              <Input
                id="novo-emprestimo-numero-de-parcelas"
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
              className={`p-3 rounded-lg border flex flex-col gap-2 ${marginData.isValid ? 'bg-success/5 border-success/20' : 'bg-destructive/5 border-destructive/20'}`}
            >
              <MargemConsignavelPainel
                margemTela={MARGEM_CONSIGNAVEL_TELA}
                marginData={marginData}
                parcelasAtivas={parcelasAtivas}
                colaboradorCarregado={colaboradorCarregado}
                erroColaborador={erroColaborador}
                semSalario={semSalario}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="novo-emprestimo-data-de-inicio">Data de Início</Label>
            <Input
              id="novo-emprestimo-data-de-inicio"
              type="date"
              value={form.data_inicio}
              onChange={(e) => setForm((p) => ({ ...p, data_inicio: e.target.value }))}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={!margem.podeSalvar}>
            Confirmar Registro
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Badge({
  children,
  variant,
  className,
}: {
  children: React.ReactNode;
  variant?: 'outline' | 'default';
  className?: string;
}) {
  const variants: Record<'outline' | 'default', string> = {
    outline: 'border border-muted-foreground/30 text-muted-foreground',
    default: 'bg-primary text-primary-foreground',
  };
  return <span className={`px-2 py-0.5 rounded-full ${variants[variant ?? 'default']} ${className}`}>{children}</span>;
}
