import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Calendar,
  Clock,
  FileText,
  DollarSign,
  ChevronRight,
  Bell,
  CheckCircle2,
  AlertCircle,
  Edit,
  Gift,
  Megaphone,
  Bot,
  PenTool,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { format, parseISO } from 'date-fns';

const ROTULOS_COMUNICADO: Record<string, string> = {
  aviso: 'Aviso',
  mural: 'Mural',
  evento: 'Evento',
  urgente: 'Urgente',
  politica: 'Política',
  saude: 'Saúde',
};

function rotuloComunicado(tipo: string | null | undefined): string {
  if (!tipo) return '—';
  const rotulo = ROTULOS_COMUNICADO[tipo];
  if (rotulo) return rotulo;
  const texto = tipo.replace(/_/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const quickActions = [
  {
    label: 'Registrar Ponto',
    icon: Clock,
    path: '/ponto',
    gradient: 'from-primary to-primary-glow',
    desc: 'Entrada/saída do dia',
  },
  {
    label: 'Solicitar Férias',
    icon: Calendar,
    path: '/ferias',
    gradient: 'from-warning to-warning/70',
    desc: 'Programar período',
  },
  {
    label: 'Meus Documentos',
    icon: FileText,
    path: '/documentos',
    gradient: 'from-success to-success/70',
    desc: 'Enviar e consultar',
  },
  {
    label: 'Holerites',
    icon: DollarSign,
    path: '/holerites',
    gradient: 'from-primary/80 to-primary',
    desc: 'Consultar contracheques',
  },
  {
    label: 'Benefícios',
    icon: Gift,
    path: '/beneficios',
    gradient: 'from-info to-info/70',
    desc: 'Meus benefícios ativos',
  },
  {
    label: 'Assistente IA',
    icon: Bot,
    path: '/assistente-ia',
    gradient: 'from-primary-glow to-primary',
    desc: 'Tire suas dúvidas',
  },
  {
    label: 'Assinar Docs',
    icon: PenTool,
    path: '/assinaturas',
    gradient: 'from-warning to-primary',
    desc: 'Documentos pendentes',
  },
  {
    label: 'Comunicados',
    icon: Megaphone,
    path: '/comunicacao-interna',
    gradient: 'from-info to-success',
    desc: 'Avisos e mural',
  },
];

interface PortalData {
  profile?: { cargo: string | null; departamento: string | null } | null;
  pontoHoje?: {
    entrada_1: string | null;
    saida_1: string | null;
    horas_trabalhadas: string | null;
    atraso_minutos: number | null;
  } | null;
  notificacoes?: { id: string; titulo: string }[] | null;
  feriasPendentes?: { data_inicio: string; data_fim: string; status: string | null }[] | null;
  comunicados?: { id: string; tipo: string | null; titulo: string; created_at: string | null }[] | null;
}

interface PortalOverviewTabProps {
  nome: string;
  data?: PortalData;
  completude: number;
  navigate: (path: string) => void;
}

export function PortalOverviewTab({ nome, data, completude, navigate }: PortalOverviewTabProps) {
  return (
    <div className="space-y-6">
      {/* Profile + Completude */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="border rounded-2xl overflow-hidden">
          <div className="h-[3px] bg-gradient-to-r from-primary to-primary-glow" />
          <CardContent className="flex flex-row flex-wrap items-center gap-4 p-4 sm:flex-nowrap sm:gap-6 sm:p-6">
            <div className="h-12 w-12 shrink-0 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center ring-4 ring-primary/20 sm:h-20 sm:w-20">
              <span className="text-heading font-bold text-primary sm:text-h1">
                {nome
                  .split(' ')
                  .map((n: string) => n[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            </div>
            <div className="min-w-0 flex-1 text-left">
              <h2 className="text-xl font-display font-bold">{nome}</h2>
              <p className="text-sm text-muted-foreground font-body">
                {data?.profile?.cargo || 'Colaborador'} • {data?.profile?.departamento || 'Geral'}
              </p>
              <div className="mt-3 max-w-xs">
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <span>Perfil completo</span>
                  <span>{completude}%</span>
                </div>
                <Progress value={completude} className="h-2" />
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full rounded-xl sm:w-auto"
              onClick={() => navigate('/perfil')}
            >
              <Edit className="h-4 w-4 mr-1" />
              Editar Perfil
            </Button>
          </CardContent>
        </Card>
      </motion.div>

      {/* Status Cards */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        {/* Ponto */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <Card className="border shadow-elevated rounded-2xl overflow-hidden h-full flex flex-col">
            <div className="h-[2px] bg-gradient-to-r from-primary to-primary-glow" />
            <CardContent className="flex flex-1 flex-col p-4">
              <div className="mb-3 flex items-center gap-3">
                {' '}
                <div className="p-2 rounded-xl bg-gradient-to-br from-primary to-primary-glow">
                  <Clock className="h-4 w-4 text-primary-foreground" />
                </div>
                <h3 className="font-display font-semibold text-body">Ponto Hoje</h3>
              </div>
              {data?.pontoHoje ? (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-caption font-body">
                    <span className="text-muted-foreground">Entrada</span>
                    <span className="font-semibold">{data.pontoHoje.entrada_1 || '—'}</span>
                  </div>
                  <div className="flex justify-between text-caption font-body">
                    <span className="text-muted-foreground">Saída</span>
                    <span className="font-semibold">{data.pontoHoje.saida_1 || '—'}</span>
                  </div>
                  {data.pontoHoje.horas_trabalhadas && (
                    <div className="flex justify-between text-caption font-body pt-1 border-t border-border">
                      <span className="text-muted-foreground">Trabalhado</span>
                      <Badge variant="secondary" className="text-[10px]">
                        {String(data.pontoHoje.horas_trabalhadas).slice(0, 5)}
                      </Badge>
                    </div>
                  )}
                  {(data.pontoHoje.atraso_minutos ?? 0) > 0 && (
                    <div className="flex justify-between text-caption font-body">
                      <span className="text-destructive">Atraso</span>
                      <Badge variant="destructive" className="text-[10px]">
                        {data.pontoHoje.atraso_minutos} min
                      </Badge>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-caption text-muted-foreground font-body">Nenhum registro hoje</p>
              )}
              <Button
                onClick={() => navigate('/ponto')}
                className="h-11 sm:h-10 mt-auto w-full rounded-lg text-control gap-1"
              >
                Registrar Ponto <ChevronRight className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        </motion.div>

        {/* Notificações */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card className="border shadow-elevated rounded-2xl overflow-hidden h-full flex flex-col">
            <div className="h-[2px] bg-gradient-to-r from-warning to-warning/70" />
            <CardContent className="flex flex-1 flex-col p-4">
              <div className="mb-3 flex items-center gap-3">
                {' '}
                <div className="p-2 rounded-xl bg-gradient-to-br from-warning to-warning/70">
                  <Bell className="h-4 w-4 text-primary-foreground" />
                </div>
                <h3 className="font-display font-semibold text-body">Notificações</h3>
                {(data?.notificacoes?.length || 0) > 0 && (
                  <Badge className="ml-auto bg-warning text-warning-foreground text-[10px]">
                    {data?.notificacoes?.length}
                  </Badge>
                )}
              </div>
              {data?.notificacoes && data.notificacoes.length > 0 ? (
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {data.notificacoes!.slice(0, 4).map((n) => (
                    <div key={n.id} className="flex items-start gap-2 text-caption">
                      <AlertCircle className="h-3 w-3 text-warning shrink-0 mt-0.5" />
                      <span className="font-body truncate">{n.titulo}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-caption text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-success" />
                  <span className="font-body">Tudo em dia!</span>
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/notificacoes')}
                className="mt-auto w-full rounded-lg font-body text-xs gap-1"
              >
                Ver todas <ChevronRight className="h-3 w-3" />
              </Button>
            </CardContent>
          </Card>
        </motion.div>

        {/* Férias */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <Card className="border shadow-elevated rounded-2xl overflow-hidden h-full flex flex-col">
            <div className="h-[2px] bg-gradient-to-r from-success to-success/70" />
            <CardContent className="flex flex-1 flex-col p-4">
              <div className="mb-3 flex items-center gap-3">
                {' '}
                <div className="p-2 rounded-xl bg-gradient-to-br from-success to-success/70">
                  <Calendar className="h-4 w-4 text-primary-foreground" />
                </div>
                <h3 className="font-display font-semibold text-body">Férias</h3>
              </div>
              {data?.feriasPendentes && data.feriasPendentes.length > 0 ? (
                <div className="space-y-2">
                  {data.feriasPendentes!.slice(0, 2).map((f, i) => (
                    <div key={i} className="flex items-center justify-between text-caption font-body">
                      <span className="text-muted-foreground">
                        {format(parseISO(f.data_inicio), 'dd/MM')} - {format(parseISO(f.data_fim), 'dd/MM')}
                      </span>
                      <Badge variant={f.status === 'aprovada' ? 'default' : 'outline'} className="text-[10px]">
                        {f.status === 'aprovada' ? 'Aprovada' : 'Pendente'}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-caption text-muted-foreground font-body">Nenhuma solicitação</p>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/ferias')}
                className="mt-auto w-full rounded-lg font-body text-xs gap-1"
              >
                Solicitar Férias <ChevronRight className="h-3 w-3" />
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Comunicados */}
      {data?.comunicados && data.comunicados.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card className="border rounded-2xl overflow-hidden">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-primary" />
                <CardTitle className="text-heading font-display">Comunicados Recentes</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.comunicados!.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-accent/30 transition-colors cursor-pointer"
                  onClick={() => navigate('/comunicacao-interna')}
                >
                  <Badge variant="outline" className="text-[10px] whitespace-nowrap">
                    {rotuloComunicado(c.tipo)}
                  </Badge>
                  <span className="text-sm font-body flex-1 truncate">{c.titulo}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {c.created_at ? new Date(c.created_at).toLocaleDateString('pt-BR') : '—'}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="text-h3 font-display font-bold mb-4">Acesso Rápido</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {quickActions.map(({ label, icon: Icon, path, gradient, desc }, i) => (
            <motion.div
              key={path}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 + i * 0.04 }}
            >
              <Card
                className="group border hover: shadow-elevated hover:shadow-glow transition-all duration-300 cursor-pointer rounded-2xl overflow-hidden"
                onClick={() => navigate(path)}
              >
                <div
                  className={cn(
                    'h-[2px] bg-gradient-to-r opacity-60 group-hover:opacity-100 transition-opacity',
                    gradient
                  )}
                />
                <CardContent className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center">
                  <div
                    className={cn(
                      'p-2.5 rounded-xl bg-gradient-to-br shadow-lg group-hover:scale-110 transition-transform',
                      gradient
                    )}
                  >
                    <Icon className="h-4 w-4 text-primary-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-semibold text-sm">{label}</p>
                    <p className="text-xs text-muted-foreground font-body truncate hidden sm:block">{desc}</p>
                  </div>
                  <ChevronRight className="hidden h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 sm:block" />
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
