import { useState, useMemo } from 'react';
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
}: {
  colaboradores: ColaboradorResumoBasico[];
  /** Empréstimos já carregados da empresa: as parcelas ativas consomem a mesma margem. */
  emprestimos?: Array<{ colaborador_id: string; valor_parcela: number; status: string | null }>;
  onSave: (v: NovoEmprestimoInput) => void;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    colaborador_id: '',
    instituicao_financeira: '',
    valor_total: '',
    numero_parcelas: '',
    data_inicio: todayLocalISO(),
  });

  // Compliance Engine: Calculate Margin
  const {
    data: colaboradorData,
    isSuccess: colaboradorCarregado,
    isError: erroColaborador,
  } = useQuery({
    queryKey: ['colaborador-margin', form.colaborador_id],
    queryFn: async () => {
      if (!form.colaborador_id) return null;
      const { data, error } = await supabase
        .from('v_colaboradores_pii_projetada')
        .select('salario_proj')
        .eq('id', form.colaborador_id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!form.colaborador_id,
  });

  const parcelasAtivas = useMemo(
    () =>
      emprestimos
        .filter((e) => e.colaborador_id === form.colaborador_id && e.status === 'ativo')
        .reduce((acc, e) => acc + Number(e.valor_parcela || 0), 0),
    [emprestimos, form.colaborador_id]
  );

  const semSalario = colaboradorCarregado && !colaboradorData?.salario_proj;

  const marginData = useMemo(() => {
    // Sem salário base não há como calcular a margem: bloqueia em vez de liberar.
    if (!colaboradorData?.salario_proj) return { margin: 0, percent: 0, isValid: false };
    const valor_parcela = Number(form.valor_total) / (Number(form.numero_parcelas) || 1);
    const margin = colaboradorData.salario_proj * MARGEM_CONSIGNAVEL_TELA;
    const comprometido = parcelasAtivas + valor_parcela;
    const currentPercent = (comprometido / colaboradorData.salario_proj) * 100;

    return {
      margin,
      percent: currentPercent,
      isValid: comprometido <= margin,
    };
  }, [colaboradorData, form.valor_total, form.numero_parcelas, parcelasAtivas]);

  const parcelas = Number(form.numero_parcelas);
  const total = Number(form.valor_total);
  // numeric(12,2) no banco: parcela abaixo de 1 centavo arredonda para 0 e viola a CHECK
  const valoresValidos = total >= 0.01 && Number.isInteger(parcelas) && parcelas >= 1 && total / parcelas >= 0.01;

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
      <DialogContent className="sm:max-w-[500px]">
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
            <Label>Colaborador</Label>
            <Select value={form.colaborador_id} onValueChange={(v) => setForm((p) => ({ ...p, colaborador_id: v }))}>
              <SelectTrigger>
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
            <Label>Instituição Financeira</Label>
            <Input
              value={form.instituicao_financeira}
              onChange={(e) => setForm((p) => ({ ...p, instituicao_financeira: e.target.value }))}
              placeholder="Ex: Banco do Brasil"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Valor Total (R$)</Label>
              <Input
                type="number"
                min={0.01}
                step="0.01"
                value={form.valor_total}
                onChange={(e) => setForm((p) => ({ ...p, valor_total: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Número de Parcelas</Label>
              <Input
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
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-1">
                  <Info className="h-3 w-3" /> Margem Consignável ({MARGEM_CONSIGNAVEL_TELA * 100}%)
                </span>
                <span>Max: R$ {marginData.margin.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${marginData.isValid ? 'bg-success' : 'bg-destructive'}`}
                  style={{ width: `${Math.min(marginData.percent, 100)}%` }}
                />
              </div>
              {parcelasAtivas > 0 && (
                <p className="text-[10px] text-muted-foreground">
                  Parcelas de empréstimos ativos: R${' '}
                  {parcelasAtivas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              )}
              {erroColaborador ? (
                <p className="text-[10px] text-destructive flex items-center gap-1 font-bold">
                  <AlertCircle className="h-3 w-3" /> Não foi possível carregar o salário do colaborador para calcular a
                  margem. Tente novamente.
                </p>
              ) : semSalario ? (
                <p className="text-[10px] text-destructive flex items-center gap-1 font-bold">
                  <AlertCircle className="h-3 w-3" /> Colaborador sem salário base cadastrado: não é possível calcular a
                  margem.
                </p>
              ) : (
                colaboradorCarregado &&
                !marginData.isValid && (
                  <p className="text-[10px] text-destructive flex items-center gap-1 font-bold">
                    <AlertCircle className="h-3 w-3" /> Alerta: Parcela excede a margem permitida por lei.
                  </p>
                )
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label>Data de Início</Label>
            <Input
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
          <Button onClick={handleSubmit} disabled={!marginData.isValid || !valoresValidos || !form.colaborador_id}>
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
