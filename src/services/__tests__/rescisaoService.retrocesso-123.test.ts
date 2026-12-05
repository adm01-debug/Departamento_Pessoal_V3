import { describe, it, expect, vi, beforeEach } from 'vitest';

// Etapa 123 do QA: validarTransicao só barrava pular etapa para frente. Um
// desligamento já em 'concluido' ou 'pagamento' podia ser arrastado de volta
// para uma etapa anterior, reabrindo efeitos já praticados. E o espelho de
// status em workflow-status.ts listava 7 dos 13 valores do CHECK do banco.

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...a: unknown[]) => mockFrom(...a),
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' } } }) },
    rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
    functions: { invoke: vi.fn() },
  },
}));

import { rescisaoService } from '../rescisaoService';
import { DESLIGAMENTO_STATUS, DESLIGAMENTO_ETAPA, FOLHA_STATUS } from '@/constants/workflow-status';
import { folhaSchema } from '@/schemas/folha';

const EMPRESA_ID = 'emp-1';

function chainAtual(etapa: string | null, status = 'em_andamento') {
  const single = vi.fn().mockResolvedValue({ data: { etapa, status }, error: null });
  const eq2 = vi.fn().mockReturnValue({ single });
  const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
  const select = vi.fn().mockReturnValue({ eq: eq1 });
  return { select };
}

beforeEach(() => {
  mockFrom.mockReset();
});

describe('rescisaoService — retrocesso de etapa (etapa 123)', () => {
  it('recusa voltar de etapa concluída para etapa anterior', async () => {
    mockFrom.mockReturnValue(chainAtual('concluido'));
    const erro = await rescisaoService
      .validarTransicao('d-1', 'comunicacao', EMPRESA_ID)
      .then(() => null)
      .catch((e: Error) => e);
    expect(erro?.message).toMatch(/Retrocesso bloqueado/);
  });

  it('recusa voltar de pagamento para cálculo da rescisão', async () => {
    mockFrom.mockReturnValue(chainAtual('pagamento'));
    const erro = await rescisaoService
      .validarTransicao('d-1', 'calculo_rescisao', EMPRESA_ID)
      .then(() => null)
      .catch((e: Error) => e);
    expect(erro?.message).toMatch(/Retrocesso bloqueado/);
  });

  it('continua aceitando o avanço de uma etapa', async () => {
    mockFrom.mockReturnValue(chainAtual('pagamento', 'calculado'));
    await expect(rescisaoService.validarTransicao('d-1', 'homologacao', EMPRESA_ID)).resolves.toBe(true);
  });

  it('continua aceitando regravar a mesma etapa (idempotência)', async () => {
    mockFrom.mockReturnValue(chainAtual('documentacao'));
    await expect(rescisaoService.validarTransicao('d-1', 'documentacao', EMPRESA_ID)).resolves.toBe(true);
  });
});

describe('vocabulário espelhado do banco (etapa 123)', () => {
  // Valores lidos de supabase/baseline/20260831_canonical/canonical_schema.sql:6939-6940.
  const CHECK_STATUS_DESLIGAMENTO = [
    'rascunho',
    'pendente',
    'em_andamento',
    'aguardando_aprovacao',
    'aprovado',
    'rejeitado',
    'calculado',
    'em_homologacao',
    'homologado',
    'pago',
    'concluido',
    'finalizado',
    'cancelado',
  ];
  const CHECK_ETAPA_DESLIGAMENTO = [
    'iniciado',
    'comunicacao',
    'documentacao',
    'calculo_rescisao',
    'pagamento',
    'homologacao',
    'esocial',
    'devolucao_equipamentos',
    'revogacao_acessos',
    'concluido',
  ];

  it('DESLIGAMENTO_STATUS tem exatamente os 13 valores do CHECK', () => {
    expect([...DESLIGAMENTO_STATUS].sort()).toEqual([...CHECK_STATUS_DESLIGAMENTO].sort());
  });

  it('DESLIGAMENTO_ETAPA tem exatamente os 10 valores do CHECK', () => {
    expect([...DESLIGAMENTO_ETAPA].sort()).toEqual([...CHECK_ETAPA_DESLIGAMENTO].sort());
  });

  it('FOLHA_STATUS centraliza os quatro estados e o schema os aceita', () => {
    expect([...FOLHA_STATUS]).toEqual(['aberta', 'calculada', 'fechada', 'paga']);
    for (const status of FOLHA_STATUS) {
      expect(folhaSchema.parse({ competencia: '2026-01', status }).status).toBe(status);
    }
    expect(folhaSchema.safeParse({ competencia: '2026-01', status: 'inexistente' }).success).toBe(false);
  });
});
