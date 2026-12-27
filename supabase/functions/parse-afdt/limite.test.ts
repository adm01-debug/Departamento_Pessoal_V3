import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { montarArnes, ORIGEM, tokenDeTeste } from '../_shared/contratos/arnes.ts';

const EMPRESA = '11111111-1111-4111-8111-111111111111';
const LINHA = '0000000013040520260800012345678901\r\n';

// Importação já registrada: a edge responde "reused" sem gravar, e o que se testa é só o tamanho.
const arnes = montarArnes({ afdt_importacoes: [{ id: EMPRESA, status: 'concluido' }] }, {});
// O módulo só registra o handler na primeira importação.
const handler = arnes.carregar('parse-afdt');
globalThis.addEventListener('unload', () => arnes.restaurar());

async function importar(megabytes: number): Promise<{ status: number; corpo: Record<string, unknown> }> {
    const executar = await handler;
    const conteudo = LINHA.repeat(Math.floor((megabytes * 1024 * 1024) / LINHA.length));
    const res = await executar(
      new Request('https://contrato-teste.supabase.co/functions/v1/parse-afdt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: ORIGEM,
          Authorization: `Bearer ${tokenDeTeste(crypto.randomUUID())}`,
          Cookie: 'csrf_token=csrf-de-teste',
          'x-csrf-token': 'csrf-de-teste',
        },
        body: JSON.stringify({ conteudo, empresa_id: EMPRESA }),
      }),
    );
    return { status: res.status, corpo: await res.json() };
}

const semSanitizer = { sanitizeOps: false, sanitizeResources: false };

Deno.test({
  name: 'arquivo de quase 3 MB é aceito (antes parava em 256 KB)',
  ...semSanitizer,
  fn: async () => {
    const { status, corpo } = await importar(2.99);
    assertEquals([status, corpo.ok], [200, true]);
  },
});

Deno.test({
  name: 'arquivo acima de 3 MB é recusado com 413',
  ...semSanitizer,
  fn: async () => {
    const { status, corpo } = await importar(3.1);
    assertEquals([status, corpo.code], [413, 'TOO_LARGE']);
  },
});
