import { PageTitle } from '@/components/PageTitle';
import { rotulo } from '@/constants/rotulos';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Plus, Gift, Trash2, Edit2, Search, Package } from 'lucide-react';
import type { Tables } from '@/integrations/supabase/types';
import { validateTablePayload } from '@/schemas/validate';
import { useDebounce } from '@/hooks';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
const PAGE_SIZE = 25;

export default function PromoBrindesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const busca = useDebounce(searchTerm, 300);
  const [editingItem, setEditingItem] = useState<Tables<'promo_brindes'> | null>(null);
  const [form, setForm] = useState({
    nome: '',
    descricao: '',
    preco: 0,
    estoque: 0,
    categoria: '',
  });

  // Etapa 250: catálogo global (sem empresa_id) com recorte e contagem no
  // servidor; a busca deixou de varrer a lista inteira no cliente.
  const {
    data: pagina,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['promo_brindes', page, busca],
    queryFn: async () => {
      let consulta = supabase
        .from('promo_brindes')
        .select('id, nome, descricao, preco, estoque, categoria', { count: 'exact' });
      const termo = busca.trim().replace(/[,()%*\\]/g, ' ');
      if (termo) consulta = consulta.or(`nome.ilike.%${termo}%,categoria.ilike.%${termo}%`);
      const { data, error, count } = await consulta
        .order('nome')
        .order('id')
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
      if (error) throw error;
      return { linhas: (data ?? []) as unknown as Tables<'promo_brindes'>[], total: count ?? 0 };
    },
  });

  const brindes = pagina?.linhas ?? [];
  const total = pagina?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a página fica fora do range depois de excluir a última linha; sem o clamp a tabela mostra vazio.
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const handleSubmit = useMutation({
    mutationFn: async (d: { nome: string; descricao: string; preco: number; estoque: number; categoria: string }) => {
      if (editingItem) {
        const { error } = await supabase
          .from('promo_brindes')
          .update(validateTablePayload('promo_brindes', d, 'PromoBrindesPage:promo_brindes'))
          .eq('id', editingItem.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('promo_brindes')
          .insert(validateTablePayload('promo_brindes', d, 'PromoBrindesPage:promo_brindes'));
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['promo_brindes'] });
      setOpen(false);
      setEditingItem(null);
      resetForm();
      toast.success(editingItem ? 'Brinde atualizado!' : 'Brinde criado!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao processar operação.')),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('promo_brindes').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['promo_brindes'] });
      toast.success('Brinde excluído!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao processar operação.')),
  });

  const resetForm = () => {
    setForm({ nome: '', descricao: '', preco: 0, estoque: 0, categoria: '' });
  };

  const handleEdit = (item: Tables<'promo_brindes'>) => {
    setEditingItem(item);
    setForm({
      nome: item.nome,
      descricao: item.descricao || '',
      preco: item.preco || 0,
      estoque: item.estoque || 0,
      categoria: item.categoria || '',
    });
    setOpen(true);
  };

  if (isLoading)
    return (
      <PageLayout title="Promo Brindes">
        <Spinner />
      </PageLayout>
    );

  if (isError)
    return (
      <PageLayout title="Promo Brindes">
        <Spinner />
      </PageLayout>
    );

  return (
    <>
      <PageTitle title="Promo Brindes" description="Gestão de itens promocionais e brindes" />
      <PageLayout title="Promo Brindes" description="Gerencie o inventário de brindes e itens promocionais">
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome ou categoria..."
                className="pl-9"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <Dialog
              open={open}
              onOpenChange={(val) => {
                setOpen(val);
                if (!val) {
                  setEditingItem(null);
                  resetForm();
                }
              }}
            >
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Novo Brinde
                </Button>
              </DialogTrigger>
              <DialogContent size="md">
                <DialogHeader>
                  <DialogTitle>{editingItem ? 'Editar Brinde' : 'Novo Brinde'}</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="nome">Nome *</Label>
                    <Input
                      id="nome"
                      value={form.nome}
                      onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="categoria">Categoria</Label>
                      <Input
                        id="categoria"
                        value={form.categoria}
                        onChange={(e) => setForm((p) => ({ ...p, categoria: e.target.value }))}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="estoque">Estoque</Label>
                      <Input
                        id="estoque"
                        type="number"
                        value={form.estoque}
                        onChange={(e) => setForm((p) => ({ ...p, estoque: parseInt(e.target.value) || 0 }))}
                      />
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="preco">Preço Sugerido (R$)</Label>
                    <Input
                      id="preco"
                      type="number"
                      step="0.01"
                      value={form.preco}
                      onChange={(e) => setForm((p) => ({ ...p, preco: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="descricao">Descrição</Label>
                    <Textarea
                      id="descricao"
                      rows={3}
                      value={form.descricao}
                      onChange={(e) => setForm((p) => ({ ...p, descricao: e.target.value }))}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)}>
                    Cancelar
                  </Button>
                  <Button onClick={() => handleSubmit.mutate(form)} disabled={!form.nome || handleSubmit.isPending}>
                    {handleSubmit.isPending ? <Spinner className="mr-2" /> : null}
                    {editingItem ? 'Salvar Alterações' : 'Criar Brinde'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead className="text-right">Preço</TableHead>
                    <TableHead className="text-center">Estoque</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {brindes.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                            <Package className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="font-medium">{item.nome}</div>
                            <div className="text-xs text-muted-foreground line-clamp-1">
                              {item.descricao || 'Sem descrição'}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{rotulo(item.categoria, 'Geral')}</TableCell>
                      <TableCell className="text-right font-mono">
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(item.preco || 0)}
                      </TableCell>
                      <TableCell className="text-center">
                        <span
                          className={cn(
                            'px-2 py-1 rounded-full text-xs font-medium',
                            (item.estoque ?? 0) <= 5
                              ? 'bg-destructive/10 text-destructive'
                              : 'bg-success/10 text-success'
                          )}
                        >
                          {item.estoque} un
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" aria-label="Editar" onClick={() => handleEdit(item)}>
                            <Edit2 className="h-4 w-4 text-muted-foreground" />
                          </Button>
                          <ConfirmDialog
                            trigger={
                              <Button size="icon" variant="ghost" aria-label="Excluir">
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            }
                            titulo={`Excluir o brinde ${item.nome}?`}
                            descricao="O brinde sai do catálogo de brindes Promo e deixa de estar disponível para alocação. Não há como desfazer."
                            onConfirm={() => excluir.mutate(item.id)}
                            pendente={excluir.isPending}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {brindes.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                        <Gift className="h-12 w-12 mx-auto mb-3 opacity-20" />
                        <p>Nenhum brinde encontrado.</p>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
            <DataTablePagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={total}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </Card>
        </div>
      </PageLayout>
    </>
  );
}
