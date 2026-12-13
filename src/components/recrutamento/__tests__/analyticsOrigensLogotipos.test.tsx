import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AnalyticsOrigens } from '../AnalyticsOrigens';
import type { OrigemRanking } from '../analyticsComum';

/**
 * Marcas das origens em "Principais origens".
 *
 * O que este teste trava:
 *   1. LinkedIn, Indeed e Gupy deixam de usar o ícone genérico e passam a
 *      desenhar a própria marca (`OrigemLogotipo`), que é SVG inline e herda
 *      `currentColor` do marcador;
 *   2. origem sem marca conhecida (Site, Indicação, "Não informada") continua
 *      no ícone do sistema — nenhuma linha fica sem marcador.
 */

const ORIGENS: OrigemRanking[] = [
  { origem: 'LinkedIn', total: 5, percentual: 27.8 },
  { origem: 'Indeed', total: 4, percentual: 22.2 },
  { origem: 'Gupy', total: 3, percentual: 16.7 },
  { origem: 'Indicação', total: 2, percentual: 11.1 },
  { origem: 'Site', total: 2, percentual: 11.1 },
];

function marcador(origem: string): SVGElement {
  const item = screen.getByText(origem).closest('li');
  const svg = item?.querySelector('svg');
  if (!svg) throw new Error(`marcador de ${origem} não encontrado`);
  return svg as SVGElement;
}

describe('AnalyticsOrigens — marcas das origens', () => {
  it('desenha a marca da plataforma quando a origem tem logotipo', () => {
    render(<AnalyticsOrigens origens={ORIGENS} index={0} />);

    for (const origem of ['LinkedIn', 'Indeed', 'Gupy']) {
      expect(marcador(origem).getAttribute('class') ?? '').not.toContain('lucide');
    }
    expect(marcador('LinkedIn').querySelector('path')?.getAttribute('d')).toContain('20.447');
    expect(marcador('Indeed').querySelector('circle')).not.toBeNull();
  });

  it('mantém o ícone do sistema nas origens sem marca', () => {
    render(<AnalyticsOrigens origens={ORIGENS} index={0} />);

    for (const origem of ['Indicação', 'Site']) {
      expect(marcador(origem).getAttribute('class') ?? '').toContain('lucide');
    }
  });
});
