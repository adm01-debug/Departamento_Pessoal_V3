import { PageTitle } from '@/components/PageTitle';
import { rotulo } from '@/constants/rotulos';
import { useId, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Plus, CalendarRange, Trash2, Pencil } from 'lucide-react';
import { validateTablePayload } from '@/schemas/validate';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

export default function EscalasPage() {
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();
  const idCampo5 = useId();
  const idCampo6 = useId();
  const idCampo7 = useId();

  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    nome: '',
    tipo: '',
    dias_trabalho: '',
    dias_folga: '',
    horario_entrada: '',
    horario_saida: '',
    intervalo_minutos: '',
  });
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const toPayload = (d: typeof form) => ({
    nome: d.nome,
    tipo: d.tipo || null,
    dias_trabalho: d.dias_trabalho ? Number(d.dias_trabalho) : null,
    dias_folga: d.dias_folga ? Number(d.dias_folga) : null,
    horario_entrada: d.horario_entrada || null,
    horario_saida: d.horario_saida || null,
    intervalo_minutos: d.intervalo_minutos ? Number(d.intervalo_minutos) : null,
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['escalas', empresaAtual?.id],
    queryFn: async () => {
      let q = supabase.from('escalas').select('*').order('nome');
      if (empresaAtual?.id) q = q.eq('empresa_id', empresaAtual.id);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const criar = useMutation({
    mutationFn: async (d: typeof form) => {
      const { error } = await supabase.from('escalas').insert(
        validateTablePayload(
          'escalas',
          {
            nome: d.nome,
            tipo: d.tipo || null,
            dias_trabalho: d.dias_trabalho ? Number(d.dias_trabalho) : null,
            dias_folga: d.dias_folga ? Number(d.dias_folga) : null,
            horario_entrada: d.horario_entrada || null,
            horario_saida: d.horario_saida || null,
            intervalo_minutos: d.intervalo_minutos ? Number(d.intervalo_minutos) : null,
            empresa_id: empresaAtual?.id,
          },
          'EscalasPage:escalas'
        )
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['escalas'] });
      setOpen(false);
      toast.success('Escala criada');
    },
  });

  const atualizar = useMutation({
    mutationFn: async ({ id, ...d }: typeof form & { id: string }) => {
      const { data, error } = await supabase
        .from('escalas')
        .update(validateTablePayload('escalas', toPayload(d), 'EscalasPage:escalas'))
        .eq('id', id)
        .eq('empresa_id', empresaAtual!.id)
        .select('id')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Escala não encontrada ou sem permissão para editar.');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['escalas'] });
      setOpen(false);
      setEditandoId(null);
      setForm({
        nome: '',
        tipo: '',
        dias_trabalho: '',
        dias_folga: '',
        horario_entrada: '',
        horario_saida: '',
        intervalo_minutos: '',
      });
      toast.success('Escala atualizada');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao atualizar escala.')),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('escalas').delete().eq('id', id).eq('empresa_id', empresaAtual!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['escalas'] });
      toast.success('Excluída');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao excluir escala.')),
  });

  const handleOpenChange = (o: boolean) => {
    setOpen(o);
    if (!o && editandoId) {
      setEditandoId(null);
      setForm({
        nome: '',
        tipo: '',
        dias_trabalho: '',
        dias_folga: '',
        horario_entrada: '',
        horario_saida: '',
        intervalo_minutos: '',
      });
    }
  };

  return (
    <>
      <PageTitle title="Escalas" description="Gestão de escalas de trabalho" />
      <PageLayout
        title="Escalas de Trabalho"
        description="Configuração de escalas e turnos rotativos"
        icon={<CalendarRange className="h-5 w-5 text-primary-foreground" />}
      >
        <div className="flex justify-end">
          <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Nova Escala
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editandoId ? 'Editar Escala' : 'Nova Escala'}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor={idCampo1}>Nome</Label>
                  <Input
                    value={form.nome}
                    onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
                    id={idCampo1}
                  />
                </div>
                <div>
                  <Label htmlFor={idCampo2}>Tipo</Label>
                  <Select value={form.tipo} onValueChange={(v) => setForm((p) => ({ ...p, tipo: v }))}>
                    <SelectTrigger id={idCampo2}>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5x2">5x2</SelectItem>
                      <SelectItem value="6x1">6x1</SelectItem>
                      <SelectItem value="12x36">12x36</SelectItem>
                      <SelectItem value="4x2">4x2</SelectItem>
                      <SelectItem value="personalizada">Personalizada</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor={idCampo3}>Dias Trabalho</Label>
                    <Input
                      type="number"
                      value={form.dias_trabalho}
                      onChange={(e) => setForm((p) => ({ ...p, dias_trabalho: e.target.value }))}
                      id={idCampo3}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo4}>Dias Folga</Label>
                    <Input
                      type="number"
                      value={form.dias_folga}
                      onChange={(e) => setForm((p) => ({ ...p, dias_folga: e.target.value }))}
                      id={idCampo4}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor={idCampo5}>Entrada</Label>
                    <Input
                      type="time"
                      value={form.horario_entrada}
                      onChange={(e) => setForm((p) => ({ ...p, horario_entrada: e.target.value }))}
                      id={idCampo5}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo6}>Saída</Label>
                    <Input
                      type="time"
                      value={form.horario_saida}
                      onChange={(e) => setForm((p) => ({ ...p, horario_saida: e.target.value }))}
                      id={idCampo6}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor={idCampo7}>Intervalo (min)</Label>
                  <Input
                    type="number"
                    value={form.intervalo_minutos}
                    onChange={(e) => setForm((p) => ({ ...p, intervalo_minutos: e.target.value }))}
                    id={idCampo7}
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
                  titulo="Não foi possível carregar as escalas"
                  onTentarNovamente={() => void refetch()}
                />
              </div>
            ) : (
              <Table cabecalhoFixo>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead className="text-right tabular-nums">Dias Trab.</TableHead>
                    <TableHead className="text-right tabular-nums">Dias Folga</TableHead>
                    <TableHead>Horário</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.nome}</TableCell>
                      <TableCell>{rotulo(r.tipo)}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.dias_trabalho ?? '-'}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.dias_folga ?? '-'}</TableCell>
                      <TableCell>
                        {r.horario_entrada && r.horario_saida ? `${r.horario_entrada} - ${r.horario_saida}` : '-'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={r.ativo ? 'default' : 'secondary'}>{r.ativo ? 'Ativa' : 'Inativa'}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Editar"
                            onClick={() => {
                              setEditandoId(r.id);
                              setForm({
                                nome: r.nome,
                                tipo: r.tipo ?? '',
                                dias_trabalho: r.dias_trabalho != null ? String(r.dias_trabalho) : '',
                                dias_folga: r.dias_folga != null ? String(r.dias_folga) : '',
                                horario_entrada: (r.horario_entrada ?? '').slice(0, 5),
                                horario_saida: (r.horario_saida ?? '').slice(0, 5),
                                intervalo_minutos: r.intervalo_minutos != null ? String(r.intervalo_minutos) : '',
                              });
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
                            titulo="Excluir esta regra?"
                            descricao="A escala não vale mais para estes dias. Sem volta."
                            onConfirm={() => excluir.mutateAsync(r.id)}
                            pendente={excluir.isPending}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!data?.length && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                        Nenhuma escala cadastrada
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
