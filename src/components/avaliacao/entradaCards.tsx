/**
 * ENTRADA DE CARD DO MÓDULO DE GESTÃO DE DESEMPENHO — ponte para o mecanismo
 * compartilhado (mesmo padrão de `components/desligamentos/entradaCards.tsx`).
 *
 * O conteúdo REAL (`MotionCard`, `entradaCard`, `EntradaPresenca`,
 * `MAX_ENTRADA_INDEX` e toda a documentação de por que cada peça existe) mora em
 * `src/components/ui/entrada-cards.tsx`, que por sua vez reutiliza o
 * `cardVariants` exportado por `src/components/dashboard/MetricCard.tsx` — a
 * MESMA animação de entrada dos KPI Cards do Dashboard Executivo — a régua
 * global `ui/entradaGlobal.ts` (fade + subida de 14px, 520ms por card, 120ms
 * por slot, ease-out), consumida por `propsEntradaGlobal`.
 *
 * Este arquivo NÃO inventa animação nem recalcula número nenhum: é ponte pura,
 * para o módulo de Desempenho importar do seu próprio diretório sem tocar em
 * componentes globais.
 *
 * `MotionCard` aqui já É o `motion.create(Card)` do pacote compartilhado e traz
 * o opt-out `data-entrada="cascata"` embutido: o mesmo nó não pode ser animado
 * pelo Framer Motion E pelo `.animate-squash` do CSS ao mesmo tempo.
 */
import {
  EntradaPresenca,
  MAX_ENTRADA_INDEX,
  MotionCard as MotionCardBase,
  entradaCard,
} from '@/components/ui/entrada-cards';

/** `MotionCard` do módulo: mesma peça global, com o `.animate-squash` desligado. */
// eslint-disable-next-line react-refresh/only-export-components
export const MotionCard = MotionCardBase;

// eslint-disable-next-line react-refresh/only-export-components
export { MAX_ENTRADA_INDEX, entradaCard, EntradaPresenca };
