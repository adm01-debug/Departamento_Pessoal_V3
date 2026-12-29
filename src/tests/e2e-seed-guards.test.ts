import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Etapa 286 (TS-22) — trava por teste as barreiras do E2E autenticado, que roda no projeto Supabase de
 * produção porque não existe projeto de teste.
 *
 * Até 27/12/2026 um passo de limpeza apagava a folha e os colaboradores da empresa sintética a cada execução
 * na main, e o passo seguinte os criava de novo. Regra do dono: nada se apaga em produção, nem dado de teste.
 * `ensure-fixtures.mjs` só cria o que falta, então os mesmos registros servem a todas as execuções.
 *
 * Este teste lê os arquivos como texto e reprova a volta de qualquer exclusão, do service_role ou de outra
 * empresa que não a sintética.
 */

const RAIZ = process.cwd();
const CNPJ_RESERVADO = '00000000000191';
const FIXTURES = 'scripts/e2e/ensure-fixtures.mjs';

function ler(relativo: string): string {
  return readFileSync(path.join(RAIZ, relativo), 'utf8');
}

/** Remove comentários para que as guardas julguem código, não documentação. */
function semComentarios(fonte: string): string {
  return fonte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/** Tudo o que o E2E executa contra o banco: os specs e o passo que prepara os dados. */
function arquivosDoE2E(): string[] {
  const specs = readdirSync(path.join(RAIZ, 'e2e'), { recursive: true, encoding: 'utf8' })
    .filter((nome) => /\.(ts|mjs|js)$/.test(nome))
    .map((nome) => `e2e/${nome}`);
  return [...specs, FIXTURES];
}

describe('barreiras do seed E2E', () => {
  it('mantém o CNPJ reservado da empresa sintética', () => {
    expect(semComentarios(ler(FIXTURES))).toContain(`'${CNPJ_RESERVADO}'`);
  });

  it('nunca usa service_role: tudo roda anon sob RLS', () => {
    for (const arquivo of arquivosDoE2E()) {
      const codigo = semComentarios(ler(arquivo));
      expect(codigo, `${arquivo} não pode ler SUPABASE_SERVICE_ROLE_KEY`).not.toMatch(
        /process\.env\.SUPABASE_SERVICE_ROLE_KEY/
      );
      expect(codigo, `${arquivo} não pode instanciar client com service_role`).not.toMatch(/['"]service_role['"]/);
    }
  });

  it('nada do E2E apaga linha do banco de produção', () => {
    const arquivos = arquivosDoE2E();
    expect(arquivos.length).toBeGreaterThan(10);
    for (const arquivo of arquivos) {
      const codigo = semComentarios(ler(arquivo));
      const consultas = codigo.match(/\.from\([^)]*\)[\s\S]{0,200}?\.delete\(|\bDELETE\s+FROM\b|\bTRUNCATE\b/g);
      expect(consultas, `${arquivo} apaga dado em produção`).toBeNull();
    }
  });
});
