import { beforeEach, describe, expect, it, vi } from 'vitest';

const banco = vi.hoisted(() => ({
  conta: 'u-1' as string | null,
  papeis: { data: ['rh'] as string[] | null, error: null as unknown },
  colaboradores: { data: [] as unknown[] | null, error: null as unknown },
}));
vi.mock('@/integrations/supabase/client', () => {
  return {
    supabase: {
      rpc: async () => banco.papeis,
      from: () => ({ select: () => ({ eq: () => ({ limit: async () => banco.colaboradores }) }) }),
      auth: { getSession: async () => ({ data: { session: banco.conta ? { user: { id: banco.conta } } : null } }) },
    },
  };
});

import { CONTA_SEM_CADASTRO, motivoDeNaoDecidir } from '../quemDecide';

describe('motivoDeNaoDecidir', () => {
  beforeEach(() => {
    banco.conta = 'u-1';
    banco.papeis = { data: ['rh'], error: null };
    banco.colaboradores = { data: [], error: null };
  });

  it('conta sem cadastro: diz isso e a quem pedir', async () => {
    expect(await motivoDeNaoDecidir('lista')).toBe(CONTA_SEM_CADASTRO);
    expect(CONTA_SEM_CADASTRO).toContain('Peça ao administrador');
  });

  it.each([
    ['a conta tem cadastro', () => (banco.colaboradores = { data: [{ id: 'c-1' }], error: null })],
    ['é o administrador, que decide sem a ligação', () => (banco.papeis = { data: ['admin'], error: null })],
    ['o banco não respondeu', () => (banco.colaboradores = { data: null, error: { message: 'fora' } })],
    ['não há sessão', () => (banco.conta = null)],
  ])('mantém a lista de motivos quando %s', async (_caso, prepara) => {
    prepara();
    expect(await motivoDeNaoDecidir('lista')).toBe('lista');
  });
});
