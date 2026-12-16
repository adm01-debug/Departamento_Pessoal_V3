import { Card, CardContent } from '@/components/ui/card';
import { WorkforceHealthScore } from './WorkforceHealthScore';
import { ResumoOperacionalCard } from './ResumoOperacionalCard';
import { ProximasAtividadesCard } from './ProximasAtividadesCard';
import { AlertasRHWidget } from './analytics/widgets';
import type { BriefingData } from './useMorningBriefing';
import type { Pendencia } from '@/pages/DashboardPage';

type SaudeProps = Pick<
  React.ComponentProps<typeof WorkforceHealthScore>,
  'turnover' | 'absenteismo' | 'cadastrosCompletos' | 'totalColaboradores' | 'feriasPendentes' | 'passivoTotal'
>;

export function SaudeResumoCard({
  briefing,
  pendencias,
  isLoading,
  ...saude
}: SaudeProps & { briefing?: BriefingData; pendencias?: Pendencia[]; isLoading?: boolean }) {
  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardContent className="flex flex-1 flex-col gap-3 p-4">
        <WorkforceHealthScore bare {...saude} />
        <ResumoOperacionalCard bare briefing={briefing} pendencias={pendencias} isLoading={isLoading} />
      </CardContent>
    </Card>
  );
}

export function AlertasProximasCard({ briefing }: { briefing?: BriefingData }) {
  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardContent className="flex-1 space-y-2 p-4">
        <AlertasRHWidget />
        <ProximasAtividadesCard bare maxItems={3} briefing={briefing} />
      </CardContent>
    </Card>
  );
}
