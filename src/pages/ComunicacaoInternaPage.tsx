import { StatusBadge } from '@/components/ui/status-badge';
import { rotulo } from '@/constants/rotulos';
import { PageTitle } from '@/components/PageTitle';
import { useState, useEffect, useId } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { comunicacaoService } from '@/services/comunicacaoService';
import type { Tables } from '@/integrations/supabase/database.types';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  Plus,
  Megaphone,
  Shield,
  AlertTriangle,
  Trash2,
  Pencil,
  Search,
  Eye,
  EyeOff,
  Calendar,
  Clock,
  CheckCircle,
  Bell,
  MessageSquare,
  Send,
  Filter,
} from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';

const tipoColors: Record<string, string> = {
  aviso: 'bg-warning/15 text-warning',
  mural: 'bg-info/15 text-info',
  evento: 'bg-success/15 text-success',
  urgente: 'bg-destructive/15 text-destructive',
};
const tipoIcons: Record<string, React.ElementType> = {
  aviso: AlertTriangle,
  mural: MessageSquare,
  evento: Calendar,
  urgente: Bell,
};
const statusEticaColors: Record<string, NonNullable<React.ComponentProps<typeof Badge>['variant']>> = {
  aberto: 'default',
  em_analise: 'secondary',
  resolvido: 'outline',
  arquivado: 'outline',
};

export default function ComunicacaoInternaPage() {
  const [aba, setAba] = useAbaNaUrl('comunicados', ['comunicados', 'etica']);
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const { empresaAtual } = useEmpresas();
  const { user, isAdmin, hasRole } = useAuth();
  const podeGerirComunicados = isAdmin || hasRole('rh');
  const qc = useQueryClient();
  const [openCom, setOpenCom] = useState(false);
  const [openEtica, setOpenEtica] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [formCom, setFormCom] = useState({ titulo: '', conteudo: '', tipo: 'aviso', prioridade: 1 });
  const [formEtica, setFormEtica] = useState({ categoria: 'outro', descricao: '', anonimo: true });
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [cienteEdicao, setCienteEdicao] = useState(false);

  // Realtime for comunicados
  useEffect(() => {
    const channel = supabase
      // HK-21: sufixo unico por montagem evita colisao com canal em remocao.
      .channel(`comunicados-realtime-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comunicados' }, () => {
        qc.invalidateQueries({ queryKey: ['comunicados'] });
        toast.info('📢 Novo comunicado publicado!');
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc]);

  const {
    data: comunicados = [],
    isLoading: loadCom,
    isError: erroCom,
    refetch: recarregarCom,
  } = useQuery({
    queryKey: ['comunicados', empresaAtual?.id],
    queryFn: () => comunicacaoService.listarComunicados(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  const { data: leituras = [] } = useQuery({
    queryKey: ['comunicados-leituras', empresaAtual?.id, user?.id],
    enabled: !!empresaAtual?.id && !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('comunicados_leituras')
        .select('comunicado_id')
        .eq('usuario_id', user!.id);
      if (error) return [];
      return data?.map((l) => l.comunicado_id) || [];
    },
  });

  const {
    data: denuncias = [],
    isLoading: loadEtica,
    isError: erroEtica,
    refetch: recarregarEtica,
  } = useQuery({
    queryKey: ['canal_etica', empresaAtual?.id],
    queryFn: () => comunicacaoService.listarDenuncias(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  const comunicadosFiltrados = comunicados.filter((c) => {
    if (filtroTipo !== 'todos' && c.tipo !== filtroTipo) return false;
    if (
      busca &&
      !c.titulo?.toLowerCase().includes(busca.toLowerCase()) &&
      !c.conteudo?.toLowerCase().includes(busca.toLowerCase())
    )
      return false;
    return true;
  });

  const criarCom = useMutation({
    mutationFn: () => comunicacaoService.criarComunicado({ ...formCom, empresa_id: empresaAtual?.id, ativo: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['comunicados'] });
      setOpenCom(false);
      toast.success('Comunicado publicado!');
      setFormCom({ titulo: '', conteudo: '', tipo: 'aviso', prioridade: 1 });
    },
    onError: () => toast.error('Erro ao publicar'),
  });

  const editarCom = useMutation({
    mutationFn: (id: string) => comunicacaoService.atualizarComunicado(id, formCom, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['comunicados'] });
      setOpenCom(false);
      setEditandoId(null);
      setCienteEdicao(false);
      toast.success('Comunicado atualizado!');
      setFormCom({ titulo: '', conteudo: '', tipo: 'aviso', prioridade: 1 });
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao atualizar comunicado')),
  });

  const abrirEdicao = (c: Tables<'comunicados'>) => {
    setEditandoId(c.id);
    setCienteEdicao(false);
    setFormCom({
      titulo: c.titulo,
      conteudo: c.conteudo ?? '',
      tipo: c.tipo ?? 'aviso',
      prioridade: c.prioridade ?? 1,
    });
    setOpenCom(true);
  };

  const onOpenComChange = (open: boolean) => {
    setOpenCom(open);
    if (!open && editandoId) {
      setEditandoId(null);
      setCienteEdicao(false);
      setFormCom({ titulo: '', conteudo: '', tipo: 'aviso', prioridade: 1 });
    }
  };

  const criarEtica = useMutation({
    mutationFn: () => comunicacaoService.criarDenuncia({ ...formEtica, empresa_id: empresaAtual?.id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['canal_etica'] });
      setOpenEtica(false);
      toast.success('Relato registrado!');
      setFormEtica({ categoria: 'outro', descricao: '', anonimo: true });
    },
    onError: () => toast.error('Erro ao registrar'),
  });

  const marcarLido = useMutation({
    mutationFn: async (comunicadoId: string) => {
      if (!user?.id) return;
      await comunicacaoService.marcarLido(comunicadoId, user.id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comunicados-leituras'] }),
  });

  const excluirCom = useMutation({
    mutationFn: (id: string) => comunicacaoService.excluirComunicado(id, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['comunicados'] });
      toast.success('Comunicado excluído');
    },
  });

  const naoLidos = comunicados.filter((c) => !leituras.includes(c.id)).length;

  const renderComunicado = (c: Tables<'comunicados'>, i: number) => {
    const isLido = leituras.includes(c.id);
    const Icon = tipoIcons[c.tipo ?? ''] || Megaphone;
    return (
      <motion.div
        key={c.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: i * 0.03 }}
      >
        <Card
          className={cn(
            'border border-border rounded-xl transition-all hover:shadow-elevated group',
            !isLido && 'border-l-4 border-l-primary bg-primary/[0.02]'
          )}
        >
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className={cn('p-2 rounded-xl shrink-0', tipoColors[c.tipo ?? ''] || 'bg-muted')}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-display font-semibold text-sm">{c.titulo}</h3>
                  <Badge className={cn('text-[10px] border-0', tipoColors[c.tipo ?? ''])}>{c.tipo}</Badge>
                  {c.ativo && (
                    <Badge variant="default" className="text-[10px]">
                      Ativo
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground font-body line-clamp-3">{c.conteudo}</p>
                <div className="flex items-center gap-4 mt-2">
                  <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {new Date(c.created_at).toLocaleDateString('pt-BR')}
                  </span>
                  {!isLido && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[11px] rounded-lg text-primary"
                      onClick={() => marcarLido.mutate(c.id)}
                      disabled={marcarLido.isPending && marcarLido.variables === c.id}
                    >
                      <Eye className="h-3 w-3 mr-1" />
                      Marcar como lido
                    </Button>
                  )}
                  {isLido && (
                    <span className="text-[11px] text-success flex items-center gap-1">
                      <CheckCircle className="h-3 w-3" />
                      Lido
                    </span>
                  )}
                </div>
              </div>
              {podeGerirComunicados && (
                <>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Editar"
                    className="h-8 w-8 opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100 rounded-lg"
                    onClick={() => abrirEdicao(c)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <ConfirmDialog
                    trigger={
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Excluir"
                        className="h-8 w-8 opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100 text-destructive rounded-lg"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    }
                    titulo="Excluir esta comunicação?"
                    descricao="Sai da caixa de entrada de quem ainda não leu. Sem volta."
                    onConfirm={() => excluirCom.mutateAsync(c.id)}
                    pendente={excluirCom.isPending}
                  />
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  };

  return (
    <>
      <PageTitle title="Comunicação Interna" description="Comunicados e mensagens internas" />
      <PageLayout
        title="Comunicação Interna"
        description="Mural de comunicados e canal de ética"
        icon={<Megaphone className="h-5 w-5 text-primary-foreground" />}
        gradient="from-info to-primary"
      >
        {/* Realtime indicator */}
        <div className="flex items-center gap-2 mb-4">
          <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
          <span className="text-xs text-muted-foreground font-body">Comunicados em tempo real</span>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            {
              label: 'Comunicados',
              value: comunicados.length,
              icon: Megaphone,
              gradient: 'from-primary to-primary-glow',
            },
            { label: 'Não Lidos', value: naoLidos, icon: EyeOff, gradient: 'from-warning to-warning/70' },
            { label: 'Relatos Éticos', value: denuncias.length, icon: Shield, gradient: 'from-info to-info/70' },
            {
              label: 'Abertos',
              value: denuncias.filter((d) => d.status === 'aberto').length,
              icon: AlertTriangle,
              gradient: 'from-destructive to-destructive/70',
            },
          ].map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Card className="border rounded-2xl overflow-hidden">
                <div className={cn('h-[2px] bg-gradient-to-r', s.gradient)} />
                <CardContent className="p-4 flex items-center gap-3">
                  <div className={cn('p-2 rounded-xl bg-gradient-to-br', s.gradient)}>
                    <s.icon className="h-4 w-4 text-primary-foreground" />
                  </div>
                  <div>
                    <p className="text-data">{s.value}</p>
                    <p className="text-[11px] text-muted-foreground font-body">{s.label}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <Tabs value={aba} onValueChange={setAba}>
          <TabsList className="mb-4">
            <TabsTrigger value="comunicados">
              <Megaphone className="mr-1 h-4 w-4" />
              Mural{' '}
              {naoLidos > 0 && (
                <Badge className="ml-1 bg-warning text-warning-foreground text-[9px] px-1.5">{naoLidos}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="etica">
              <Shield className="mr-1 h-4 w-4" />
              Canal de Ética
            </TabsTrigger>
          </TabsList>

          <TabsContent value="comunicados">
            {/* Filters + Actions */}
            <div className="flex flex-wrap gap-3 mb-4">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar comunicados..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="pl-9 rounded-xl"
                />
              </div>
              <Select value={filtroTipo} onValueChange={setFiltroTipo}>
                <SelectTrigger className="w-[140px] rounded-xl">
                  <Filter className="h-4 w-4 mr-1" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="aviso">Avisos</SelectItem>
                  <SelectItem value="mural">Mural</SelectItem>
                  <SelectItem value="evento">Eventos</SelectItem>
                  <SelectItem value="urgente">Urgentes</SelectItem>
                </SelectContent>
              </Select>
              <Dialog open={openCom} onOpenChange={onOpenComChange}>
                {podeGerirComunicados && (
                  <DialogTrigger asChild>
                    <Button className="rounded-xl">
                      <Plus className="mr-2 h-4 w-4" />
                      Novo Comunicado
                    </Button>
                  </DialogTrigger>
                )}
                <DialogContent size="md">
                  <DialogHeader>
                    <DialogTitle>{editandoId ? 'Editar Comunicado' : 'Novo Comunicado'}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor={`t-tulo-label-${uid}`}>Título</Label>
                      <Input
                        value={formCom.titulo}
                        onChange={(e) => setFormCom((p) => ({ ...p, titulo: e.target.value }))}
                        placeholder="Título do comunicado"
                        id={`t-tulo-label-${uid}`}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor={`tipo-label-${uid}`}>Tipo</Label>
                        <Select value={formCom.tipo} onValueChange={(v) => setFormCom((p) => ({ ...p, tipo: v }))}>
                          <SelectTrigger id={`tipo-label-${uid}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="aviso">Aviso</SelectItem>
                            <SelectItem value="mural">Mural</SelectItem>
                            <SelectItem value="evento">Evento</SelectItem>
                            <SelectItem value="urgente">Urgente</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div>
                      <Label htmlFor={`conte-do-label-${uid}`}>Conteúdo</Label>
                      <Textarea
                        value={formCom.conteudo}
                        onChange={(e) => setFormCom((p) => ({ ...p, conteudo: e.target.value }))}
                        rows={5}
                        placeholder="Escreva o comunicado..."
                        id={`conte-do-label-${uid}`}
                      />
                    </div>
                    {editandoId && (
                      <div className="rounded-lg border border-warning/40 bg-warning/10 p-3 space-y-2">
                        <p className="text-xs text-foreground font-body flex gap-2">
                          <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
                          Este comunicado já foi publicado e pode ter sido lido. Quem já confirmou a leitura viu o texto
                          anterior, e a alteração não fica registrada. Para mudar o conteúdo, prefira publicar um novo
                          comunicado.
                        </p>
                        <div className="flex items-center gap-2">
                          <Checkbox
                            id="ciente-edicao-comunicado"
                            checked={cienteEdicao}
                            onCheckedChange={(v) => setCienteEdicao(v === true)}
                          />
                          <Label htmlFor="ciente-edicao-comunicado" className="text-xs">
                            Estou ciente e quero alterar o comunicado publicado
                          </Label>
                        </div>
                      </div>
                    )}
                    <Button
                      className="w-full rounded-xl"
                      onClick={() => (editandoId ? editarCom.mutate(editandoId) : criarCom.mutate())}
                      disabled={
                        !formCom.titulo || criarCom.isPending || editarCom.isPending || (!!editandoId && !cienteEdicao)
                      }
                    >
                      <Send className="h-4 w-4 mr-2" />
                      {editandoId
                        ? editarCom.isPending
                          ? 'Salvando...'
                          : 'Salvar Alterações'
                        : criarCom.isPending
                          ? 'Publicando...'
                          : 'Publicar Comunicado'}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {loadCom ? (
              <div className="flex justify-center p-8">
                <Spinner size="lg" />
              </div>
            ) : erroCom ? (
              <EstadoErroConsulta
                titulo="Não foi possível carregar os comunicados"
                onTentarNovamente={() => void recarregarCom()}
              />
            ) : comunicadosFiltrados.length === 0 ? (
              <Card className="border rounded-xl">
                <CardContent>
                  <EmptyState
                    className="py-12"
                    icon={Megaphone}
                    title="Nenhum comunicado encontrado"
                    description="Os comunicados publicados para os colaboradores aparecem aqui."
                  />
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                <div className="space-y-2">{comunicadosFiltrados.map((c, i: number) => renderComunicado(c, i))}</div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="etica">
            <div className="flex justify-end mb-4">
              <Dialog open={openEtica} onOpenChange={setOpenEtica}>
                <DialogTrigger asChild>
                  <Button variant="outline" className="rounded-xl">
                    <Plus className="mr-2 h-4 w-4" />
                    Novo Relato
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Canal de Ética — Novo Relato</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor={`categoria-label-${uid}`}>Categoria</Label>
                      <Select
                        value={formEtica.categoria}
                        onValueChange={(v) => setFormEtica((p) => ({ ...p, categoria: v }))}
                      >
                        <SelectTrigger id={`categoria-label-${uid}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="assedio">Assédio</SelectItem>
                          <SelectItem value="discriminacao">Discriminação</SelectItem>
                          <SelectItem value="fraude">Fraude</SelectItem>
                          <SelectItem value="seguranca">Segurança</SelectItem>
                          <SelectItem value="outro">Outro</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor={`descri-o-label-${uid}`}>Descrição</Label>
                      <Textarea
                        value={formEtica.descricao}
                        onChange={(e) => setFormEtica((p) => ({ ...p, descricao: e.target.value }))}
                        rows={4}
                        placeholder="Descreva a situação..."
                        id={`descri-o-label-${uid}`}
                      />
                    </div>
                    <Button
                      className="w-full rounded-xl"
                      onClick={() => criarEtica.mutate()}
                      disabled={!formEtica.descricao || criarEtica.isPending}
                    >
                      {criarEtica.isPending ? 'Registrando...' : 'Enviar Relato (Anônimo)'}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            {loadEtica ? (
              <Spinner />
            ) : (
              <Card className="border rounded-xl">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Protocolo</TableHead>
                      <TableHead>Categoria</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Prioridade</TableHead>
                      <TableHead>Data</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {erroEtica ? (
                      <TableRow>
                        <TableCell colSpan={5} className="p-4">
                          <EstadoErroConsulta
                            variante="compacto"
                            titulo="Não foi possível carregar os relatos"
                            onTentarNovamente={() => void recarregarEtica()}
                          />
                        </TableCell>
                      </TableRow>
                    ) : denuncias.length === 0 ? (
                      <TableEmpty
                        colSpan={5}
                        titulo="Nenhum relato registrado"
                        filtrado={filtroTipo !== 'todos'}
                        onLimpar={() => setFiltroTipo('todos')}
                      />
                    ) : (
                      denuncias.map((d) => (
                        <TableRow key={d.id}>
                          <TableCell className="font-mono text-xs">{d.protocolo?.slice(0, 8)}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px]">
                              {rotulo(d.categoria)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={d.status ?? 'pendente'} />
                          </TableCell>
                          <TableCell className="text-xs">{d.prioridade}</TableCell>
                          <TableCell className="text-xs">
                            {new Date(d.created_at ?? '').toLocaleDateString('pt-BR')}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </PageLayout>
    </>
  );
}
