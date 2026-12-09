import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { admissaoIdDoPath, autorizarLeituraDeDocumento, resolverDonoDoArquivo, type AdminLike } from './authz.ts';

const EMPRESA_A = '11111111-1111-1111-1111-111111111111';
const EMPRESA_B = '22222222-2222-2222-2222-222222222222';
const ADMISSAO = '33333333-3333-3333-3333-333333333333';

type Dados = Record<string, Record<string, unknown> | null>;

/**
 * Client falso: `from(tabela).select().eq(coluna, valor).maybeSingle()` devolve
 * a linha de `Dados[tabela][valor]` e `rpc` responde pelo mapa de `rpcRespostas`.
 * Nenhuma chamada de rede — o teste roda no gate sem banco.
 */
function fakeAdmin(dados: Dados, rpcRespostas: Record<string, boolean>): AdminLike {
  return {
    from(tabela: string) {
      return {
        select() {
          return {
            eq(_coluna: string, valor: string) {
              return {
                maybeSingle: async () => {
                  const tabelaDados = dados[tabela] ?? {};
                  return { data: tabelaDados[valor] ?? null, error: null };
                },
              };
            },
          };
        },
      };
    },
    rpc: async (fn: string) => ({ data: rpcRespostas[fn] ?? false, error: null }),
  } as unknown as AdminLike;
}

Deno.test('OCR: caminho de documento da própria empresa com usuário de RH é autorizado', async () => {
  const admin = fakeAdmin(
    { documentos: { [`${EMPRESA_A}/rg.pdf`]: { empresa_id: EMPRESA_A, colaborador_id: 'c1' } } },
    { pode_gerir_rh_para: true },
  );

  const r = await autorizarLeituraDeDocumento(admin, 'rh-a', 'documentos', `${EMPRESA_A}/rg.pdf`);

  assertEquals(r.denied, null);
});

Deno.test('OCR: caminho de documento de OUTRA empresa é recusado com 403', async () => {
  const admin = fakeAdmin(
    { documentos: { [`${EMPRESA_B}/rg.pdf`]: { empresa_id: EMPRESA_B, colaborador_id: 'c9' } } },
    { pode_gerir_rh_para: false, is_admin: false },
  );

  const r = await autorizarLeituraDeDocumento(admin, 'rh-a', 'documentos', `${EMPRESA_B}/rg.pdf`);

  assertEquals(r.denied?.status, 403);
});

Deno.test('OCR: sem RH na empresa da linha, mesmo com o documento registrado, é 403', async () => {
  const admin = fakeAdmin(
    { documentos: { [`${EMPRESA_A}/rg.pdf`]: { empresa_id: EMPRESA_A, colaborador_id: 'c1' } } },
    { pode_gerir_rh_para: false, is_admin: false },
  );

  const r = await autorizarLeituraDeDocumento(admin, 'estagiario', 'documentos', `${EMPRESA_A}/rg.pdf`);

  assertEquals(r.denied?.status, 403);
});

Deno.test('OCR: caminho que não resolve empresa nenhuma é 403 (fail-closed)', async () => {
  const admin = fakeAdmin({}, { pode_gerir_rh_para: true });

  const semEmpresa = await resolverDonoDoArquivo(admin, 'documentos', 'rg-sem-prefixo.pdf');
  const linhaInexistente = await resolverDonoDoArquivo(admin, 'documentos', `${EMPRESA_A}/fantasma.pdf`);

  assertEquals(semEmpresa.ok, false);
  assertEquals(semEmpresa.ok === false && semEmpresa.status, 403);
  assertEquals(linhaInexistente.ok, false);
});

Deno.test('OCR: bucket fora da allowlist é recusado', async () => {
  const admin = fakeAdmin({}, { pode_gerir_rh_para: true });

  const r = await resolverDonoDoArquivo(admin, 'avatars', `${EMPRESA_A}/foto.png`);

  assertEquals(r.ok, false);
});

Deno.test('OCR: caminho de admissão é resolvido pela empresa da admissão (RH autorizado)', async () => {
  const admin = fakeAdmin(
    { admissoes: { [ADMISSAO]: { empresa_id: EMPRESA_A } } },
    { pode_gerir_rh_para: true },
  );

  const legado = await autorizarLeituraDeDocumento(admin, 'rh-a', 'documentos-admissao', `admissao_${ADMISSAO}/rg.pdf`);
  const vigente = await autorizarLeituraDeDocumento(
    admin,
    'rh-a',
    'documentos-admissao',
    `${EMPRESA_A}/admissao/${ADMISSAO}/rg.pdf`,
  );

  assertEquals(legado.denied, null);
  assertEquals(vigente.denied, null);
});

Deno.test('OCR: caminho de admissão de outra empresa é 403 mesmo para RH da própria empresa', async () => {
  const admin = fakeAdmin(
    { admissoes: { [ADMISSAO]: { empresa_id: EMPRESA_B } } },
    { pode_gerir_rh_para: false, is_admin: false },
  );

  const r = await autorizarLeituraDeDocumento(
    admin,
    'rh-a',
    'documentos-admissao',
    `${EMPRESA_A}/admissao/${ADMISSAO}/rg.pdf`,
  );

  assertEquals(r.denied?.status, 403);
});

Deno.test('OCR: usuário sem RH e sem vínculo com a admissão é 403', async () => {
  // Produção conferida: `admissoes` não guarda usuário do Auth que enviou o
  // documento (o candidato não autentica), então não existe atalho de dono.
  const admin = fakeAdmin(
    { admissoes: { [ADMISSAO]: { empresa_id: EMPRESA_A } } },
    { pode_gerir_rh_para: false, is_admin: false },
  );

  const r = await autorizarLeituraDeDocumento(
    admin,
    'candidato-1',
    'documentos-admissao',
    `${EMPRESA_A}/admissao/${ADMISSAO}/rg.pdf`,
  );

  assertEquals(r.denied?.status, 403);
});

Deno.test('OCR: admissão inexistente ou caminho não reconhecido é 403', async () => {
  const admin = fakeAdmin({}, { pode_gerir_rh_para: true });

  const inexistente = await resolverDonoDoArquivo(admin, 'documentos-admissao', `admissao_${ADMISSAO}/rg.pdf`);
  const semId = await resolverDonoDoArquivo(admin, 'documentos-admissao', `${EMPRESA_A}/qualquer/rg.pdf`);

  assertEquals(inexistente.ok, false);
  assertEquals(semId.ok, false);
});

Deno.test('OCR: caminho com .. é recusado antes de qualquer consulta', async () => {
  const admin = fakeAdmin({}, { pode_gerir_rh_para: true });

  const r = await resolverDonoDoArquivo(admin, 'documentos', `${EMPRESA_A}/../${EMPRESA_B}/rg.pdf`);

  assertEquals(r.ok, false);
  assertEquals(r.ok === false && r.status, 400);
});

Deno.test('OCR: extração do admissao_id reconhece os dois formatos de caminho', () => {
  assertEquals(admissaoIdDoPath(`admissao_${ADMISSAO}/rg.pdf`), ADMISSAO);
  assertEquals(admissaoIdDoPath(`${EMPRESA_A}/admissao/${ADMISSAO}/rg.pdf`), ADMISSAO);
  assertEquals(admissaoIdDoPath(`${EMPRESA_A}/outro/rg.pdf`), null);
});