import { assertEquals } from "jsr:@std/assert@1";
import { classificarConflitoInsert } from "./conflitoBatida.ts";

const MSG_BATIDA =
  'duplicate key value violates unique constraint "batidas_ponto_no_duplicate_batida"';
const MSG_ORDEM =
  'duplicate key value violates unique constraint "batidas_ponto_colaborador_id_data_ordem_key"';

Deno.test("23505 na batida já existente é duplicata, não erro", () => {
  assertEquals(classificarConflitoInsert("23505", MSG_BATIDA), "duplicada");
});

Deno.test("23505 na ordem pede releitura do MAX e regravação", () => {
  assertEquals(classificarConflitoInsert("23505", MSG_ORDEM), "reordenar");
});

Deno.test("outro erro do banco é falha", () => {
  assertEquals(classificarConflitoInsert("23503", MSG_BATIDA), "falha");
  assertEquals(classificarConflitoInsert("42501", "permission denied"), "falha");
});

Deno.test("23505 em constraint desconhecida não vira duplicata", () => {
  assertEquals(
    classificarConflitoInsert("23505", 'violates unique constraint "outra"'),
    "falha",
  );
});

Deno.test("erro sem código nem mensagem é falha", () => {
  assertEquals(classificarConflitoInsert(undefined, undefined), "falha");
  assertEquals(classificarConflitoInsert(null, null), "falha");
});
