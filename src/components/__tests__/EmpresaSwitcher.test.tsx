import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: vi.fn(),
}));

vi.mock('@/hooks/useGrupo', () => ({
  useGrupo: vi.fn(),
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  PopoverTrigger: ({ children }: { children?: ReactNode }) => children,
  PopoverContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  TooltipTrigger: ({ children }: { children?: ReactNode }) => children,
  TooltipContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

import { useEmpresas } from '@/hooks/useEmpresas';
import { useGrupo } from '@/hooks/useGrupo';
import { EmpresaSwitcher } from '../layout/EmpresaSwitcher';

const MOCK_EMPRESA = {
  id: 'e1',
  nome_fantasia: 'Empresa Alpha',
  razao_social: 'Alpha Ltda',
  cnpj: '00.000.000/0001-00',
  ativa: true,
};
const MOCK_EMPRESA_BETA = {
  id: 'e2',
  nome_fantasia: 'Empresa Beta',
  razao_social: 'Beta Ltda',
  cnpj: '11.111.111/0001-11',
  ativa: true,
};

// E069: o switcher só aparece com mais de uma empresa ativa no escopo do
// usuário; o cenário padrão tem dois vínculos (e1 e e2).
function setupEmpresas(overrides: Record<string, unknown> = {}) {
  vi.mocked(useEmpresas).mockReturnValue({
    empresaAtual: MOCK_EMPRESA,
    empresaAtualId: 'e1',
    modo: 'empresa_unica',
    isConsolidado: false,
    setModo: vi.fn(),
    trocarEmpresa: vi.fn(),
    temMultiplasEmpresas: true,
    todasEmpresas: [MOCK_EMPRESA, MOCK_EMPRESA_BETA],
    userEmpresas: [
      { empresa_id: 'e1', is_default: true, empresa: MOCK_EMPRESA },
      { empresa_id: 'e2', is_default: false, empresa: MOCK_EMPRESA_BETA },
    ],
    ...overrides,
  } as never);
  vi.mocked(useGrupo).mockReturnValue({
    empresas: [MOCK_EMPRESA, MOCK_EMPRESA_BETA],
    coresPorEmpresa: { e1: '#3b82f6', e2: '#22c55e' },
    regimePorEmpresa: { e1: { labelCurto: 'Lucro Real' }, e2: { labelCurto: 'Simples' } },
    totalAtivas: 2,
  } as never);
}

describe('EmpresaSwitcher', () => {
  it('renders empresa name when in empresa_unica mode', () => {
    setupEmpresas();
    render(<EmpresaSwitcher />);
    const names = screen.getAllByText('Empresa Alpha');
    expect(names.length).toBeGreaterThanOrEqual(1);
  });

  it('renders CNPJ in secondary label', () => {
    setupEmpresas();
    render(<EmpresaSwitcher />);
    const cnpjElements = screen.getAllByText('00.000.000/0001-00');
    expect(cnpjElements.length).toBeGreaterThanOrEqual(1);
  });

  it('renders Grupo Consolidado when isConsolidado', () => {
    setupEmpresas({ isConsolidado: true, modo: 'consolidado' });
    render(<EmpresaSwitcher />);
    expect(screen.getByText('Grupo Consolidado')).toBeInTheDocument();
  });

  it('renders totalAtivas count label when isConsolidado', () => {
    setupEmpresas({ isConsolidado: true, modo: 'consolidado' });
    vi.mocked(useGrupo).mockReturnValue({
      empresas: [MOCK_EMPRESA, { ...MOCK_EMPRESA, id: 'e2' }],
      coresPorEmpresa: {},
      regimePorEmpresa: {},
      totalAtivas: 2,
    } as never);
    render(<EmpresaSwitcher />);
    expect(screen.getByText(/2 empresas ativas/)).toBeInTheDocument();
  });

  it('renders collapsed button with aria-label when collapsed=true', () => {
    setupEmpresas();
    render(<EmpresaSwitcher collapsed />);
    expect(screen.getByRole('button', { name: 'Empresa Alpha' })).toBeInTheDocument();
  });

  it('renders Grupo and Empresa tab options in popover', () => {
    setupEmpresas();
    render(<EmpresaSwitcher />);
    expect(screen.getByRole('tab', { name: /Grupo/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Empresa/i })).toBeInTheDocument();
  });

  it('renders empresa name in the list', () => {
    setupEmpresas();
    render(<EmpresaSwitcher />);
    const names = screen.getAllByText('Empresa Alpha');
    expect(names.length).toBeGreaterThanOrEqual(1);
  });

  it('não renderiza nada quando o escopo ativo tem uma única empresa', () => {
    setupEmpresas({
      temMultiplasEmpresas: false,
      todasEmpresas: [MOCK_EMPRESA],
      userEmpresas: [{ empresa_id: 'e1', is_default: true }],
    });
    vi.mocked(useGrupo).mockReturnValue({
      empresas: [MOCK_EMPRESA],
      coresPorEmpresa: {},
      regimePorEmpresa: {},
      totalAtivas: 1,
    } as never);
    const { container } = render(<EmpresaSwitcher />);
    expect(container).toBeEmptyDOMElement();
  });

  it('não renderiza nada sem empresas no escopo', () => {
    setupEmpresas({ temMultiplasEmpresas: false, todasEmpresas: [], userEmpresas: [] });
    vi.mocked(useGrupo).mockReturnValue({
      empresas: [],
      coresPorEmpresa: {},
      regimePorEmpresa: {},
      totalAtivas: 0,
    } as never);
    const { container } = render(<EmpresaSwitcher />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renderiza quando há dois vínculos sem o objeto empresa (cruza com todasEmpresas)', () => {
    setupEmpresas({
      userEmpresas: [
        { empresa_id: 'e1', is_default: true },
        { empresa_id: 'e2', is_default: false },
      ],
    });
    render(<EmpresaSwitcher />);
    expect(screen.getByRole('tab', { name: /Grupo/i })).toBeInTheDocument();
  });
});
