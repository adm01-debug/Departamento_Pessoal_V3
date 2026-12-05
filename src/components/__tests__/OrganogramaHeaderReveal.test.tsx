import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { cardVariants } from '@/components/dashboard/MetricCard';
import {
  CONFIG_ENTRADA_CARD_GLOBAL,
  atrasoEntradaCardGlobal,
} from '@/components/ui/entradaGlobal';
import { HEADER_REVEAL } from '../organograma/organogramaHeaderReveal';

/**
 * Fila do cabeçalho, na ordem em que o olho encontra os itens (esquerda →
 * direita). É a mesma ordem declarada em `organogramaHeaderReveal.ts`: os três
 * cards (`OrganogramaStats`), depois a busca e os dois botões
 * (`OrganogramaToolbar`).
 */
const ORDEM_VISUAL = ['departamentos', 'colaboradores', 'niveis', 'busca', 'expandirTudo', 'recolherTudo'];

describe('organogramaHeaderReveal', () => {
  it('declara os seis itens na ordem visual, com índices únicos e sem buraco', () => {
    expect(Object.keys(HEADER_REVEAL)).toEqual(ORDEM_VISUAL);
    expect(Object.values(HEADER_REVEAL)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(new Set(Object.values(HEADER_REVEAL)).size).toBe(ORDEM_VISUAL.length);
  });

  it('não recria a animação: os slots valem o exato `cardVariants` dos KPIs do Dashboard', () => {
    // Referência: `cardVariants` de `dashboard/MetricCard.tsx` — o MESMO objeto
    // usado pelos KPI Cards do Dashboard Executivo (fade + subida de 14px).
    expect(cardVariants.hidden).toEqual({ opacity: 0, y: 14 });
    // A régua é única e vem do TS (`ui/entradaGlobal.ts`), não do teste.

    for (const slot of Object.values(HEADER_REVEAL)) {
      expect(cardVariants.visible(slot)).toEqual({
        opacity: 1,
        y: 0,
        transition: {
          delay: atrasoEntradaCardGlobal(slot),
          duration: CONFIG_ENTRADA_CARD_GLOBAL.duracaoMs / 1000,
          ease: CONFIG_ENTRADA_CARD_GLOBAL.curva,
        },
      });
    }
  });

  it('fecha a cascata do cabeçalho no compasso dos KPIs (último slot + 520ms)', () => {
    // "Recolher tudo" é o último item: o fim dele É o fim da cascata.
    const ultimo = cardVariants.visible(HEADER_REVEAL.recolherTudo);
    const fim = atrasoEntradaCardGlobal(HEADER_REVEAL.recolherTudo) +
      CONFIG_ENTRADA_CARD_GLOBAL.duracaoMs / 1000;
    expect(ultimo.transition.delay + ultimo.transition.duration).toBeCloseTo(fim, 5);
  });

  it('os dois componentes do cabeçalho leem os slots daqui, na ordem visual (sem índice solto)', () => {
    // A extração é ORDENADA pela posição no arquivo — nos dois componentes o JSX
    // está na ordem em que o olho vê o cabeçalho, então a sequência é a própria
    // cascata da esquerda para a direita: cards (0..2) e depois busca/botões
    // (3..5). Índice escrito à mão (`custom={4}`) não teria como acompanhar isso.
    const stats = readFileSync(resolve(process.cwd(), 'src/components/organograma/OrganogramaStats.tsx'), 'utf8');
    const toolbar = readFileSync(resolve(process.cwd(), 'src/components/organograma/OrganogramaToolbar.tsx'), 'utf8');
    const header = `${stats}\n${toolbar}`;

    const slots = [...header.matchAll(/HEADER_REVEAL\.(\w+)/g)].map((m) => m[1]);
    expect(slots).toEqual(ORDEM_VISUAL);
    expect(header).not.toMatch(/custom=\{\d+\}/);
  });
});
