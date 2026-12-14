/**
 * Testes da tela de retenção automática do log de auditoria.
 *
 * Cobre: a lista com prazo, ação, status (ligada/desligada, simulação) e
 * última execução; erro de leitura que NÃO pode virar "nenhuma política"; e a
 * tela de quem não é admin, que também não dispara a consulta.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockIsAdmin } = vi.hoisted(() => ({ mockIsAdmin: { valor: true } }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isAdmin: mockIsAdmin.valor }),
}));

vi.mock('@/services/edgeFunctionsService', () => ({
  edgeFunctionsService: {
    listarRetencaoAuditoria: vi.fn(),
  },
}));

import { RetencaoAuditoriaPanel } from '../RetencaoAuditoriaPanel';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';

const listar = edgeFunctionsService.listarRetencaoAuditoria as unknown as ReturnType<typeof vi.fn>;

function politica(over: Record<string, unknown> = {}) {
  return {
    id: 'p-1',
    table_name: 'dp_audit_log',
    retention_days: 90,
    action: 'anonymize',
    dry_run: true,
    enabled: false,
    last_run_at: null,
    last_run_count: null,
    notes: 'Anonimiza PII curto prazo 90d',
    target_columns: ['ip_address', 'session_id'],
    ...over,
  };
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <RetencaoAuditoriaPanel />
    </QueryClientProvider>
  );
}

describe('RetencaoAuditoriaPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsAdmin.valor = true;
  });

  it('lista as políticas com prazo, ação e status', async () => {
    listar.mockResolvedValue({
      politicas: [
        politica(),
        politica({
          id: 'p-2',
          retention_days: 730,
          action: 'delete',
          dry_run: true,
          enabled: false,
          last_run_at: '2026-01-01T03:00:00.000Z',
          last_run_count: 12,
          notes: 'Expurgo > 2 anos. Validar DRY-RUN antes.',
        }),
      ],
    });
    renderPanel();

    const linha1 = await screen.findByTestId('retencao-auditoria-linha-p-1');
    expect(linha1).toHaveTextContent('dp_audit_log');
    expect(linha1).toHaveTextContent('90 dias');
    expect(linha1).toHaveTextContent('Anonimizar');
    expect(linha1).toHaveTextContent('Desligada');
    expect(linha1).toHaveTextContent('Simulação');
    expect(linha1).toHaveTextContent('Nunca executada');

    const linha2 = screen.getByTestId('retencao-auditoria-linha-p-2');
    expect(linha2).toHaveTextContent('Apagar');
    expect(linha2).toHaveTextContent('12 registro(s)');
  });

  it('leitura que falhou aparece como erro, nunca como "nenhuma política"', async () => {
    listar.mockRejectedValue(new Error('forbidden'));
    renderPanel();

    expect(await screen.findByText('Não foi possível carregar a política de retenção.')).toBeInTheDocument();
    expect(screen.queryByTestId('tabela-retencao-auditoria')).not.toBeInTheDocument();
  });

  it('sem nenhuma política, a tabela diz isso explicitamente', async () => {
    listar.mockResolvedValue({ politicas: [] });
    renderPanel();

    expect(await screen.findByText('Nenhuma política cadastrada.')).toBeInTheDocument();
  });

  it('quem não é admin vê o motivo e nenhuma consulta é disparada', async () => {
    mockIsAdmin.valor = false;
    renderPanel();

    expect(await screen.findByTestId('retencao-auditoria-sem-permissao')).toHaveTextContent(/administrador/i);
    expect(listar).not.toHaveBeenCalled();
  });
});
