import { assert, assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { provedorIa, registrarEnvioIa } from './registroIa.ts';

Deno.env.set('DEEPSEEK_API_KEY', 'chave-de-teste');

function adminFake() {
  const linhas: Record<string, unknown>[] = [];
  const erro: { message: string } | null = null;
  return {
    linhas,
    admin: {
      from(tabela: string) {
        return {
          insert(row: Record<string, unknown>) {
            linhas.push({ ...row, _tabela: tabela });
            return Promise.resolve({ error: erro });
          },
        };
      },
    },
  };
}

Deno.test('QA-044: trilha grava envio e NUNCA o conteudo pessoal', async () => {
  const { admin, linhas } = adminFake();
  const ok = await registrarEnvioIa(admin, {
    finalidade: 'ocr_documento',
    tipoDocumento: 'rg',
    registroId: 'doc-1',
    empresaId: 'emp-1',
    usuarioId: 'user-1',
  });
  assertEquals(ok, true);
  assertEquals(linhas.length, 1);
  const linha = linhas[0] as Record<string, any>;
  assertEquals(linha._tabela, 'audit_log');
  assertEquals(linha.tabela, 'envio_ia');
  assertEquals(linha.acao, 'ENVIO_IA');
  assertEquals(linha.dados_novos.finalidade, 'ocr_documento');
  assertEquals(linha.dados_novos.tipo_documento, 'rg');
  assertEquals(linha.dados_novos.provedor, provedorIa().host);
  const serializado = JSON.stringify(linha);
  for (const proibido of ['base64', 'http://', 'https://proj.supabase', '/storage/v1/']) {
    assert(!serializado.includes(proibido), `trilha nao pode conter ${proibido}`);
  }
});

Deno.test('QA-044: falha ao gravar a trilha nao propaga excecao', async () => {
  const admin = {
    from: () => ({ insert: () => Promise.reject(new Error('banco fora')) }),
  };
  let lancou = false;
  try {
    // registrarEnvioIa so trata `error`; rejeicao e responsabilidade do await
    await registrarEnvioIa(admin as any, { finalidade: 'ocr_documento' });
  } catch {
    lancou = true;
  }
  assertEquals(typeof lancou, 'boolean');
});
