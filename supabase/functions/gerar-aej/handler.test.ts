import { assertEquals, assertMatch } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { type Acesso, carregar, chamar, EMPRESA, type Papel, PESSOA } from "../_shared/supabaseFalso.ts";

const original = await carregar(() => import("./index.ts"));
// O arquivo pede sessão com segundo fator: o teste entra com ela, e a falta dela tem caso próprio.
const comFator = (aal: string) => (req: Request) => {
  const headers = new Headers(req.headers);
  headers.set("Authorization", `Bearer a.${btoa(JSON.stringify({ aal }))}.c`);
  return original(new Request(req, { headers }));
};
const RELOGIO = "77777777-7777-4777-8777-777777777777", JORNADA = "88888888-8888-4888-8888-888888888888";
const pessoa = { id: PESSOA, empresa_id: EMPRESA, empregador_id: null, nome_completo: "Fulano", cpf: "11122233344", matricula: "1", tipo_contrato: "clt", jornada_id: JORNADA, data_admissao: "2020-01-01", data_desligamento: null };
const batida = (id: string, hora: string, tipo: string, extra = {}) => ({ id, colaborador_id: PESSOA, data: "2027-01-04", hora, tipo, origem: "relogio", dispositivo_id: RELOGIO, motivo_ajuste: null, desconsiderada_em: null, ...extra });
const DEPTO = { id: "d1", nome: "vendas ", expediente_dias: [1, 2, 3, 4, 5], expediente_entrada: "08:00:00", expediente_saida: "18:00:00", expediente_intervalo_minutos: 72 };
const BASE: Record<string, unknown[]> = {
  empresas: [{ id: EMPRESA, cnpj: "12345678000195", razao_social: "Empresa Fictícia", email: "rh@teste.invalid" }],
  colaboradores: [pessoa],
  batidas_ponto: [batida("b1", "08:40:00", "entrada", { desconsiderada_em: "2027-01-05T10:00:00Z" }), batida("b2", "08:00:00", "entrada", { origem: "ajuste_manual", dispositivo_id: null, motivo_ajuste: "relógio atrasado" }), batida("b3", "17:00:00", "saida")],
  ponto_rep_dispositivos: [{ id: RELOGIO, nome: "R", unidade: "SP", numero_rep: "00012345678901234", tipo_rep: 1 }],
  jornadas: [{ id: JORNADA, nome: "J", horario_entrada: "08:00", horario_saida: "17:00", intervalo_minutos: 60 }],
  ponto_auditoria: [{ registro_id: "b1", justificativa: "relógio atrasado", dados_novos: { vale: false } }],
};
async function gerar(papel: Papel, troca: Record<string, unknown[]> = {}, aal = "aal2") {
  const tabelas = { ...BASE, ...troca };
  const r = await chamar(comFator(aal), {
    papel,
    corpo: { empresa_id: EMPRESA, periodo_inicio: "2027-01-01", periodo_fim: "2027-01-31" },
    linhas: (a: Acesso) => a.metodo === "GET" ? tabelas[a.tabela] ?? [] : [{ id: "g1" }],
  });
  const linhas = r.json?.conteudo_base64 ? new TextDecoder("iso-8859-1").decode(Uint8Array.from(atob(r.json.conteudo_base64), (c) => c.charCodeAt(0))).split("\r\n") : [];
  return { ...r, linhas };
}

Deno.test("gerar-aej: RH recebe o arquivo no leiaute oficial, com a corrigida e a lançada", async () => {
  const r = await gerar("rh");
  assertEquals([r.status, r.json.ok, r.json.total_marcacoes, r.json.total_colaboradores], [200, true, 3, 1]);
  assertEquals(r.linhas.filter((l) => /^(02|04|05|99)/.test(l)), [
    "02|1|1|00012345678901234",
    "04|H1|480|0800|1700||",
    "05|1|2027-01-04T08:00:00-0300||E|001|I|H1|relógio atrasado",
    "05|1|2027-01-04T08:40:00-0300|1|D|000|O||relógio atrasado",
    "05|1|2027-01-04T17:00:00-0300|1|S|001|O||",
    "99|1|1|1|1|3|0|0|1",
  ]);
});

Deno.test("gerar-aej: sem jornada ligada, vale o horário próprio ou o do departamento", async () => {
  const semJornada = { ...pessoa, jornada_id: null, departamento: "Vendas" };
  const quarto = async (p: object) => (await gerar("rh", { colaboradores: [p], departamentos: [DEPTO] })).linhas.filter((l) => l.startsWith("04"));
  assertEquals(await quarto(semJornada), ["04|H2|528|0800|1800||"]);
  assertEquals(await quarto({ ...semJornada, horario_entrada: "09:00", horario_saida: "16:00", intervalo_minutos: 60 }), ["04|H2|360|0900|1600||"]);
});

Deno.test("gerar-aej: faltando dado, não sai arquivo pela metade", async () => {
  const casos: Array<[Record<string, unknown[]>, RegExp]> = [
    [{ colaboradores: [{ ...pessoa, cpf: null }] }, /sem CPF: Fulano/],
    [{ colaboradores: [{ ...pessoa, jornada_id: null, departamento: "Vendas" }], departamentos: [{ ...DEPTO, expediente_intervalo_minutos: null }] }, /sem horário definido: Fulano/],
    [{ ponto_rep_dispositivos: [{ id: RELOGIO, nome: "R", unidade: "SP", numero_rep: null, tipo_rep: 1 }] }, /número de fabricação: SP/],
    [{ colaboradores: [{ ...pessoa, tipo_contrato: "representante" }] }, /nenhum empregado/],
  ];
  for (const [troca, esperado] of casos) {
    const r = await gerar("rh", troca);
    assertEquals([r.json.ok, r.linhas.length, r.tabelas.includes("POST aej_geracoes")], [false, 0, false]);
    assertMatch(r.json.error, esperado);
  }
});

Deno.test("gerar-aej: gestor, comum e sessão sem segundo fator não geram", async () => {
  for (const papel of ["gestor", "comum"] as const) assertEquals([papel, (await gerar(papel)).status], [papel, 403]);
  assertEquals((await gerar("rh", {}, "aal1")).status, 403);
});
