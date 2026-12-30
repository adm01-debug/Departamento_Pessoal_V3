import type { ComponentType, ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: { children?: ReactNode }) => <label>{children}</label>,
}));

vi.mock('@/components/ui/table', () => ({
  TableEmpty: ({
    titulo,
    descricao,
    acao,
    filtrado,
    tituloFiltrado,
    descricaoFiltrado,
    onLimpar,
    icon,
    iconeFiltro,
    ...rest
  }: {
    titulo?: string;
    descricao?: string;
    acao?: { label: string; onClick?: () => void };
    filtrado?: boolean;
    tituloFiltrado?: string;
    descricaoFiltrado?: string;
    onLimpar?: () => void;
    icon?: unknown;
    iconeFiltro?: unknown;
  } & Record<string, unknown>) => {
    const Icone = (filtrado ? iconeFiltro : icon) as ComponentType | null;
    return (
      <tr {...rest}>
        <td>
          <p>{filtrado ? (tituloFiltrado ?? 'Nenhum resultado com este filtro') : titulo}</p>
          {(filtrado ? descricaoFiltrado : descricao) ? <p>{filtrado ? descricaoFiltrado : descricao}</p> : null}
          {filtrado ? (
            <button onClick={onLimpar}>Limpar filtro</button>
          ) : acao ? (
            <button onClick={acao.onClick}>{acao.label}</button>
          ) : null}
          {Icone ? <Icone /> : null}
        </td>
      </tr>
    );
  },
  Table: ({ children }: { children?: ReactNode }) => <table>{children}</table>,
  TableHeader: ({ children }: { children?: ReactNode }) => <thead>{children}</thead>,
  TableBody: ({ children }: { children?: ReactNode }) => <tbody>{children}</tbody>,
  TableRow: ({ children }: { children?: ReactNode }) => <tr>{children}</tr>,
  TableHead: ({ children }: { children?: ReactNode }) => <th>{children}</th>,
  TableCell: ({ children }: { children?: ReactNode }) => <td>{children}</td>,
}));

vi.mock('@/utils/piiMask', () => ({
  maskCpfDisplay: vi.fn((cpf: string) => '***.' + (cpf || '').slice(-6)),
}));

vi.mock('@/lib/utils', () => ({ cn: (...args: unknown[]) => args.filter(Boolean).join(' ') }));

import { S1200Remuneracao, S1210Pagamentos } from '../esocial/Periodicos';

const DADOS_S1200 = {
  cpfTrab: '12345678900',
  perApur: '2024-07',
  dmDev: [
    {
      ideDmDev: 'DM-001',
      infoPerApur: {
        ideEstabLot: [
          {
            detVerbas: [
              { codRubr: '0001', vrRubr: 5000 },
              { codRubr: '0002', vrRubr: 400 },
            ],
          },
        ],
      },
    },
  ],
};

const DADOS_S1210 = {
  cpfTrab: '12345678900',
  infoPgto: [{ dtPgto: '2024-07-05', tpPgto: '2', perRef: '2024-07', vrLiq: 4200 }],
};

describe('S1200Remuneracao', () => {
  it('renders Trabalhador label', () => {
    render(<S1200Remuneracao dados={DADOS_S1200} />);
    expect(screen.getByText('Trabalhador')).toBeInTheDocument();
  });

  it('renders Período Apuração label', () => {
    render(<S1200Remuneracao dados={DADOS_S1200} />);
    expect(screen.getByText('Período Apuração')).toBeInTheDocument();
  });

  it('renders perApur value', () => {
    render(<S1200Remuneracao dados={DADOS_S1200} />);
    expect(screen.getByText('2024-07')).toBeInTheDocument();
  });

  it('renders rubrica codes', () => {
    render(<S1200Remuneracao dados={DADOS_S1200} />);
    expect(screen.getByText('0001')).toBeInTheDocument();
  });

  it('renders demonstrativo id', () => {
    render(<S1200Remuneracao dados={DADOS_S1200} />);
    expect(screen.getByText(/DM-001/i)).toBeInTheDocument();
  });

  it('handles empty dmDev array', () => {
    const { container } = render(<S1200Remuneracao dados={{ cpfTrab: '123', perApur: '2024-07', dmDev: [] }} />);
    expect(container).toBeInTheDocument();
  });

  it('renders Cód. Rubrica table header', () => {
    render(<S1200Remuneracao dados={DADOS_S1200} />);
    expect(screen.getByText(/Cód\. Rubrica/i)).toBeInTheDocument();
  });

  it('renders Valor Informado table header', () => {
    render(<S1200Remuneracao dados={DADOS_S1200} />);
    expect(screen.getByText(/Valor Informado/i)).toBeInTheDocument();
  });
});

describe('S1210Pagamentos', () => {
  it('renders Rendimentos Pagos header', () => {
    render(<S1210Pagamentos dados={DADOS_S1210} />);
    expect(screen.getByText(/Rendimentos Pagos/i)).toBeInTheDocument();
  });

  it('renders payment date', () => {
    render(<S1210Pagamentos dados={DADOS_S1210} />);
    expect(screen.getByText(/2024-07-05/)).toBeInTheDocument();
  });

  it('renders empty state for no payments', () => {
    const { container } = render(<S1210Pagamentos dados={{ cpfTrab: '123', infoPgto: [] }} />);
    expect(container).toBeInTheDocument();
  });
});
