<<<<<<< HEAD
// Roda a função de verdade, contra um Supabase de mentira: 30 dias de férias em
// 01/2027 com a 1ª parcela do 13º. As linhas que o banco gera das férias não entram
// de novo, e quem está com o cadastro em 'ferias' continua na folha.
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { type Acesso, carregar, chamar, EMPRESA, PESSOA } from '../_shared/supabaseFalso.ts';

const funcao = await carregar(() => import('./index.ts'));
// A folha exige o segundo fator: a sessão de mentira ganha um token com `aal2`.
const parte = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '');
const TOKEN = `${parte({ alg: 'HS256' })}.${parte({ sub: 'u', aal: 'aal2' })}.x`;
const handler = (req: Request) => {
  const headers = new Headers(req.headers);
  headers.set('Authorization', `Bearer ${TOKEN}`);
  return funcao(new Request(req, { headers }));
};
const FERIAS = {
  colaborador_id: PESSOA,
  data_inicio: '2027-01-01',
  data_fim: '2027-01-30',
  dias_gozo: 30,
  status: 'aprovada',
  valor_ferias: 3000,
  valor_terco: 1000,
  descontos_inss: 368.58,
  descontos_irrf: 0,
  valor_adiantamento_13: 1500,
  pagamento_confirmado_em: null,
};
const pessoa = { id: PESSOA, nome_completo: 'Pessoa Ficticia', salario_base: 3000, cargo: 'X', jornada_horas_mensais: null };

const LINHA_DAS_FERIAS = {
  colaborador_id: PESSOA,
  valor: 3000,
  origem_ferias_id: 'x',
  rubrica: { codigo: '1050', descricao: 'Férias', tipo: 'provento' },
};

async function calcular(ferias: unknown, lancamentos: unknown[] = [LINHA_DAS_FERIAS]) {
  return await chamar(handler, {
    papel: 'rh',
    corpo: { empresa_id: EMPRESA, competencia: '2027-01' },
    linhas: (a: Acesso) => {
      if (a.tabela === 'colaboradores') return [pessoa];
      if (a.tabela === 'ferias') return [ferias];
      if (a.tabela === 'eventos_variaveis') return lancamentos;
      if (a.tabela.endsWith('qa198_folha_cabecalho')) return { id: 'folha-1' };
      return [];
    },
  });
}

Deno.test('calcular-folha: mês de férias paga só o dia trabalhado e grava os avisos', async () => {
  const { acessos } = await calcular(FERIAS);
  const itens = acessos.find((a) => a.tabela.endsWith('qa198_folha_itens'))!.corpo as { p_itens: Record<string, unknown>[] };
  const [item] = itens.p_itens;
  assertEquals(
    [item.total_proventos, item.total_descontos, item.total_liquido, item.inss_mes, item.irrf_mes, item.fgts_mes],
    [5600, 5512, 88, 380.58, 0, 448],
  );
  const detalhes = item.detalhes as { ferias: unknown; divisor_hora: unknown };
  assertEquals(detalhes.ferias, { dias: 30, semAprovacao: false, semPagamento: true });
  assertEquals(detalhes.divisor_hora, [{ de: '2026-12-16', horas: 210 }]);
  const lidos = acessos.filter((a) => a.tabela === 'colaboradores').map((a) => a.filtros.get('status'));
  assertEquals([...new Set(lidos)], ['in.(ativo,ferias)']);
  // Só empregado: PJ, representante, estagiário e cadastro sem tipo não entram.
  const tipos = acessos.filter((a) => a.tabela === 'colaboradores').map((a) => a.filtros.get('tipo_contrato'));
  assertEquals([...new Set(tipos)], ['in.(clt,temporario,intermitente,aprendiz)']);
});

Deno.test('calcular-folha: férias sem recibo calculado responde 422 e não grava nada', async () => {
  const { status, json, acessos } = await calcular({ ...FERIAS, valor_ferias: 0 });
  assertEquals([status, json.error?.code], [422, 'FERIAS_SEM_RECIBO']);
  assertEquals(acessos.filter((a) => a.tabela.includes('qa198')), []);
});

// `gerar_rubricas_ferias` grava estas linhas no banco. A folha já lê as férias pelo recibo: se somasse as
// linhas também, a pessoa receberia as férias em dobro.
Deno.test('calcular-folha: quem está de férias recebe uma vez só, com ou sem as linhas da contabilidade', async () => {
  const linha = (codigo: string, valor: number, tipo = 'provento', origem_ferias_id: string | null = 'x') => ({
    colaborador_id: PESSOA,
    valor,
    origem_ferias_id,
    rubrica: { codigo, descricao: codigo, tipo },
  });
  const item = async (lancamentos: unknown[]) => {
    const { acessos } = await calcular(FERIAS, lancamentos);
    const { p_itens } = acessos.find((a) => a.tabela.endsWith('qa198_folha_itens'))!.corpo as {
      p_itens: Record<string, unknown>[];
    };
    return p_itens[0];
  };
  const semLinhas = await item([]);
  // Um dia de salário (100), férias (3.000), 1/3 (1.000) e 1ª parcela do 13º (1.500).
  assertEquals(semLinhas.total_proventos, 5600);
  // As linhas que o banco grava para estas férias, uma por valor do recibo.
  const daContabilidade = [
    linha('1050', 3000),
    linha('1051', 1000),
    linha('1054', 368.58, 'desconto'),
    linha('1056', 1500),
  ];
  assertEquals(await item(daContabilidade), semLinhas);
  // Lançamento feito à mão, sem origem nas férias, continua somando.
  assertEquals((await item([...daContabilidade, linha('1200', 50, 'provento', null)])).total_proventos, 5650);
});
||||||| 451674af61
=======
// Roda a função de verdade, contra um Supabase de mentira: 30 dias de férias em
// 01/2027 com a 1ª parcela do 13º. As linhas que o banco gera das férias não entram
// de novo, e quem está com o cadastro em 'ferias' continua na folha.
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { type Acesso, carregar, chamar, EMPRESA, PESSOA } from '../_shared/supabaseFalso.ts';

const funcao = await carregar(() => import('./index.ts'));
// A folha exige o segundo fator: a sessão de mentira ganha um token com `aal2`.
const parte = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '');
const TOKEN = `${parte({ alg: 'HS256' })}.${parte({ sub: 'u', aal: 'aal2' })}.x`;
const handler = (req: Request) => {
  const headers = new Headers(req.headers);
  headers.set('Authorization', `Bearer ${TOKEN}`);
  return funcao(new Request(req, { headers }));
};
const FERIAS = {
  colaborador_id: PESSOA,
  data_inicio: '2027-01-01',
  data_fim: '2027-01-30',
  dias_gozo: 30,
  status: 'aprovada',
  valor_ferias: 3000,
  valor_terco: 1000,
  descontos_inss: 368.58,
  descontos_irrf: 0,
  valor_adiantamento_13: 1500,
  pagamento_confirmado_em: null,
};
const pessoa = { id: PESSOA, nome_completo: 'Pessoa Ficticia', salario_base: 3000, cargo: 'X', jornada_horas_mensais: null };

const LINHA_DAS_FERIAS = {
  colaborador_id: PESSOA,
  valor: 3000,
  origem_ferias_id: 'x',
  rubrica: { codigo: '1050', descricao: 'Férias', tipo: 'provento' },
};

async function calcular(ferias: unknown, lancamentos: unknown[] = [LINHA_DAS_FERIAS]) {
  return await chamar(handler, {
    papel: 'rh',
    corpo: { empresa_id: EMPRESA, competencia: '2027-01' },
    linhas: (a: Acesso) => {
      if (a.tabela === 'colaboradores') return [pessoa];
      if (a.tabela === 'ferias') return [ferias];
      if (a.tabela === 'eventos_variaveis') return lancamentos;
      if (a.tabela.endsWith('qa198_folha_cabecalho')) return { id: 'folha-1' };
      return [];
    },
  });
}

Deno.test('calcular-folha: mês de férias paga só o dia trabalhado e grava os avisos', async () => {
  const { acessos } = await calcular(FERIAS);
  const itens = acessos.find((a) => a.tabela.endsWith('qa198_folha_itens'))!.corpo as { p_itens: Record<string, unknown>[] };
  const [item] = itens.p_itens;
  assertEquals(
    [item.total_proventos, item.total_descontos, item.total_liquido, item.inss_mes, item.irrf_mes, item.fgts_mes],
    [5600, 5512, 88, 380.58, 0, 448],
  );
  const detalhes = item.detalhes as { ferias: unknown; divisor_hora: unknown };
  assertEquals(detalhes.ferias, { dias: 30, semAprovacao: false, semPagamento: true });
  assertEquals(detalhes.divisor_hora, [{ de: '2026-12-16', horas: 210 }]);
  const lidos = acessos.filter((a) => a.tabela === 'colaboradores').map((a) => a.filtros.get('status'));
  assertEquals([...new Set(lidos)], ['in.(ativo,ferias)']);
  // Só empregado: PJ, representante, estagiário e cadastro sem tipo não entram.
  const tipos = acessos.filter((a) => a.tabela === 'colaboradores').map((a) => a.filtros.get('tipo_contrato'));
  assertEquals([...new Set(tipos)], ['in.(clt,temporario,intermitente,aprendiz)']);
});

Deno.test('calcular-folha: férias sem recibo calculado responde 422 e não grava nada', async () => {
  const { status, json, acessos } = await calcular({ ...FERIAS, valor_ferias: 0 });
  assertEquals([status, json.error?.code], [422, 'FERIAS_SEM_RECIBO']);
  assertEquals(acessos.filter((a) => a.tabela.includes('qa198')), []);
});

// A 20261228093000 vai gravar estas linhas para a contabilidade, em entrega posterior. A folha já lê as
// férias pelo recibo: se somasse as linhas também, a pessoa receberia as férias em dobro.
Deno.test('calcular-folha: quem está de férias recebe uma vez só, com ou sem as linhas da contabilidade', async () => {
  const linha = (codigo: string, valor: number, tipo = 'provento', origem_ferias_id: string | null = 'x') => ({
    colaborador_id: PESSOA,
    valor,
    origem_ferias_id,
    rubrica: { codigo, descricao: codigo, tipo },
  });
  const item = async (lancamentos: unknown[]) => {
    const { acessos } = await calcular(FERIAS, lancamentos);
    const { p_itens } = acessos.find((a) => a.tabela.endsWith('qa198_folha_itens'))!.corpo as {
      p_itens: Record<string, unknown>[];
    };
    return p_itens[0];
  };
  const semLinhas = await item([]);
  // Um dia de salário (100), férias (3.000), 1/3 (1.000) e 1ª parcela do 13º (1.500).
  assertEquals(semLinhas.total_proventos, 5600);
  // As linhas que a migration grava para estas férias, uma por valor do recibo.
  const daContabilidade = [
    linha('1050', 3000),
    linha('1051', 1000),
    linha('1054', 368.58, 'desconto'),
    linha('1056', 1500),
  ];
  assertEquals(await item(daContabilidade), semLinhas);
  // Lançamento feito à mão, sem origem nas férias, continua somando.
  assertEquals((await item([...daContabilidade, linha('1200', 50, 'provento', null)])).total_proventos, 5650);
});
>>>>>>> origin/claude/feat-lote3-261229-1055
