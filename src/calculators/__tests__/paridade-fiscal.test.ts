// Etapa 113 do QA — guarda contra a sexta cópia da tabela de INSS/IRRF.
// O repositório já teve cinco implementações de IRRF e duas de INSS; o par
// canônico é src/calculators/tabelas.ts ↔ supabase/functions/_shared/{inss,irrf}.ts.
// Duas garantias: (a) front e edge calculam igual; (b) nenhum outro arquivo de
// edge contém os literais da tabela.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { calcularINSS, calcularIRRF } from '../impostos';
import { calcularINSS as edgeINSS } from '../../../supabase/functions/_shared/inss.ts';
import { calcIRRF as edgeIRRF } from '../../../supabase/functions/_shared/irrf.ts';

const RAIZ = join(process.cwd(), 'supabase', 'functions');
const PERMITIDOS = new Set([
  join(RAIZ, '_shared', 'inss.ts'),
  join(RAIZ, '_shared', 'irrf.ts'),
  join(RAIZ, '_shared', 'inss.test.ts'),
  join(RAIZ, '_shared', 'irrf.test.ts'),
]);

// Literais que só existem na tabela canônica (faixas e deduções do IRRF/INSS).
const LITERAIS_PROIBIDOS = ['2259.2', '225_920', '2428.8', '189.59', '564.80', '56_480'];

function arquivosTs(dir: string): string[] {
  const saida: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) saida.push(...arquivosTs(caminho));
    else if (nome.endsWith('.ts') || nome.endsWith('.tsx')) saida.push(caminho);
  }
  return saida;
}

describe('paridade fiscal front × edge (INSS e IRRF)', () => {
  const bases = [0, 1, 1302, 1518, 1621, 2000, 2259.2, 2259.21, 2428.8, 2428.81, 2826.65, 2826.66, 3000, 3500, 3751.05, 3751.06, 4000, 4664.68, 4664.69, 5000, 6000, 7786.02, 8157.41, 10000, 20000];
  const anos = ['2025', '2026'];
  const dependentes = [0, 1, 2, 3];

  for (const ano of anos) {
    for (const base of bases) {
      it(`${ano} · INSS base ${base} fecha com a edge`, () => {
        expect(calcularINSS(base, Number(ano))).toBeCloseTo(edgeINSS(base, `${ano}-06`), 2);
      });
    }
    for (const dep of dependentes) {
      it(`${ano} · IRRF base 5000 com ${dep} dependentes fecha com a edge`, () => {
        expect(calcularIRRF(5000, dep, 0, false, Number(ano))).toBeCloseTo(
          edgeIRRF(5000, dep, `${ano}-06`),
          2
        );
      });
    }
  }

  it('IRRF fecha com a edge nas fronteiras de faixa (2 dependentes)', () => {
    for (const base of bases.map((b) => b + 500)) {
      expect(calcularIRRF(base, 2, 0, false, 2026)).toBeCloseTo(edgeIRRF(base, 2, '2026-06'), 2);
    }
  });
});

describe('nenhuma cópia da tabela de imposto fora dos módulos canônicos', () => {
  it('as edges não repetem as faixas de INSS/IRRF', () => {
    const infratores = arquivosTs(RAIZ)
      .filter((caminho) => !PERMITIDOS.has(caminho))
      .filter((caminho) => {
        const texto = readFileSync(caminho, 'utf8');
        return LITERAIS_PROIBIDOS.some((lit) => texto.includes(lit));
      })
      .map((caminho) => relative(process.cwd(), caminho));

    expect(
      infratores,
      `Tabela de imposto copiada em: ${infratores.join(', ')} — importe \`_shared/irrf.ts\`/\`_shared/inss.ts\`, não copie a tabela`
    ).toEqual([]);
  });
});
