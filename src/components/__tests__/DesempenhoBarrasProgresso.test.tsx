import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ElementType, ReactNode } from 'react';

/**
 * Prova OBJETIVA de duas coisas:
 *
 * 1. A barra de progresso do módulo usa EXATAMENTE a régua de "Amplitude de
 *    Liderança": duração 0,6s, `easeOut`, atraso `0,15 + índice × 0,1`.
 *    As constantes são a única fonte de verdade do ritmo nesta entrega (o
 *    card de referência vive no Dashboard Executivo, onda posterior).
 * 2. A trilha do ciclo exibe as cinco etapas NEUTRAS (o sistema não registra
 *    fase por etapa, então nada de concluída/atual) e a barra do "Progresso
 *    geral" usa o mesmo padrão.
 *
 * O mock da Motion expõe os props recebidos em data-attributes (mesma técnica de
 * `DesempenhoEntradaCascade.test.tsx`).
 */
vi.mock('framer-motion', () => {
  type MotionChildren = { children?: ReactNode };
  type MeterProps = MotionChildren & {
    initial?: unknown;
    animate?: unknown;
    transition?: unknown;
    style?: Record<string, unknown>;
  };
  type MotionComponentProps = MotionChildren & {
    custom?: unknown;
    variants?: unknown;
    initial?: unknown;
    animate?: unknown;
  };
  type CreateProps = MotionComponentProps & Record<string, unknown>;
  const capturar =
    (Tag: ElementType) =>
    ({ children, initial, animate, transition, style, ...rest }: MeterProps) => (
      <Tag
        data-initial={JSON.stringify(initial)}
        data-animate={JSON.stringify(animate)}
        data-transition={JSON.stringify(transition)}
        style={style}
        {...rest}
      >
        {children}
      </Tag>
    );
  return {
    motion: {
      div: capturar('div'),
      span: capturar('span'),
      section: capturar('section'),
      p: capturar('p'),
      tr: capturar('tr'),
      create:
        (Component: ElementType) =>
        ({ children, custom, variants, initial, animate, ...rest }: CreateProps) => (
          <Component {...rest}>{children}</Component>
        ),
    },
    AnimatePresence: ({ children }: MotionChildren) => children,
    useReducedMotion: () => false,
    useInView: () => true,
  };
});

import {
  BARRA_ATRASO_POR_INDICE_S,
  BARRA_ATRASO_S,
  BARRA_DURACAO_S,
  BARRA_EASE,
  propsBarraProgresso,
} from '../avaliacao/barraProgressoAnim';
import { BarraProgresso } from '../avaliacao/barraProgresso';
import { CicloAtivoPanel } from '../avaliacao/CicloAtivoPanel';
import { BARRA_PROGRESSO_DURACAO_S } from '../ui/progressMotion';

describe('barra de progresso — paridade com "Amplitude de Liderança"', () => {
  it('a régua do módulo é, número por número, a do card de referência', () => {
    // O card "Amplitude de Liderança" (Dashboard Executivo) anima a régua
    // global: `BARRA_PROGRESSO_DURACAO_S`, delay 0.15 + índice × 0.1, 'easeOut'.
    expect(BARRA_DURACAO_S).toBe(BARRA_PROGRESSO_DURACAO_S);
    expect(BARRA_ATRASO_S).toBe(0.15);
    expect(BARRA_ATRASO_POR_INDICE_S).toBe(0.1);
    expect(BARRA_EASE).toBe('easeOut');

    // Par width 0 → pct% e pente por índice.
    expect(propsBarraProgresso(75, 0)).toMatchObject({
      initial: { width: 0 },
      animate: { width: '75%' },
    });
    expect((propsBarraProgresso(75, 3).transition as { delay: number }).delay).toBeCloseTo(0.45, 5);
  });

  it('props da barra: 0 → pct%, com o stagger por índice', () => {
    expect(propsBarraProgresso(75, 0)).toEqual({
      initial: { width: 0 },
      animate: { width: '75%' },
      transition: { duration: BARRA_PROGRESSO_DURACAO_S, delay: 0.15, ease: 'easeOut' },
    });
    expect((propsBarraProgresso(30, 3).transition as { delay: number }).delay).toBeCloseTo(0.45, 5);
  });

  it('normaliza o percentual (limites 0–100 e valor inválido)', () => {
    expect((propsBarraProgresso(140) as { animate: unknown }).animate).toEqual({ width: '100%' });
    expect((propsBarraProgresso(-20) as { animate: unknown }).animate).toEqual({ width: '0%' });
    expect((propsBarraProgresso(Number.NaN) as { animate: unknown }).animate).toEqual({ width: '0%' });
  });

  it('com movimento reduzido nasce cheia, sem transição', () => {
    expect(propsBarraProgresso(62, 1, true)).toEqual({ style: { width: '62%' } });
  });

  it('renderiza trilho arredondado + preenchimento em degradê', () => {
    const { container } = render(
      <BarraProgresso
        percentual={63}
        indice={2}
        cor="bg-gradient-to-r from-primary/70 to-primary"
        trilhoClassName="h-1.5 w-full bg-secondary"
      />
    );
    const trilho = container.querySelector('[class*="overflow-hidden"]') as HTMLElement;
    expect(trilho.className).toContain('rounded-full');
    expect(trilho.className).toContain('h-1.5');

    const preenchimento = container.querySelector('[data-animate]') as HTMLElement;
    expect(preenchimento.getAttribute('data-animate')).toBe('{"width":"63%"}');
    expect(preenchimento.getAttribute('data-transition')).toBe(
      JSON.stringify({ duration: BARRA_PROGRESSO_DURACAO_S, delay: 0.35, ease: 'easeOut' })
    );
    expect(preenchimento.className).toContain('from-primary/70');
  });
});

describe('trilha do ciclo — sem progresso inventado', () => {
  const montar = () =>
    render(
      <CicloAtivoPanel
        ciclo={{ nome: 'Ciclo S2 2026', tipo: 'semestral', status: 'ativo' }}
        progresso={63}
        contadores={{ concluidas: 0, emAndamento: 7, atrasadas: 0 }}
      />
    );

  it('mostra as cinco etapas, sem dado faltando', () => {
    montar();
    ['Planejamento', 'Avaliações', 'Feedbacks', 'Calibração', 'Encerramento'].forEach((rotulo) => {
      expect(screen.getByText(rotulo)).toBeTruthy();
    });
  });

  it('nenhuma etapa é marcada como concluída ou atual (não há fase real no backend)', () => {
    const { container } = montar();
    // Nenhuma concluída (check), nenhuma atual (halo) e nenhuma no rótulo.
    expect(container.querySelectorAll('.lucide-check')).toHaveLength(0);
    expect(container.querySelectorAll('[class*="ring-primary/20"]')).toHaveLength(0);
    expect(screen.queryAllByText('Atual')).toHaveLength(0);
    // As cinco ficam neutras.
    expect(container.querySelectorAll('[class*="border-muted-foreground/40"]')).toHaveLength(5);
  });

  it('a linha não tem trecho colorido quando não há etapa atual', () => {
    const { container } = montar();
    expect([...container.querySelectorAll('[class*="transition-colors"]')]).toHaveLength(0);
  });

  it('a trilha exibe as cinco etapas neutras (o sistema não registra fase por etapa)', () => {
    const { container } = montar();
    expect(container.querySelectorAll('[class*="border-muted-foreground/40"]')).toHaveLength(5);
  });

  it('o "Progresso geral" usa a barra padronizada (mesma régua, mesmo degradê)', () => {
    const { container } = montar();
    const barra = [...container.querySelectorAll('[data-animate]')].find(
      (el) => el.getAttribute('data-animate') === '{"width":"63%"}'
    ) as HTMLElement;
    expect(barra).toBeTruthy();
    expect(barra.getAttribute('data-transition')).toBe(
      JSON.stringify({ duration: BARRA_PROGRESSO_DURACAO_S, delay: 0.15, ease: 'easeOut' })
    );
    // 63% cai na faixa média da escala do módulo (lime profundo → lime).
    expect(barra.className).toContain('from-primary/70');
    expect(barra.className).toContain('rounded-full');
  });
});
