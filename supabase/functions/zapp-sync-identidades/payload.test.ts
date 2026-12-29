import { assertEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import {
  emBlocos,
  lerRecibo,
  montarEspelho,
  montarGrupo,
  montarLote,
} from './payload.ts';

const base = {
  id: 'c1',
  nome_completo: 'Fulano de Tal',
  email: 'fulano@promobrindes.com.br',
  whatsapp: '(11) 99999-8888',
};

Deno.test('colaborador ativo vai com id do DP, e-mail e telefone em digitos', () => {
  assertEquals(montarEspelho(base), {
    dp_colaborador_id: 'c1',
    email: 'fulano@promobrindes.com.br',
    full_name: 'Fulano de Tal',
    phone: '11999998888',
    active: true,
  });
});

Deno.test('e-mail corporativo tem precedencia sobre o pessoal', () => {
  const linha = montarEspelho({
    ...base,
    email: null,
    email_corporativo: ' Fulano.Corp@promobrindes.com.br ',
    email_pessoal: 'fulano@gmail.com',
  });
  assertEquals(linha?.email, 'fulano.corp@promobrindes.com.br');
});

Deno.test('colaborador desligado vai como active=false e nada e apagado', () => {
  assertEquals(montarEspelho({ ...base, status: 'desligado' })?.active, false);
  assertEquals(montarEspelho({ ...base, status: 'ativo', data_desligamento: '2020-01-31' })?.active, false);
  // ferias e afastado seguem ativos; desligamento com data futura (aviso previo) tambem.
  assertEquals(montarEspelho({ ...base, status: 'ferias' })?.active, true);
  assertEquals(montarEspelho({ ...base, status: 'afastado' })?.active, true);
  assertEquals(montarEspelho({ ...base, status: 'ativo', data_desligamento: '2999-12-31' })?.active, true);
});

Deno.test('sem e-mail o colaborador fica fora do lote e e reportado', () => {
  const { linhas, semEmail } = montarLote([
    base,
    { id: 'c2', nome_completo: 'Sem Mail', email: 'invalido' },
  ]);
  assertEquals(linhas.map((l) => l.dp_colaborador_id), ['c1']);
  assertEquals(semEmail, ['c2']);
});

Deno.test('numero de teste (11 99000-xxxx e 11 3333-xxxx) nunca vai ao Zapp, em nenhum campo', () => {
  // como a base esta hoje: celular e fixo de exemplo -> nenhum telefone enviado.
  assertEquals(montarEspelho({ ...base, whatsapp: null, celular: '(11) 99000-1005', telefone: '(11) 3333-1005' })?.phone, undefined);
  assertEquals(montarEspelho({ ...base, whatsapp: null, celular: '(11) 99000-1234', telefone: '5511990001234' })?.phone, undefined);
  assertEquals(montarEspelho({ ...base, whatsapp: '11 99000-0001', celular: null, telefone: null })?.phone, undefined);
  // numero real em outro campo continua indo; o de teste e pulado.
  assertEquals(montarEspelho({ ...base, whatsapp: '(11) 99000-1234', celular: '(11) 98765-4321', telefone: null })?.phone, '11987654321');
});

Deno.test('telefone invalido nao entra no espelho', () => {
  assertEquals(montarEspelho({ ...base, email_corporativo: 'a@b.com', whatsapp: '123', celular: '', telefone: '' })?.phone, undefined);
});

Deno.test('time sem grupo_key nao entra no espelho de grupos', () => {
  assertEquals(montarGrupo({ id: 't1', nome: 'Comercial', grupo_key: '  ' }), null);
  assertEquals(montarGrupo({ id: 't2', nome: 'Comercial', grupo_key: 'Comercial Promo' }), {
    project: 'departamento_pessoal',
    group_key: 'Comercial Promo',
    display_name: 'Comercial',
    active: true,
  });
});

Deno.test('blocos respeitam o limite de 200 do contrato', () => {
  const blocos = emBlocos(Array.from({ length: 401 }, (_, i) => i));
  assertEquals(blocos.map((b) => b.length), [200, 200, 1]);
});

Deno.test('recibo: ok do Zapp conta espelhados; erro vira motivo legivel', () => {
  assertEquals(lerRecibo(200, JSON.stringify({ ok: true, mirrored: 3, skipped: 1 })), {
    ok: true,
    espelhados: 3,
    pulados: 1,
  });
  assertEquals(lerRecibo(400, JSON.stringify({ ok: false, error: 'project invalido' })), {
    ok: false,
    motivo: 'project invalido',
  });
  assertEquals(lerRecibo(502, '<html>'), { ok: false, motivo: 'zapp respondeu 502' });
});
