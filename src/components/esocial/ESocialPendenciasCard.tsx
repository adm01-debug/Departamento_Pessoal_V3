import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Sparkles, ArrowRight, AlertTriangle, Lightbulb, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Skeleton } from '@/components/ui/skeleton';
import { useESocialPendencias } from '@/hooks/useESocialPendencias';

interface ESocialStatsLike {
  erros?: number;
  pendentes?: number;
}

interface ESocialPendenciasCardProps {
  /** Estatisticas ja carregadas pela pagina — reaproveitadas para nao repetir query. */
  stats?: ESocialStatsLike;
  /** Troca a aba ativa da pagina de eSocial. */
  onNavigate?: (tab: string) => void;
}

interface Insight {
  title: string;
  desc: string;
  type: 'warning' | 'info';
  impact: 'Alto' | 'Médio';
  tab: string;
  cta: string;
}

export function ESocialPendenciasCard({ stats, onNavigate }: ESocialPendenciasCardProps) {
  const { afastamentos, asos, isLoading, isError, janelaAfastamento, janelaAso } = useESocialPendencias();

  const insights: Insight[] = [];

  const erros = stats?.erros ?? 0;
  if (erros > 0) {
    insights.push({
      title: 'Eventos com erro de transmissão',
      desc: `${erros} evento(s) foram rejeitados pelo Gov.br e precisam de correção antes do prazo legal.`,
      type: 'warning',
      impact: 'Alto',
      tab: 'logs',
      cta: 'REVISAR ERROS',
    });
  }

  if (afastamentos.length > 0) {
    insights.push({
      title: 'Retorno de afastamento próximo',
      desc: `${afastamentos.length} afastamento(s) terminam em até ${janelaAfastamento} dias. Gere o S-2230 de retorno para não perder o prazo.`,
      type: 'warning',
      impact: 'Alto',
      tab: 'eventos',
      cta: 'GERAR S-2230',
    });
  }

  const pendentes = stats?.pendentes ?? 0;
  if (pendentes > 0) {
    insights.push({
      title: 'Eventos aguardando envio',
      desc: `${pendentes} evento(s) estão pendentes de transmissão.`,
      type: 'info',
      impact: 'Médio',
      tab: 'eventos',
      cta: 'ENVIAR AGORA',
    });
  }

  if (asos.length > 0) {
    insights.push({
      title: 'ASO a vencer',
      desc: `${asos.length} ASO(s) vencem em até ${janelaAso} dias. Programe o S-2220 de monitoramento.`,
      type: 'info',
      impact: 'Médio',
      tab: 'eventos',
      cta: 'PROGRAMAR S-2220',
    });
  }

  return (
    <Card className="border shadow-elevated rounded-2xl bg-gradient-to-br from-background to-muted/20">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-display flex items-center gap-2 text-primary">
          <Sparkles className="h-4 w-4 fill-primary/20" />
          Pendências eSocial
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <>
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </>
        ) : isError ? (
          <div className="flex items-center gap-2 text-xs text-destructive">
            <AlertTriangle className="h-4 w-4" />
            Não foi possível carregar as pendências.
          </div>
        ) : insights.length === 0 ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-success" />
            Nenhuma pendência no momento.
          </div>
        ) : (
          insights.map((insight, i) => (
            <motion.div
              key={insight.title}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1 }}
              className="p-3 rounded-xl bg-background border border-border hover:border-primary/30 transition-all group"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`p-1.5 rounded-lg ${
                  className={`shrink-0 p-1.5 rounded-lg ${
                    insight.type === 'warning' ? 'bg-warning/10 text-warning' : 'bg-info/10 text-info'
                  }`}
                >
                  {insight.type === 'warning' ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    <Lightbulb className="h-3.5 w-3.5" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center gap-2 mb-1">
                    <h4 className="line-clamp-2 text-control font-medium" title={insight.title}>
                      {insight.title}
                    </h4>
                    <span className="text-[9px] uppercase font-medium px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0">
                  <p className="text-[10px] text-muted-foreground leading-relaxed">{insight.desc}</p>
                    <h4 className="text-xs font-medium truncate">{insight.title}</h4>
                    <span className="text-overline font-medium px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0">
                      Impacto {insight.impact}
                    </span>
                  </div>
                  <p className="text-caption text-muted-foreground leading-relaxed">{insight.desc}</p>
                      Impacto {insight.impact}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">{insight.desc}</p>
                  <button
                    type="button"
                    onClick={() => onNavigate?.(insight.tab)}
                    className="flex items-center gap-1 text-caption font-medium text-primary mt-2 group-hover:gap-2 transition-all"
                  >
                    {insight.cta} <ArrowRight className="h-2.5 w-2.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
