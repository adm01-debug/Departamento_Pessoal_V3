import { Card, CardContent } from '@/components/ui/card';
import { CheckCircle, Clock, AlertTriangle, HardHat, TrendingUp, ShieldAlert } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresa } from '@/contexts';

interface SSTKPIsProps {
  validos: number;
  vencendo: number;
  vencidos: number;
  totalEpis: number;
  totalEntregas: number;
}

export function SSTKPIs({ validos, vencendo, vencidos, totalEpis, totalEntregas }: SSTKPIsProps) {
  const { empresaAtual } = useEmpresa();

  const { data: incidentesMes = 0 } = useQuery({
    queryKey: ['sst_kpi_incidentes', empresaAtual?.id],
    enabled: !!empresaAtual?.id,
    queryFn: async () => {
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const { count, error } = await supabase
        .from('sst_incidentes')
        .select('*', { count: 'exact', head: true })
        .eq('empresa_id', empresaAtual!.id)
        .gte('data_hora', startOfMonth.toISOString());

      if (error) throw error;
      return count || 0;
    },
  });

  const totalAsos = validos + vencendo + vencidos;
  const healthRate = totalAsos > 0 ? (validos / totalAsos) * 100 : null;
  const naMeta = healthRate !== null && Math.round(healthRate) >= 95;
  const tom = healthRate === null ? 'muted' : naMeta ? 'success' : vencidos > 0 ? 'destructive' : 'warning';
  const tomSelo = {
    texto:
      tom === 'success'
        ? 'text-success'
        : tom === 'destructive'
          ? 'text-destructive'
          : tom === 'warning'
            ? 'text-warning'
            : 'text-muted-foreground',
    barra:
      tom === 'success'
        ? 'bg-success'
        : tom === 'destructive'
          ? 'bg-destructive'
          : tom === 'warning'
            ? 'bg-warning'
            : 'bg-muted-foreground',
  };

  const items = [
    {
      label: 'ASOs Válidos',
      value: validos,
      icon: CheckCircle,
      gradient: 'from-green-500 to-emerald-600',
      shadow: 'shadow-green-100',
    },
    {
      label: 'Vencendo 30d',
      value: vencendo,
      icon: Clock,
      gradient: 'from-amber-400 to-orange-500',
      shadow: 'shadow-amber-100',
    },
    {
      label: 'Vencidos',
      value: vencidos,
      icon: AlertTriangle,
      gradient: 'from-red-500 to-rose-600',
      shadow: 'shadow-red-100',
    },
    {
      label: 'EPIs Ativos',
      value: totalEpis,
      icon: HardHat,
      gradient: 'from-sky-500 to-blue-600',
      shadow: 'shadow-blue-100',
    },
    {
      label: 'Incidentes (Mês)',
      value: incidentesMes,
      icon: ShieldAlert,
      gradient: 'from-indigo-500 to-violet-600',
      shadow: 'shadow-indigo-100',
    },
  ];

  return (
    <div className="space-y-4 mb-6">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {items.map(({ label, value, icon: Icon, gradient, shadow }, i) => (
          <motion.div
            key={label}
            className={cn(i === 4 && 'col-span-2 md:col-span-1')}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05, type: 'spring', stiffness: 100 }}
            whileHover={{ y: -5 }}
          >
            <Card
              className={cn('border-none overflow-hidden group cursor-default transition-all duration-300', shadow)}
            >
              <div className={cn('h-[3px] bg-gradient-to-r', gradient)} />



              <CardContent className="p-5 flex flex-col items-center text-center">



                <div
                  className={cn(
                    'p-2 shrink-0 rounded-xl bg-gradient-to-br group-hover:scale-110 transition-transform duration-300',
                    gradient
                  )}
                >
                  <Icon className="h-5 w-5 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-2xl font-bold font-display tracking-tight">{value}</p>
                  <p className="mt-1 text-caption text-muted-foreground">{label}</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>





        <Card className="border-border bg-card/60 backdrop-blur-md shadow-xs rounded-3xl overflow-hidden">




          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">

              <div className="flex items-center gap-4 flex-1">
                <div className="p-2 shrink-0 rounded-lg bg-muted">
                  <TrendingUp
                    className={cn('h-5 w-5', healthRate === null ? 'text-muted-foreground' : tomSelo.texto)}
                  />
                </div>
                <div>
                  <h4 className="text-base font-bold text-foreground">Índice de Conformidade SST</h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Métrica geral de saúde ocupacional e segurança da empresa.
                  </p>
                </div>
              </div>

              <div className="flex-1 w-full max-w-md">
                <div className="flex flex-wrap justify-between items-end gap-2 mb-2.5">
                  {healthRate === null ? (
                    <span className="text-sm font-bold text-muted-foreground">— Sem ASO cadastrado</span>
                  ) : (
                    <span className={cn('text-sm font-bold', tomSelo.texto)}>
                      {Math.round(healthRate)}% dos ASOs válidos
                    </span>
                  )}
                  <span className="text-caption text-muted-foreground font-medium">Meta: 95%</span>
                </div>
                <Progress
                  value={healthRate ?? 0}
                  className="h-3 bg-muted rounded-full"
                  indicatorClassName={(healthRate === null ? 'bg-muted-foreground' : tomSelo.barra) + ' rounded-full'}
                />
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex gap-4">
                    <span className="text-caption flex items-center gap-1.5 font-medium text-muted-foreground">
                      <div className="w-1.5 h-1.5 rounded-full bg-success" /> {validos} ASOs Válidos
                    </span>
                    <span className="text-caption flex items-center gap-1.5 font-medium text-muted-foreground">
                      <div className="w-1.5 h-1.5 rounded-full bg-destructive" /> {vencidos} Vencidos
                    </span>
                  </div>
                  {healthRate !== null && (
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-badge h-6 gap-1',
                        naMeta
                          ? 'bg-success/10 border-success/30 text-success'
                          : vencidos > 0
                            ? 'bg-destructive/10 border-destructive/30 text-destructive'
                            : 'bg-warning/10 border-warning/30 text-warning'
                      )}
                    >
                      {naMeta ? <CheckCircle className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                      {naMeta ? 'Na meta' : 'Abaixo da meta'}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
