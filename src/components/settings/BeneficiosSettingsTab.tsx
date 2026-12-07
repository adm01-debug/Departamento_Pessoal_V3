import { useState, useId } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FormSwitch } from '@/components/forms';
import { Spinner } from '@/components/ui/spinner';
import { supabase } from '@/integrations/supabase/client';
import { Gift, RefreshCw, Plus, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { validateInput, validateTablePayload } from '@/schemas/validate';
import { beneficioSchema } from '@/schemas/beneficio';
import { useEmpresas } from '@/hooks/useEmpresas';

export function BeneficiosSettingsTab() {
  const uid = useId().replace(/:/g, ''); // QA 254 (UI-22)
  const qc = useQueryClient();
  const { empresaAtual } = useEmpresas();
  const [openNew, setOpenNew] = useState(false);
  const [form, setForm] = useState({ nome: '', tipo: '', valor: '' });

  // QA 158 (HK-08): sem filtro de empresa a RLS devolvia os planos das duas empresas.
  const { data: regras = [], isLoading } = useQuery({
    queryKey: ['configuracoes-beneficios', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('beneficios')
        .select('*')
        .eq('empresa_id', empresaAtual!.id)
        .order('nome');
      if (error) {
        if (error.code === '42P01') return [];
        throw error;
      }
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const criar = useMutation({
    mutationFn: async (d: typeof form) => {
      const nome = d.nome.trim().slice(0, 100);
      const tipo = d.tipo.trim().slice(0, 50);
      const valor = Number(d.valor);
      if (!nome) throw new Error('Nome do plano é obrigatório.');
      if (valor < 0 || valor > 99999.99 || isNaN(valor)) throw new Error('Valor inválido (entre 0 e 99.999,99).');

      // O gateway external-db-bridge recusa insert sem empresa_id em tabela
      // tenant-scoped com 403 TENANT_SCOPE_REQUIRED (external-db-bridge/
      // validation.ts:105-110). Sem esta guarda o botao falhava em producao.
      if (!empresaAtual?.id) throw new Error('Selecione uma empresa.');

      validateInput(beneficioSchema, { nome, tipo, valor }, 'BeneficiosSettingsTab:beneficios');
      const { error } = await supabase.from('beneficios').insert(
        validateTablePayload(
          'beneficios',
          {
            nome,
            tipo,
            valor,
            ativo: true,
            empresa_id: empresaAtual.id,
          },
          'BeneficiosSettingsTab:beneficios'
        )
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['configuracoes-beneficios'] });
      setOpenNew(false);
      setForm({ nome: '', tipo: '', valor: '' });
      toast.success('Regra de benefício criada');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao criar regra de benefício.')),
  });

  const alternarStatus = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error } = await supabase
        .from('beneficios')
        .update(validateTablePayload('beneficios', { ativo }, 'BeneficiosSettingsTab:beneficios'))
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['configuracoes-beneficios'] });
      toast.success('Status atualizado');
    },
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      if (!empresaAtual?.id) throw new Error('Selecione uma empresa.');
      const { data, error } = await supabase
        .from('beneficios')
        .delete()
        .eq('id', id)
        .eq('empresa_id', empresaAtual.id)
        .eq('obrigatorio_por_lei', false)
        .select('id');
      if (error) throw error;
      if (!data?.length)
        throw new Error(
          'Plano não excluído: ele é obrigatório por lei, não pertence à empresa selecionada ou já foi removido.'
        );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['configuracoes-beneficios'] });
      toast.success('Plano excluído');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao excluir plano.')),
  });

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <Card className="border border-border/30 shadow-elevated rounded-2xl overflow-hidden">
        <div className="h-[2px] bg-gradient-to-r from-xp to-store" />
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="font-display flex items-center gap-2">
                <Gift className="h-5 w-5 text-primary" /> Regras de Benefícios
              </CardTitle>
              <CardDescription className="font-body">
                Configure os planos, valores e elegibilidade global
              </CardDescription>
            </div>
            <Dialog open={openNew} onOpenChange={setOpenNew}>
              <DialogTrigger asChild>
                <Button size="sm" className="rounded-xl gap-2 font-body">
                  <Plus className="h-4 w-4" /> Novo Plano
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Novo Plano de Benefício</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor={`nome-do-plano-label-${uid}`}>Nome do Plano</Label>
                    <Input
                      value={form.nome}
                      onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
                      placeholder="E: VR Master"
                      id={`nome-do-plano-label-${uid}`}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`tipo-label-${uid}`}>Tipo</Label>
                    <Input
                      value={form.tipo}
                      onChange={(e) => setForm((p) => ({ ...p, tipo: e.target.value }))}
                      placeholder="E: Alimentação"
                      id={`tipo-label-${uid}`}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`valor-mensal-r-label-${uid}`}>Valor Mensal (R$)</Label>
                    <Input
                      type="number"
                      value={form.valor}
                      onChange={(e) => setForm((p) => ({ ...p, valor: e.target.value }))}
                      placeholder="0.00"
                      id={`valor-mensal-r-label-${uid}`}
                    />
                  </div>
                  <Button
                    onClick={() => criar.mutate(form)}
                    disabled={!form.nome || criar.isPending}
                    className="w-full rounded-xl"
                  >
                    {criar.isPending ? 'Salvando...' : 'Salvar Plano'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 flex justify-center">
              <Spinner />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="font-display font-bold">Plano</TableHead>
                  <TableHead className="font-display font-bold">Tipo</TableHead>
                  <TableHead className="font-display font-bold">Valor</TableHead>
                  <TableHead className="font-display font-bold">Status</TableHead>
                  <TableHead className="text-right font-display font-bold">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {regras.map((regra) => (
                  <TableRow key={regra.id} className="hover:bg-accent/30 transition-colors">
                    <TableCell className="font-medium font-body">{regra.nome}</TableCell>
                    <TableCell className="text-muted-foreground font-body text-xs">{regra.tipo}</TableCell>
                    <TableCell className="font-body text-sm font-semibold">
                      {regra.valor?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </TableCell>
                    <TableCell>
                      <FormSwitch
                        label=""
                        checked={regra.ativo ?? false}
                        onCheckedChange={(v) => alternarStatus.mutate({ id: regra.id, ativo: v })}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      {regra.obrigatorio_por_lei ? (
                        <span title="Benefício obrigatório por lei não pode ser excluído">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Excluir"
                            className="h-8 w-8 rounded-xl"
                            disabled
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </span>
                      ) : (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Excluir"
                              className="h-8 w-8 rounded-xl"
                              disabled={excluir.isPending}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Excluir o plano {regra.nome}?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Esta ação não pode ser desfeita. Os vínculos de colaboradores e dependentes com este
                                plano, as regras de elegibilidade, as movimentações e os arquivos dele também serão
                                apagados. Para apenas suspender o plano, use a chave de status.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                onClick={() => excluir.mutate(regra.id)}
                              >
                                Excluir
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="border-warning/20 bg-warning/5 rounded-2xl">
        <CardContent className="p-4 flex items-center gap-3">
          <RefreshCw className="h-5 w-5 text-warning" />
          <p className="text-xs text-muted-foreground font-body">
            Alterações nos valores dos planos serão aplicadas nos próximos fechamentos de folha.
          </p>
        </CardContent>
      </Card>
    </motion.div>
  );
}
