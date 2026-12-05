import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * GUARDA: a secret key do Metabase NUNCA pode ir para o bundle do navegador.
 *
 * `src/services/metabaseService.ts` lia `import.meta.env.VITE_METABASE_SECRET_KEY`
 * no cliente (:75). Tudo que começa com `VITE_` é embutido no JS publicado —
 * qualquer visitante leria a chave e poderia assinar embed de qualquer
 * dashboard. O arquivo não tinha nenhum consumidor; a assinatura real vive na
 * edge `supabase/functions/metabase-embed`, que é quem detém o segredo.
 */
const raiz = resolve(import.meta.dirname, '../../..');

describe('Metabase — segredo fora do bundle', () => {
  it('o service orfão que lia VITE_METABASE_SECRET_KEY foi removido', () => {
    expect(existsSync(resolve(raiz, 'src/services/metabaseService.ts'))).toBe(false);
  });

  it('nenhum arquivo de src/ lê VITE_METABASE_SECRET_KEY', () => {
    const ofensores: string[] = [];
    const varrer = (dir: string) => {
      for (const entrada of readdirSync(dir, { withFileTypes: true })) {
        const caminho = resolve(dir, entrada.name);
        if (entrada.isDirectory()) varrer(caminho);
        else if (/\.(ts|tsx)$/.test(entrada.name) && entrada.name !== 'metabaseSemSegredoNoBundle.test.ts')
          if (readFileSync(caminho, 'utf8').includes('VITE_METABASE_SECRET_KEY')) ofensores.push(caminho);
      }
    };
    varrer(resolve(raiz, 'src'));
    expect(ofensores).toEqual([]);
  });
});
