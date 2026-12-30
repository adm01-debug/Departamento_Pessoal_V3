/**
 * Mapas de acesso às tabelas de domínio (tipo → tabela, colunas, ordenação).
 *
 * Ficam fora do `index.ts` porque ele chama `serve()` no topo: importá-lo num
 * teste derruba o runner (Deno.getEnv sem permissão). Separando, o contrato de
 * nomes de coluna vira testável.
 */

// Tipos suportados
export const SUPPORTED_TYPES = ['cbo', 'cnae', 'irrf', 'inss', 'feriados', 'rubricas'] as const;
export type DomainType = typeof SUPPORTED_TYPES[number];

// Mapeamento de tipo para tabela
export const TABLE_MAP: Record<DomainType, string> = {
  cbo: 'cbo',
  cnae: 'cnae',
  irrf: 'faixas_irrf',
  inss: 'faixas_inss',
  feriados: 'feriados',
  rubricas: 'rubricas_folha',
};

// Colunas por tabela — nomes REAIS do schema de produção.
//
// `feriados` e `rubricas_folha` pediam `nome/municipio/estado` e `natureza`,
// que nunca existiram: a edge respondia 500 em `?type=feriados` e
// `?type=rubricas` (verificado ao vivo em 18/12/2026). O schema tem
// `descricao/cidade/uf` e `natureza_rubrica`.
export const COLUMNS_MAP: Record<DomainType, string> = {
  cbo: 'codigo, descricao, grupo',
  cnae: 'codigo, descricao, subclasse',
  irrf: 'ano, faixa, limite, aliquota, deducao',
  inss: 'ano, faixa, limite, aliquota, teto',
  feriados: 'data, descricao, tipo, cidade, uf',
  rubricas: 'codigo, descricao, tipo, natureza_rubrica',
};

// Coluna de ordenação por tabela — faixas_irrf/faixas_inss não têm `codigo`.
export const ORDER_MAP: Record<DomainType, string> = {
  cbo: 'codigo',
  cnae: 'codigo',
  irrf: 'id',
  inss: 'id',
  feriados: 'data',
  rubricas: 'codigo',
};

// Tipos cuja tabela guarda um exercicio por linha (20261214210000 acrescentou
// a coluna `ano` em faixas_irrf/faixas_inss). Para eles o `ano` vindo do front
// vira filtro no servidor; nos demais é ignorado.
export const ANO_COLUNA: Partial<Record<DomainType, true>> = { irrf: true, inss: true };
