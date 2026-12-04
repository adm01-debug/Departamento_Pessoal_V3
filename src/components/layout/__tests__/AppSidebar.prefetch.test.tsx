// Etapa 105 do QA: nao deixar voltar um prefetch que nao busca nada (chave sem
// queryFn nao emite requisicao e só finge otimizar).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = readFileSync(resolve(__dirname, '../AppSidebar.tsx'), 'utf-8');

describe('prefetch do menu (Etapa 105)', () => {
  it('não tem prefetchQuery sem queryFn', () => {
    expect(src).not.toContain('prefetchQuery');
  });

  it('registra no código por que foi removido', () => {
    expect(src).toContain('Etapa 105 do QA');
  });
});
