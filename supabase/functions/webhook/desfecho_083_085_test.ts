import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import { processWebhookV1, processWebhookV2, registrarDesfecho } from "./index.ts";

/**
 * Etapas 083-085 do QA: o desfecho do webhook deixa de ser um UPDATE impossível
 * em `webhook_logs` (append-only) e passa a ser uma linha em `auditoria`; e a
 * função não anuncia mais "processado" quando nada é processado.
 */

function fakeSupabase() {
  const inserts: { tabela: string; payload: any }[] = [];
  const updates: any[] = [];
  return {
    inserts,
    updates,
    from(tabela: string) {
      return {
        insert(payload: any) {
          inserts.push({ tabela, payload });
          return Promise.resolve({ data: { id: "log-1" }, error: null });
        },
        update(payload: any) {
          updates.push({ tabela, payload });
          const chain: any = {
            eq: () => chain,
            then: (resolve: any) => Promise.resolve({ data: null, error: null }).then(resolve),
          };
          return chain;
        },
      };
    },
  };
}

const corpo = { event_id: "evt-1", event: "admissao", version: "v1" };

Deno.test("registrarDesfecho grava linha em auditoria, com acao e sem payload", async () => {
  const db = fakeSupabase();
  await registrarDesfecho(db, "log-1", corpo, "WEBHOOK_RECEBIDO_NAO_PROCESSADO", null);

  assertEquals(db.updates.length, 0);
  assertEquals(db.inserts.length, 1);
  const { tabela, payload } = db.inserts[0];
  assertEquals(tabela, "auditoria");
  assertEquals(payload.acao, "WEBHOOK_RECEBIDO_NAO_PROCESSADO");
  assertEquals(payload.entidade, "webhook_logs");
  assertEquals(payload.entidade_id, "log-1");
  assertEquals(payload.dados_novos.event_id, "evt-1");
  assertEquals(payload.dados_novos.evento, "admissao");
  assertEquals(payload.dados_novos.version, "v1");
  assertEquals(payload.dados_novos.motivo, undefined);
});

Deno.test("registrarDesfecho de falha guarda o motivo e nao o payload inteiro", async () => {
  const db = fakeSupabase();
  await registrarDesfecho(db, "log-1", corpo, "WEBHOOK_FALHOU", "timeout");
  const { payload } = db.inserts[0];
  assertEquals(payload.acao, "WEBHOOK_FALHOU");
  assertEquals(payload.dados_novos.motivo, "timeout");
  assertEquals(Object.keys(payload.dados_novos).sort(), ["event_id", "evento", "motivo", "version"]);
});

Deno.test("V1 e V2 respondem processed=false: nao ha processamento automatico", async () => {
  const db = fakeSupabase();
  for (const fn of [processWebhookV1, processWebhookV2]) {
    const r = await fn(corpo, db);
    assertEquals(r.processed, false);
    assertEquals(r.status, "recebido_nao_processado");
    assertEquals(r.event, "admissao");
    assertEquals(r.aviso, "Evento registrado para auditoria; nenhum processamento automático está implementado.");
  }
});
