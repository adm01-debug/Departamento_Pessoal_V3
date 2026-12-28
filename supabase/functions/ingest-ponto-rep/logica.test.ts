// deno test supabase/functions/ingest-ponto-rep/logica.test.ts
import { assert, assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { apenasSemVinculo, classificaErroVinculo, codigosRemovidos, compararVersao, diasAlterados, envioSchema, podeReconciliar, sha256Hex, tokenPlausivel, paresRemovidos, trazCatalogo, vincular } from './logica.ts';

const func = (extra: Record<string, unknown> = {}) => ({
  codigo: 7, nome: 'A', matricula: null, cpf: null, pis: null, situacao: 'ATIVO',
  empresa_codigo: 1, horario_codigo: 1, data_admissao: null, data_desligamento: null, ...extra,
});
const colab = (id: string, extra: Record<string, unknown> = {}) => ({
  id, cpf: null, pis_pasep: null, matricula: null, ...extra,
});
const dia = (extra: Record<string, unknown> = {}) => ({
  funcionario_codigo: 7, data: '2026-11-20', marcacoes: [], abono: null, abono_negativo: null,
  folga: false, neutro: false, justificativa_abono: null, horario_codigo: 1, hash: 'a'.repeat(64), ...extra,
});
const envio = (extra: Record<string, unknown> = {}) => ({
  versao_coletor: '1.0.1', periodo: { inicio: '2026-10-07', fim: '2026-11-21' }, parte: 1, partes: 1,
  funcionarios: [], justificativas: [], feriados: [], horarios: [], dias: [], ...extra,
});

const feriado = (extra: Record<string, unknown> = {}) => ({
  codigo: 3, nome: 'Natal', data: '2026-12-25', nao_computa_banco_horas: false,
  vinculo_cidade: null, vinculo_departamento: null, vinculo_empresa: null, ...extra,
});
const horario = (extra: Record<string, unknown> = {}) => ({
  codigo: 1, ident: 1, dia_semana: 2,
  pares: [{ entrada: '08:00:00', saida: '12:00:00' }, { entrada: '14:00:00', saida: '18:00:00' }],
  tipo_calculo: 2, tolerancia_falta: '00:10:00', tolerancia_extra: '00:10:00',
  neutro: false, fecha: false, ajuste: false, folga: false, extra: false, ...extra,
});

Deno.test('vincula por CPF mesmo com formatação diferente', () => {
  const v = vincular(func({ cpf: '12345678909' }), [colab('c1', { cpf: '123.456.789-09' }), colab('c2', { cpf: '111' })]);
  assertEquals(v, { colaborador_id: 'c1', metodo: 'cpf' });
});

Deno.test('CPF sem zero à esquerda casa com CPF completo', () => {
  const v = vincular(func({ cpf: '1234567809' }), [colab('c1', { cpf: '012.345.678-09' })]);
  assertEquals(v, { colaborador_id: 'c1', metodo: 'cpf' });
});

Deno.test('sem CPF cai para PIS e depois matrícula', () => {
  assertEquals(vincular(func({ pis: '12045678901' }), [colab('c1', { pis_pasep: '120.45678.90-1' })]),
    { colaborador_id: 'c1', metodo: 'pis' });
  assertEquals(vincular(func({ matricula: ' 0012 ', nome: 'JOSE  da Silva' }), [colab('c1', { matricula: '0012', nome_completo: 'José da Silva' })]),
    { colaborador_id: 'c1', metodo: 'matricula' });
  assertEquals(vincular(func({ matricula: '0012', nome: null, data_admissao: '2024-01-02' }), [colab('c1', { matricula: '0012', data_admissao: '2024-01-02' })]),
    { colaborador_id: 'c1', metodo: 'matricula' });
});

Deno.test('mesma matrícula com CPF ou PIS diferente é outra pessoa', () => {
  const daSede = { matricula: '12', nome: 'Ana Souza', data_admissao: '2024-01-02' };
  const doDp = { matricula: '12', nome_completo: 'Ana Souza', data_admissao: '2024-01-02' };
  assertEquals(vincular(func({ ...daSede, cpf: '12345678909' }), [colab('c1', { ...doDp, cpf: '52998224725' })]), null);
  assertEquals(vincular(func({ ...daSede, pis: '12045678901' }), [colab('c1', { ...doDp, pis_pasep: '12045678902' })]), null);
  // PIS igual com CPF diferente também é contradição: fica para o RH.
  assertEquals(vincular(func({ cpf: '12345678909', pis: '12045678901' }), [colab('c1', { cpf: '52998224725', pis_pasep: '12045678901' })]), null);
});

Deno.test('matrícula sozinha não liga ninguém: precisa de segunda prova', () => {
  assertEquals(vincular(func({ matricula: '12', nome: 'Ana Souza' }), [colab('c1', { matricula: '12', nome_completo: 'Bia Lima' })]), null);
  assertEquals(vincular(func({ matricula: '12', nome: null }), [colab('c1', { matricula: '12' })]), null);
  // Mesma admissão com nome diferente é turma contratada junta, não a mesma pessoa.
  assertEquals(vincular(func({ matricula: '12', nome: 'Ana Souza', data_admissao: '2024-01-02' }),
    [colab('c1', { matricula: '12', nome_completo: 'Bia Lima', data_admissao: '2024-01-02' })]), null);
});

Deno.test('chave ambígua não vincula e não tenta a próxima', () => {
  const v = vincular(func({ cpf: '12345678909', matricula: '9' }),
    [colab('c1', { cpf: '12345678909' }), colab('c2', { cpf: '12345678909', matricula: '9' })]);
  assertEquals(v, null);
});

Deno.test('chave vazia ou zerada não identifica ninguém; nome nunca é usado', () => {
  assertEquals(vincular(func({ cpf: '00000000000' }), [colab('c1', { cpf: '00000000000' })]), null);
  assertEquals(vincular(func({ nome: 'Maria' }), [colab('c1')]), null);
});

Deno.test('só dias com hash diferente ou novos são alterados', () => {
  const recebidos = [dia(), dia({ data: '2026-11-21', hash: 'b'.repeat(64) }), dia({ funcionario_codigo: 8 })];
  const gravados = [
    { funcionario_codigo: 7, data: '2026-11-20', hash_conteudo: 'a'.repeat(64) },
    { funcionario_codigo: 7, data: '2026-11-21', hash_conteudo: 'c'.repeat(64) },
  ];
  assertEquals(diasAlterados(recebidos, gravados).map((d) => `${d.funcionario_codigo}|${d.data}`),
    ['7|2026-11-21', '8|2026-11-20']);
});

Deno.test('contrato aceita o envio do coletor e o sinal de vida vazio', () => {
  assert(envioSchema.safeParse(envio()).success);
  const cheio = envio({
    funcionarios: [func({ cpf: '12345678909' })],
    justificativas: [{ codigo: 1, nome: 'Atestado', considera_normal: true, considera_falta: false }],
    dias: [dia({ marcacoes: [{ pos: 'E1', hora: '07:58:00', data: null, ref: null, obs: null, justificativa: null, equip: 4 }] })],
  });
  assert(envioSchema.safeParse(cheio).success);
});

Deno.test('contrato aceita feriados e jornadas e recusa fora da faixa', () => {
  assert(envioSchema.safeParse(envio({ feriados: [feriado()], horarios: [horario()] })).success);
  // Dia sem jornada (domingo): pares vazio é legítimo.
  assert(envioSchema.safeParse(envio({ horarios: [horario({ pares: [] })] })).success);
  assert(!envioSchema.safeParse(envio({ feriados: [feriado({ data: '25/12/2026' })] })).success);
  assert(!envioSchema.safeParse(envio({ feriados: [feriado({ empresa_id: 'x' })] })).success);
  assert(!envioSchema.safeParse(envio({ horarios: [horario({ dia_semana: 0 })] })).success);
  assert(!envioSchema.safeParse(envio({ horarios: [horario({ dia_semana: 8 })] })).success);
  assert(!envioSchema.safeParse(envio({ horarios: [horario({ pares: [{ entrada: '8h', saida: null }] })] })).success);
});

Deno.test('contrato recusa campo extra, data torta e empresa_id vindo do coletor', () => {
  assert(!envioSchema.safeParse(envio({ empresa_id: 'x' })).success);
  assert(!envioSchema.safeParse(envio({ dias: [dia({ data: '20/11/2026' })] })).success);
  assert(!envioSchema.safeParse(envio({ dias: [dia({ hash: 'curto' })] })).success);
  assert(!envioSchema.safeParse(envio({ dias: [dia({ tipo: 'falta' })] })).success);
});

Deno.test('token: forma mínima e hash', async () => {
  assert(!tokenPlausivel(null));
  assert(!tokenPlausivel('curto'));
  assert(!tokenPlausivel('a'.repeat(31)));
  assert(!tokenPlausivel('com espaco ' + 'a'.repeat(32)));
  assert(tokenPlausivel('a'.repeat(32)));
  assertEquals(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

Deno.test('violacao da unicidade reversa deixa o vinculo pendente em vez de abortar o lote', () => {
  // ux_ponto_rep_funcionarios_colaborador_por_empresa: o colaborador ja esta
  // vinculado a outro funcionario_codigo. E ambiguidade (codigo reaproveitado),
  // nao falha de infra: o lote segue e o funcionario fica pendente.
  assertEquals(classificaErroVinculo({ code: '23505' }), 'ambiguidade');
});

Deno.test('erro que nao e de unicidade aborta o lote', () => {
  assertEquals(classificaErroVinculo({ code: '08006' }), 'abortar');
  assertEquals(classificaErroVinculo({ code: '42501' }), 'abortar');
  assertEquals(classificaErroVinculo({}), 'abortar');
  assertEquals(classificaErroVinculo(null), 'abortar');
});
Deno.test('catalogo que sumiu do AtecSoft e removido do staging', () => {
  // Feriado excluido no AtecSoft: o coletor reenvia so o que existe, e o
  // upsert sozinho deixaria o codigo 3 valendo para sempre.
  assertEquals(codigosRemovidos([{ codigo: 1 }, { codigo: 2 }], [{ codigo: 1 }, { codigo: 2 }, { codigo: 3 }]), [3]);
  // Nada gravado ainda ou mesma lista: nada a remover.
  assertEquals(codigosRemovidos([{ codigo: 1 }], []), []);
  assertEquals(codigosRemovidos([{ codigo: 1 }, { codigo: 2 }], [{ codigo: 2 }, { codigo: 1 }]), []);
  // Catalogo vazio com chave presente: o AtecSoft nao tem mais nenhum feriado.
  assertEquals(codigosRemovidos([], [{ codigo: 3 }, { codigo: 3 }]), [3]);
});

Deno.test('coletor antigo sem as chaves nao apaga o catalogo gravado', () => {
  // O schema transforma a chave ausente em []: confundir isso com "catalogo
  // vazio" apagaria tudo que o coletor 1.0.0 nunca envia.
  assert(!trazCatalogo({ versao_coletor: '1.0.0', dias: [] }, 'feriados'));
  assert(!trazCatalogo({ versao_coletor: '1.0.0' }, 'horarios'));
  assert(trazCatalogo({ feriados: [] }, 'feriados'));
  assert(trazCatalogo(envio(), 'horarios'));
  // Corpo que nao e objeto nao tem catalogo.
  assert(!trazCatalogo(null, 'feriados'));
});

Deno.test('so reconcilia o catalogo quando versao e chave concordam', () => {
  // Nenhuma das duas condicoes basta sozinha. Versao sozinha: o diagnostico de
  // conexao manda 1.0.1 com as chaves vazias sem consultar FERIADO/HORARIO.
  // Chave sozinha: o default do schema inventa [] para coletor 1.0.0.
  assert(!podeReconciliar('1.0.1', { versao_coletor: '1.0.1', dias: [] }, 'feriados'));
  assert(!podeReconciliar('1.0.0', { feriados: [] }, 'feriados'));
  assert(!podeReconciliar('1.0.0', envio(), 'horarios'));
  assert(podeReconciliar('1.0.1', envio(), 'feriados'));
  assert(podeReconciliar('1.0.1', envio(), 'horarios'));
  // Versao posterior continua podendo reconciliar.
  assert(podeReconciliar('1.1.0', envio(), 'horarios'));
  assert(podeReconciliar('2.0.0', envio(), 'feriados'));
});

Deno.test('versao do coletor compara termo a termo, nao como texto', () => {
  // Comparacao de string diria que "1.0.10" < "1.0.9".
  assert(compararVersao('1.0.10', '1.0.9') > 0);
  assert(compararVersao('1.0.0', '1.0.1') < 0);
  assert(compararVersao('1.0.1', '1.0.1') === 0);
  assert(compararVersao('1.0', '1.0.1') < 0);
  // Trecho nao numerico nao derruba a comparacao.
  assert(compararVersao('1.0.1-beta', '1.0.0') > 0);
});

Deno.test('jornada que trocou de dia deixa a linha antiga fora do staging', () => {
  // Uma linha por (codigo, dia_semana): remover so pelo codigo deixaria a
  // jornada antiga valendo e a nova passaria a valer junto.
  const gravados = [{ codigo: 1, dia_semana: 2 }, { codigo: 1, dia_semana: 3 }, { codigo: 2, dia_semana: 1 }];
  assertEquals(paresRemovidos([{ codigo: 1, dia_semana: 2 }, { codigo: 2, dia_semana: 1 }], gravados),
    [{ codigo: 1, dias: [3] }]);
  // Jornada removida por inteiro: todos os dias dela saem.
  assertEquals(paresRemovidos([{ codigo: 1, dia_semana: 2 }], gravados),
    [{ codigo: 1, dias: [3] }, { codigo: 2, dias: [1] }]);
  assertEquals(paresRemovidos(gravados, gravados), []);
  assertEquals(paresRemovidos([], gravados).length, 2);
  // Nada diferente: nenhum delete.
  assertEquals(paresRemovidos([{ codigo: 1, dia_semana: 2 }], [{ codigo: 1, dia_semana: 2 }]), []);
  // Catalogo vazio com chave presente: o AtecSoft nao tem mais nenhuma jornada.
  assertEquals(paresRemovidos([], [{ codigo: 4, dia_semana: 1 }, { codigo: 4, dia_semana: 7 }]), [{ codigo: 4, dias: [1, 7] }]);
});

Deno.test('lote nao regrava vinculo que outra execucao acabou de atribuir', () => {
  // Entre a leitura de `semVinculo` e o upsert em lote, uma execucao
  // concorrente do coletor pode vincular o colaborador. O upsert nao aceita
  // filtro, entao a peneira tem que ocorrer antes; sem ela o `colaborador_id`
  // recem-gravado seria sobrescrito.
  const lote = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assertEquals(apenasSemVinculo(lote, new Set(['a', 'c'])), [{ id: 'a' }, { id: 'c' }]);
  // Ninguem livre: nada a gravar (nao cai no ramo de ambiguidade).
  assertEquals(apenasSemVinculo(lote, new Set()), []);
  // Todos livres: lote passa inteiro.
  assertEquals(apenasSemVinculo(lote, new Set(['a', 'b', 'c'])), lote);
});
