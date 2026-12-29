import { beforeEach, describe, expect, it, vi } from 'vitest';

const banco = vi.hoisted(() => ({
  conta: 'u-1' as string | null,
  user_roles: { data: [{ role: 'rh' }] as unknown[] | null, error: null as unknown },
  colaboradores: { data: [] as unknown[] | null, error: null as unknown },
}));
vi.mock('@/integrations/supabase/client', () => {
  const consulta = (tabela: 'user_roles' | 'colaboradores') => {
    const resposta = () => Promise.resolve(banco[tabela]);
    return { select: () => ({ eq: () => Object.assign(resposta(), { limit: resposta }) }) };
  };
  return {
    supabase: {
      from: consulta,
      auth: { getSession: async () => ({ data: { session: banco.conta ? { user: { id: banco.conta } } : null } }) },
    },
  };
});

import { CONTA_SEM_CADASTRO, motivoDeNaoDecidir } from '../quemDecide';

describe('motivoDeNaoDecidir', () => {
  beforeEach(() => {
    banco.conta = 'u-1';
    banco.user_roles = { data: [{ role: 'rh' }], error: null };
    banco.colaboradores = { data: [], error: null };
  });

  it('conta sem cadastro: diz isso e a quem pedir', async () => {
    expect(await motivoDeNaoDecidir('lista')).toBe(CONTA_SEM_CADASTRO);
    expect(CONTA_SEM_CADASTRO).toContain('Peça ao administrador');
  });

  it.each([
    ['a conta tem cadastro', () => (banco.colaboradores = { data: [{ id: 'c-1' }], error: null })],
    [
      'é o administrador, que decide sem a ligação',
      () => (banco.user_roles = { data: [{ role: 'admin' }], error: null }),
    ],
    ['o banco não respondeu', () => (banco.colaboradores = { data: null, error: { message: 'fora' } })],
    ['não há sessão', () => (banco.conta = null)],
  ])('mantém a lista de motivos quando %s', async (_caso, prepara) => {
    prepara();
    expect(await motivoDeNaoDecidir('lista')).toBe('lista');
  });
});
