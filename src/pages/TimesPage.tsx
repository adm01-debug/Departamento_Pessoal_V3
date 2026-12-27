import { PageTitle } from '@/components/PageTitle';
import { useState, useId } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Plus, Trash2, Edit2, MessageCircle } from 'lucide-react';
import type { LooseRow } from '@/types/db';
import { validateTablePayload } from '@/schemas/validate';
import { whatsappService } from '@/services/whatsappService';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
export default function TimesPage() {
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<LooseRow<'times'> | null>(null);
  const [form, setForm] = useState({ nome: '', descricao: '', grupo_key: '' });
  // Aviso ao grupo de trabalho do time: sai sempre pelo Zapp Web V2.
  const [grupoTime, setGrupoTime] = useState<LooseRow<'times'> | null>(null);
  const [grupoTexto, setGrupoTexto] = useState('');

  const {
    data: times = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['times', empresaAtual?.id],
    queryFn: async () => {
      let q = supabase.from('times').select('*').order('nome');
      if (empresaAtual?.id) q = q.eq('empresa_id', empresaAtual.id);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const handleSubmit = useMutation({
    mutationFn: async (d: { nome: string; descricao: string; grupo_key: string }) => {
      if (editingItem) {
        const { error } = await supabase
          .from('times')
          .update(validateTablePayload('times', d, 'TimesPage:times'))
          .eq('id', editingItem.id!)
          .eq('empresa_id', empresaAtual?.id ?? '');
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('times')
          .insert(validateTablePayload('times', { ...d, empresa_id: empresaAtual?.id ?? '' }, 'TimesPage:times'));
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['times'] });
      setOpen(false);
      setEditingItem(null);
      setForm({ nome: '', descricao: '', grupo_key: '' });
      toast.success(editingItem ? 'Time atualizado!' : 'Time criado!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao salvar equipe.')),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('times')
        .delete()
        .eq('id', id)
        .eq('empresa_id', empresaAtual?.id ?? '');
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['times'] });
      toast.success('Time excluído!');
    },
  });

  const avisarGrupo = useMutation({
    mutationFn: async (d: { timeId: string; texto: string }) =>
      whatsappService.sendTeamMessage({ empresaId: empresaAtual?.id ?? '', timeId: d.timeId, message: d.texto }),
    onSuccess: () => {
      toast.success('Mensagem enviada ao grupo do time!');
      setGrupoTime(null);
      setGrupoTexto('');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Não foi possível enviar ao grupo do time.')),
  });

  if (isLoading)
    return (
      <PageLayout title="Times">
        <Spinner />
      </PageLayout>
    );

  if (isError)
    return (
      <PageLayout title="Times">
        <Spinner />
      </PageLayout>
    );

  return (
    <>
      <PageTitle title="Times" description="Gestão de equipes" />
      <PageLayout title="Times e Equipes" description="Gerencie os times da empresa">
        <Card>
          <CardContent className="pt-6">
            <div className="flex justify-between mb-4">
              <h3 className="text-lg font-semibold">Times ({times.length})</h3>
              <Dialog
                open={open}
                onOpenChange={(val) => {
                  setOpen(val);
                  if (!val) {
                    setEditingItem(null);
                    setForm({ nome: '', descricao: '', grupo_key: '' });
                  }
                }}
              >
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-1" />
                    Novo Time
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingItem ? 'Editar Time' : 'Novo Time'}</DialogTitle>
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
                      <Label htmlFor={`descri-o-label-${uid}`}>Descrição</Label>
                      <Textarea
                        value={form.descricao}
                        onChange={(e) => setForm((p) => ({ ...p, descricao: e.target.value }))}
                        id={`descri-o-label-${uid}`}
                      />
                    </div>
                    <div>
                      <Label htmlFor={`grupo-label-${uid}`}>Grupo de trabalho no Zapp</Label>
                      <Input
                        value={form.grupo_key}
                        onChange={(e) => setForm((p) => ({ ...p, grupo_key: e.target.value }))}
                        id={`grupo-label-${uid}`}
                        placeholder="chave do grupo no Zapp"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Chave do grupo que já existe no Zapp (o grupo em si é cadastrado lá). Com ela, os avisos deste
                        time saem no grupo; sem ela, só no contato individual.
                      </p>
                    </div>
                    <Button
                      className="w-full"
                      onClick={() => handleSubmit.mutate(form)}
                      disabled={!form.nome || handleSubmit.isPending}
                    >
                      {handleSubmit.isPending ? <Spinner className="mr-2 h-4 w-4" /> : null}
                      {editingItem ? 'Salvar Alterações' : 'Salvar'}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Grupo no Zapp</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {times.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.nome}</TableCell>
                    <TableCell>{t.descricao || '—'}</TableCell>
                    <TableCell>{t.grupo_key || '—'}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Editar"
                          onClick={() => {
                            setEditingItem(t);
                            setForm({ nome: t.nome, descricao: t.descricao || '', grupo_key: t.grupo_key || '' });
                            setOpen(true);
                          }}
                        >
                          <Edit2 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                        {t.grupo_key && (
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Avisar grupo de ${t.nome}`}
                            onClick={() => {
                              setGrupoTime(t);
                              setGrupoTexto('');
                            }}
                          >
                            <MessageCircle className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        )}
                        <ConfirmDialog
                          trigger={
                            <Button size="icon" variant="ghost" aria-label="Excluir">
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          }
                          titulo={`Excluir o time ${t.nome}?`}
                          descricao="O time sai da lista; os colaboradores continuam cadastrados, mas deixam de aparecer agrupados nele."
                          onConfirm={() => excluir.mutate(t.id)}
                          pendente={excluir.isPending}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {times.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      Nenhum time cadastrado
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog open={!!grupoTime} onOpenChange={(val) => !val && setGrupoTime(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Avisar grupo — {grupoTime?.nome}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                A mensagem sai pelo WhatsApp do Zapp Web V2 para o grupo {grupoTime?.grupo_key}.
              </p>
              <div>
                <Label htmlFor={`grupo-texto-${uid}`}>Mensagem</Label>
                <Textarea
                  id={`grupo-texto-${uid}`}
                  value={grupoTexto}
                  onChange={(e) => setGrupoTexto(e.target.value)}
                  placeholder="Escreva o aviso para o time"
                  rows={4}
                />
              </div>
              <Button
                className="w-full"
                disabled={!grupoTexto.trim() || avisarGrupo.isPending}
                onClick={() => grupoTime && avisarGrupo.mutate({ timeId: grupoTime.id!, texto: grupoTexto.trim() })}
              >
                {avisarGrupo.isPending ? 'Enviando…' : 'Enviar ao grupo'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </PageLayout>
    </>
  );
}
