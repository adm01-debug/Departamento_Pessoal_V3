// O horário vem de quem disse: escala, jornada ligada, horário próprio ou departamento completo.
// Sem ninguém ter dito, o ponto conta o trabalhado e não gera hora extra nem falta.
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { type Acesso, carregar, chamar, EMPRESA, PESSOA } from '../_shared/supabaseFalso.ts';

const handler = await carregar(() => import('./index.ts'));
const SEG = '2027-01-04', SAB = '2027-01-09', DOM = '2027-01-10', FERIADO = '2027-01-06';
const SEMANA = { expediente_dias: [1, 2, 3, 4, 5], expediente_entrada: '08:00:00', expediente_saida: '18:00:00' };
const COMPLETO = { ...SEMANA, expediente_intervalo_minutos: 72 }; // 8h48 por dia
const SEM_ALMOCO = { ...SEMANA, expediente_intervalo_minutos: null };
const NADA = { expediente_dias: null, expediente_entrada: null, expediente_saida: null, expediente_intervalo_minutos: null };
const DIA_CHEIO = ['08:00', '12:00', '13:12', '18:00']; // 8h48
const DEZ_HORAS = ['07:00', '12:00', '13:00', '18:00'];
const MEIO_DIA = ['08:00', '12:00'];

async function apurar(data: string, horas: string[], departamento: object, pessoa: object = {}, tabelas: Record<string, unknown[]> = {}) {
  const batidas = horas.map((h, i) => ({ id: `b${i}`, colaborador_id: PESSOA, data, hora: `${h}:00`, tipo: i % 2 ? 'saida' : 'entrada', ordem: i + 1, desconsiderada_em: null }));
  const base: Record<string, unknown[]> = {
    colaboradores: [{ id: PESSOA, empresa_id: EMPRESA, user_id: null, departamento: 'Gravação', jornada_semanal: 44, ...pessoa }],
    departamentos: [{ nome: 'gravação ', uf: 'SP', cidade: 'São Paulo', ...departamento }],
    batidas_ponto: batidas, feriados: [{ data: FERIADO, uf: null, cidade: null }], empresas: [{ uf: 'GO', cidade: 'Rio Verde' }], ...tabelas,
  };
  const r = await chamar(handler, {
    papel: 'rh',
    corpo: { empresaId: EMPRESA, colaboradorId: PESSOA, data },
    linhas: (a: Acesso) => a.metodo === 'GET' ? base[a.tabela] ?? [] : a.tabela.startsWith('rpc/') ? null : [{ id: 'r1' }],
  });
  const corpo = r.acessos.find((a) => a.metodo === 'POST' && a.tabela === 'registros_ponto')?.corpo;
  const l = (Array.isArray(corpo) ? corpo[0] : corpo) as Record<string, unknown>;
  return { linha: [l.horas_trabalhadas, l.horas_extras_50, l.horas_extras_100, l.horas_falta, l.atraso_minutos], tabelas: r.tabelas };
}

Deno.test('departamento completo: 8h48 de segunda a sexta', async () => {
  assertEquals((await apurar(SEG, DIA_CHEIO, COMPLETO)).linha, ['08:48', '00:00', '00:00', '00:00', 0]);
  assertEquals((await apurar(SEG, DEZ_HORAS, COMPLETO)).linha, ['10:00', '01:12', '00:00', '00:00', 0]);
  assertEquals((await apurar(SEG, MEIO_DIA, COMPLETO)).linha, ['04:00', '00:00', '00:00', '04:48', 0]);
  assertEquals((await apurar(SAB, MEIO_DIA, COMPLETO)).linha, ['04:00', '00:00', '04:00', '00:00', 0]);
});

Deno.test('jornada semanal própria divide pelos dias do departamento, não por 6', async () => {
  const quarenta = { jornada_semanal: 40 };
  assertEquals((await apurar(SEG, ['08:00', '12:00', '13:00', '17:00'], COMPLETO, quarenta)).linha, ['08:00', '00:00', '00:00', '00:00', 0]);
  assertEquals((await apurar(SEG, MEIO_DIA, COMPLETO, quarenta)).linha[3], '04:00');
});

Deno.test('horário a confirmar: conta o trabalhado, sem hora extra, falta nem atraso, em qualquer dia', async () => {
  for (const depto of [SEM_ALMOCO, NADA]) {
    for (const data of [SEG, SAB, DOM, FERIADO]) {
      assertEquals([data, ...(await apurar(data, DEZ_HORAS, depto)).linha], [data, '10:00', '00:00', '00:00', '00:00', 0]);
      assertEquals([data, ...(await apurar(data, ['09:30', '11:00'], depto)).linha], [data, '01:30', '00:00', '00:00', '00:00', 0]);
    }
  }
});

Deno.test('a jornada de outra pessoa da empresa não vale para quem não tem jornada', async () => {
  const r = await apurar(SEG, DEZ_HORAS, NADA, {}, { jornadas: [{ horario_entrada: '08:00', horario_saida: '14:00', intervalo_minutos: 0 }] });
  assertEquals(r.linha, ['10:00', '00:00', '00:00', '00:00', 0]);
  assertEquals(r.tabelas.filter((t) => t.includes('jornadas')), []);
});

Deno.test('o que é da pessoa vale antes do departamento', async () => {
  const propria = { horario_entrada: '09:00', horario_saida: '16:00', intervalo_minutos: 60 };
  assertEquals((await apurar(SEG, ['09:00', '12:00', '13:00', '16:00'], SEM_ALMOCO, propria)).linha, ['06:00', '00:00', '00:00', '00:00', 0]);
  // sábado: com os dias ditos é folga; sem ninguém ter dito, espera
  assertEquals((await apurar(SAB, MEIO_DIA, SEM_ALMOCO, propria)).linha[2], '04:00');
  assertEquals((await apurar(SAB, MEIO_DIA, NADA, propria)).linha, ['04:00', '00:00', '00:00', '00:00', 0]);
  const ligada = { jornada_id: '55555555-5555-4555-8555-555555555555' };
  const jornadas = [{ horario_entrada: '08:00', horario_saida: '17:00', intervalo_minutos: 60 }];
  assertEquals((await apurar(SEG, DEZ_HORAS, NADA, ligada, { jornadas })).linha, ['10:00', '02:00', '00:00', '00:00', 0]);
  const grade = [{ entrada: '08:00', saida: '12:00', intervalo_inicio: null, intervalo_fim: null, dia_util: true }];
  assertEquals((await apurar(SAB, MEIO_DIA, NADA, ligada, { jornadas_horarios: grade })).linha, ['04:00', '00:00', '00:00', '00:00', 0]);
});
