// E028: o holerite leva o aviso de PROVISÓRIO quando a folha usou a última
// tabela publicada, e não leva quando a competência tinha tabela oficial.
import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { avisoDoItem, type ItemFolhaPersistido } from './montar.ts';

const item = (tabelas_provisorias?: string[]): ItemFolhaPersistido => ({
  salario_base: 3000,
  total_proventos: 3000,
  total_descontos: 300,
  total_liquido: 2700,
  detalhes: {
    detalheEventos: [
      { codigo: '001', descricao: 'Salario Base', tipo: 'provento', valor: 3000 },
      { codigo: '101', descricao: 'INSS', tipo: 'desconto', valor: 300 },
    ],
    ...(tabelas_provisorias ? { tabelas_provisorias } : {}),
  },
});

Deno.test('E028: folha de 01/2027 calculada com a tabela provisória leva o aviso ao holerite', () => {
  assertEquals(
    avisoDoItem(item(['INSS', 'salário-família'])),
    'PROVISÓRIO: calculado com a última tabela publicada de INSS e salário-família. ' +
      'Será recalculado quando sair a tabela oficial.',
  );
});

Deno.test('E028: competência com tabela oficial não leva aviso', () => {
  assertEquals(avisoDoItem(item()), null);
  assertEquals(avisoDoItem(item([])), null);
});
