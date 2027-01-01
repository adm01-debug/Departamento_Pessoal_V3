// E028 — tela e funções leem a MESMA fonte (`_shared/tabelasLegais.ts`) e
// chegam ao mesmo número para 01/2027; o aviso de INSS provisório sai daqui.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  POLITICA_SEM_TABELA,
  SALARIO_MINIMO,
  salarioMinimo,
  tabelaIrrf,
  tabelaInss,
  tabelaSalarioFamilia,
  conferirTabelas,
  avisoProvisorio,
} from '../../../supabase/functions/_shared/tabelasLegais';
import {
  conferirTabelas as conferirTela,
  salarioMinimo as minimoTela,
  avisoProvisorio as avisoTela,
} from '../tabelas';
import { tabelaIRRF as irrfTela, tabelaINSS as inssTela } from '../impostos';

const RAIZ = process.cwd();
const ler = (rel: string) => readFileSync(join(RAIZ, rel), 'utf8');

function arquivos(dir: string, filtro: (f: string) => boolean): string[] {
  const saida: string[] = [];
  for (const nome of readdirSync(join(RAIZ, dir))) {
    const rel = `${dir}/${nome}`;
    if (statSync(join(RAIZ, rel)).isDirectory()) saida.push(...arquivos(rel, filtro));
    else if (filtro(nome)) saida.push(rel);
  }
  return saida;
}

describe('E028 — fonte única', () => {
  it('tela e função reexportam o MESMO arquivo de `_shared/tabelasLegais.ts`', () => {
    expect(ler('src/calculators/tabelas.ts')).toContain("from '../../supabase/functions/_shared/tabelasLegais'");
    expect(ler('supabase/functions/calcular-folha/index.ts')).toContain("from '../_shared/tabelasLegais.ts'");
    expect(existsSync(join(RAIZ, 'supabase/functions/_shared/tabelasLegais.ts'))).toBe(true);
  });

  it('nenhum outro arquivo de produção copia os números legais de 2027', () => {
    const copias: string[] = [];
    for (const rel of [
      ...arquivos('src', (f) => /\.(ts|tsx)$/.test(f) && !/__tests__|\.test\./.test(f)),
      ...arquivos('supabase/functions', (f) => /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f)),
    ]) {
      const texto = ler(rel);
      if (rel.endsWith('tabelasLegais.ts')) continue;
      if (/\b1743\b|13\.219|salario.?minimo.*2027/i.test(texto) && !/tabela/i.test(texto)) copias.push(rel);
    }
    expect(copias).toEqual([]);
  });

  it('salário mínimo de 2027 é 1.743 na fonte e no atalho da tela', () => {
    expect(salarioMinimo('2027-01')).toBe(1743);
    expect(minimoTela('2027-01')).toBe(1743);
    expect(SALARIO_MINIMO.find((v) => v.de === '2027-01-01')).toMatchObject({ valor: 1743 });
    expect(SALARIO_MINIMO.find((v) => v.de === '2027-01-01')?.norma).toMatch(/13\.219/);
  });

  it('IRRF da tela é o mesmo objeto da fonte; 2027 herda a última tabela publicada', () => {
    expect(irrfTela('2027-01')).toBe(tabelaIrrf('2027-01'));
    expect(tabelaIrrf('2027-01')).toEqual(tabelaIrrf('2026-12'));
    expect(inssTela('2027-01')).toBe(tabelaInss('2027-01'));
    expect(tabelaSalarioFamilia('2027-01')).toEqual(tabelaSalarioFamilia('2026-12'));
  });

  it('aviso de INSS 2026 provisório vale para 01/2027 e é a mesma frase na tela e na função', () => {
    expect(POLITICA_SEM_TABELA).toBe('provisoria');
    expect(tabelaInss('2027-01').teto).toBeGreaterThan(0);
    expect(conferirTabelas('2027-01')).toEqual(['INSS', 'salário-família']);
    expect(conferirTela('2027-01')).toEqual(conferirTabelas('2027-01'));
    const frase = avisoProvisorio(['INSS']);
    expect(avisoTela(['INSS'])).toBe(frase);
    expect(frase).toContain('PROVISÓRIO');
    expect(frase).toContain('INSS');
  });
});
