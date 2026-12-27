import { PageTitle } from '@/components/PageTitle';
import { useState, useId } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { validateTablePayload } from '@/schemas/validate';
import { formatDate } from '@/utils/format';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

export default function SindicatosPage() {
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ nome: '', cnpj: '', telefone: '', email: '', data_base: '' });
  const [editandoId, setEditandoId] = useState<string | null>(null);

  const {
    data: sindicatos = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['sindicatos', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('sindicatos').select('*').order('nome');
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const criar = useMutation({
    mutationFn: async (d: { nome: string; cnpj: string; telefone: string; email: string; data_base: string }) => {
      const { data, error } = await supabase
        .from('sindicatos')
        .insert(validateTablePayload('sindicatos', d, 'SindicatosPage:sindicatos'))
        .select()
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sindicatos'] });
      setOpen(false);
      toast.success('Sindicato cadastrado!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao salvar sindicato.')),
  });

  // sindicatos é tabela global (sem empresa_id); a RLS só permite UPDATE para admin.
  // Sem linha retornada = RLS bloqueou → erro explícito em vez de sucesso falso.
  const atualizar = useMutation({
    mutationFn: async ({ id, ...d }: typeof form & { id: string }) => {
      const { data, error } = await supabase
        .from('sindicatos')
        .update(validateTablePayload('sindicatos', d, 'SindicatosPage:sindicatos'))
        .eq('id', id)
        .select('id')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Apenas administradores podem editar sindicatos.');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sindicatos'] });
      setOpen(false);
      setEditandoId(null);
      setForm({ nome: '', cnpj: '', telefone: '', email: '', data_base: '' });
      toast.success('Sindicato atualizado!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao atualizar sindicato.')),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('sindicatos').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sindicatos'] });
      toast.success('Sindicato excluído!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao excluir sindicato.')),
  });

  const handleOpenChange = (o: boolean) => {
    setOpen(o);
    if (!o && editandoId) {
      setEditandoId(null);
      setForm({ nome: '', cnpj: '', telefone: '', email: '', data_base: '' });
    }
  };

  if (isLoading)
    return (
      <PageLayout title="Sindicatos">
        <Spinner />
      </PageLayout>
    );

  if (isError)
    return (
      <PageLayout title="Sindicatos">
        <Spinner />
      </PageLayout>
    );

  return (
    <>
      <PageTitle title="Sindicatos" description="Gestão de sindicatos" />
      <PageLayout title="Sindicatos" description="Gerencie sindicatos e acordos coletivos">
        <Card>
          <CardContent className="pt-6">
            <div className="flex justify-between mb-4">
              <h3 className="text-lg font-semibold">Sindicatos ({sindicatos.length})</h3>
              <Dialog open={open} onOpenChange={handleOpenChange}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-1" />
                    Novo Sindicato
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editandoId ? 'Editar Sindicato' : 'Cadastrar Sindicato'}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-3">
                    <div>
                      <Label htmlFor={`nome-label-${uid}`}>Nome *</Label>
                      <Input
                        value={form.nome}
                        onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
                        id={`nome-label-${uid}`}
                      />
                    </div>
                    <div>
                      <Label htmlFor={`cnpj-label-${uid}`}>CNPJ</Label>
                      <Input
                        value={form.cnpj}
                        onChange={(e) => setForm((p) => ({ ...p, cnpj: e.target.value }))}
                        id={`cnpj-label-${uid}`}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor={`telefone-label-${uid}`}>Telefone</Label>
                        <Input
                          value={form.telefone}
                          onChange={(e) => setForm((p) => ({ ...p, telefone: e.target.value }))}
                          id={`telefone-label-${uid}`}
                        />
                      </div>
                      <div>
                        <Label htmlFor={`email-label-${uid}`}>Email</Label>
                        <Input
                          value={form.email}
                          onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                          id={`email-label-${uid}`}
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor={`data-base-label-${uid}`}>Data-base</Label>
                      <Input
                        value={form.data_base}
                        onChange={(e) => setForm((p) => ({ ...p, data_base: e.target.value }))}
                        placeholder="E: Janeiro"
                        id={`data-base-label-${uid}`}
                      />
                    </div>
                    <Button
                      className="w-full"
                      onClick={() => (editandoId ? atualizar.mutate({ ...form, id: editandoId }) : criar.mutate(form))}
                      disabled={!form.nome || atualizar.isPending}
                    >
                      Salvar
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>CNPJ</TableHead>
                  <TableHead>Contato</TableHead>
                  <TableHead>Data-base</TableHead>
                  <TableHead>Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sindicatos.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.nome}</TableCell>
                    <TableCell>{s.cnpj || '—'}</TableCell>
                    <TableCell>{s.email || s.telefone || '—'}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {s.data_base ? formatDate(s.data_base, s.data_base) : '—'}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Editar"
                          onClick={() => {
                            setEditandoId(s.id);
                            setForm({
                              nome: s.nome,
                              cnpj: s.cnpj ?? '',
                              telefone: s.telefone ?? '',
                              email: s.email ?? '',
                              data_base: s.data_base ?? '',
                            });
                            setOpen(true);
                          }}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <ConfirmDialog
                          trigger={
                            <Button size="icon" variant="ghost" aria-label="Excluir">
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          }
                          titulo={`Excluir o sindicato ${s.nome}?`}
                          descricao="Sai do cálculo da contribuição sindical. Sem volta."
                          onConfirm={() => excluir.mutateAsync(s.id)}
                          pendente={excluir.isPending}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {sindicatos.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground">
                      Nenhum sindicato cadastrado
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </PageLayout>
    </>
  );
}
