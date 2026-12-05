import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import {
  isAdmin,
  pertenceAEmpresa,
  podeGerirRh,
  requireDonoDoColaboradorOuRh,
  requireRh,
  requireSelfOrRh,
  type AdminClient,
} from './authz.ts';

const EMPRESA = '11111111-1111-1111-1111-111111111111';

/**
 * Client falso sem rede: `rpc(fn)` responde pelo mapa `respostas`. A ausência
 * da chave devolve `false`, que é o comportamento do Postgres para o papel
 * sem privilégio — e o que a falha fechada transforma em 403.
 */
function fakeAdmin(respostas: Record<string, boolean | Error>): AdminClient {
  return {
    rpc: async (fn: string) => {
      const r = respostas[fn];
      if (r instanceof Error) throw r;
      return { data: r ?? false, error: null };
    },
  } as unknown as AdminClient;
}

Deno.test('authz: admin global passa em requireRh mesmo sem papel na empresa', async () => {
  const r = await requireRh(fakeAdmin({ pode_gerir_rh_para: false, is_admin: true }), 'u1', EMPRESA);
  assertEquals(r.denied, null);
  assertEquals(r.isAdmin, true);
});

Deno.test('authz: vínculo sozinho NÃO passa em requireRh', async () => {
  const r = await requireRh(
    fakeAdmin({ pode_gerir_rh_para: false, is_admin: false, user_belongs_to_empresa: true }),
    'u1',
    EMPRESA,
  );
  assertEquals(r.denied?.status, 403);
});

Deno.test('authz: requireRh sem empresa devolve 400 e não consulta o banco', async () => {
  let chamou = false;
  const admin = { rpc: async () => { chamou = true; return { data: true, error: null }; } } as unknown as AdminClient;
  const r = await requireRh(admin, 'u1', null);
  assertEquals(r.denied?.status, 400);
  assertEquals(chamou, false);
});

Deno.test('authz: erro de RPC falha fechado em todas as checagens booleanas', async () => {
  const admin = fakeAdmin({
    is_admin: new Error('timeout'),
    pode_gerir_rh_para: new Error('timeout'),
    user_belongs_to_empresa: new Error('timeout'),
  });
  assertEquals(await isAdmin(admin, 'u1'), false);
  assertEquals(await podeGerirRh(admin, 'u1', EMPRESA), false);
  assertEquals(await pertenceAEmpresa(admin, 'u1', EMPRESA), false);
  assertEquals((await requireRh(admin, 'u1', EMPRESA)).denied?.status, 403);
});

Deno.test('authz: dono do colaborador passa, colega não, RH passa', async () => {
  const semPapel = fakeAdmin({ pode_gerir_rh_para: false, is_admin: false, user_belongs_to_empresa: true });
  assertEquals((await requireDonoDoColaboradorOuRh(semPapel, 'u1', 'u1', EMPRESA)).denied, null);
  assertEquals((await requireDonoDoColaboradorOuRh(semPapel, 'colega', 'u1', EMPRESA)).denied?.status, 403);

  const rh = fakeAdmin({ pode_gerir_rh_para: true });
  assertEquals((await requireDonoDoColaboradorOuRh(rh, 'rh-a', null, EMPRESA)).denied, null);
});

Deno.test('authz: requireSelfOrRh autoriza o titular sem consultar papel', async () => {
  let chamou = false;
  const admin = { rpc: async () => { chamou = true; return { data: false, error: null }; } } as unknown as AdminClient;
  assertEquals((await requireSelfOrRh(admin, 'u1', 'u1', EMPRESA)).denied, null);
  assertEquals(chamou, false);
});