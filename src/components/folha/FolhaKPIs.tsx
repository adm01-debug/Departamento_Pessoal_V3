import { Card, CardContent } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Info, Users, TrendingDown, TrendingUp, DollarSign, Shield, Receipt } from 'lucide-react';
import { Info, Users, TrendingUp, TrendingDown, DollarSign, Shield, Receipt } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { AnimatedNumber } from '@/components/dashboard/AnimatedNumber';
import { KPICardSkeleton } from '@/components/ui/module-skeleton';
import { formatNumber } from '@/utils/format';

// grade unica para conteudo e esqueleto: 1 / 2 / 12 colunas (E012)
const GRADE = 'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12';

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(value);
}

function FolhaKPI({
  title,
  value,
  icon: Icon,
  gradient,
  index,
  tooltip,
  format = formatCurrency,
  className,
  colSpan,
}: {
  title: string;
  value: number;
  icon: React.ElementType;
  gradient: string;
  index: number;
  tooltip?: string;
  format?: (n: number) => string;
  className?: string;
  colSpan?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className={cn('h-full', className)}
      <Card className="border border-border/30 rounded-2xl overflow-hidden relative group hover:shadow-elevated transition-all h-full">
      className={colSpan}
    >
      <Card className="h-full border border-border/30 rounded-2xl overflow-hidden relative group hover:shadow-elevated transition-all">
    >
        <div className={cn('absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r', gradient)} />
        <CardContent className="flex items-center gap-2 p-4 md:block">
          <div className="flex items-center gap-2 md:mb-2">
            <div className={cn('p-1.5 rounded-lg bg-gradient-to-br', gradient)}>
              <Icon className="h-3.5 w-3.5 text-primary-foreground" />
            </div>
            {tooltip && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger>
                    <Info className="h-3 w-3 text-muted-foreground/50" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-[200px] text-xs">{tooltip}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
          <p className="order-3 font-display font-bold text-h3 tabular-nums whitespace-nowrap">
          <p className="order-3 text-h3 font-display font-bold tabular-nums whitespace-nowrap">
            <AnimatedNumber value={value} format={format} />
          </p>
          <p className="order-2 min-w-0 flex-1 text-caption text-muted-foreground font-body md:mt-1">{title}</p>
          <p className="text-caption text-muted-foreground font-body mt-1">{title}</p>
        </CardContent>
      </Card>
    </motion.div>
  );
}

const GRID = 'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12';

// Os 4 primeiros cartoes ocupam 1/4 da linha; os 3 ultimos, 1/3. Custo
// Empresa fecha a grade em duas colunas para nao sobrar buraco no md.
const SPAN = [
  'xl:col-span-3',
  'xl:col-span-3',
  'xl:col-span-3',
  'xl:col-span-3',
  'xl:col-span-4',
  'xl:col-span-4',
  'xl:col-span-4 md:col-span-2',
];

interface FolhaResumo {
  colaboradores: number;
  totalProventos: number;
  totalDescontos: number;
  liquido: number;
  inss: number;
  fgts: number;
  irrf: number;
  custoTotalEmpresa?: number;
}

interface FolhaKPIsProps {
  resumo: FolhaResumo | undefined;
  isLoading: boolean;
}

export function FolhaKPIs({ resumo, isLoading }: FolhaKPIsProps) {
  if (isLoading) {
    return (
      <div className={GRID}>
        {SPAN.map((span, i) => (
          <div key={i} className={span}>
            <KPICardSkeleton />
          </div>
        ))}
      <div className={GRADE}>
        {Array(7)
          .fill(0)
          .map((_, i) => (
            <div key={i} className={i < 4 ? 'xl:col-span-3' : 'xl:col-span-4 md:col-span-2'}>
              <KPICardSkeleton />
            </div>
          ))}
      </div>
    );
  }

  return (
    <div className={GRID}>
    <div className={GRADE}>
      <FolhaKPI
        title="Colaboradores"
        value={resumo?.colaboradores || 0}
        icon={Users}
        gradient="from-primary to-primary-glow"
        index={0}
        className={SPAN[0]}
        format={(n) => formatNumber(n, { decimals: 0 })}
        colSpan="xl:col-span-3"
        format={(n) => formatNumber(n, { decimals: 0 })}
        tooltip="Total de colaboradores com folha processada nesta competência"
      />
      <FolhaKPI
        title="Total Bruto"
        value={resumo?.totalProventos || 0}
        icon={TrendingUp}
        gradient="from-success to-success/70"
        index={1}
        className={SPAN[1]}
        tooltip="Soma de todos os proventos: salário base, horas extras, gratificações"
      />
      <FolhaKPI
        title="Total Descontos"
        value={resumo?.totalDescontos || 0}
        icon={TrendingDown}
        gradient="from-destructive to-destructive/70"
        index={2}
        className={SPAN[2]}
        colSpan="xl:col-span-3"
        tooltip="INSS, IRRF e outros descontos dos colaboradores"
      />
      <FolhaKPI
        title="Líquido Total"
        value={resumo?.liquido || 0}
        icon={DollarSign}
        gradient="from-primary-glow to-primary"
        index={3}
        className={SPAN[3]}
        colSpan="xl:col-span-3"
        tooltip="Valor total líquido a ser pago aos colaboradores"
      />
      <FolhaKPI
        title="Encargos (INSS+FGTS)"
        value={(resumo?.inss || 0) + (resumo?.fgts || 0)}
        icon={Shield}
        gradient="from-info to-info/70"
        index={4}
        className={SPAN[4]}
        colSpan="xl:col-span-4"
        tooltip="Encargos patronais e sociais estimados (INSS + FGTS)"
      />
      <FolhaKPI
        title="IRRF Retido"
        value={resumo?.irrf || 0}
        icon={Receipt}
        gradient="from-warning to-warning/70"
        index={5}
        className={SPAN[5]}
        colSpan="xl:col-span-4"
        tooltip="Imposto de Renda Retido na Fonte (IRRF)"
      />
      <FolhaKPI
        title="Custo Empresa"
        value={resumo?.custoTotalEmpresa ?? 0}
        icon={DollarSign}
        gradient="from-purple-500 to-indigo-600"
        index={6}
        className={SPAN[6]}
        colSpan="xl:col-span-4 md:col-span-2"
        tooltip="Custo real estimado (Bruto + Encargos + Provisões 1/12)"
      />
    </div>
  );
}
