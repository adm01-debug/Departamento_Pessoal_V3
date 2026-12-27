import { Card, CardContent } from '@/components/ui/card';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { AnimatedNumber } from './AnimatedNumber';
import { MiniSparkline } from './MiniSparkline';
import { InfoTooltip } from '@/components/ui/info-tooltip';
import { CONFIG_ENTRADA_CARD_GLOBAL, atrasoEntradaCardGlobal, entradaCardGlobal } from '@/components/ui/entradaGlobal';

const MotionCard = motion.create(Card);

/**
 * Entrada do KPI Card — a régua ÚNICA do sistema (`ui/entradaGlobal.ts`):
 * 14 px, 520 ms, 120 ms de intervalo, ease-out. `animarEntrada` opta pela
 * variants global (a mesma do Dashboard Executivo); sem o opt-in o card segue
 * nesta régua legada, que mantém a assinatura pública.
 */
// eslint-disable-next-line react-refresh/only-export-components
export const cardVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: atrasoEntradaCardGlobal(i),
      duration: CONFIG_ENTRADA_CARD_GLOBAL.duracaoMs / 1000,
      ease: CONFIG_ENTRADA_CARD_GLOBAL.curva,
    },
  }),
};

/**
 * Tom do ícone. Neutro por padrão (primary): vermelho fica reservado a risco e
 * âmbar a atenção — não há cor por card, como pede o design system.
 */
export type MetricTone = 'primary' | 'warning' | 'destructive' | 'muted' | 'info' | 'accent' | 'success';

const toneStyles: Record<MetricTone, string> = {
  primary: 'bg-primary/10 text-primary',
  warning: 'bg-warning/10 text-warning',
  destructive: 'bg-destructive/10 text-destructive',
  muted: 'bg-muted text-muted-foreground',
  info: 'bg-info/10 text-info',
  accent: 'bg-xp/10 text-xp',
  // `success` adicionado junto do redesign de Admissões (KPI "Finalizadas" usa o
  // verde semântico do sistema). É só mais um valor do union: nenhum call site
  // existente muda de aparência.
  success: 'bg-success/10 text-success',
};

interface MetricCardProps {
  title: string;
  value: string | number;
  rawValue?: number;
  icon: React.ElementType;
  trend?: { value: number; label: string };
  description?: string;
  /** @deprecated Mantido por compatibilidade — o KPI usa `tone`. */
  gradient?: string;
  tone?: MetricTone;
  sparkline?: number[];
  index?: number;
  formatFn?: (n: number) => string;
  /** Destino ao clicar. Sem valor, cai no mapa por título; sem match, o card não navega. */
  route?: string;
  /** Texto explicativo do KPI, exibido num ícone `[i]` ao lado do título. */
  tooltip?: string;
  /** Classes extras no card (ex.: sombra/raio do contexto que o hospeda). */
  className?: string;
  /**
   * Área de Admissões: quando ESTE card pinta de vermelho — chip do tom
   * `destructive` (KPI "Canceladas") e selo de tendência negativa — usa a
   * variante VIBRANTE do token (`--destructive-vivid`, ver `src/index.css`) em
   * vez do `--destructive` do tema, que no dark (0 63% 35%) fica com ~2:1 de
   * contraste sobre o navy e o alerta some no fundo. Default `false`: nenhum
   * outro call site muda de aparência.
   */
  vividRed?: boolean;
  /**
   * Variante DENSE (faixa de KPI de 5 colunas, como o Dashboard Executivo): o
   * card mantém ícone, valor e padding no tamanho PADRÃO (mesma altura dos KPIs
   * do Dashboard Executivo) e apenas a LINHA DE APOIO fica um pouco menor (11px,
   * seta de 10px, gap menor) para caber em UMA linha — sem isso "vs. período
   * anterior" quebra em duas linhas e o card fica mais alto que a faixa
   * Executiva. Sem mudar textos, valores, cores, ordem ou comportamento.
   * Default `false`: nenhum outro call site muda de aparência. Usada hoje só
   * pela faixa de KPIs de Desligamentos (`DesligamentoKPIs`).
   */
  dense?: boolean;
  /**
   * Casas decimais PRESERVADAS na contagem do `AnimatedNumber` (padrão `0` =
   * inteiro, o comportamento histórico). Use `2` quando o KPI for MONETÁRIO
   * com centavos: sem isso a contagem arredondaria e o texto final divergiria
   * do valor real. Opcional e com default que preserva o comportamento atual,
   * então nenhum call site existente muda de aparência.
   */
  decimals?: number;
  /**
   * Variante COMPACTA — faixa de KPI de tela OPERACIONAL (Central de Ajustes do
   * Ponto).
   *
   * O card padrão (Dashboard Executivo) tem ~110–130 px de altura; numa tela de
   * trabalho, onde a lista de solicitações começa logo abaixo, esse volume
   * empurra a tabela para fora da primeira dobra. A variante compacta mantém a
   * MESMA peça (chip do tom, título, valor, tooltip, entrada em cascata, hover e
   * clique) em 58–68 px:
   *
   *   [ícone 36]  Título        [ +20% ]
   *               Valor
   *
   * Três decisões fecham essa altura: padding de 10 px (`px-2.5 py-2`) e
   * `min-h-[62px]`; selo de variação na MESMA linha do título (sem reserva de
   * padding); e valor de 21 px em uma linha (`leading-none`). A linha de apoio
   * NÃO é desenhada (a explicação segue no `[i]` e num `sr-only` para leitor de
   * tela). Nada de dado muda: valor, descrição e variação são os mesmos.
   * Default `false`: nenhum call site existente muda de aparência.
   */
  compact?: boolean;
  /**
   * Opt-in à variants GLOBAL (`entradaCardGlobal`, de `ui/entradaGlobal.ts`) em
   * vez da legada `cardVariants`. O Dashboard Executivo usa quando o card vive
   * numa fila intercalada de KPI × conteúdo (slots em `indexForCascata`).
   */
  animarEntrada?: boolean;
  /** Slot na fila global; sem valor cai no `index`. Só vale com `animarEntrada`. */
  indexForCascata?: number;
}

const defaultRoutes: Record<string, string> = {
  'Colaboradores Ativos': '/colaboradores',
  'Folha Mensal': '/folha',
  'Férias Pendentes': '/ferias',
  'Banco de Horas': '/ponto',
};

export function MetricCard({
  title,
  value,
  rawValue,
  icon: Icon,
  trend,
  description,
  tone = 'primary',
  sparkline,
  index = 0,
  formatFn,
  route,
  tooltip,
  className,
  vividRed = false,
  dense = false,
  decimals = 0,
  compact = false,
  animarEntrada = false,
  indexForCascata,
}: MetricCardProps) {
  const variantesEntrada = animarEntrada ? entradaCardGlobal : cardVariants;
  const posicaoCascata = indexForCascata ?? index;
  const isPositive = trend && trend.value >= 0;
  const target = route ?? defaultRoutes[title];
  /** Tinta vermelha do card (chip + tendência) — variante vibrante em Admissões. */
  // `--color-destructive-vivid` esta no `@theme` de src/index.css (Tailwind v4),
  // entao a classe nomeada gera CSS. Conferido no bundle: `.text-destructive-vivid`
  // e `.bg-destructive-vivid/10` existem em dist/assets/index-*.css.
  const red = vividRed ? 'text-destructive-vivid' : 'text-destructive';
  const chipTone =
    tone === 'destructive' && vividRed ? 'bg-destructive-vivid/10 text-destructive-vivid' : toneStyles[tone];

  /**
   * VARIANTE COMPACTA — ver `compact` nas props. Retorno antecipado de
   * propósito: o corpo do card padrão é validado por ~70 telas e não deve ser
   * reescrito para hospedar uma condicional. Invólucro, entrada, hover e
   * clique são IDÊNTICOS; muda só o conteúdo interno.
   */
  if (compact) {
    return (
      <MotionCard
        custom={posicaoCascata}
        variants={variantesEntrada}
        initial="hidden"
        animate="visible"
        whileHover={{ y: -2, transition: { duration: 0.2 } }}
        className={cn(
          'group relative h-full min-h-[62px] overflow-hidden border border-border hover:border-primary/40',
          'transition-all duration-500 rounded-xl',
          target && 'cursor-pointer focus-within:ring-2 focus-within:ring-ring',
          className
        )}
      >
        <CardContent className="relative flex h-full items-center gap-2 px-2.5 py-2">
          {/* Ícone no chip do tom — bloco de 36 px, raio pequeno: em 62 px de
              altura o círculo dava ao KPI cara de avatar de lista. */}
          <div
            className={cn(
              'grid h-9 w-9 shrink-0 place-items-center rounded-[10px] transition-transform duration-300 group-hover:scale-105',
              chipTone
            )}
          >
            <Icon className="h-4 w-4" />
          </div>

          <div className="min-w-0 flex-1">
            {/* Título e selo na MESMA linha: o percentual fica no canto superior
                direito sem `absolute` e sem reserva de padding — o título não
                passa por baixo dele, apenas trunca. */}
            <div className="flex items-center gap-1">
              <p className="flex min-w-0 items-center gap-1 text-caption leading-tight text-muted-foreground normal-case">
                {target ? (
                  <a href={target} className="truncate outline-hidden after:absolute after:inset-0">
                    {title}
                  </a>
                ) : (
                  <span className="truncate">{title}</span>
                )}
                {tooltip && (
                  <span className="relative z-10 shrink-0">
                    <InfoTooltip content={tooltip} />
                  </span>
                )}
              </p>
              {trend && (
                <span
                  className={cn(
                    'ml-auto inline-flex shrink-0 items-center rounded-full px-1.5 py-px text-body text-numeric tabular-nums',
                    isPositive ? 'bg-success/15 text-success' : `bg-destructive/15 ${red}`
                  )}
                >
                  {isPositive ? <ArrowUpRight className="h-2.5 w-2.5" /> : <ArrowDownRight className="h-2.5 w-2.5" />}
                  {Math.abs(trend.value)}%
                </span>
              )}
            </div>
            {/* Valor em destaque pelo token `text-data` (24 px, leading-none) em
                UMA linha: a faixa fica estável mesmo com o selo ao lado do título. */}
            <div className="mt-0.5 text-data">
              {rawValue !== undefined ? (
                <AnimatedNumber
                  value={rawValue}
                  decimals={decimals}
                  format={
                    formatFn ||
                    (typeof value === 'string' && value.includes('R$') ? (n) => formatCurrency(n, decimals) : undefined)
                  }
                />
              ) : (
                value
              )}
            </div>
            {/* Linha de apoio: não desenhada no compacto (a referência mostra só
                título, valor e variação). O texto continua no DOM em `sr-only`
                — é ele que explica o número para leitor de tela — e o `[i]` ao
                lado do título segue com a explicação do KPI. */}
            {description && <span className="sr-only">{description}</span>}
          </div>
        </CardContent>
      </MotionCard>
    );
  }

  return (
    <MotionCard
      custom={posicaoCascata}
      variants={variantesEntrada}
      initial="hidden"
      animate="visible"
      whileHover={{ y: -2, transition: { duration: 0.2 } }}
      className={cn(
        'group relative h-full overflow-hidden border border-border hover:border-primary/40',
        'transition-all duration-500 rounded-xl',
        target && 'cursor-pointer focus-within:ring-2 focus-within:ring-ring',
        className
      )}
    >
      <CardContent className="relative flex h-full items-center gap-2.5 p-4">
        <div
          className={cn(
            'grid h-9 w-9 shrink-0 place-items-center rounded-full transition-transform duration-300 group-hover:scale-105',
            chipTone
          )}
        >
          <Icon className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          {/* `normal-case tracking-normal`: a referência usa o título em caixa
              de frase, não versalete — e a versão maiúscula+tracking largo
              cortava títulos como "Colaboradores Ativos" antes do fim. */}
          <p className="flex items-center gap-1 text-xs font-normal tracking-wide leading-snug text-muted-foreground normal-case truncate">
            {target ? (
              <a href={target} className="truncate outline-hidden after:absolute after:inset-0" title={title}>
                {title}
              </a>
            ) : (
              <span className="truncate">{title}</span>
            )}
            {tooltip && (
              <span className="relative z-10">
                <InfoTooltip content={tooltip} />
              </span>
            )}
          </p>
          {/* `title`: se mesmo assim a largura não bastar, o truncate deixa de
              esconder o número — ele aparece inteiro ao passar o mouse. */}
          <div
            className={cn('text-data truncate', dense ? 'mt-1' : 'mt-1.5')}
            title={typeof value === 'string' || typeof value === 'number' ? String(value) : undefined}
          >
            {rawValue !== undefined ? (
              <AnimatedNumber
                value={rawValue}
                decimals={decimals}
                format={
                  formatFn ||
                  (typeof value === 'string' && value.includes('R$') ? (n) => formatCurrency(n, decimals) : undefined)
                }
              />
            ) : (
              value
            )}
          </div>
          {(description || trend) && (
            // Linha de apoio: indicador (percentual/status) imediatamente à
            // esquerda do texto, tudo alinhado à esquerda (`text-left`).
            // `flex-wrap` + ausência de `truncate`: a frase aparece INTEIRA —
            // quebra para a linha seguinte se a largura não bastar, em vez de
            // virar reticências cortando o sentido ("processos encerrados no
            // período" → "processos encerr…").
            <div
              className={cn(
                'flex min-w-0 flex-wrap items-center gap-y-0.5 text-left mt-1',
                dense ? 'gap-x-1' : 'gap-x-1.5'
              )}
            >
              {trend && (
                // Sem `cn()`: combinada com `text-success`/`text-destructive` na
                // mesma chamada, o tailwind-merge derrubava `text-overline` e o
                // selo de tendência renderizava no tamanho padrão do navegador
                // (16px) em vez do token de 10px.
                // Modo DENSE (faixa 5-up): selo menor (10px, seta 10px) para a
                // linha de apoio caber em UMA linha ("150% vs. período
                // anterior") na largura de ~146px do card — em 11/12px a frase
                // quebra em duas linhas e o card fica mais alto que os KPIs do
                // Dashboard Executivo (que também usam uma linha de apoio pequena).
                <span
                  className={`inline-flex items-center ${dense ? 'gap-0 text-caption' : 'gap-0.5 text-xs'} font-medium tracking-normal leading-snug shrink-0 ${isPositive ? 'text-success' : red}`}
                >
                  {isPositive ? (
                    <ArrowUpRight className={dense ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
                  ) : (
                    <ArrowDownRight className={dense ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
                  )}
                  {Math.abs(trend.value)}%
                </span>
              )}
              {/* `text-pretty` (text-wrap: pretty): quando a frase precisa de duas
                  linhas, evita a última palavra órfã ("processos encerrados no /
                  período" → "processos encerrados / no período"). Não altera
                  fonte nem tamanho; em navegador sem suporte o texto apenas
                  segue o quebra-linha padrão. */}
              <span
                className={cn(
                  'text-pretty font-normal tracking-wide leading-snug text-muted-foreground normal-case',
                  dense ? 'text-caption' : 'text-xs'
                )}
              >
                {description || trend?.label}
              </span>
            </div>
          )}
        </div>

        {sparkline && sparkline.length > 0 && (
          // O valor é o produto do cartão; a sparkline é acessório. Na faixa
          // 4-up do Dashboard (`lg:grid-cols-4`) com a sidebar de 256px, o
          // cartão tem ~168px em 1024px: ícone (36) + paddings/gaps (44) + os
          // 80px fixos da sparkline não deixavam largura para o número, e a
          // folha mensal saía como reticências. Entra só a partir de `2xl`, e
          // aí mesmo pode encolher (sem `shrink-0`) — a coluna de texto tem
          // `flex-1` com base 0, então o encolhimento recai todo aqui.
          <MiniSparkline
            data={sparkline}
            className="hidden min-w-0 opacity-60 transition-opacity group-hover:opacity-100 2xl:block"
          />
        )}
      </CardContent>
    </MotionCard>
  );
}

// `decimals` vem do card: com 0 (padrão histórico) o valor sai inteiro; com 2
// os centavos são preservados — senão `R$ 1.234,56` era exibido como `R$ 1.235`.
function formatCurrency(value: number, decimals = 0): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}
