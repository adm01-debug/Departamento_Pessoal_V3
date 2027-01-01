import { StatusBadge } from '@/components/ui/status-badge';
import { rotulo } from '@/constants/rotulos';
import { PageTitle } from '@/components/PageTitle';
import { useEffect, useState, useId } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { MutationButton } from '@/components/ui/MutationButton';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DataTablePagination } from '@/components/ui/data-table-pagination';
import { supabase } from '@/integrations/supabase/client';
import { useAuth, useEmpresas } from '@/hooks';
import { toast } from 'sonner';
import { Plus, Shield } from 'lucide-react';
import { validateTablePayload } from '@/schemas/validate';
import { comunicacaoService } from '@/services/comunicacaoService';
import { safeErrorMessage } from '@/utils/safeError';
import type { Tables } from '@/integrations/supabase/types';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

// 'aberto' é o DEFAULT da coluna; 'em_analise' e 'resolvido' são os estados já exibidos na listagem.
const STATUS_DENUNCIA = [
  { value: 'aberto', label: 'Aberto' },
  { value: 'em_analise', label: 'Em análise' },
  { value: 'resolvido', label: 'Resolvido' },
];

const PAGE_SIZE = 25;

export default function CanalEticaPage() {
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const { empresaAtual } = useEmpresas();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ categoria: '', descricao: '', prioridade: 'media', anonimo: false });
  const { isAdmin, hasRole } = useAuth();
  // Espelha a policy canal_etica_rh_manage (pode_gerir_rh): só RH/admin trata denúncias.
  const podeTratar = isAdmin || hasRole('rh');
  const [selecionada, setSelecionada] = useState<Tables<'canal_etica'> | null>(null);
  const [page, setPage] = useState(1);
  const [tratamento, setTratamento] = useState({ status: 'aberto', resposta: '' });

  // Etapa 250: recorte e contagem no servidor. `id desc` desempata — dois
  // registros no mesmo segundo fariam a paginação repetir/perder linha.
  const {
    data: pagina,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['canal-etica', empresaAtual?.id, page],
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from('canal_etica')
        .select('id, protocolo, categoria, prioridade, status, anonimo, created_at, resposta, empresa_id', {
          count: 'exact',
        })
        .eq('empresa_id', empresaAtual!.id)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
      if (error) throw error;
      return { linhas: (data ?? []) as unknown as Tables<'canal_etica'>[], total: count ?? 0 };
    },
    enabled: !!empresaAtual?.id,
  });

  const data = pagina?.linhas ?? [];
  const total = pagina?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a página fica fora do range depois de excluir a última linha ou trocar de empresa; sem o clamp a tabela mostra vazio.
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const criar = useMutation({
    mutationFn: async (d: typeof form) => {
      const { error } = await supabase
        .from('canal_etica')
        .insert(
          validateTablePayload(
            'canal_etica',
            { ...d, empresa_id: empresaAtual?.id, anonimo: d.anonimo },
            'CanalEticaPage:canal_etica'
          )
        );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['canal-etica'] });
      queryClient.invalidateQueries({ queryKey: ['canal_etica'] });
      setOpen(false);
      toast.success('Denúncia registrada');
    },
  });

  const tratar = useMutation({
    mutationFn: async () => {
      if (!selecionada || !empresaAtual?.id) throw new Error('Denúncia ou empresa não selecionada');
      return comunicacaoService.atualizarDenuncia(
        selecionada.id,
        { status: tratamento.status, resposta: tratamento.resposta.trim() || null },
        empresaAtual.id
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['canal-etica'] });
      queryClient.invalidateQueries({ queryKey: ['canal_etica'] });
      setSelecionada(null);
      toast.success('Denúncia atualizada');
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao atualizar denúncia')),
  });

  const abrirTratamento = (r: Tables<'canal_etica'>) => {
    setSelecionada(r);
    setTratamento({ status: r.status || 'aberto', resposta: r.resposta || '' });
  };

  return (
    <>
      <PageTitle title="Canal de Ética" description="Canal de denúncias e ética" />
      <PageLayout
        title="Canal de Ética"
        description="Denúncias e relatos éticos"
        icon={<Shield className="h-5 w-5 text-primary-foreground" />}
      >
        <div className="flex justify-end">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Nova Denúncia
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Registrar Denúncia</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor={`categoria-label-${uid}`}>Categoria</Label>
                  <Select value={form.categoria} onValueChange={(v) => setForm((p) => ({ ...p, categoria: v }))}>
                    <SelectTrigger id={`categoria-label-${uid}`}>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="assedio">Assédio</SelectItem>
                      <SelectItem value="fraude">Fraude</SelectItem>
                      <SelectItem value="discriminacao">Discriminação</SelectItem>
                      <SelectItem value="conflito_interesse">Conflito de Interesse</SelectItem>
                      <SelectItem value="outros">Outros</SelectItem>
                    </SelectContent>
                  </Select>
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
                  <Label htmlFor={`prioridade-label-${uid}`}>Prioridade</Label>
                  <Select value={form.prioridade} onValueChange={(v) => setForm((p) => ({ ...p, prioridade: v }))}>
                    <SelectTrigger id={`prioridade-label-${uid}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="baixa">Baixa</SelectItem>
                      <SelectItem value="media">Média</SelectItem>
                      <SelectItem value="alta">Alta</SelectItem>
                      <SelectItem value="critica">Crítica</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!form.anonimo}
                    onChange={(e) => setForm((p) => ({ ...p, anonimo: !e.target.checked }))}
                    id={`nao-registrar-nome-${uid}`}
                  />
                  <Label htmlFor={`nao-registrar-nome-${uid}`}>Não registrar meu nome</Label>
                </div>
                <p className="text-xs text-muted-foreground">
                  O relato é gravado com a sua conta: é preciso estar logado para registrar. Quem lê as denúncias e faz
                  o tratamento é o RH (e administradores) da empresa. Ao marcar, o seu nome fica oculto na tela; a
                  leitura das respostas está em "Meus relatos" (quando houver algo para responder), mas o registro não
                  guarda o seu autor no banco.
                </p>
                <MutationButton
                  mutation={criar}
                  onClick={() => criar.mutate(form)}
                  disabled={!form.categoria || !form.descricao}
                  className="w-full"
                  pendingLabel="Registrando…"
                >
                  Registrar
                </MutationButton>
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
              <EstadoErroConsulta
                variante="compacto"
                titulo="Não foi possível carregar as denúncias"
                onTentarNovamente={() => void refetch()}
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Protocolo</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead>Prioridade</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Anônimo</TableHead>
                    <TableHead>Data</TableHead>
                    {podeTratar && <TableHead className="text-right">Ações</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono text-sm">{r.protocolo}</TableCell>
                      <TableCell>{rotulo(r.categoria)}</TableCell>
                      <TableCell>
                        <Badge variant={r.prioridade === 'critica' ? 'destructive' : 'secondary'}>
                          {rotulo(r.prioridade)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={r.status ?? 'pendente'} />
                      </TableCell>
                      <TableCell>{r.anonimo ? 'Sim' : 'Não'}</TableCell>
                      <TableCell>{r.created_at ? new Date(r.created_at).toLocaleDateString('pt-BR') : '-'}</TableCell>
                      {podeTratar && (
                        <TableCell className="text-right">
                          <Button size="sm" variant="outline" onClick={() => abrirTratamento(r)}>
                            Tratar
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                  {!data?.length && <TableEmpty colSpan={podeTratar ? 7 : 6} titulo="Nenhuma denúncia registrada" />}
                </TableBody>
              </Table>
            )}
            <DataTablePagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={total}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </CardContent>
        </Card>

        <Dialog open={!!selecionada} onOpenChange={(o) => !o && setSelecionada(null)}>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Denúncia {selecionada?.protocolo}</DialogTitle>
            </DialogHeader>
            {selecionada && (
              <div className="space-y-4">
                <div className="text-sm text-muted-foreground">
                  <span>{rotulo(selecionada.categoria)}</span> · prioridade{' '}
                  {rotulo(selecionada.prioridade).toLowerCase()} ·{' '}
                  {selecionada.anonimo ? 'anônima' : 'não anônima (identidade não registrada)'}
                </div>
                <div>
                  <Label htmlFor={`descri-o-label-2-${uid}`}>Descrição</Label>
                  <p className="mt-1 whitespace-pre-wrap rounded-md border p-3 text-sm" id={`descri-o-label-2-${uid}`}>
                    {selecionada.descricao}
                  </p>
                </div>
                <div>
                  <Label htmlFor={`status-label-${uid}`}>Status</Label>
                  <Select value={tratamento.status} onValueChange={(v) => setTratamento((p) => ({ ...p, status: v }))}>
                    <SelectTrigger aria-label="Status" id={`status-label-${uid}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_DENUNCIA.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="canal-etica-resposta">Parecer / resposta</Label>
                  <Textarea
                    id="canal-etica-resposta"
                    value={tratamento.resposta}
                    onChange={(e) => setTratamento((p) => ({ ...p, resposta: e.target.value }))}
                  />
                </div>
                <Button onClick={() => tratar.mutate()} disabled={tratar.isPending} className="w-full">
                  {tratar.isPending ? 'Salvando...' : 'Salvar tratamento'}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </PageLayout>
    </>
  );
}
