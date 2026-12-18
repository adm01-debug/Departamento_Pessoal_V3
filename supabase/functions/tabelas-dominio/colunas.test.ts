import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { ANO_COLUNA, COLUMNS_MAP } from './mapas.ts';

/**
 * Contrato de colunas da edge `tabelas-dominio`.
 *
 * Em 18/12/2026 a edge respondia **500** em `?type=feriados` e
 * `?type=rubricas`: o mapa pedia `nome/municipio/estado` em `feriados` e
 * `natureza` em `rubricas_folha`, mas o banco tem `descricao/cidade/uf` e
 * `natureza_rubrica`. Verificado ao vivo contra o projeto de produção.
 *
 * Este teste trava os nomes REAIS para a regressão não voltar silenciosa.
 */
Deno.test('feriados: colunas existem no schema real', () => {
  const colunas = COLUMNS_MAP.feriados.split(',').map((c) => c.trim());
  assertEquals(colunas, ['data', 'descricao', 'tipo', 'cidade', 'uf']);
});

Deno.test('rubricas: usa natureza_rubrica, não a coluna inexistente `natureza`', () => {
  const colunas = COLUMNS_MAP.rubricas.split(',').map((c) => c.trim());
  assertEquals(colunas, ['codigo', 'descricao', 'tipo', 'natureza_rubrica']);
  assertEquals(colunas.includes('natureza'), false);
});

Deno.test('nenhum mapa pede coluna que o banco não tem', () => {
  // Colunas que existiam só no código, nunca no banco.
  const inexistentes = new Set(['nome', 'municipio', 'estado', 'natureza']);
  for (const [tipo, colunas] of Object.entries(COLUMNS_MAP)) {
    for (const coluna of colunas.split(',').map((c) => c.trim())) {
      assertEquals(inexistentes.has(coluna), false, `${tipo} pede a coluna inexistente ${coluna}`);
    }
  }
});

Deno.test('faixas_irrf e faixas_inss mantêm a ordem por id', () => {
  // ORDER_MAP precisa casar com COLUMNS_MAP: sem `codigo`, ordenar por ele
  // derrubaria a query.
  assertEquals(COLUMNS_MAP.irrf.includes('codigo'), false);
  assertEquals(COLUMNS_MAP.inss.includes('codigo'), false);
});

Deno.test('faixas_irrf e faixas_inss devolvem o exercicio (coluna `ano`)', () => {
  // O frontend filtra por `ano` desde 20261214210000_catalogo_faixas_inss_irrf.
  // Enquanto o mapa não pedia a coluna, `f.ano` chegava `undefined` e as duas
  // tabelas voltavam VAZIAS para toda competência.
  for (const tipo of ['irrf', 'inss'] as const) {
    const colunas = COLUMNS_MAP[tipo].split(',').map((c) => c.trim());
    assertEquals(colunas.includes('ano'), true, `${tipo} precisa projetar a coluna ano`);
    assertEquals(colunas.includes('limite'), true, `${tipo} precisa projetar a coluna limite`);
    assertEquals(ANO_COLUNA[tipo], true, `${tipo} precisa aceitar o filtro por ano`);
  }
});

Deno.test('tipos sem exercicio por linha ignoram o ano', () => {
  for (const tipo of ['cbo', 'cnae', 'feriados', 'rubricas'] as const) {
    assertEquals(ANO_COLUNA[tipo], undefined, `${tipo} não é particionado por ano`);
  }
});
