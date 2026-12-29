import { PageTitle } from '@/components/PageTitle';
import { rotulo } from '@/constants/rotulos';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MutationButton } from '@/components/ui/MutationButton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { EmptyList } from '@/components/ui/empty-state';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/database.types';
import { useAuth } from '@/contexts/AuthContext';
import {
  Bell,
  Check,
  CheckCheck,
  Info,
  AlertTriangle,
  CheckCircle,
  AlertCircle,
  History,
  Filter,
  Search,
  Trash2,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useState, useEffect, useMemo } from 'react';
import { useNotificacoes } from '@/hooks/useNotificacoes';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { validateTablePayload } from '@/schemas/validate';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

const tipoIcon: Record<string, React.ElementType> = {
  info: Info,
  alerta: AlertTriangle,
  sucesso: CheckCircle,
  erro: AlertCircle,
  periodo_aquisitivo: AlertTriangle,
  contrato_vencendo: AlertCircle,
  documento_vencendo: Info,
  ferias_vencendo: CheckCircle,
};
const tipoGradient: Record<string, string> = {
  info: 'from-primary to-primary-glow',
  alerta: 'from-warning to-warning/70',
  sucesso: 'from-success to-success/70',
  erro: 'from-destructive to-destructive/70',
  periodo_aquisitivo: 'from-warning to-warning/70',
  contrato_vencendo: 'from-destructive to-destructive/70',
  documento_vencendo: 'from-info to-info/70',
  ferias_vencendo: 'from-success to-success/70',
};
const tipoLabels: Record<string, string> = {
  periodo_aquisitivo: 'Férias',
  contrato_vencendo: 'Contrato',
  documento_vencendo: 'Documento',
  ferias_vencendo: 'Férias',
  info: 'Info',
  alerta: 'Alerta',
  sucesso: 'Sucesso',
  erro: 'Erro',
};

const nivelColors: Record<string, string> = {
  atencao: 'bg-warning/15 text-warning',
  critico: 'bg-destructive/15 text-destructive',
  info: 'bg-info/15 text-info',
};

export default function NotificacoesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useAbaNaUrl('notificacoes', ['notificacoes', 'historico']);
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroStatus, setFiltroStatus] = useState('todas');
  const [busca, setBusca] = useState('');
<<<<<<< HEAD
  const {
    notificacoes: notificacoesHook,
    naoLidas,
    gerarNotificacoesAutomaticas,
    isGerando,
    limparAntigas,
    limpandoAntigas,
  } = useNotificacoes();
||||||| parent of 506117aa4e (feat: exclusão lógica com trilha e restauração)
  const {
    notificacoes: notificacoesHook,
    naoLidas,
    gerarNotificacoesAutomaticas,
    isGerando,
    limparAntigas,
  } = useNotificacoes();
=======
  const { notificacoes: notificacoesHook, naoLidas, gerarNotificacoesAutomaticas, isGerando } = useNotificacoes();
>>>>>>> 506117aa4e (feat: exclusão lógica com trilha e restauração)

  // Realtime subscription for instant notifications
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      // HK-21: sufixo unico por montagem evita colisao com canal em remocao.
      .channel(`notificacoes-realtime-page-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notificacoes' }, (payload) => {
        queryClient.invalidateQueries({ queryKey: ['notificacoes'] });
        queryClient.invalidateQueries({ queryKey: ['notificacoes-db'] });
        const nova = payload.new as Tables<'notificacoes'>;
        if (nova?.titulo) toast.info(`🔔 ${nova.titulo}`, { description: nova.mensagem?.slice(0, 80) });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, queryClient]);

  const {
    data: notificacoesDB,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['notificacoes-db', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notificacoes')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data || [];
    },
  });

  const notificacoes = useMemo(() => notificacoesDB || notificacoesHook || [], [notificacoesDB, notificacoesHook]);

  const filtradas = useMemo(() => {
    return notificacoes.filter((n) => {
      if (filtroTipo !== 'todos' && n.tipo !== filtroTipo) return false;
      if (filtroStatus === 'lidas' && !n.lida) return false;
      if (filtroStatus === 'nao_lidas' && n.lida) return false;
      if (
        busca &&
        !n.titulo?.toLowerCase().includes(busca.toLowerCase()) &&
        !n.mensagem?.toLowerCase().includes(busca.toLowerCase())
      )
        return false;
      return true;
    });
  }, [notificacoes, filtroTipo, filtroStatus, busca]);

  const marcarLida = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('notificacoes')
        .update(validateTablePayload('notificacoes', { lida: true }, 'NotificacoesPage:notificacoes'))
        .eq('id', id)
        .eq('user_id', user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificacoes-db'] });
      queryClient.invalidateQueries({ queryKey: ['notificacoes'] });
    },
  });

  const marcarTodasLidas = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('notificacoes')
        .update(validateTablePayload('notificacoes', { lida: true }, 'NotificacoesPage:notificacoes'))
        .eq('user_id', user!.id)
        .eq('lida', false);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificacoes-db'] });
      queryClient.invalidateQueries({ queryKey: ['notificacoes'] });
      toast.success('Todas marcadas como lidas');
    },
  });

  const excluirNotificacao = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('notificacoes').delete().eq('id', id).eq('user_id', user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificacoes-db'] });
      queryClient.invalidateQueries({ queryKey: ['notificacoes'] });
      toast.success('Notificação removida');
    },
  });

  const { data: historicoAlertas = [], isLoading: loadAlertas } = useQuery({
    queryKey: ['historico-alertas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('historico_alertas')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data || [];
    },
  });

  const tiposDisponiveis = [...new Set(notificacoes.map((n) => n.tipo))];

  return (
    <>
      <PageTitle title="Notificações" description="Central de notificações" />
      <PageLayout
        title="Centro de Notificações"
        description={`${naoLidas} não lida${naoLidas !== 1 ? 's' : ''} — Tempo real ativo`}
        icon={<Bell className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary/60 to-primary/90"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => gerarNotificacoesAutomaticas()}
              disabled={isGerando}
              className="rounded-xl font-body"
            >
              <Zap className="h-4 w-4 mr-1" />
              {isGerando ? 'Gerando...' : 'Gerar Alertas'}
            </Button>
<<<<<<< HEAD
            <ConfirmDialog
              trigger={
                <Button variant="outline" size="sm" className="rounded-xl font-body">
                  <Trash2 className="h-4 w-4 mr-1" />
                  Limpar Antigas
                </Button>
              }
              titulo="Apagar as notificações lidas com mais de 30 dias?"
              descricao="Elas saem da lista e não podem ser recuperadas."
              textoConfirmar="Apagar"
              onConfirm={async () => {
                try {
                  await limparAntigas();
                } catch {
                  /* erro já sinalizado pelo toast da mutation */
                }
              }}
              pendente={limpandoAntigas}
            />
||||||| parent of 506117aa4e (feat: exclusão lógica com trilha e restauração)
            <Button variant="outline" size="sm" onClick={() => limparAntigas()} className="rounded-xl font-body">
              <Trash2 className="h-4 w-4 mr-1" />
              Limpar Antigas
            </Button>
=======
>>>>>>> 506117aa4e (feat: exclusão lógica com trilha e restauração)
            {naoLidas > 0 && (
              <MutationButton
                mutation={marcarTodasLidas}
                variant="outline"
                size="sm"
                onClick={() => marcarTodasLidas.mutate()}
                className="rounded-xl font-body"
                pendingLabel="Enviando…"
              >
                <CheckCheck className="h-4 w-4 mr-1" />
                Marcar Lidas
              </MutationButton>
            )}
          </div>
        }
      >
        {/* Realtime indicator */}
        <div className="flex items-center gap-2 mb-4">
          <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
          <span className="text-xs text-muted-foreground font-body">Atualização em tempo real ativa</span>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { label: 'Total', value: notificacoes.length, gradient: 'from-primary to-primary-glow' },
            { label: 'Não Lidas', value: naoLidas, gradient: 'from-warning to-warning/70' },
            { label: 'Lidas', value: notificacoes.length - naoLidas, gradient: 'from-success to-success/70' },
            {
              label: 'Hoje',
              value: notificacoes.filter((n) => new Date(n.created_at).toDateString() === new Date().toDateString())
                .length,
              gradient: 'from-info to-info/70',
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
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-display font-bold">{s.value}</p>
                  <p className="text-xs text-muted-foreground font-body">{s.label}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="notificacoes">
              <Bell className="mr-1 h-4 w-4" />
              Notificações
            </TabsTrigger>
            <TabsTrigger value="historico">
              <History className="mr-1 h-4 w-4" />
              Histórico de Alertas
            </TabsTrigger>
          </TabsList>

          <TabsContent value="notificacoes">
            {/* Filters */}
            <div className="flex flex-wrap gap-3 mb-4">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar notificações..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="pl-9 rounded-xl"
                />
              </div>
              <Select value={filtroTipo} onValueChange={setFiltroTipo}>
                <SelectTrigger className="w-[160px] rounded-xl">
                  <Filter className="h-4 w-4 mr-1" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os tipos</SelectItem>
                  {tiposDisponiveis.map((t) => (
                    <SelectItem key={t} value={t}>
                      {tipoLabels[t] || t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filtroStatus} onValueChange={setFiltroStatus}>
                <SelectTrigger className="w-[140px] rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas</SelectItem>
                  <SelectItem value="nao_lidas">Não lidas</SelectItem>
                  <SelectItem value="lidas">Lidas</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {isLoading ? (
              <div className="flex justify-center p-8">
                <Spinner size="lg" />
              </div>
            ) : isError ? (
              <EstadoErroConsulta
                titulo="Não foi possível carregar as notificações"
                onTentarNovamente={() => void refetch()}
              />
            ) : filtradas.length === 0 ? (
              <EmptyList entityName="notificação" />
            ) : (
              <div className="space-y-2">
                <AnimatePresence>
                  {filtradas.map((n, i) => {
                    const Icon = tipoIcon[n.tipo] || Info;
                    const gradient = tipoGradient[n.tipo] || 'from-primary to-primary-glow';
                    return (
                      <motion.div
                        key={n.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 10 }}
                        transition={{ delay: i * 0.02 }}
                      >
                        <Card
                          className={cn(
                            'border border-border rounded-xl transition-all hover:shadow-elevated group',
                            !n.lida && 'border-l-4 border-l-primary bg-primary/[0.02]'
                          )}
                        >
                          <CardContent className="flex items-start gap-3 p-4">
                            <div className={cn('p-2 rounded-xl bg-gradient-to-br shrink-0', gradient)}>
                              <Icon className="h-4 w-4 text-primary-foreground" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-body font-medium text-sm">{n.titulo}</p>
                                <Badge variant="outline" className="text-badge">
                                  {tipoLabels[n.tipo] || n.tipo}
                                </Badge>
                              </div>
                              {n.mensagem && (
                                <p className="text-muted-foreground font-body text-xs mt-0.5">{n.mensagem}</p>
                              )}
                              <p className="text-muted-foreground/60 font-body text-caption mt-1">
                                {new Date(n.created_at).toLocaleString('pt-BR')}
                              </p>
                            </div>
                            <div className="flex gap-1 opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100transition-opacity">
                              {!n.lida && (
                                <Button
                                  aria-label={`Marcar notificação ${n.titulo} como lida`}
                                  variant="ghost"
                                  size="icon"
                                  className="rounded-lg h-8 w-8"
                                  onClick={() => marcarLida.mutate(n.id)}
                                  disabled={marcarLida.isPending && marcarLida.variables === n.id}
                                  title="Marcar como lida"
                                >
                                  <Check className="h-4 w-4" />
                                </Button>
                              )}
                              <ConfirmDialog
                                trigger={
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="rounded-lg h-8 w-8 text-destructive"
                                    aria-label={`Excluir notificação ${n.titulo}`}
                                    title={`Excluir notificação ${n.titulo}`}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                }
                                titulo="Excluir esta notificação?"
                                descricao="Sai da lista e não pode ser recuperada. Sem volta."
                                onConfirm={() => excluirNotificacao.mutateAsync(n.id)}
                                pendente={excluirNotificacao.isPending && excluirNotificacao.variables === n.id}
                              />
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </TabsContent>

          <TabsContent value="historico">
            <Card>
              <CardContent className="p-0">
                {loadAlertas ? (
                  <div className="p-8 flex justify-center">
                    <Spinner />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tipo</TableHead>
                        <TableHead>Mensagem</TableHead>
                        <TableHead>Nível</TableHead>
                        <TableHead>Valor</TableHead>
                        <TableHead>Limite</TableHead>
                        <TableHead>Data</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {historicoAlertas.map((a) => (
                        <TableRow key={a.id}>
                          <TableCell className="font-medium">{rotulo(a.tipo)}</TableCell>
                          <TableCell className="max-w-xs truncate">{a.mensagem}</TableCell>
                          <TableCell>
                            <Badge
                              className={`text-xs ${nivelColors[a.nivel] || 'bg-muted text-muted-foreground'} border-0`}
                            >
                              {rotulo(a.nivel)}
                            </Badge>
                          </TableCell>
                          <TableCell>{a.valor}</TableCell>
                          <TableCell>{a.limite}</TableCell>
                          <TableCell>{new Date(a.created_at).toLocaleString('pt-BR')}</TableCell>
                        </TableRow>
                      ))}
                      {historicoAlertas.length === 0 && (
                        <TableEmpty
                          colSpan={6}
                          titulo="Nenhum alerta no histórico"
                          filtrado={filtroTipo !== 'todos' || filtroStatus !== 'todas'}
                          onLimpar={() => {
                            setFiltroTipo('todos');
                            setFiltroStatus('todas');
                          }}
                        />
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </PageLayout>
    </>
  );
}
