import { Card, CardContent } from '@/components/ui/card';
import { WorkforceHealthScore } from './WorkforceHealthScore';
import { ResumoOperacionalCard } from './ResumoOperacionalCard';
import { ProximasAtividadesCard } from './ProximasAtividadesCard';
import { AlertasRHWidget } from './analytics/widgets';
import type { BriefingData } from './useMorningBriefing';
import type { Pendencia } from '@/pages/DashboardPage';

const SHELL = 'flex h-full min-h-[210px] flex-col overflow-hidden border border-border/60 rounded-xl';

type SaudeProps = { turnover: number; absenteismo: number; cadastrosCompletos: number; totalColaboradores: number; feriasPendentes: number; passivoTotal?: number };

/** Linha 3 do preview de referência: Saúde RH + Resumo Operacional na 1ª coluna. */
export function SaudeResumoCard({ briefing, pendencias, isLoading, ...saude }: SaudeProps & { briefing?: BriefingData; pendencias?: Pendencia[]; isLoading?: boolean }) {
  return (
    <Card className={SHELL}>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-4 p-4">
        <WorkforceHealthScore bare {...saude} />
        <div className="border-t border-border/40 pt-4">
          <ResumoOperacionalCard bare briefing={briefing} pendencias={pendencias} isLoading={isLoading} />
        </div>
      </CardContent>
    </Card>
  );
}

/** Linha 3, 2ª coluna: Alertas de RH + Próximas Atividades. */
export function AlertasProximasCard({ briefing }: { briefing?: BriefingData }) {
  return (
    <Card className={SHELL}>
      <CardContent className="min-h-0 flex-1 max-h-[600px] overflow-y-auto custom-scrollbar p-4 space-y-3">
        <div>
          <p className="text-overline text-muted-foreground normal-case tracking-normal mb-2">Alertas de RH</p>
          <AlertasRHWidget />
        </div>
        <div className="border-t border-border/40 pt-3">
          <ProximasAtividadesCard bare maxItems={3} briefing={briefing} />
        </div>
      </CardContent>
    </Card>
  );
}
