import { PageTitle } from '@/components/PageTitle';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Spinner } from '@/components/ui/spinner';
import { securityService } from '@/services/securityService';
import { supabase } from '@/integrations/supabase/client';
import { PolicyAuditPanel } from '@/components/seguranca/PolicyAuditPanel';
import { SelosIntegridadePanel } from '@/components/seguranca/SelosIntegridadePanel';
import { useEmpresa } from '@/contexts/EmpresaContext';
import { useAuth } from '@/contexts/AuthContext';
import { safeErrorMessage } from '@/utils/safeError';
import { SaudeSistemaPanel } from '@/components/seguranca/SaudeSistemaPanel';

import {
  ShieldAlert,
  Lock,
  Unlock,
  Globe,
  AlertTriangle,
  CheckCircle,
  History,
  ShieldCheck,
  LogOut,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { LEGENDA_GRAFICO } from '@/components/ui/eixoGrafico';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

export default function SegurancaPage() {
  const qc = useQueryClient();
  const { empresaAtualId } = useEmpresa();
  const [activeTab, setActiveTab] = useState('overview');
  const { signOutOutrasSessoes } = useAuth();
  const [encerrandoOutras, setEncerrandoOutras] = useState(false);
  /** Linha de IP escolhida para desbloquear; o diálogo só abre com clique explícito. */
  const [ipParaDesbloquear, setIpParaDesbloquear] = useState<{ id: string; ip_address: string } | null>(null);
  // seguranca--0081: listar as sessões ativas do próprio usuário
  const { user } = useAuth();
  const { data: sessoesAtivas = [] } = useQuery({
    queryKey: ['user_sessions', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_sessions')
        .select('id, ip_address, user_agent, last_activity, created_at')
        .eq('user_id', user!.id)
        .eq('is_active', true)
        .order('last_activity', { ascending: false })
        .limit(10);
      if (error) {
        if (error.code === '42P01') return [];
        throw error;
      }
      return data ?? [];
    },
  });

  // Chaves com o id da empresa: sem o discriminador o cache servia a tela de
  // uma empresa com os alertas/IPs tentativas da anterior.
  const {
    data: alerts,
    isLoading: loadAlerts,
    isError: erroAlerts,
    refetch: recarregarAlerts,
  } = useQuery({
    queryKey: ['security_alerts', empresaAtualId],
    queryFn: securityService.getSecurityAlerts,
  });
  const {
    data: blockedIps,
    isLoading: loadBlocked,
    isError: erroBlocked,
    refetch: recarregarBlocked,
  } = useQuery({
    queryKey: ['blocked_ips', empresaAtualId],
    queryFn: securityService.getBlockedIps,
  });
  const {
    data: loginAttempts,
    isLoading: loadLogins,
    isError: erroLogins,
    refetch: recarregarLogins,
  } = useQuery({
    queryKey: ['login_attempts', empresaAtualId],
    queryFn: securityService.getLoginAttempts,
  });
  const {
    data: geoBlocked,
    isLoading: loadGeo,
    isError: erroGeo,
    refetch: recarregarGeo,
  } = useQuery({
    queryKey: ['geo_blocked', empresaAtualId],
    queryFn: securityService.getGeoBlockedAttempts,
  });

  const unblockMutation = useMutation({
    mutationFn: securityService.unblockIp,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['blocked_ips'] });
      toast.success('IP desbloqueado com sucesso');
    },
    onError: () => toast.error('Erro ao desbloquear IP'),
  });

  // Tentativas de login por dia (dados reais da última janela de 100 registros).
  // Agrupa por data completa (yyyy-MM-dd) para não misturar anos na virada.
  const tentativasPorDia = useMemo(() => {
    const porDia = new Map<string, { dia: string; sucesso: number; falha: number }>();
    for (const a of loginAttempts ?? []) {
      const key = format(new Date(a.created_at), 'yyyy-MM-dd');
      const entry = porDia.get(key) ?? {
        dia: format(new Date(a.created_at), 'dd/MM', { locale: ptBR }),
        sucesso: 0,
        falha: 0,
      };
      if (a.success) entry.sucesso += 1;
      else entry.falha += 1;
      porDia.set(key, entry);
    }
    return [...porDia.keys()].sort().map((k) => porDia.get(k)!);
  }, [loginAttempts]);

  const resolveAlertMutation = useMutation({
    mutationFn: ({ id }: { id: string }) => securityService.resolveAlert(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['security_alerts'] });
      toast.success('Alerta resolvido');
    },
  });

  const stats = [
    {
      label: 'Alertas Ativos',
      value: alerts?.filter((a) => !a.resolved).length || 0,
      icon: AlertTriangle,
      color: 'text-destructive',
      bg: 'bg-destructive/10',
    },
    { label: 'IPs Bloqueados', value: blockedIps?.length || 0, icon: Lock, color: 'text-warning', bg: 'bg-warning/10' },
    {
      label: 'Tentativas (24h)',
      value: loginAttempts?.length || 0,
      icon: History,
      color: 'text-primary',
      bg: 'bg-primary/10',
    },
    { label: 'Geo-Bloqueios', value: geoBlocked?.length || 0, icon: Globe, color: 'text-info', bg: 'bg-info/10' },
  ];

  return (
    <>
      <PageTitle
        title="Segurança & Firewall"
        description="Monitoramento de tentativas de acesso e proteção do sistema"
      />
      <PageLayout
        title="Segurança do Sistema"
        description="Painel de controle de firewall e proteção contra intrusão"
        icon={<ShieldCheck className="h-5 w-5 text-primary-foreground" />}
        gradient="from-destructive/80 to-primary"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {stats.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
            >
              <Card className="border overflow-hidden relative group hover:shadow-elevated transition-all">
                <div className={`absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity`}>
                  <stat.icon className="h-12 w-12" />
                </div>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3 mb-2">
                    <div className={`p-2 rounded-lg ${stat.bg}`}>
                      <stat.icon className={`h-4 w-4 ${stat.color}`} />
                    </div>
                    <span className="text-sm font-medium text-muted-foreground">{stat.label}</span>
                  </div>
                  <div className="text-data">{stat.value}</div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">

          <TabsList className="bg-muted/50 p-1 border border-border rounded-xl overflow-x-auto h-auto">
            <TabsTrigger value="overview" className="rounded-lg py-2">
              Visão Geral
            </TabsTrigger>
            <TabsTrigger value="alerts" className="rounded-lg py-2 gap-2">

              Alertas
              {alerts?.filter((a) => !a.resolved).length ? (
                <Badge variant="destructive" className="h-4 px-1 min-w-[16px] text-[10px]">
                  {alerts?.filter((a) => !a.resolved).length}
                </Badge>
              ) : null}
            </TabsTrigger>
            <TabsTrigger value="logins">Tentativas de Login</TabsTrigger>
            <TabsTrigger value="firewall">Firewall (IPs)</TabsTrigger>
            <TabsTrigger value="geo">Geo-Firewall</TabsTrigger>
            <TabsTrigger value="policies">Políticas RLS e Selos</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="shadow-none">
                <CardHeader>
                  <CardTitle className="text-heading font-display flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-destructive" />
                    Alertas Recentes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {loadAlerts ? (
                      <Spinner />
                    ) : erroAlerts ? (
                      <EstadoErroConsulta
                        variante="compacto"
                        titulo="Não foi possível carregar os alertas"
                        onTentarNovamente={() => void recarregarAlerts()}
                      />
                    ) : (
                      alerts?.slice(0, 5).map((alert) => (
                        <div
                          key={alert.id}
                          className="flex items-start justify-between p-3 rounded-xl border border-border bg-muted/20 hover:bg-muted/30 transition-colors"
                        >
                          <div className="flex gap-3">
                            <div
                              className={`mt-1 p-1.5 rounded-full ${alert.severity === 'high' ? 'bg-destructive/10 text-destructive' : 'bg-warning/10 text-warning'}`}
                            >
                              <ShieldAlert className="h-4 w-4" />
                            </div>
                            <div>
                              <p className="text-sm font-medium">{alert.type}</p>
                              <p className="text-xs text-muted-foreground">
                                {alert.ip_address} • {format(new Date(alert.created_at), 'HH:mm', { locale: ptBR })}
                              </p>
                            </div>
                          </div>
                          {!alert.resolved && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-xs rounded-lg"
                              onClick={() => resolveAlertMutation.mutate({ id: alert.id })}
                              disabled={
                                resolveAlertMutation.isPending && resolveAlertMutation.variables?.id === alert.id
                              }
                            >
                              Resolver
                            </Button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* seguranca--0056: encerrar as sessões abertas em outros
                  dispositivos sem precisar trocar a senha. */}
              <Card className="shadow-none">
                <CardHeader>
                  <CardTitle className="text-heading font-display flex items-center gap-2">
                    <LogOut className="h-5 w-5 text-primary" />
                    Sessões em outros dispositivos
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-muted-foreground font-body">
                    Se você esqueceu a sessão aberta em outro computador ou celular, encerre todas as outras agora. Esta
                    sessão continua ativa.
                  </p>
                  <Button
                    variant="outline"
                    className="gap-2 shrink-0"
                    disabled={encerrandoOutras}
                    onClick={async () => {
                      setEncerrandoOutras(true);
                      try {
                        await signOutOutrasSessoes();
                        toast.success('As outras sessões foram encerradas.');
                      } catch (e) {
                        toast.error(safeErrorMessage(e, 'Não foi possível encerrar as outras sessões.'));
                      } finally {
                        setEncerrandoOutras(false);
                      }
                    }}
                  >
                    {encerrandoOutras ? <Spinner className="h-4 w-4" /> : <LogOut className="h-4 w-4" />}
                    Sair dos outros dispositivos
                  </Button>
                </CardContent>
                {sessoesAtivas.length > 0 && (
                  <CardContent className="pt-0">
                    <ul className="space-y-2" aria-label="Sessões ativas">
                      {sessoesAtivas.map((sessao) => (
                        <li
                          key={sessao.id}
                          className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2 text-xs font-body sm:flex-row sm:items-center sm:justify-between"
                        >
                          <span className="truncate text-muted-foreground">
                            {sessao.user_agent || 'Dispositivo desconhecido'}
                          </span>
                          <span className="shrink-0 text-muted-foreground">
                            {sessao.ip_address || 'IP não registrado'} ·{' '}
                            {sessao.last_activity
                              ? new Date(sessao.last_activity).toLocaleString('pt-BR')
                              : 'sem atividade registrada'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                )}
              </Card>

              <Card className="shadow-none">
                <CardHeader>
                  <CardTitle className="text-heading font-display flex items-center gap-2">
                    <History className="h-5 w-5 text-primary" />
                    Atividade de Login (IPs)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {loadLogins ? (
                    <div className="h-[300px] flex items-center justify-center">
                      <Spinner />
                    </div>
                  ) : erroLogins ? (
                    <EstadoErroConsulta
                      variante="compacto"
                      titulo="Não foi possível carregar as tentativas de login"
                      onTentarNovamente={() => void recarregarLogins()}
                    />
                  ) : tentativasPorDia.length === 0 ? (
                    <div className="h-[300px] w-full flex items-center justify-center bg-muted/10 rounded-xl border border-dashed border-border">
                      <p className="text-sm text-muted-foreground text-center px-8">
                        Nenhuma tentativa de login registrada no período
                      </p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={tentativasPorDia}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                        <XAxis dataKey="dia" className="text-xs" />
                        <YAxis allowDecimals={false} className="text-xs" />
                        <RechartsTooltip />
                        <Legend
                          wrapperStyle={LEGENDA_GRAFICO}
                          iconSize={8}
                          formatter={(valor) => <span className="text-muted-foreground">{valor}</span>}
                        />
                        <Bar
                          dataKey="sucesso"
                          name="Sucesso"
                          stackId="a"
                          fill="hsl(var(--success))"
                          radius={[0, 0, 0, 0]}
                        />
                        <Bar
                          dataKey="falha"
                          name="Falha"
                          stackId="a"
                          fill="hsl(var(--destructive-vivid))"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="mt-6">
              <SaudeSistemaPanel />
            </div>
          </TabsContent>

          <TabsContent value="alerts">
            <Card className="">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead className="w-[180px]">Data</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Gravidade</TableHead>
                    <TableHead>IP</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loadAlerts ? (
                    <TableRow>
                      <TableCell colSpan={6}>
                        <Spinner />
                      </TableCell>
                    </TableRow>
                  ) : erroAlerts ? (
                    <TableRow>
                      <TableCell colSpan={6} className="p-4">
                        <EstadoErroConsulta
                          variante="compacto"
                          titulo="Não foi possível carregar os alertas"
                          onTentarNovamente={() => void recarregarAlerts()}
                        />
                      </TableCell>
                    </TableRow>
                  ) : (
                    alerts?.map((alert) => (
                      <TableRow key={alert.id}>
                        <TableCell className="text-xs font-body">
                          {format(new Date(alert.created_at), 'dd/MM/yyyy HH:mm:ss')}
                        </TableCell>
                        <TableCell className="font-medium text-sm">{alert.type}</TableCell>
                        <TableCell>
                          <Badge
                            variant={alert.severity === 'high' ? 'destructive' : 'warning'}
                            className="text-[10px] uppercase font-bold"
                          >
                            {alert.severity}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs font-mono">{alert.ip_address}</TableCell>
                        <TableCell>
                          {alert.resolved ? (
                            <Badge variant="outline" className="text-success border-success/30 bg-success/5 gap-1">
                              <CheckCircle className="h-3 w-3" /> Resolvido
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-destructive border-destructive/30 bg-destructive/5 gap-1"
                            >
                              <ShieldAlert className="h-3 w-3" /> Pendente
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {!alert.resolved && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 rounded-lg"
                              onClick={() => resolveAlertMutation.mutate({ id: alert.id })}
                              disabled={
                                resolveAlertMutation.isPending && resolveAlertMutation.variables?.id === alert.id
                              }
                            >
                              Marcar Resolvido
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="logins">
            <Card className="">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead>Data/Hora</TableHead>
                    <TableHead>E-mail</TableHead>
                    <TableHead>IP</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Detalhes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loadLogins ? (
                    <TableRow>
                      <TableCell colSpan={5}>
                        <Spinner />
                      </TableCell>
                    </TableRow>
                  ) : (
                    loginAttempts?.map((attempt) => (
                      <TableRow key={attempt.id}>
                        <TableCell className="text-xs font-body">
                          {format(new Date(attempt.created_at), 'dd/MM/yyyy HH:mm:ss')}
                        </TableCell>
                        <TableCell className="text-sm font-medium">{attempt.email}</TableCell>
                        <TableCell className="text-xs font-mono">{attempt.ip_address}</TableCell>
                        <TableCell>
                          {attempt.success ? (
                            <Badge variant="outline" className="bg-success/10 text-success border-0">
                              Sucesso
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-destructive/10 text-destructive border-0">
                              Falha
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground italic">
                          {attempt.failure_reason || (attempt.success ? 'Autenticado' : 'Desconhecido')}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="firewall">
            <Card className="">
              <div className="p-4 flex justify-between items-center border-b border-border">
                <div>
                  <h3 className="text-sm font-semibold">Lista de IPs Bloqueados</h3>
                  <p className="text-xs text-muted-foreground">Bloqueios automáticos por detecção de brute-force</p>
                </div>
                <Button variant="outline" size="sm" className="gap-2" asChild>
                  <Link to="/configuracoes?tab=ips">
                    <Lock className="h-4 w-4" /> Bloquear IP Manualmente
                  </Link>
                </Button>
              </div>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead>IP Address</TableHead>
                    <TableHead>Motivo</TableHead>
                    <TableHead>Bloqueado em</TableHead>
                    <TableHead>Expira em</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loadBlocked ? (
                    <TableRow>
                      <TableCell colSpan={5}>
                        <Spinner />
                      </TableCell>
                    </TableRow>
                  ) : erroBlocked ? (
                    <EstadoErroConsulta
                      variante="compacto"
                      titulo="Não foi possível carregar os IPs bloqueados"
                      onTentarNovamente={() => void recarregarBlocked()}
                    />
                  ) : blockedIps?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-12 text-muted-foreground italic">
                        Nenhum IP bloqueado no momento
                      </TableCell>
                    </TableRow>
                  ) : (
                    blockedIps?.map((ip) => (
                      <TableRow key={ip.id}>
                        <TableCell className="font-mono text-sm font-semibold">{ip.ip_address}</TableCell>
                        <TableCell className="text-sm">{ip.reason}</TableCell>
                        <TableCell className="text-xs">{format(new Date(ip.blocked_at), 'dd/MM HH:mm')}</TableCell>
                        <TableCell className="text-xs">
                          {ip.permanent ? (
                            <Badge variant="secondary">Permanente</Badge>
                          ) : ip.expires_at ? (
                            format(new Date(ip.expires_at), 'dd/MM HH:mm')
                          ) : (
                            '—'
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-success hover:text-success hover:bg-success/10 rounded-lg gap-2"
                            onClick={() => setIpParaDesbloquear(ip)}
                            disabled={unblockMutation.isPending && unblockMutation.variables === ip.id}
                          >
                            <Unlock className="h-3 w-3" /> Desbloquear
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="geo">
            <Card className="">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead>Data/Hora</TableHead>
                    <TableHead>IP Address</TableHead>
                    <TableHead>País</TableHead>
                    <TableHead>User Agent</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loadGeo ? (
                    <TableRow>
                      <TableCell colSpan={4}>
                        <Spinner />
                      </TableCell>
                    </TableRow>
                  ) : erroGeo ? (
                    <EstadoErroConsulta
                      variante="compacto"
                      titulo="Não foi possível carregar os bloqueios geográficos"
                      onTentarNovamente={() => void recarregarGeo()}
                    />
                  ) : geoBlocked?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-12 text-muted-foreground italic">
                        Nenhuma tentativa de acesso de países bloqueados
                      </TableCell>
                    </TableRow>
                  ) : (
                    geoBlocked?.map((geo) => (
                      <TableRow key={geo.id}>
                        <TableCell className="text-xs">{format(new Date(geo.created_at), 'dd/MM HH:mm:ss')}</TableCell>
                        <TableCell className="font-mono text-xs">{geo.ip_address}</TableCell>
                        <TableCell className="text-sm">
                          <span className="flex items-center gap-2">
                            <span className="text-lg">🚩</span> {geo.country_name} ({geo.country_code})
                          </span>
                        </TableCell>
                        <TableCell className="text-[10px] text-muted-foreground truncate max-w-[300px]">
                          {geo.user_agent}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="policies" className="space-y-6">
            <PolicyAuditPanel />
            <SelosIntegridadePanel />
          </TabsContent>
        </Tabs>

        <ConfirmDialog
          abertoExterno={!!ipParaDesbloquear}
          onAbertoExternoChange={(aberto) => {
            if (!aberto) setIpParaDesbloquear(null);
          }}
          titulo={`Desbloquear o IP ${ipParaDesbloquear?.ip_address ?? ''}?`}
          descricao="O endereço volta a poder acessar o sistema."
          textoConfirmar="Desbloquear"
          reversivel
          pendente={!!ipParaDesbloquear && unblockMutation.isPending}
          onConfirm={async () => {
            if (!ipParaDesbloquear) return;
            try {
              await unblockMutation.mutateAsync(ipParaDesbloquear.id);
            } catch {
              /* toast no onError da mutation */
            } finally {
              setIpParaDesbloquear(null);
            }
          }}
        />
      </PageLayout>
    </>
  );
}
