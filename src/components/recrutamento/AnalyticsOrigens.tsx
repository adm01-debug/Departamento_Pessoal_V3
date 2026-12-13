import { Briefcase, Globe, Layers, Search, Tag, UserCheck, type LucideIcon } from 'lucide-react';
import type { OrigemRanking } from './analyticsComum';
import { AnalyticsPainel } from './AnalyticsPainel';
import { PreenchimentoBarraAnalytics } from './barraProgressoAnalytics';
import { GRADIENTES_ORIGEM, TRILHA_BARRA_INLINE } from './analyticsVisual';
import { LogotipoGupy, LogotipoIndeed, LogotipoLinkedin, type LogotipoOrigem } from './OrigemLogotipo';
import { useEntradaCardConcluida } from '@/hooks/useEntradaCardConcluida';
import { useMovimentoReduzido } from '@/lib/motionMode';

/**
 * PRINCIPAIS ORIGENS — ranking de captação derivado de `candidatos.origem`.
 *
 * Cada linha tem marcador colorido (tokens do sistema), nome, volume,
 * participação e barra. Não há origem fixa: o que a base tiver aparece aqui,
 * inclusive "Não informada". O tom de cada linha só ordena a leitura visual —
 * não carrega semântica de desempenho.
 */
const PALETA_ORIGENS = ['info', 'chart-4', 'warning', 'chart-5', 'success', 'aqua', 'primary'] as const;

/**
 * Gradiente da barra por PLATAFORMA (não por posição no ranking): quando o
 * ranking reordena, a cor do LinkedIn continua azul. Origem sem marca conhecida
 * (inclusive "Não informada") herda o gradiente do token da linha, para a barra
 * nunca ficar sem cor.
 */
const GRADIENTE_DA_ORIGEM: { chave: string; gradiente: string }[] = [
  { chave: 'linkedin', gradiente: GRADIENTES_ORIGEM.azul },
  { chave: 'indeed', gradiente: GRADIENTES_ORIGEM.roxo },
  { chave: 'gupy', gradiente: GRADIENTES_ORIGEM.ambar },
  { chave: 'indicacao', gradiente: GRADIENTES_ORIGEM.rosa },
  { chave: 'site', gradiente: GRADIENTES_ORIGEM.verde },
];

const GRADIENTE_POR_TOKEN: Record<string, string> = {
  info: GRADIENTES_ORIGEM.azul,
  'chart-4': GRADIENTES_ORIGEM.roxo,
  warning: GRADIENTES_ORIGEM.ambar,
  'chart-5': GRADIENTES_ORIGEM.rosa,
  success: GRADIENTES_ORIGEM.verde,
};

function gradienteDaOrigem(origem: string, token: string): string {
  const chave = normalizar(origem);
  return (
    GRADIENTE_DA_ORIGEM.find((item) => chave.includes(item.chave))?.gradiente ??
    GRADIENTE_POR_TOKEN[token] ??
    GRADIENTES_ORIGEM.azul
  );
}

const ICONES_ORIGEM: { chave: string; icone: LucideIcon }[] = [
  { chave: 'linkedin', icone: Briefcase },
  { chave: 'indeed', icone: Search },
  { chave: 'site', icone: Globe },
  { chave: 'indicacao', icone: UserCheck },
  { chave: 'gupy', icone: Layers },
];

function normalizar(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function iconeDaOrigem(origem: string): LucideIcon {
  const chave = normalizar(origem);
  return ICONES_ORIGEM.find((item) => chave.includes(item.chave))?.icone ?? Tag;
}

/**
 * MARCAS DAS ORIGENS ? mapa chave normalizada ? componente de `OrigemLogotipo`.
 * O mapa mora aqui (e n?o l? dentro) porque aquele arquivo s? exporta
 * componentes, pela regra `react-refresh/only-export-components`. Origem sem
 * marca conhecida continua no ?cone gen?rico de `iconeDaOrigem`.
 */
const LOGOTIPOS_ORIGEM: { chave: string; logotipo: LogotipoOrigem }[] = [
  { chave: 'linkedin', logotipo: LogotipoLinkedin },
  { chave: 'indeed', logotipo: LogotipoIndeed },
  { chave: 'gupy', logotipo: LogotipoGupy },
];

function logotipoDaOrigem(origem: string): LogotipoOrigem | null {
  const chave = normalizar(origem);
  return LOGOTIPOS_ORIGEM.find((item) => chave.includes(item.chave))?.logotipo ?? null;
}

export function AnalyticsOrigens({ origens, index }: { origens: OrigemRanking[]; index: number }) {
  // A barra só começa a crescer quando a entrada do card terminou (régua global).
  const { entradaConcluida } = useEntradaCardConcluida(index);
  const reduzirMovimento = useMovimentoReduzido();
  // Somar percentuais JÁ arredondados fechava 100,1%: o top-3 sai dos totais.
  const totalBase = origens.reduce((soma, origem) => soma + origem.total, 0);
  const quantidadeTop = Math.min(3, origens.length);
  const totalTop = origens.slice(0, quantidadeTop).reduce((soma, origem) => soma + origem.total, 0);
  const top = totalBase > 0 ? Math.round((totalTop / totalBase) * 1000) / 10 : 0;

  return (
    <AnalyticsPainel
      icon={Globe}
      title="Principais origens"
      subtitle={`De onde vêm os candidatos · ${origens.length} ${origens.length === 1 ? 'origem' : 'origens'}`}
      tom="chart4"
      index={index}
    >
      {origens.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/40 bg-background/30 px-4 py-8 text-center">
          <Globe className="h-5 w-5 text-muted-foreground/40" aria-hidden />
          <p className="text-[12px] font-medium text-foreground/80">Nenhuma origem registrada</p>
          <p className="max-w-[210px] text-[10.5px] leading-snug text-muted-foreground">
            A origem é preenchida no cadastro do candidato.
          </p>
        </div>
      ) : (
        <ol className="space-y-2.5" aria-label="Ranking de origens de candidatos">
          {origens.map((origem, indice) => {
            const token = PALETA_ORIGENS[indice % PALETA_ORIGENS.length];
            const Logotipo = logotipoDaOrigem(origem.origem);
            const Icone = iconeDaOrigem(origem.origem);
            return (
              <li key={origem.origem} className="min-w-0">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border"
                    style={{
                      background: `hsl(var(--${token}) / 0.12)`,
                      color: `hsl(var(--${token}))`,
                      borderColor: `hsl(var(--${token}) / 0.28)`,
                    }}
                  >
                    {Logotipo ? <Logotipo className="h-3.5 w-3.5" /> : <Icone className="h-3 w-3" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[11.5px] text-foreground/85" title={origem.origem}>
                    {origem.origem}
                  </span>
                  <span className="shrink-0 text-[11px] font-semibold tabular-nums text-foreground">
                    {origem.total}
                  </span>
                  <span className="w-10 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground">
                    {origem.percentual.toFixed(1).replace('.', ',')}%
                  </span>
                </div>
                <span aria-hidden className={`ml-8 mt-1 flex-[1.15] ${TRILHA_BARRA_INLINE}`} data-trilho-origem>
                  {/* Cresce com a cascata da referência ("Amplitude de Liderança"). */}
                  <PreenchimentoBarraAnalytics
                    percentual={Math.min(100, Math.max(2, origem.percentual))}
                    indice={indice}
                    gradiente={gradienteDaOrigem(origem.origem, token)}
                    animar={entradaConcluida}
                    reduzirMovimento={reduzirMovimento}
                    className="rounded-full"
                  />
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {origens.length > 0 && (
        <p className="mt-auto pt-2.5 text-[10px] leading-snug text-muted-foreground">
          {quantidadeTop === 1 ? 'A principal origem concentra ' : `As ${quantidadeTop} principais origens concentram `}
          <span className="font-semibold text-foreground">{top.toFixed(1).replace('.', ',')}%</span> da base.
        </p>
      )}
    </AnalyticsPainel>
  );
}
