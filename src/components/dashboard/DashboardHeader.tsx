import { Button, buttonVariants } from '@/components/ui/button';
import { FlowHoverButton } from '@/components/ui/flow-hover-button';
import { RefreshCw, Calendar } from 'lucide-react';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface DashboardHeaderProps {
  greeting: string;
  isLoading: boolean;
  onRefresh: () => void;
}

export function DashboardHeader({ greeting, isLoading, onRefresh }: DashboardHeaderProps) {
  return (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1">{greeting}!</h1>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-body text-muted-foreground font-body">
              Gestão centralizada e analítica do seu capital humano
            </span>
            <span aria-label="Competência exibida" className="text-caption text-muted-foreground">
              Competência {format(new Date(), 'MM/yyyy')}
            </span>
          <h1 className="text-h1 flex items-center gap-2">
          <h1 className="text-display-xl sm:text-display font-display font-bold tracking-tight flex items-center gap-2">
            {greeting}! <span className="inline-block animate-fade-in">👋</span>
          </h1>
          <p className="text-body text-muted-foreground font-body mt-1">
            Gestão centralizada e analítica do seu capital humano
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* "Sincronizar" com a onda de hover do Design System: mesmo
              componente do "Exportar" da Analytics (`ui/flow-hover-button`) e
              a mesma cor de onda (`before:bg-primary`), o que faz os dois
              botões animarem juntos — a regressão que garante isso é
              `recrutamento/__tests__/analyticsExportarAnimacao.test.tsx`. */}
          <FlowHoverButton
            onClick={onRefresh}
            disabled={isLoading}
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' }),
              'gap-2 rounded-xl border-border hover:border-primary/30 hover:bg-primary/5 transition-all font-body h-10 shadow-xs before:bg-primary hover:text-primary-foreground'
              'gap-2 rounded-xl border-border hover:border-primary/30 hover:bg-primary/5 transition-all font-body h-9 shadow-xs before:bg-primary hover:text-primary-foreground'
            )}
            icon={<RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin')} />}
          >
            <span className="hidden sm:inline">Sincronizar</span>
          </FlowHoverButton>

          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-xl px-5"
            onClick={() => window.location.assign('/configuracoes')}
          >
            Configurações
          </Button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-center">
        <div
          aria-label="Competência exibida"
          className="inline-flex items-center rounded-xl gap-2 px-4 whitespace-nowrap border bg-card/50 shadow-xs border-primary/20 text-primary font-bold text-sm"
        >
          <Calendar className="h-4 w-4" />
          {format(new Date(), 'MM/yyyy')}
        </div>
      </div>
    </motion.div>
  );
}
