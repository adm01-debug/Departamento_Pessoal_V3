import { describe, it, expect, vi } from 'vitest';
import { createSupabaseMock, type SupabaseMock } from '@/test/supabaseMock';

// Etapa 279: o mock global aceita qualquer tabela e qualquer coluna, então um
// erro de contrato com o banco (nome de coluna errado) passa verde. Aqui o
// mock canônico roda em modo `strict`, validando contra o mapa gerado de
// `types.ts` (src/schemas/tableColumns.ts).
const { mock } = await vi.hoisted(async () => {
  const { createSupabaseMock } = await import('@/test/supabaseMock');
  const mock = createSupabaseMock({ strict: true });
  return { mock: mock as SupabaseMock };
});

vi.mock('@/integrations/supabase/client', () => ({
  supabase: mock,
  default: mock,
}));

vi.mock('@/services/loggerService', () => ({
  loggerService: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

import { departamentoService } from '../departamentoService';

/**
 * Encadeamento cru do builder: o mock é um Proxy que aceita qualquer método do
 * PostgREST, e o objetivo aqui é justamente provar o que acontece com nomes
 * inválidos. `as unknown as SupabaseMock` no factory não ajuda — o tipo `from`
 * continua `vi.fn`. O contrato mínimo abaixo cobre só os métodos exercitados,
 * sem recair em `any` (o ratchet E51-029 não aceita `any` em testes).
 */
type BuilderCru = {
  from: (tabela: string) => {
    select: (spec: string) => { then: () => unknown; eq: (coluna: string, valor: string) => unknown };
    eq: (coluna: string, valor: string) => unknown;
    order: (spec: string) => unknown;
  };
};

const q = mock as unknown as BuilderCru;

describe('departamentoService (mock strict)', () => {
  it('lista departamentos com query aderente ao schema', async () => {
    await expect(departamentoService.listar({ empresaId: 'emp-1', pageSize: 10 })).resolves.toEqual(
      expect.objectContaining({ data: [] })
    );
  });

  it('recusa tabela que não existe no schema', () => {
    expect(() => q.from('colaboradores_xyz')).toThrow(/tabela desconhecida "colaboradores_xyz"/);
  });

  it('recusa coluna que não existe na tabela', () => {
    expect(() => q.from('departamentos').select('id, nome_xyz').then()).toThrow(/coluna desconhecida em select/);
    expect(() => q.from('departamentos').eq('empresa_xyz', 'emp-1')).toThrow(/empresa_xyz/);
    expect(() => q.from('departamentos').order('nome_xyz.desc')).toThrow(/nome_xyz/);
  });

  it('aceita embed, alias, `*` e sufixo de ordenação', () => {
    expect(() => q.from('departamentos').select('*')).not.toThrow();
    expect(() => q.from('departamentos').select('id, rotulo:nome, pai:departamento_pai_id(nome)')).not.toThrow();
    expect(() => q.from('departamentos').order('nome.desc.nullslast')).not.toThrow();
  });
});

describe('modo strict — tabela fora do mapa gerado (view)', () => {
  it('declarar a view em `tables` desliga a validação de coluna, igual a validateTablePayload', async () => {
    // `v_colaboradores_pii_projetada` é view e não entra em TABLE_COLUMNS:
    // mesmo contrato fail-open de `validateTablePayload` (src/schemas/validate.ts).
    const view = createSupabaseMock({
      strict: true,
      tables: { v_colaboradores_pii_projetada: { data: [], error: null, count: 7 } },
    });
    const builder = view.from('v_colaboradores_pii_projetada') as unknown as {
      select: (spec: string) => unknown;
    };
    expect(() => builder.select('coluna_que_nao_esta_no_mapa')).not.toThrow();
    expect(view.from).toHaveBeenCalledWith('v_colaboradores_pii_projetada');
  });
});
