// Média de horas extras nas férias, com a conta à mão e a função de verdade contra
// um Supabase de mentira. Pessoa e salário fictícios.
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { type Acesso, carregar, chamar, EMPRESA, PESSOA, USUARIO } from '../_shared/supabaseFalso.ts';
import { mediaHorasFerias } from '../_shared/mediaHorasFerias.ts';

const BASE = { valorHora: 3000 / 210, percentualNoturno: 20, inicio: '2026-01-10', fim: '2027-01-09', hoje: '2027-02-01' };

Deno.test('média: horas do período, com o valor da hora de hoje, por 12 meses', () => {
  // 120 h a 50% no ano: 3.000 ÷ 210 × 1,5 × 120 ÷ 12 = 214,29.
  assertEquals(mediaHorasFerias({ ...BASE, dias: Array(60).fill({ horas_extras_50: '02:00:00', horas_extras_100: '00:00:00' }) }), 214.29);
  // 24 h a 100%: 3.000 ÷ 210 × 2 × 24 ÷ 12 = 57,14. 70 h noturnas: × 60/52,5 × 20% ÷ 12 = 19,05.
  assertEquals(mediaHorasFerias({ ...BASE, dias: Array(12).fill({ horas_extras_50: null, horas_extras_100: '02:00:00' }) }), 57.14);
  assertEquals(mediaHorasFerias({ ...BASE, dias: Array(10).fill({ horas_extras_50: '00:00:00', horas_noturnas: '07:00:00' }) }), 19.05);
});

Deno.test('média: período ainda aberto divide pelos meses decorridos; banco de horas não entra', () => {
  // 6 meses, 12 h a 50%: 3.000 ÷ 210 × 1,5 × 12 ÷ 6 = 42,86.
  const dias = Array(6).fill({ horas_extras_50: '02:00:00' });
  assertEquals(mediaHorasFerias({ ...BASE, dias, hoje: '2026-07-09' }), 42.86);
  assertEquals(mediaHorasFerias({ ...BASE, dias: [{ horas_extras: '05:00:00', horas_extras_50: '00:00:00', he_banco_horas: '05:00:00' }] }), 0);
  assertEquals(mediaHorasFerias({ ...BASE, dias: [] }), 0);
});

const handler = await carregar(() => import('./index.ts'));

const PERIODO = { dias_direito: 30, faltas_periodo: 0, data_inicio: '2025-01-10', data_fim: '2026-01-09', em_dobra: false };
type Caso = { periodo?: unknown; primeiroPonto?: string | null; semAprovar?: number; horas?: unknown; falhaEm?: string };
const calcular = (p: Caso = {}) =>
  chamar(handler, {
    papel: 'rh',
    corpo: { salario_base: 3000, dias_ferias: 30, colaborador_id: PESSOA, ferias_id: PESSOA, competencia: '2026-12', ...(p.horas ? { horas_sem_ponto: p.horas } : {}) },
    falhaEm: p.falhaEm,
    linhas: (a: Acesso) => {
      if (a.tabela === 'colaboradores') return [{ empresa_id: EMPRESA, status: 'ativo', jornada_horas_mensais: null }];
      if (a.tabela === 'periodos_aquisitivos') return p.periodo === null ? [] : [{ ...PERIODO, ...(p.periodo as object) }];
      if (a.tabela === 'registros_ponto' && a.filtros.get('select') === 'data') return p.primeiroPonto === null ? [] : [{ data: p.primeiroPonto ?? '2025-01-10' }];
      if (a.tabela === 'registros_ponto') {
        const dia = { horas_extras_50: '02:00:00', horas_extras_100: '00:00:00', he_banco_horas: '00:00:00' };
        return [...Array(p.primeiroPonto === null ? 0 : 60).fill({ ...dia, aprovado: true }), ...Array(p.semAprovar ?? 0).fill({ ...dia, aprovado: false })];
      }
      return [];
    },
  });
const gravou = (acessos: Acesso[]) => acessos.find((a) => a.metodo === 'PATCH' && a.tabela === 'ferias')?.corpo as Record<string, number> | undefined;

Deno.test('calcular-ferias: grava o recibo com a média e com os dependentes do cadastro', async () => {
  const { status, json, acessos } = await calcular();
  // Férias 3.214,29 + 1/3 de 1.071,43 = 4.285,72.
  assertEquals([status, json.media_variaveis, json.valor_ferias, json.terco_constitucional, json.bruto], [200, 214.29, 3214.29, 1071.43, 4285.72]);
  assertEquals([gravou(acessos)?.valor_ferias, gravou(acessos)?.valor_terco], [3214.29, 1071.43]);
  assertEquals([json.meses_sem_ponto, json.dias_sem_aprovar], [0, 0]);
  assertEquals(acessos.some((a) => a.tabela === 'dependentes' && a.filtros.get('para_irrf') === 'eq.true'), true);
});

// Em dobra e com hora extra, o certo é 8.571,44. Com a leitura do período falhando
// calada, gravava 4.000,00 e respondia que deu certo.
for (const falhaEm of ['periodos_aquisitivos', 'registros_ponto', 'parametros_fiscais', 'configuracoes', 'dependentes']) {
  Deno.test(`calcular-ferias: falha ao ler ${falhaEm} não grava recibo`, async () => {
    const { status, acessos } = await calcular({ periodo: { em_dobra: true }, falhaEm });
    assertEquals([status, gravou(acessos)], [500, undefined]);
  });
}

Deno.test('calcular-ferias: em dobra, com tudo lido, grava 8.571,44', async () => {
  const { acessos } = await calcular({ periodo: { em_dobra: true } });
  assertEquals(gravou(acessos)?.valor_total, 8571.44);
});

Deno.test('calcular-ferias: sem período aquisitivo não grava recibo', async () => {
  const { status, json, acessos } = await calcular({ periodo: null });
  assertEquals([status, json.error?.code, gravou(acessos)], [422, 'PERIODO_NAO_ENCONTRADO', undefined]);
});

const NENHUMA = { he50: 0, he100: 0, noturno: 0 };
const registro = (acessos: Acesso[]) =>
  acessos.map((a) => a.corpo as { dados_novos?: Record<string, unknown> } | null).find((c) => c?.dados_novos?.evento === 'horas_sem_ponto');

Deno.test('calcular-ferias: faltando meses de ponto, pede as horas e não grava', async () => {
  const { status, json, acessos } = await calcular({ primeiroPonto: '2025-07-14', semAprovar: 3 });
  assertEquals([status, json.error?.code, gravou(acessos)], [422, 'PONTO_INCOMPLETO', undefined]);
  assertEquals(
    json.error.message,
    'O ponto desta pessoa começa em 14/07/2025: faltam as horas de 6 mês(es) do período de 10/01/2025 a 09/01/2026. Há também 3 dia(s) de ponto sem aprovação, fora da média.',
  );
});

Deno.test('calcular-ferias: horas informadas entram na média e ficam registradas em nome de quem informou', async () => {
  const { json, acessos } = await calcular({ primeiroPonto: '2025-07-14', horas: { he50: 60, he100: 0, noturno: 0 } });
  // (120 h + 60 h) × 1,5 × 14,2857 ÷ 12 = 321,43.
  assertEquals([json.media_variaveis, json.meses_sem_ponto], [321.43, 6]);
  const linha = registro(acessos) as unknown as Record<string, unknown>;
  assertEquals([linha.registro_id, linha.user_id], [PESSOA, USUARIO.rh]);
  assertEquals(linha.dados_novos, { evento: 'horas_sem_ponto', empresa_id: EMPRESA, meses: 6, ponto_desde: '2025-07-14', he50: 60, he100: 0, noturno: 0 });
});

Deno.test('calcular-ferias: zero informado vale como resposta', async () => {
  const { status, json, acessos } = await calcular({ primeiroPonto: null, horas: NENHUMA });
  assertEquals([status, json.media_variaveis, json.meses_sem_ponto, gravou(acessos)?.valor_total], [200, 0, 12, 4000]);
});

Deno.test('calcular-ferias: sem conseguir registrar quem informou, não grava', async () => {
  const { status, acessos } = await calcular({ primeiroPonto: null, horas: NENHUMA, falhaEm: 'audit_log' });
  assertEquals([status, gravou(acessos)], [500, undefined]);
});

Deno.test('calcular-ferias: ponto que começa no dia útil seguinte não pede nada', async () => {
  const { status, json } = await calcular({ primeiroPonto: '2025-01-13', semAprovar: 2 });
  assertEquals([status, json.media_variaveis, json.meses_sem_ponto, json.dias_sem_aprovar], [200, 214.29, 0, 2]);
});
