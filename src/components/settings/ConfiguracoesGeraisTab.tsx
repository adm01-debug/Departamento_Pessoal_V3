import { useId, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { supabase } from '@/integrations/supabase/client';
import { Plus, Trash2, Save, Database, Pencil, Moon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { validateTablePayload } from '@/schemas/validate';
import { CHAVE_PERCENTUAL_NOTURNO, normalizarPercentualNoturno } from '@/services/folha/parametrosFolhaService';

export function ConfiguracoesGeraisTab() {
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampoValorEditado = useId();
  const idCampoNoturno = useId();

  const qc = useQueryClient();
  const [openNew, setOpenNew] = useState(false);
  const [form, setForm] = useState({ chave: '', valor: '' });
  // seguranca--0079: editar o valor de uma chave existente
  const [editando, setEditando] = useState<{ id: string; chave: string; valor: string } | null>(null);

  const { data: configs = [], isLoading } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('configuracoes').select('*').order('chave');
      if (error) {
        if (error.code === '42P01') return [];
        throw error;
      }
      return data || [];
    },
  });

  const criar = useMutation({
    mutationFn: async (d: typeof form) => {
      const chave = d.chave.trim().slice(0, 100);
      const valor = d.valor.trim().slice(0, 500);
      if (!chave) throw new Error('Chave é obrigatória.');
      if (!/^[a-zA-Z0-9_.-]+$/.test(chave)) throw new Error('Chave deve conter apenas letras, números, _ . e -');

      const { error } = await supabase.from('configuracoes').insert(
        validateTablePayload(
          'configuracoes',
          {
            chave,
            valor,
          },
          'ConfiguracoesGeraisTab:configuracoes'
        )
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['configuracoes'] });
      setOpenNew(false);
      setForm({ chave: '', valor: '' });
      toast.success('Configuração criada');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao criar configuração.')),
  });

  const editar = useMutation({
    mutationFn: async (d: { id: string; valor: string }) => {
      const valor = d.valor.trim().slice(0, 500);
      const { error } = await supabase
        .from('configuracoes')
        .update(validateTablePayload('configuracoes', { valor }, 'ConfiguracoesGeraisTab:configuracoes'))
        .eq('id', d.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['configuracoes'] });
      setEditando(null);
      toast.success('Configuração atualizada');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao atualizar configuração.')),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('configuracoes').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['configuracoes'] });
      toast.success('Configuração removida');
    },
  });

  // Adicional noturno: o percentual é global (a tabela `configuracoes` em
  // produção é chave/valor sem coluna de empresa).
  const [percentualNoturnoForm, setPercentualNoturnoForm] = useState('');
  const percentualNoturnoAtual = normalizarPercentualNoturno(
    configs.find((c) => c.chave === CHAVE_PERCENTUAL_NOTURNO)?.valor
  );
  const percentualNoturnoNum = Number(percentualNoturnoForm.replace(',', '.'));
  const percentualNoturnoValido =
    percentualNoturnoForm.trim() !== '' &&
    Number.isFinite(percentualNoturnoNum) &&
    percentualNoturnoNum > 0 &&
    percentualNoturnoNum <= 100;

  const salvarPercentualNoturno = useMutation({
    mutationFn: async (valor: string) => {
      const n = Number(valor.replace(',', '.'));
      if (!Number.isFinite(n) || n <= 0 || n > 100) throw new Error('Percentual deve estar entre 1 e 100.');

      const { error } = await supabase.from('configuracoes').upsert(
        validateTablePayload(
          'configuracoes',
          {
            chave: CHAVE_PERCENTUAL_NOTURNO,
            valor: String(n),
          },
          'ConfiguracoesGeraisTab:percentual_noturno'
        ),
        { onConflict: 'chave' }
      );
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['configuracoes'] });
      toast.success('Percentual do adicional noturno atualizado.');
    },
    onError: (error: Error) => toast.error(safeErrorMessage(error, 'Falha ao salvar o percentual.')),
  });

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <Card className="border shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] bg-gradient-to-r from-primary to-primary-glow" />
        <CardHeader className="pb-4 px-6 pt-6">
          <CardTitle className="text-heading font-display flex items-center gap-2">
            <Moon className="h-5 w-5 text-primary" /> Adicional Noturno
          </CardTitle>
          <CardDescription className="font-body text-sm mt-1">
            Percentual aplicado sobre a hora noturna (22h–05h) no cálculo da folha. A CLT fixa 20%; use este campo
            quando a convenção coletiva da categoria previr 30%, 40% ou mais.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3 max-w-md">
            <div className="space-y-2 flex-1">
              <Label
                htmlFor={idCampoNoturno}
                className="text-xs font-bold uppercase tracking-widest text-muted-foreground"
              >
                Percentual (%)
              </Label>
              <Input
                id={idCampoNoturno}
                type="number"
                min={1}
                max={100}
                step="0.5"
                inputMode="decimal"
                value={percentualNoturnoForm || String(percentualNoturnoAtual)}
                onChange={(e) => setPercentualNoturnoForm(e.target.value)}
                className="rounded-xl border-border"
              />
            </div>
            <Button
              onClick={() => salvarPercentualNoturno.mutate(percentualNoturnoForm)}
              disabled={
                !percentualNoturnoValido ||
                salvarPercentualNoturno.isPending ||
                percentualNoturnoNum === percentualNoturnoAtual
              }
              className="rounded-xl shadow-glow h-10 gap-2"
            >
              {salvarPercentualNoturno.isPending ? <Spinner size="sm" /> : <Save className="h-4 w-4" />}
              Salvar
            </Button>
          </div>
          {percentualNoturnoForm.trim() !== '' && !percentualNoturnoValido && (
            <p className="text-[11px] text-destructive mt-2 font-body">
              Informe um número entre 1 e 100 (sem o sinal de %). Ex: 20, 30, 40.
            </p>
          )}
          <p className="text-[11px] text-muted-foreground mt-2 font-body">
            Em uso hoje: <strong>{percentualNoturnoAtual}%</strong>. Mudar afeta apenas cálculos futuros; folhas já
            fechadas não são recalculadas.
          </p>
        </CardContent>
      </Card>

      <Card className="border shadow-elevated rounded-2xl overflow-hidden bg-card">
        <div className="h-[2px] bg-gradient-to-r from-primary to-primary-glow" />
        <CardHeader className="pb-4 px-6 pt-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-heading font-display flex items-center gap-2">
                <Database className="h-5 w-5 text-primary" /> Parâmetros de Backend
              </CardTitle>
              <CardDescription className="font-body text-sm mt-1">
                Ajuste chaves de configuração globais persistidas no banco de dados.
              </CardDescription>
            </div>
            <Dialog open={openNew} onOpenChange={setOpenNew}>
              <DialogTrigger asChild>
                <Button className="rounded-xl shadow-glow gap-2">
                  <Plus className="h-4 w-4" /> Nova Config
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
              <DialogContent size="sm" className="rounded-2xl">
                <DialogHeader>
                  <DialogTitle>Nova Chave de Configuração</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label
                      htmlFor={idCampo1}
                      className="text-xs font-bold uppercase tracking-widest text-muted-foreground"
                    >
                      Chave
                    </Label>
                    <Input
                      value={form.chave}
                      onChange={(e) => setForm((p) => ({ ...p, chave: e.target.value }))}
                      placeholder="E: app.timezone"
                      className="rounded-xl border-border"
                      id={idCampo1}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label
                      htmlFor={idCampo2}
                      className="text-xs font-bold uppercase tracking-widest text-muted-foreground"
                    >
                      Valor
                    </Label>
                    <Input
                      value={form.valor}
                      onChange={(e) => setForm((p) => ({ ...p, valor: e.target.value }))}
                      placeholder="E: America/Sao_Paulo"
                      className="rounded-xl border-border"
                      id={idCampo2}
                    />
                  </div>
                  <Button
                    onClick={() => criar.mutate(form)}
                    disabled={!form.chave || !form.valor || criar.isPending}
                    className="w-full rounded-xl shadow-glow  h-9  mt-2"
                  >
                    {criar.isPending ? <Spinner size="sm" className="mr-2" /> : <Save className="mr-2 h-4 w-4" />}
                    Salvar Parâmetro
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-12 flex flex-col items-center gap-4">
                <Spinner size="lg" />
                <p className="text-sm text-muted-foreground font-body">Carregando parâmetros...</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30 border-b border-border">
                    <TableHead className="font-display font-semibold py-4 pl-6">Chave</TableHead>
                  <TableRow className="bg-muted/30 border-b border-border/20">
                    <TableHead className="font-display font-semibold pl-6">Chave</TableHead>
                    <TableHead className="font-display font-semibold">Valor</TableHead>
                    <TableHead className="font-display font-semibold hidden sm:table-cell">Atualizado em</TableHead>
                    <TableHead className="w-[80px] text-right pr-6"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {configs.map((c) => (
                    <TableRow key={c.id} className="hover:bg-accent/10 transition-colors group">
                      <TableCell className="font-mono text-[11px] font-semibold text-primary pl-6 py-4">
                        {c.chave}
                      </TableCell>
                      <TableCell className="font-mono text-[11px] font-bold text-primary pl-6">{c.chave}</TableCell>
                      <TableCell className="font-mono text-[11px] font-bold text-primary pl-6 ">{c.chave}</TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className="font-mono text-[10px] bg-muted/50 border-border px-2 py-0.5 rounded-lg font-medium"
                        >
                          {c.valor == null
                            ? '-'
                            : typeof c.valor === 'object'
                              ? JSON.stringify(c.valor)
                              : String(c.valor)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground hidden sm:table-cell font-body">
                        {c.updated_at ? new Date(c.updated_at).toLocaleDateString('pt-BR') : '-'}
                      </TableCell>
                      <TableCell className="text-right pr-6">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Editar ${c.chave}`}
                          className="h-8 w-8 rounded-lg text-primary hover:bg-primary/10 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() =>
                            setEditando({
                              id: c.id,
                              chave: c.chave,
                              valor:
                                c.valor == null
                                  ? ''
                                  : typeof c.valor === 'object'
                                    ? JSON.stringify(c.valor)
                                    : String(c.valor),
                            })
                          }
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <ConfirmDialog
                          trigger={
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Excluir"
                              className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          }
                          titulo="Excluir esta configuração?"
                          descricao="A regra desta chave deixa de valer. Sem volta."
                          onConfirm={() => excluir.mutateAsync(c.id)}
                          pendente={excluir.isPending}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                  {configs.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-16 font-body">
                        <div className="flex flex-col items-center gap-3 opacity-30">
                          <Database className="h-12 w-12" />
                          <p>Nenhuma configuração cadastrada no banco.</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={editando !== null} onOpenChange={(aberto) => !aberto && setEditando(null)}>
        <DialogContent className="max-w-md">
        <DialogContent size="sm" className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>Editar {editando?.chave}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label
                htmlFor={idCampoValorEditado}
                className="text-xs font-bold uppercase tracking-widest text-muted-foreground"
              >
                Valor
              </Label>
              <Input
                id={idCampoValorEditado}
                value={editando?.valor ?? ''}
                onChange={(e) => setEditando((prev) => (prev ? { ...prev, valor: e.target.value } : prev))}
                className="rounded-xl border-border"
              />
            </div>
            <Button
              onClick={() => editando && editar.mutate({ id: editando.id, valor: editando.valor })}
              disabled={!editando || !editando.valor.trim() || editar.isPending}
              className="w-full rounded-xl shadow-glow  h-9"
            >
              {editar.isPending ? <Spinner size="sm" className="mr-2" /> : <Save className="mr-2 h-4 w-4" />}
              Salvar Alteração
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="bg-primary/5 p-4 rounded-2xl border border-primary/10 flex items-start gap-3">
        <Database className="h-5 w-5 text-primary shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="text-xs font-bold text-primary uppercase tracking-wider">
            Gestão de Variáveis de Ambiente de DB
          </p>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Estes parâmetros controlam o comportamento global do sistema, como timezones, IDs de integração padrão e
            flags de feature. Alterações nestes campos impactam todos os usuários e módulos em tempo real.
          </p>
        </div>
      </div>
    </motion.div>
  );
}
