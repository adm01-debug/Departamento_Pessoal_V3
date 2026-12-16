import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => <div {...props}>{children}</div>,
  },
  useReducedMotion: () => true,
}));

const mockColabs = vi.fn();
const mockEpis = vi.fn();
const mockRiscos = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const alvo =
        tabela === 'colaboradores' || tabela === 'colaboradores_publicos'
          ? mockColabs
          : tabela === 'epis'
            ? mockEpis
            : mockRiscos;
      const builder: Record<string, unknown> = {};
      const encadeavel = () => builder;
      builder.select = encadeavel;
      builder.eq = encadeavel;
      builder.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
        alvo().then(resolve, reject);
      return builder;
    },
  },
}));

vi.mock('@/contexts', () => ({
  useEmpresa: () => ({ empresaAtual: { id: 'emp-1', nome: 'Empresa Teste' } }),
}));

import { SSTNRsTab } from '../sst/SSTNRsTab';
import { avaliarNRs } from '../sst/sstNrAvaliacao';

function render(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return rtlRender(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function resolverEmpresa({ ativos = 3, epis = 2, categorias = [] as string[] } = {}) {
  mockColabs.mockResolvedValue({ count: ativos, data: null, error: null });
  mockEpis.mockResolvedValue({ count: epis, data: null, error: null });
  mockRiscos.mockResolvedValue({ data: categorias.map((categoria) => ({ categoria })), error: null });
}

function seloDoNr(nr: string): string {
  const titulo = screen.getByText(nr).closest('[class*="Card"], .rounded-2xl') as HTMLElement;
  return titulo?.textContent ?? '';
}

describe('SSTNRsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resolverEmpresa();
  });

  it('renderiza as NRs do catálogo com a descrição', () => {
    render(<SSTNRsTab />);
    for (const nr of ['NR-6', 'NR-7', 'NR-9', 'NR-15', 'NR-16', 'NR-17', 'NR-35']) {
      expect(screen.getByText(nr)).toBeInTheDocument();
    }
    expect(screen.getByText(/Programa de Controle Médico/)).toBeInTheDocument();
  });

  it('marca NR-15 como aplicável quando há risco físico cadastrado', async () => {
    resolverEmpresa({ categorias: ['Físico'] });
    render(<SSTNRsTab />);
    expect(await screen.findByText(/Há risco físico, químico ou biológico/)).toBeInTheDocument();
    expect(seloDoNr('NR-15')).toContain('Aplicável');
    expect(seloDoNr('NR-16')).toContain('Não avaliado');
  });

  it('marca NR-16 como aplicável quando há risco de acidente cadastrado', async () => {
    resolverEmpresa({ categorias: ['Acidente'] });
    render(<SSTNRsTab />);
    expect(await screen.findByText(/Há risco de acidente no inventário/)).toBeInTheDocument();
    expect(seloDoNr('NR-16')).toContain('Aplicável');
  });

  it('sem nenhum risco cadastrado, NR-15 e NR-16 ficam não avaliadas', async () => {
    resolverEmpresa({ categorias: [] });
    render(<SSTNRsTab />);
    expect(await screen.findByText(/Nenhum risco físico, químico ou biológico/)).toBeInTheDocument();
    expect(seloDoNr('NR-15')).toContain('Não avaliado');
    expect(seloDoNr('NR-16')).toContain('Não avaliado');
  });

  it('não afirma obrigatoriedade de norma sem dado da empresa', async () => {
    resolverEmpresa({ categorias: [] });
    render(<SSTNRsTab />);
    await screen.findByText(/Nenhum risco físico/);
    expect(screen.queryByText('Obrigatória')).not.toBeInTheDocument();
    expect(screen.queryByText('Condicional')).not.toBeInTheDocument();
  });

  it('NR-7 e NR-9 são aplicáveis quando há colaborador ativo', async () => {
    resolverEmpresa({ ativos: 5 });
    render(<SSTNRsTab />);
    const motivos = await screen.findAllByText(/5 colaborador\(es\) ativo\(s\)\./);
    expect(motivos.length).toBe(2);
    expect(seloDoNr('NR-7')).toContain('Aplicável');
    expect(seloDoNr('NR-9')).toContain('Aplicável');
  });

  it('NR-7 fica não aplicável quando a empresa não tem colaborador ativo', async () => {
    resolverEmpresa({ ativos: 0 });
    render(<SSTNRsTab />);
    expect((await screen.findAllByText(/não tem colaborador ativo cadastrado/)).length).toBe(2);
    expect(seloDoNr('NR-7')).toContain('Não aplicável');
  });

  it('EPI cadastrado não decide a NR-6 sozinho', async () => {
    resolverEmpresa({ epis: 4 });
    render(<SSTNRsTab />);
    const semDado = await screen.findByText(/4 EPI\(s\)/);
    expect(semDado).toBeInTheDocument();
    expect(seloDoNr('NR-6')).toContain('Não avaliado');
  });

  it('mostra erro com tentar novamente quando a consulta falha', async () => {
    mockColabs.mockResolvedValue({ count: null, data: null, error: new Error('RLS barrou') });
    render(<SSTNRsTab />);
    expect(await screen.findByText('Não foi possível avaliar as NRs')).toBeInTheDocument();
    expect(screen.getByText('RLS barrou')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });

  it('avaliarNRs devolve não avaliado quando o dado é desconhecido', () => {
    const resultado = avaliarNRs({ colaboradoresAtivos: null, epis: null, categoriasRisco: [] });
    expect(resultado).toHaveLength(7);
    expect(resultado.every((r) => r.situacao === 'nao_avaliado')).toBe(true);
  });

  it('avaliarNRs não deixa NR-6 depender de EPI cadastrado', () => {
    const nr6 = avaliarNRs({ colaboradoresAtivos: 10, epis: 10, categoriasRisco: ['Físico'] }).find(
      (r) => r.nr === 'NR-6'
    );
    expect(nr6?.situacao).toBe('nao_avaliado');
  });
});
