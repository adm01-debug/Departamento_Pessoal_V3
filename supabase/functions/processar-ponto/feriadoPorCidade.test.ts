import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { type Acesso, carregar, chamar, EMPRESA, PESSOA } from '../_shared/supabaseFalso.ts';

const handler = await carregar(() => import('./index.ts'));
const RV = { uf: 'GO', cidade: 'Rio Verde' };
const SP = { uf: 'SP', cidade: 'São Paulo' };
const FERIADOS = [
  { data: '2027-01-20', ...RV }, { data: '2027-01-25', ...SP }, { data: '2027-05-27', ...SP },
  { data: '2027-07-09', uf: 'SP', cidade: null }, { data: '2027-08-05', ...RV }, { data: '2027-02-09', uf: null, cidade: null },
];

/** Oito horas trabalhadas no dia: em feriado de onde a pessoa trabalha, tudo é 100%. */
async function apurar(departamento: string, data: string, troca: (a: Acesso) => unknown = () => undefined) {
  const pessoa = { id: PESSOA, empresa_id: EMPRESA, user_id: null, departamento, horario_entrada: '08:00', horario_saida: '17:00', intervalo_minutos: 60 };
  const batidas = [['08:00:00', 'entrada'], ['12:00:00', 'saida'], ['13:00:00', 'entrada'], ['17:00:00', 'saida']]
    .map(([hora, tipo], i) => ({ id: `b${i}`, colaborador_id: PESSOA, empresa_id: EMPRESA, data, hora, tipo, ordem: i + 1, desconsiderada_em: null }));
  const tabelas: Record<string, unknown[]> = {
    colaboradores: [pessoa], batidas_ponto: batidas, feriados: FERIADOS, empresas: [RV],
    departamentos: [{ nome: 'Vendas', ...RV }, { nome: 'Gravação', ...SP }],
  };
  const r = await chamar(handler, {
    papel: 'rh',
    corpo: { empresaId: EMPRESA, colaboradorId: PESSOA, data },
    linhas: (a) => troca(a) ?? (a.metodo === 'GET' ? tabelas[a.tabela] ?? [] : a.tabela.startsWith('rpc/') ? null : [{ id: 'r1' }]),
  });
  const gravado = r.acessos.find((a) => a.metodo === 'POST' && a.tabela === 'registros_ponto')?.corpo;
  const linha = (Array.isArray(gravado) ? gravado[0] : gravado) as { horas_extras_100?: string } | undefined;
  return { status: r.status, he100: linha?.horas_extras_100 ?? null, gravou: Boolean(linha) };
}

Deno.test('ponto: feriado paga 100% só na cidade dele, nas cinco datas', async () => {
  const cheio = '08:00:00', nada = '00:00:00';
  for (
    const [data, rv, sp] of [
      ['2027-01-20', cheio, nada], ['2027-01-25', nada, cheio], ['2027-05-27', nada, cheio],
      ['2027-07-09', nada, cheio], ['2027-08-05', cheio, nada], ['2027-02-09', cheio, cheio], ['2027-02-10', nada, nada],
    ]
  ) {
    const [a, b] = [await apurar('Vendas', data), await apurar('gravação ', data)];
    assertEquals([data, a.status, a.he100, b.he100], [data, 200, rv, sp]);
  }
});

Deno.test('ponto: departamento sem cidade usa a da empresa', async () => {
  assertEquals((await apurar('Departamento novo', '2027-08-05')).he100, '08:00:00');
  assertEquals((await apurar('Departamento novo', '2027-07-09')).he100, '00:00:00');
});

Deno.test('ponto: sem conseguir ler os feriados, não apura', async () => {
  const r = await apurar('Vendas', '2027-08-05', (a) =>
    a.tabela === 'feriados' ? Response.json({ message: 'indisponível' }, { status: 500 }) : undefined);
  assertEquals([r.status >= 400, r.gravou], [true, false]);
});
