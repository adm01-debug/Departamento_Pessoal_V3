import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { wrapper as queryWrapper } from '@/test/queryWrapper';
import { SaudeSistemaPanel } from '../SaudeSistemaPanel';
import { HORAS_TRILHA_PARADA, avaliarSaude, descreverAtraso, type SaudeSistemaRow } from '../saudeSistema';

const { mockMaybeSingle } = vi.hoisted(() => ({ mockMaybeSingle: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({ select: () => ({ maybeSingle: mockMaybeSingle }) }),
  },
}));

const AGORA = new Date('2026-12-17T02:00:00.000Z');

function linha(over: Partial<SaudeSistemaRow> = {}): SaudeSistemaRow {
  return {
    tables_with_rls: 413,
    tables_total: 413,
    audit_events_total: 45605,
    audit_last_event_at: '2026-12-16T23:40:23.096936Z',
    security_alerts_open: 0,
    fks_without_index: 0,
    snapshot_at: '2026-12-17T02:00:00.000Z',
    ...over,
  };
}

beforeEach(() => {
  mockMaybeSingle.mockReset();
});

describe('saudeSistema — regras puras', () => {
  it('lê o retrato íntegro do banco canônico', () => {
    const saude = avaliarSaude(linha(), AGORA);

    expect(saude.rlsCompleta).toBe(true);
    expect(saude.tabelasSemRls).toBe(0);
    expect(saude.eventosAuditoria).toBe(45605);
    expect(saude.trilhaParada).toBe(false);
    expect(saude.alertasAbertos).toBe(0);
    expect(saude.fksSemIndice).toBe(0);
  });

  it('acusa tabela sem RLS', () => {
    const saude = avaliarSaude(linha({ tables_with_rls: 410 }), AGORA);

    expect(saude.rlsCompleta).toBe(false);
    expect(saude.tabelasSemRls).toBe(3);
  });

  it('trata trilha sem evento recente como parada', () => {
    const parado = new Date(AGORA.getTime() - (HORAS_TRILHA_PARADA + 1) * 3_600_000).toISOString();

    expect(avaliarSaude(linha({ audit_last_event_at: parado }), AGORA).trilhaParada).toBe(true);
  });

  it('trata ausência de data do último evento como alarme, não como silêncio', () => {
    const saude = avaliarSaude(linha({ audit_last_event_at: null }), AGORA);

    expect(saude.horasSemEvento).toBeNull();
    expect(saude.trilhaParada).toBe(true);
  });

  it('não inventa número quando a view devolve nulo', () => {
    const saude = avaliarSaude(
      { ...linha(), tables_with_rls: null, tables_total: null, security_alerts_open: null },
      AGORA
    );

    expect(saude.tabelasComRls).toBe(0);
    expect(saude.tabelasTotal).toBe(0);
    // Sem total não dá para afirmar cobertura: 0 de 0 não é "tudo protegido".
    expect(saude.rlsCompleta).toBe(false);
    expect(saude.alertasAbertos).toBe(0);
  });

  it('descreve o atraso em horas e em dias', () => {
    expect(descreverAtraso(null)).toBe('sem data');
    expect(descreverAtraso(0.2)).toBe('há menos de 1 h');
    expect(descreverAtraso(5.7)).toBe('há 5 h');
    expect(descreverAtraso(72)).toBe('há 3 dias');
  });
});

describe('SaudeSistemaPanel', () => {
  // O painel avalia com `new Date()`: sem relógio fixo, a trilha do fixture
  // (16/12 23:40) passa de HORAS_TRILHA_PARADA e o teste quebra só pela data.
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(AGORA);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('mostra os quatro indicadores do retrato', async () => {
    mockMaybeSingle.mockResolvedValue({ data: linha(), error: null });
    render(<SaudeSistemaPanel />, { wrapper: queryWrapper });

    expect(await screen.findByText('413/413')).toBeInTheDocument();
    expect(screen.getByText('Todas as tabelas protegidas')).toBeInTheDocument();
    expect(screen.getByText('Nenhum alerta sem tratativa')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma chave sem índice')).toBeInTheDocument();
    expect(screen.getAllByText('OK')).toHaveLength(4);
  });

  it('marca atenção quando falta RLS e há alerta em aberto', async () => {
    mockMaybeSingle.mockResolvedValue({
      data: linha({ tables_with_rls: 400, security_alerts_open: 2 }),
      error: null,
    });
    render(<SaudeSistemaPanel />, { wrapper: queryWrapper });

    expect(await screen.findByText('13 sem RLS')).toBeInTheDocument();
    expect(screen.getByText('Alertas aguardando resolução')).toBeInTheDocument();
    expect(screen.getAllByText('Atenção')).toHaveLength(2);
  });

  it('view sem linha é falta de permissão, não "tudo em ordem"', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    render(<SaudeSistemaPanel />, { wrapper: queryWrapper });

    expect(await screen.findByText(/apenas para administradores/i)).toBeInTheDocument();
    expect(screen.queryByText('OK')).not.toBeInTheDocument();
  });

  it('erro na consulta também não vira retrato verde', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: { message: 'permission denied' } });
    render(<SaudeSistemaPanel />, { wrapper: queryWrapper });

    expect(await screen.findByText(/NÃO significa que esteja tudo em ordem/i)).toBeInTheDocument();
  });
});
