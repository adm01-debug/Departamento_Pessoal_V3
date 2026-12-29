// Uma pessoa de cada unidade, com as mesmas 10 horas extras, no mês de cada feriado
// municipal ou estadual: o descanso remunerado só conta o feriado de onde ela trabalha.
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { type Acesso, carregar, chamar, EMPRESA, PESSOA } from '../_shared/supabaseFalso.ts';

const funcao = await carregar(() => import('./index.ts'));
const parte = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '');
const TOKEN = `${parte({ alg: 'HS256' })}.${parte({ sub: 'u', aal: 'aal2' })}.x`;
const handler = (req: Request) => {
  const headers = new Headers(req.headers);
  headers.set('Authorization', `Bearer ${TOKEN}`);
  return funcao(new Request(req, { headers }));
};
const OUTRA = '44444444-4444-4444-8444-444444444444';
const RV = { uf: 'GO', cidade: 'Rio Verde' };
const SP = { uf: 'SP', cidade: 'São Paulo' };
const FERIADOS = [
  { data: '2027-01-20', ...RV }, { data: '2027-01-25', ...SP }, { data: '2027-05-27', ...SP },
  { data: '2027-07-09', uf: 'SP', cidade: null }, { data: '2027-08-05', ...RV },
].map((f) => ({ ...f, empresa_id: EMPRESA }));
const pessoa = (id: string, departamento: string) => ({ id, nome_completo: departamento, salario_base: 4200, cargo: 'X', departamento, jornada_horas_mensais: null });

async function extrasComDescanso(competencia: string) {
  const { acessos } = await chamar(handler, {
    papel: 'rh',
    corpo: { empresa_id: EMPRESA, competencia },
    linhas: (a: Acesso) => {
      if (['GET', 'HEAD'].includes(a.metodo)) {
        if (a.tabela === 'colaboradores') return [pessoa(PESSOA, 'Vendas'), pessoa(OUTRA, 'Gravação')];
        if (a.tabela === 'departamentos') return [{ nome: 'Vendas', ...RV }, { nome: 'Gravação', ...SP }];
        if (a.tabela === 'empresas') return [RV];
        if (a.tabela === 'feriados') {
          const [de, ate] = a.filtros.getAll('data').map((v) => v.slice(4));
          return FERIADOS.filter((f) => f.data >= de && f.data <= ate);
        }
        if (a.tabela === 'registros_ponto') {
          return [PESSOA, OUTRA].map((colaborador_id) => ({ colaborador_id, data: `${competencia}-12`, horas_extras: '10:00', horas_extras_50: '10:00', horas_extras_100: '00:00' }));
        }
      }
      return a.tabela.endsWith('qa198_folha_cabecalho') ? { id: 'folha-1' } : [];
    },
  });
  const itens = acessos.find((a) => a.tabela.endsWith('qa198_folha_itens'))!.corpo as { p_itens: { colaborador_id: string; total_proventos: number }[] };
  return [PESSOA, OUTRA].map((id) => Math.round((itens.p_itens.find((i) => i.colaborador_id === id)!.total_proventos - 4200) * 100) / 100);
}

Deno.test('calcular-folha: descanso remunerado de Rio Verde e de São Paulo, mês a mês', async () => {
  // 4200 / 210 = R$ 20 a hora; 10 horas a 50% = R$ 300. Descanso = 300 / dias úteis × dias de descanso.
  const com = (uteis: number, descanso: number) => Math.round((300 + Math.round((300 / uteis) * descanso * 100) / 100) * 100) / 100;
  for (
    const [mes, rv, sp] of [
      ['2027-01', com(25, 6), com(25, 6)], // cada um com o seu, e não os dois
      ['2027-05', com(26, 5), com(25, 6)],
      ['2027-07', com(27, 4), com(26, 5)],
      ['2027-08', com(25, 6), com(26, 5)],
    ] as const
  ) assertEquals([mes, ...(await extrasComDescanso(mes))], [mes, rv, sp]);
});
