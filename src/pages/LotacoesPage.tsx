import { PageTitle } from '@/components/PageTitle';
import { useState, useId } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Plus, MapPin, Trash2, Pencil } from 'lucide-react';
import { validateTablePayload } from '@/schemas/validate';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

export default function LotacoesPage() {
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ nome: '', codigo: '', endereco: '' });
  const [editandoId, setEditandoId] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['lotacoes', empresaAtual?.id],
    queryFn: async () => {
      let q = supabase.from('lotacoes').select('*').order('nome');
      if (empresaAtual?.id) q = q.eq('empresa_id', empresaAtual.id);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const criar = useMutation({
    mutationFn: async (d: typeof form) => {
      const { error } = await supabase
        .from('lotacoes')
        .insert(
          validateTablePayload(
            'lotacoes',
            { nome: d.nome, codigo: d.codigo || null, endereco: d.endereco || null, empresa_id: empresaAtual?.id },
            'LotacoesPage:lotacoes'
          )
        );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lotacoes'] });
      setOpen(false);
      toast.success('Lotação criada');
    },
  });

  const atualizar = useMutation({
    mutationFn: async ({ id, ...d }: typeof form & { id: string }) => {
      const { data, error } = await supabase
        .from('lotacoes')
        .update(
          validateTablePayload(
            'lotacoes',
            { nome: d.nome, codigo: d.codigo || null, endereco: d.endereco || null },
            'LotacoesPage:lotacoes'
          )
        )
        .eq('id', id)
        .eq('empresa_id', empresaAtual!.id)
        .select('id')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Lotação não encontrada ou sem permissão para editar.');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lotacoes'] });
      setOpen(false);
      setEditandoId(null);
      setForm({ nome: '', codigo: '', endereco: '' });
      toast.success('Lotação atualizada');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao atualizar lotação.')),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('lotacoes').delete().eq('id', id).eq('empresa_id', empresaAtual!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lotacoes'] });
      toast.success('Excluída');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao excluir lotação.')),
  });

  const handleOpenChange = (o: boolean) => {
    setOpen(o);
    if (!o && editandoId) {
      setEditandoId(null);
      setForm({ nome: '', codigo: '', endereco: '' });
    }
  };

  return (
    <>
      <PageTitle title="Lotações" description="Gestão de lotações" />
      <PageLayout
        title="Lotações"
        description="Lotações tributárias e locais (eSocial)"
        icon={<MapPin className="h-5 w-5 text-primary-foreground" />}
      >
        <div className="flex justify-end">
          <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Nova Lotação
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editandoId ? 'Editar Lotação' : 'Nova Lotação'}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor={`nome-label-${uid}`}>Nome</Label>
                  <Input
                    value={form.nome}
                    onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
                    id={`nome-label-${uid}`}
                  />
                </div>
                <div>
                  <Label htmlFor={`c-digo-label-${uid}`}>Código</Label>
                  <Input
                    value={form.codigo}
                    onChange={(e) => setForm((p) => ({ ...p, codigo: e.target.value }))}
                    id={`c-digo-label-${uid}`}
                  />
                </div>
                <div>
                  <Label htmlFor={`endere-o-label-${uid}`}>Endereço</Label>
                  <Input
                    value={form.endereco}
                    onChange={(e) => setForm((p) => ({ ...p, endereco: e.target.value }))}
                    id={`endere-o-label-${uid}`}
                  />
                </div>
                <Button
                  onClick={() => (editandoId ? atualizar.mutate({ ...form, id: editandoId }) : criar.mutate(form))}
                  disabled={!form.nome || atualizar.isPending}
                  className="w-full"
                >
                  Salvar
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-8 flex justify-center">
                <Spinner />
              </div>
            ) : isError ? (
              <div className="p-4">
                <EstadoErroConsulta
                  variante="compacto"
                  titulo="Não foi possível carregar as lotações"
                  onTentarNovamente={() => void refetch()}
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Código</TableHead>
                    <TableHead>Endereço</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.nome}</TableCell>
                      <TableCell>{r.codigo || '-'}</TableCell>
                      <TableCell>{r.endereco || '-'}</TableCell>
                      <TableCell>
                        <Badge variant={r.ativa ? 'default' : 'secondary'}>{r.ativa ? 'Ativa' : 'Inativa'}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Editar"
                            onClick={() => {
                              setEditandoId(r.id);
                              setForm({ nome: r.nome, codigo: r.codigo ?? '', endereco: r.endereco ?? '' });
                              setOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <ConfirmDialog
                            trigger={
                              <Button variant="ghost" size="icon" aria-label="Excluir">
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            }
                            titulo={`Excluir a lotação ${r.nome}?`}
                            descricao="Sai dos relatórios de alocação. Sem volta."
                            onConfirm={() => excluir.mutateAsync(r.id)}
                            pendente={excluir.isPending}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!data?.length && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                        Nenhuma lotação cadastrada
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </PageLayout>
    </>
  );
}
