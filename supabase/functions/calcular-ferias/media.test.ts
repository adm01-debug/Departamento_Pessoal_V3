// Média de horas extras nas férias, com a conta à mão e a função de verdade contra
// um Supabase de mentira. Pessoa e salário fictícios.
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { type Acesso, carregar, chamar, EMPRESA, PESSOA } from '../_shared/supabaseFalso.ts';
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

Deno.test('calcular-ferias: grava o recibo com a média e com os dependentes do cadastro', async () => {
  const { status, json, acessos } = await chamar(handler, {
    papel: 'rh',
    corpo: { salario_base: 3000, dias_ferias: 30, colaborador_id: PESSOA, ferias_id: PESSOA, competencia: '2026-12' },
    linhas: (a: Acesso) => {
      if (a.tabela === 'colaboradores') return [{ empresa_id: EMPRESA, status: 'ativo', jornada_horas_mensais: null }];
      if (a.tabela === 'periodos_aquisitivos') return [{ dias_direito: 30, faltas_periodo: 0, data_inicio: '2025-01-10', data_fim: '2026-01-09', em_dobra: false }];
      if (a.tabela === 'registros_ponto') return Array(60).fill({ horas_extras_50: '02:00:00', horas_extras_100: '00:00:00', he_banco_horas: '00:00:00' });
      return [];
    },
  });
  // Férias 3.214,29 + 1/3 de 1.071,43 = 4.285,72.
  assertEquals([status, json.media_variaveis, json.valor_ferias, json.terco_constitucional, json.bruto], [200, 214.29, 3214.29, 1071.43, 4285.72]);
  const gravado = acessos.find((a) => a.metodo === 'PATCH' && a.tabela === 'ferias')!.corpo as Record<string, number>;
  assertEquals([gravado.valor_ferias, gravado.valor_terco], [3214.29, 1071.43]);
  const ponto = acessos.find((a) => a.tabela === 'registros_ponto')!;
  assertEquals(ponto.filtros.get('aprovado'), 'eq.true');
  assertEquals(acessos.some((a) => a.tabela === 'dependentes' && a.filtros.get('para_irrf') === 'eq.true'), true);
});
