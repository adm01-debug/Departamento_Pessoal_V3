import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { montarHolerite, montarHoleriteDoItem } from './montar.ts';

Deno.test('holerite reproduces the persisted folha events, not a recalculation', () => {
  const doc = montarHoleriteDoItem({
    salario_base: 3000,
    total_proventos: 3200,
    total_descontos: 500,
    total_liquido: 2700,
    inss_mes: 280,
    irrf_mes: 120,
    fgts_mes: 240,
    detalhes: {
      detalheEventos: [
        { codigo: '001', descricao: 'Salario Base', tipo: 'provento', valor: 3000 },
        { codigo: '120', descricao: 'Horas Extras 50%', tipo: 'provento', valor: 200 },
        { codigo: '101', descricao: 'INSS', tipo: 'desconto', valor: 280 },
        { codigo: '102', descricao: 'IRRF', tipo: 'desconto', valor: 120 },
        { codigo: '150', descricao: 'Vale Transporte', tipo: 'desconto', valor: 100 },
      ],
    },
  });

  assertEquals(doc.proventos.map((p) => p.codigo), ['001', '120']);
  assertEquals(doc.proventos[1].valor, 200);
  assertEquals(doc.descontos.map((d) => d.codigo), ['101', '102', '150']);
  assertEquals(doc.totais.totalProventos, 3200);
  assertEquals(doc.totais.totalDescontos, 500);
  assertEquals(doc.totais.liquido, 2700);
  // FGTS é informativo (8% do empregador), nunca desconto do colaborador.
  assertEquals(doc.totais.fgts, 240);
  assertEquals(doc.descontos.some((d) => d.descricao.toUpperCase().includes('FGTS')), false);
});

Deno.test('holerite without persisted events falls back to the item totals', () => {
  const doc = montarHoleriteDoItem({
    salario_base: 2500,
    total_proventos: 2500,
    total_descontos: 200,
    total_liquido: 2300,
    inss_mes: 200,
    irrf_mes: 0,
    fgts_mes: 200,
    detalhes: null,
  });

  assertEquals(doc.proventos.length, 1);
  assertEquals(doc.proventos[0].valor, 2500);
  assertEquals(doc.descontos.length, 1);
  assertEquals(doc.descontos[0].valor, 200);
  assertEquals(doc.totais.liquido, 2300);
  assertEquals(doc.totais.baseINSS, 2500);
  assertEquals(doc.totais.baseIRRF, 2300);
});

Deno.test('holerite ignores zeroed and negative events and keeps totals consistent', () => {
  const doc = montarHoleriteDoItem({
    salario_base: 1000,
    total_proventos: 1000,
    total_descontos: 0,
    total_liquido: 1000,
    inss_mes: 0,
    irrf_mes: 0,
    fgts_mes: 80,
    detalhes: {
      detalheEventos: [
        { codigo: '001', descricao: 'Salario Base', tipo: 'provento', valor: 1000 },
        { codigo: '900', descricao: 'Evento zerado', tipo: 'provento', valor: 0 },
      ],
    },
  });

  assertEquals(doc.proventos.map((p) => p.codigo), ['001']);
  assertEquals(doc.descontos, []);
  assertEquals(doc.totais.liquido, 1000);
  assertEquals(doc.totais.fgts, 80);
});

Deno.test('holerite prefers the canonical holerites mirror bases over the item', () => {
  const doc = montarHolerite(
    {
      salario_base: 3000,
      total_proventos: 3200,
      total_descontos: 500,
      total_liquido: 2700,
      inss_mes: 280,
      irrf_mes: 120,
      fgts_mes: 240,
      detalhes: { detalheEventos: [{ codigo: '101', descricao: 'INSS', tipo: 'desconto', valor: 280 }] },
    },
    {
      total_proventos: 3200,
      total_descontos: 512.34,
      liquido: 2687.66,
      base_inss: 3100,
      base_irrf: 2820,
      base_fgts: 3200,
      valor_inss: 285.11,
      valor_irrf: 112.34,
      valor_fgts: 256,
    },
  );

  // Bases e valores do espelho vencem: é o que `fechar-folha` audita e paga.
  assertEquals(doc.totais.totalDescontos, 512.34);
  assertEquals(doc.totais.liquido, 2687.66);
  assertEquals(doc.totais.fgts, 256);
  assertEquals(doc.totais.baseINSS, 3100);
  assertEquals(doc.totais.baseIRRF, 2820);
  assertEquals(doc.totais.baseFGTS, 3200);
});

Deno.test('holerite falls back to the item when the mirror row is absent', () => {
  const doc = montarHolerite({
    salario_base: 1500,
    total_proventos: 1500,
    total_descontos: 113.85,
    total_liquido: 1386.15,
    inss_mes: 113.85,
    irrf_mes: 0,
    fgts_mes: 120,
    detalhes: null,
  });

  assertEquals(doc.totais.liquido, 1386.15);
  assertEquals(doc.totais.fgts, 120);
  assertEquals(doc.totais.baseINSS, 1500);
  assertEquals(doc.totais.baseIRRF, 1386.15);
});
Deno.test('holerite referencia os dias com marcacao apenas na rubrica de salario base', () => {
  const doc = montarHoleriteDoItem(
    {
      salario_base: 3000,
      total_proventos: 3200,
      total_descontos: 280,
      total_liquido: 2920,
      inss_mes: 280,
      irrf_mes: 0,
      fgts_mes: 240,
      detalhes: {
        detalheEventos: [
          { codigo: '1000', descricao: 'Salario Base', tipo: 'provento', valor: 3000 },
          { codigo: '120', descricao: 'Horas Extras 50%', tipo: 'provento', valor: 200 },
          { codigo: '101', descricao: 'INSS', tipo: 'desconto', valor: 280 },
        ],
      },
    },
    22,
  );

  const salario = doc.proventos.find((p) => p.codigo === '1000');
  assertEquals(salario?.referencia, 22);
  assertEquals(doc.proventos.find((p) => p.codigo === '120')?.referencia, null);
  assertEquals(doc.descontos.find((d) => d.codigo === '101')?.referencia, null);
});

Deno.test('holerite keeps referencia null when no dias com marcacao is supplied', () => {
  const doc = montarHoleriteDoItem({
    salario_base: 2000,
    total_proventos: 2000,
    total_descontos: 0,
    total_liquido: 2000,
    inss_mes: 0,
    irrf_mes: 0,
    fgts_mes: 160,
    detalhes: {
      detalheEventos: [{ codigo: '1000', descricao: 'Salario Base', tipo: 'provento', valor: 2000 }],
    },
  });

  assertEquals(doc.proventos[0].referencia, null);
});
