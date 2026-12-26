import { todayLocalISO, dataLocal } from '@/utils/dateLocal';
import { Card, CardContent } from '@/components/ui/card';
import { useBeneficiosColaborador } from '@/hooks/useBeneficiosColaborador';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Trash2, Plus, Gift, Info, Calendar } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { FormField, FormSelect } from '@/components/forms';
import { useForm, Controller } from 'react-hook-form';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface BeneficiosTabProps {
  colaboradorId: string;
}

type VinculoForm = {
  tipo_beneficio_id: string;
  valor: number;
  desconto: number;
  data_inicio: string;
};

export function BeneficiosTab({ colaboradorId }: BeneficiosTabProps) {
  const { beneficios, isLoading, vincularBeneficio, desvincularBeneficio } = useBeneficiosColaborador(colaboradorId);
  const { data: planosDisponiveis = [] } = useQuery({
    queryKey: ['tipos-beneficio-ativos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tipos_beneficio')
        .select('id, nome, codigo, valor_padrao')
        .eq('ativo', true)
        .order('nome');
      if (error) throw error;
      return data ?? [];
    },
  });
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [removendo, setRemovendo] = useState<string | null>(null);
  // `desvincularBeneficio` é a mutateAsync do hook: o pendente fica em estado
  // local para o ConfirmDialog não fechar no meio do envio.
  const [removendoAgora, setRemovendoAgora] = useState(false);

  const { register, handleSubmit, reset, watch, control, formState } = useForm<VinculoForm>({
    defaultValues: {
      tipo_beneficio_id: '',
      valor: 0,
      desconto: 0,
      data_inicio: todayLocalISO(),
    },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const selectedPlanId = watch('tipo_beneficio_id');
  const selectedPlan = planosDisponiveis.find((p) => p.id === selectedPlanId) ?? null;

  const formatCurrency = (v: number | null) => (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const beneficioDe = (id: string | null) => (id ? (beneficios.find((b) => b.id === id) ?? null) : null);

  const onVincular = async (data: VinculoForm) => {
    await vincularBeneficio({
      ...data,
      valor: data.valor || selectedPlan?.valor_padrao || 0,
      status_vinculo: 'ativo',
    });
    setIsDialogOpen(false);
    reset();
  };

  if (isLoading)
    return (
      <div className="flex justify-center p-8">
        <Spinner />
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-display font-bold flex items-center gap-2">
          <Gift className="h-5 w-5 text-primary" /> Benefícios Ativos
        </h3>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="rounded-xl gap-2 shadow-xs">
              <Plus className="h-4 w-4" /> Vincular Benefício
            </Button>
          </DialogTrigger>
          <DialogContent size="md">
            <DialogHeader>
              <DialogTitle>Vincular Benefício ao Colaborador</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit(onVincular)} className="space-y-4 pt-4">
              <Controller
                name="tipo_beneficio_id"
                control={control}
                rules={{ required: true }}
                render={({ field }) => (
                  <FormSelect
                    label="Plano de Benefício"
                    options={planosDisponiveis.map((p) => ({ value: p.id, label: p.nome }))}
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  label="Valor (R$)"
                  type="number"
                  step="0.01"
                  {...register('valor')}
                  placeholder={selectedPlan?.valor_padrao?.toString()}
                />
                <FormField label="Desconto (R$)" type="number" step="0.01" {...register('desconto')} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField label="Data Início" type="date" {...register('data_inicio')} />
              </div>

              <Button
                type="submit"
                className="w-full rounded-xl mt-4"
                disabled={formState.isSubmitting}
                aria-busy={formState.isSubmitting || undefined}
              >
                {formState.isSubmitting ? 'Salvando…' : 'Vincular Agora'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-info/20 bg-info/5 rounded-2xl md:col-span-3">
          <CardContent className="p-4 flex items-center gap-3">
            <Info className="h-5 w-5 text-info" />
            <p className="text-xs text-foreground font-body">
              Os valores de desconto em folha são calculados automaticamente com base nas regras de cada benefício e no
              salário base do colaborador.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border rounded-2xl overflow-hidden shadow-elevated">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30 hover:bg-muted/30">
                <TableHead className="font-display font-semibold">Benefício</TableHead>
                <TableHead className="font-display font-semibold">Tipo</TableHead>
                <TableHead className="font-display font-semibold text-right tabular-nums">Valor</TableHead>
                <TableHead className="font-display font-semibold text-right tabular-nums">Desconto</TableHead>
                <TableHead className="font-display font-semibold text-center">Vigência</TableHead>
                <TableHead className="font-display font-semibold">Status</TableHead>
                <TableHead className="w-[50px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {!beneficios || beneficios.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground font-body">
                    Nenhum benefício vinculado a este colaborador.
                  </TableCell>
                </TableRow>
              ) : (
                beneficios?.map((b) => (
                  <TableRow key={b.id} className="hover:bg-accent/30 transition-colors">
                    <TableCell className="font-body font-medium">{b.tipo_beneficio?.nome}</TableCell>
                    <TableCell className="font-body capitalize text-xs">
                      <Badge variant="outline" className="font-normal border-muted-foreground/20">
                        {b.tipo_beneficio?.codigo || '-'}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-body text-success font-semibold text-sm text-right tabular-nums">
                      {formatCurrency(b.valor)}
                    </TableCell>
                    <TableCell className="font-body text-destructive font-semibold text-sm text-right tabular-nums">
                      {formatCurrency(b.desconto)}
                    </TableCell>
                    <TableCell className="font-body text-caption text-center">
                      <div className="flex items-center justify-center gap-1 text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        {b.data_inicio ? dataLocal(b.data_inicio).toLocaleDateString('pt-BR') : '-'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          b.status_vinculo === 'ativo'
                            ? 'bg-success/15 text-success border-0 text-caption rounded-full'
                            : 'bg-muted text-muted-foreground border-0 text-caption rounded-full'
                        }
                      >
                        {b.status_vinculo === 'ativo' ? 'Ativo' : 'Inativo'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Excluir"
                        className="rounded-xl text-destructive hover:bg-destructive/10 h-8 w-8"
                        onClick={() => setRemovendo(b.id)}
                        title="Remover Benefício"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ConfirmDialog
        abertoExterno={!!removendo}
        onAbertoExternoChange={(aberto) => {
          if (!aberto) setRemovendo(null);
        }}
        titulo={`Desvincular ${beneficioDe(removendo)?.tipo_beneficio?.nome ?? 'este benefício'} deste colaborador?`}
        descricao="O vínculo é apagado. Para voltar, será preciso vincular de novo."
        textoConfirmar="Desvincular"
        pendente={removendoAgora}
        onConfirm={async () => {
          if (!removendo) return;
          setRemovendoAgora(true);
          try {
            await desvincularBeneficio(removendo);
          } catch {
            /* toast no onError da mutation */
          } finally {
            setRemovendoAgora(false);
            setRemovendo(null);
          }
        }}
      />
    </div>
  );
}
