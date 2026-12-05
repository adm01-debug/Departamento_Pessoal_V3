import { Info, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * ============================================================================
 * CARD "COMPLIANCE ESOCIAL" — o anel com o percentual de aceitação.
 *
 * Geometria travada por `DashboardExecutivoComplianceEsocial.test.tsx`:
 *   • a caixa que ancora o "98%" tem o MESMO lado do SVG, em px ABSOLUTO
 *     (96 px em `style`), porque `h-24`/`w-24` são 6rem e a base do `<html>` é
 *     125% (20 px) = 120 px — com a caixa maior que o desenho, o centro do
 *     texto cai fora do centro do círculo;
 *   • o "98%" ancora em `left-1/2 top-1/2` + `-translate-x/y-1/2` e `leading-none`;
 *   • o rótulo "Aceitação" + ícone (i) fica FORA da caixa, irmão imediatamente
 *     abaixo dela (`mt-1`), centralizado no mesmo eixo;
 *   • a listagem lateral é uma `<ul>` com quatro `<li>` na ordem
 *     Processados → Rejeitados → Pendentes → Total.
 *
 * Os números vêm de `dados` (o card só desenha o que recebe); sem dado o anel
 * fica em 0% em vez de inventar aceitação.
 * ============================================================================
 */
export interface ResumoComplianceESocial {
  processados: number;
  rejeitados: number;
  pendentes: number;
}

export interface ComplianceESocialCardProps {
  dados?: ResumoComplianceESocial;
  className?: string;
}

const LADO_ANEL_PX = 96;
const RAIO = 40;
const CIRCUNFERENCIA = 2 * Math.PI * RAIO;

export function ComplianceESocialCard({ dados, className }: ComplianceESocialCardProps) {
  const processados = dados?.processados ?? 0;
  const rejeitados = dados?.rejeitados ?? 0;
  const pendentes = dados?.pendentes ?? 0;
  const total = processados + rejeitados + pendentes;
  // Trunca em vez de arredondar: 148/150 = 98,67% deve exibir 98% (o card nunca promete
  // mais do que foi processado).
  const aceitacao = total > 0 ? Math.floor((processados / total) * 100) : 0;
  const traco = (aceitacao / 100) * CIRCUNFERENCIA;

  const linhas = [
    { rotulo: 'Processados', valor: processados, classe: 'bg-success' },
    { rotulo: 'Rejeitados', valor: rejeitados, classe: 'bg-destructive' },
    { rotulo: 'Pendentes', valor: pendentes, classe: 'bg-warning' },
    { rotulo: 'Total', valor: total, classe: 'bg-muted-foreground/40' },
  ];

  return (
    <Card className={cn('border border-border/30 rounded-2xl overflow-hidden shadow-xs', className)}>
      <CardHeader className="bg-muted/30 pb-4">
        <CardTitle className="text-sm font-display flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-success" /> Compliance eSocial
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div
            className="flex flex-col items-center justify-center relative shrink-0"
            style={{ width: `${LADO_ANEL_PX}px` }}
          >
            <div className="relative" style={{ width: `${LADO_ANEL_PX}px`, height: `${LADO_ANEL_PX}px` }}>
              <svg
                width={LADO_ANEL_PX}
                height={LADO_ANEL_PX}
                viewBox="0 0 96 96"
                className="block"
                role="img"
                aria-label={`Aceitação eSocial: ${aceitacao}%`}
              >
                <circle
                  cx="48"
                  cy="48"
                  r={RAIO}
                  fill="none"
                  stroke="hsl(var(--muted))"
                  strokeWidth="8"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={RAIO}
                  fill="none"
                  stroke="hsl(var(--success))"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${traco} ${CIRCUNFERENCIA}`}
                  transform="rotate(-90 48 48)"
                />
              </svg>
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-lg font-bold font-display whitespace-nowrap leading-none">
                {aceitacao}%
              </span>
            </div>
            <span className="mt-1 flex w-full items-center justify-center gap-1 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Aceitação
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="O que é a aceitação do eSocial"
                className="h-4 w-4 p-0 text-muted-foreground/70 hover:text-foreground"
              >
                <Info className="h-3 w-3" />
              </Button>
            </span>
          </div>

          <ul className="flex-1 space-y-2">
            {linhas.map((linha) => (
              <li key={linha.rotulo} className="flex items-center gap-2 text-[11px]">
                <span className={cn('h-2 w-2 shrink-0 rounded-full', linha.classe)} aria-hidden />
                <span className="flex-1 text-muted-foreground">{linha.rotulo}</span>
                <span className="font-bold tabular-nums">{linha.valor}</span>
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
