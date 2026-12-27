import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { feriadoValeEm, lugarPorDepartamento } from './feriadoDoLocal.ts';

const RV = { uf: 'GO', cidade: 'Rio Verde' };
const SP = { uf: 'SP', cidade: 'São Paulo' };

Deno.test('feriado por lugar: municipal, estadual, nacional e lugar desconhecido', () => {
  assertEquals([feriadoValeEm(SP, SP), feriadoValeEm(SP, RV)], [true, false]);
  assertEquals([feriadoValeEm({ uf: 'SP', cidade: null }, SP), feriadoValeEm({ uf: 'SP', cidade: null }, RV)], [true, false]);
  assertEquals([feriadoValeEm({ uf: null, cidade: null }, RV), feriadoValeEm(SP, { uf: null, cidade: null })], [true, true]);
  assertEquals(feriadoValeEm(SP, { uf: 'sp ', cidade: ' são paulo' }), true);
  assertEquals(feriadoValeEm(SP, { uf: 'SP', cidade: 'SAO PAULO' }), true);
});

Deno.test('lugar pelo departamento; sem ele, o da empresa', () => {
  const lugar = lugarPorDepartamento([{ nome: 'Gravação', ...SP }, { nome: 'Vendas', uf: null, cidade: null }], RV);
  assertEquals([lugar(' gravação '), lugar('Vendas'), lugar(null)].map((l) => l.cidade), ['São Paulo', 'Rio Verde', 'Rio Verde']);
  assertEquals(lugarPorDepartamento([], null)('x'), { uf: null, cidade: null });
});
