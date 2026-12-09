import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { alertarColetoresParados } from "./coletoresParados.ts";

type Chamada = { fn: string; args?: Record<string, unknown> };

function clienteFalso(resposta: { data: unknown; error: { message: string } | null }, chamadas: Chamada[]) {
  return {
    rpc: (fn: string, args?: Record<string, unknown>) => {
      chamadas.push({ fn, args });
      return Promise.resolve(resposta);
    },
  };
}

Deno.test("chama a RPC de coletor parado uma unica vez, sem argumentos", async () => {
  const chamadas: Chamada[] = [];
  const r = await alertarColetoresParados(clienteFalso({ data: 2, error: null }, chamadas));
  assertEquals(r, { alertas: 2 });
  assertEquals(chamadas.length, 1);
  assertEquals(chamadas[0].fn, "alertar_coletores_ponto_parados");
  assertEquals(chamadas[0].args, undefined);
});

Deno.test("zero alertas continua sendo sucesso, nao erro", async () => {
  const chamadas: Chamada[] = [];
  const r = await alertarColetoresParados(clienteFalso({ data: 0, error: null }, chamadas));
  assertEquals(r, { alertas: 0 });
});

Deno.test("data nula vira zero em vez de NaN", async () => {
  const chamadas: Chamada[] = [];
  const r = await alertarColetoresParados(clienteFalso({ data: null, error: null }, chamadas));
  assertEquals(r, { alertas: 0 });
});

Deno.test("erro da RPC devolve null para o agendador registrar erro sem derrubar o ciclo", async () => {
  const chamadas: Chamada[] = [];
  const r = await alertarColetoresParados(
    clienteFalso({ data: null, error: { message: "permission denied" } }, chamadas),
  );
  assertEquals(r, null);
  assertEquals(chamadas.length, 1);
});
