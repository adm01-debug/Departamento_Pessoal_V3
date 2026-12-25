import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Etapa 286 (TS-22) — trava por teste as barreiras que confinam o E2E
 * autenticado no banco de produção.
 *
 * `e2e/cleanup/seed-cleanup.spec.ts` APAGA registros no projeto Supabase
 * canônico (`frjbfeamybqsejlvmqbl`), porque não existe projeto de teste. O que
 * impede isso de virar acidente não é o Playwright, é um conjunto de cinco
 * convenções escritas em comentário: CNPJ reservado, todo delete filtrado por
 * `empresa_id`, client anon sob RLS (nunca service_role), no-op quando a
 * empresa sintética não existe e o prefixo `[E2E-SEED]` nos colaboradores.
 *
 * Até aqui, remover qualquer uma delas passava verde em todo gate. Este teste
 * lê os dois arquivos como texto e reprova a remoção — é o único jeito de
 * checar isso num PR, já que executar o cleanup de verdade exige justamente o
 * banco de produção que não se quer no CI.
 */

const RAIZ = process.cwd();
const CNPJ_RESERVADO = '00000000000191';
const CLEANUP = 'e2e/cleanup/seed-cleanup.spec.ts';
const FIXTURES = 'scripts/e2e/ensure-fixtures.mjs';

function ler(relativo: string): string {
  return readFileSync(path.join(RAIZ, relativo), 'utf8');
}

/** Remove comentários para que as guardas julguem código, não documentação. */
function semComentarios(fonte: string): string {
  return fonte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe('barreiras do seed E2E', () => {
  it('mantém o CNPJ reservado da empresa sintética nos dois arquivos', () => {
    for (const arquivo of [CLEANUP, FIXTURES]) {
      const codigo = semComentarios(ler(arquivo));
      expect(codigo, `${arquivo} precisa declarar o CNPJ reservado`).toContain(`'${CNPJ_RESERVADO}'`);
    }
  });

  it('nunca usa service_role: o cleanup roda anon sob RLS', () => {
    for (const arquivo of [CLEANUP, FIXTURES]) {
      const codigo = semComentarios(ler(arquivo));
      expect(codigo, `${arquivo} não pode ler SUPABASE_SERVICE_ROLE_KEY`).not.toMatch(
        /process\.env\.SUPABASE_SERVICE_ROLE_KEY/
      );
      expect(codigo, `${arquivo} não pode instanciar client com service_role`).not.toMatch(/['"]service_role['"]/);
    }
  });

  it('filtra todo delete do cleanup por empresa_id da empresa sintética', () => {
    const codigo = semComentarios(ler(CLEANUP));
    const deletes = [...codigo.matchAll(/\.delete\(\)/g)];
    expect(
      deletes.length,
      'o cleanup precisa deletar folhas/colaboradores (senão o spec deixou de limpar)'
    ).toBeGreaterThan(0);

    for (const ocorrencia of deletes) {
      const inicio = ocorrencia.index ?? 0;
      const fim = codigo.indexOf(';', inicio);
      const cadeia = codigo.slice(inicio, fim === -1 ? codigo.length : fim);
      expect(cadeia, `delete sem .eq('empresa_id', ...): ${cadeia.trim()}`).toContain(".eq('empresa_id'");
    }
  });

  it('só deleta depois de resolver a empresa pelo CNPJ reservado', () => {
    const codigo = semComentarios(ler(CLEANUP));
    const posCnpj = codigo.indexOf(`'${CNPJ_RESERVADO}'`);
    const posDelete = codigo.indexOf('.delete()');
    expect(posCnpj).toBeGreaterThan(-1);
    expect(posDelete, 'o CNPJ reservado precisa ser resolvido antes de qualquer delete').toBeGreaterThan(posCnpj);
  });
});
