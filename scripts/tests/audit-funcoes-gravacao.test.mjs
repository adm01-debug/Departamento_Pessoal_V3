import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  PENDENTES,
  argumentosDosTipos,
  colunasDoGatilho,
  conferir,
  funcoesDasMigrations,
  gravacoes,
  lerResposta,
  soAsQueExistem,
  somarColunas,
  tabelasDosTipos,
} from '../audit-funcoes-gravacao.mjs';

const TIPOS = readFileSync('src/integrations/supabase/types.ts', 'utf8');
const migration = (arquivo) => ({ arquivo, sql: readFileSync(`supabase/migrations/${arquivo}`, 'utf8') });
const tabela = (colunas, obrigatorias = []) => ({ colunas: new Set(colunas), obrigatorias: new Set(obrigatorias) });
const motivos = (corpo, tabelas) =>
  conferir([{ nome: 'f', corpo }], new Map(Object.entries(tabelas))).problemas.map((p) => p.motivo);

test('reprova as duas vezes em que bater ponto voltou a gravar em coluna que não existe', () => {
  for (const arquivo of [
    '20260924220000_p0_secdef_authz_remediation.sql',
    '20261215180000_ponto_geofence_no_servidor.sql',
  ]) {
    const { funcoes } = funcoesDasMigrations([migration(arquivo)]);
    const { problemas } = conferir(funcoes, tabelasDosTipos(TIPOS));
    const ponto = problemas.find((p) => p.nome === 'registrar_batida_ponto');
    assert.match(ponto?.motivo ?? '', /audit_sha256, audit_conformidade, metadata/, arquivo);
  }
});

test('vale a última definição: o conserto aprova', () => {
  const arquivos = ['20261215180000_ponto_geofence_no_servidor.sql', '20261227160000_gravacoes_que_falhavam.sql'].map(
    migration
  );
  const { funcoes } = funcoesDasMigrations(arquivos);
  const { problemas, avaliadas } = conferir(funcoes, tabelasDosTipos(TIPOS));
  assert.deepEqual(problemas, []);
  assert.ok(avaliadas > 15);
});

test('lê INSERT, ON CONFLICT, UPDATE com apelido, atribuição dupla e texto com ponto e vírgula', () => {
  const corpo = `BEGIN
    -- INSERT INTO t (comentario) VALUES (1);
    INSERT INTO public.t AS x (a, "b") VALUES ('; UPDATE t SET z = 1', (SELECT 1))
      ON CONFLICT (a) DO UPDATE SET c = EXCLUDED.c, d = x.d + 1 WHERE x.a > 0;
    UPDATE ONLY t AS y SET e = f(1, 2), (g, h) = (1, 2), i[1] = 3 FROM u WHERE y.a = u.a;
    INSERT INTO auth.t (fora) VALUES (1);
  END`;
  assert.deepEqual(
    gravacoes(corpo).map((g) => [g.tipo, g.tabela, g.colunas]),
    [
      ['INSERT', 't', ['a', 'b']],
      ['UPDATE', 't', ['c', 'd']],
      ['UPDATE', 't', ['e', 'g', 'h', 'i']],
    ]
  );
});

test('cobra a coluna obrigatória, menos a que um gatilho preenche', () => {
  const corpo = 'BEGIN INSERT INTO t (a) VALUES (1); END';
  assert.deepEqual(motivos(corpo, { t: tabela(['a', 'b'], ['b']) }), ['coluna obrigatória sem valor: b']);
  assert.deepEqual(
    [...colunasDoGatilho('BEGIN NEW.b := 1; IF NEW.c = 2 THEN NEW.d = 3; END IF; END')].includes('b'),
    true
  );
  const { funcoes, tabelas } = lerResposta({
    colunas: [
      ['t', 'a', false],
      ['t', 'b', true],
    ],
    gatilhos: [['t', 'BEGIN NEW.b := 1; RETURN NEW; END']],
    funcoes: [{ nome: 'f()', corpo }],
  });
  assert.deepEqual(conferir(funcoes, tabelas).problemas, []);
});

test('aceita a coluna que a própria migration cria e a exceção revisada', () => {
  const corpo = 'BEGIN UPDATE t SET nova = 1; END';
  assert.equal(motivos(corpo, { t: tabela(['a']) }).length, 1);
  const tabelas = somarColunas(new Map([['t', tabela(['a'])]]), [
    'ALTER TABLE public.t ADD COLUMN IF NOT EXISTS nova int, ADD CONSTRAINT c CHECK (a > 0);',
  ]);
  assert.deepEqual([...tabelas.get('t').colunas], ['a', 'nova']);
  assert.deepEqual(
    motivos(`BEGIN\n-- audit-funcoes-gravacao: ignorar t tabela temporaria\nUPDATE t SET nova = 1; END`, {
      t: tabela(['a']),
    }),
    []
  );
});

test('versão antiga que o banco não tem mais não conta; função nova, fora dos tipos, conta', () => {
  const tipos = argumentosDosTipos(TIPOS);
  assert.deepEqual([...tipos.get('registrar_auditoria')], [6]);
  const f = (nome, argumentos) => ({ nome, argumentos });
  const todas = [f('registrar_auditoria', 5), f('registrar_auditoria', 6), f('ainda_nao_aplicada', 2)];
  assert.deepEqual(soAsQueExistem(todas, tipos), [todas[1], todas[2]]);
  // sem outra no lugar, a versão diferente dos tipos continua sendo conferida
  assert.deepEqual(soAsQueExistem([f('registrar_auditoria', 5)], tipos), [f('registrar_auditoria', 5)]);
});

test('todo defeito conhecido diz qual PR conserta', () => {
  for (const [nome, pr] of PENDENTES) assert.match(pr, /^#\d+$/, nome);
});
