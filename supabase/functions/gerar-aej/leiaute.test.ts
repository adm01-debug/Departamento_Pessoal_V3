import { assertEquals, assertMatch } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { type Batida, type DadosAej, duracao, marcacoesDoDia, montarAej, texto } from "./leiaute.ts";

const b = (id: string, hora: string, tipo: string, extra: Partial<Batida> = {}): Batida => ({
  id, colaborador_id: "p1", data: "2027-01-04", hora: `${hora}:00`, tipo, origem: "relogio", dispositivo_id: "r1",
  motivo_ajuste: null, desconsiderada_em: null, ...extra,
});
const DIA = [
  b("4", "17:00", "saida"), b("1", "08:40", "entrada", { desconsiderada_em: "2027-01-05", motivo_desconsiderada: "relógio atrasado" }),
  b("2", "08:00", "entrada", { origem: "ajuste_manual", dispositivo_id: null, motivo_ajuste: "chegou às 8 | porta" }),
  b("3", "12:00", "saida"), b("5", "13:00", "entrada", { origem: "web", dispositivo_id: null }),
];
const dados = (extra: Partial<DadosAej> = {}): DadosAej => ({
  empregador: { cnpj: "12.345.678/0001-95", razao: "Empresa Fictícia Ltda" }, inicio: "2027-01-01", fim: "2027-01-31",
  geradoEm: new Date("2027-02-01T02:30:00Z"), reps: [{ id: "r1", tipo: 1, numero: "00012345678901234" }],
  vinculos: [{ id: "p1", cpf: "111.222.333-44", nome: "João Fictício", matricula: "7" }],
  horarios: [{ codigo: "H1", pares: [["08:00", "12:00"], ["13:00", "17:00"]] }], horarioDe: () => "H1",
  marcacoes: marcacoesDoDia(DIA), ausencias: [{ colaborador: "p1", tipo: 3, data: "2027-01-05", minutos: 90, movimento: 1 }, { colaborador: "p1", tipo: 2, data: "2027-01-06" }],
  programa: { nome: "Departamento Pessoal", versao: "3", cnpj: "12345678000195", razao: "Empresa Fictícia Ltda", email: "rh@teste.invalid" }, ...extra,
});

Deno.test("AEJ: arquivo inteiro no leiaute 002", () => {
  assertEquals(montarAej(dados()).linhas, [
    "01|1|12345678000195|||Empresa Fictícia Ltda|2027-01-01|2027-01-31|2027-01-31T23:30:00-0300|002",
    "02|1|1|00012345678901234",
    "03|1|11122233344|João Fictício",
    "04|H1|480|0800|1200|1300|1700",
    "05|1|2027-01-04T08:00:00-0300||E|001|I|H1|chegou às 8 porta",
    "05|1|2027-01-04T08:40:00-0300|1|D|000|O||relógio atrasado",
    "05|1|2027-01-04T12:00:00-0300|1|S|001|O||",
    "05|1|2027-01-04T13:00:00-0300||E|002|T||",
    "05|1|2027-01-04T17:00:00-0300|1|S|002|O||",
    "07|1|3|2027-01-05|90|1",
    "07|1|2|2027-01-06||",
    "08|Departamento Pessoal|3|1|12345678000195|Empresa Fictícia Ltda|rh@teste.invalid",
    "99|1|1|1|1|5|0|2|1",
    "ASSINATURA_DIGITAL_EM_ARQUIVO_P7S".padEnd(100, " "),
  ]);
});

Deno.test("AEJ: número de campos de cada registro bate com o leiaute oficial", () => {
  const campos: Record<string, number> = { "01": 10, "02": 4, "03": 4, "04": 7, "05": 9, "06": 3, "07": 6, "08": 7, "99": 9 };
  const doisVinculos = dados({ vinculos: [{ id: "p1", cpf: "11122233344", nome: "A", matricula: "7" }, { id: "p2", cpf: "11122233344", nome: "A", matricula: "8" }] });
  for (const linha of montarAej(doisVinculos).linhas.slice(0, -1)) assertEquals([linha, linha.split("|").length], [linha, campos[linha.slice(0, 2)]]);
  assertEquals(montarAej(doisVinculos).linhas.filter((l) => l.startsWith("06")), ["06|1|7", "06|2|8"]);
});

Deno.test("AEJ: ISO 8859-1, CR LF e nenhuma linha em branco", () => {
  const { bytes, linhas } = montarAej(dados());
  const lido = new TextDecoder("iso-8859-1").decode(bytes);
  assertEquals(lido, linhas.map((l) => l + "\r\n").join(""));
  assertEquals(bytes.length, lido.length);
  assertMatch(lido, /Fict\u00edcia/);
  assertEquals(texto("Fulano – “de Tal” |\n 張", 50), 'Fulano - "de Tal" ?');
});

Deno.test("AEJ: saída esquecida não troca o par seguinte; hora noturna reduzida conta na duração", () => {
  const m = marcacoesDoDia([b("1", "08:00", "entrada"), b("2", "13:00", "entrada"), b("3", "18:00", "saida"), b("4", "19:00", "saida")]);
  assertEquals(m.map((x) => [x.tipo, x.par]), [["E", 1], ["E", 2], ["S", 2], ["S", 3]]);
  assertEquals(duracao([["22:00", "05:00"]]), 480);
  assertEquals(duracao([["08:00", "17:00"]]), 540);
  assertEquals(montarAej(dados({ horarios: [{ codigo: "H1", pares: [["08:00", "17:00"]], intervalo: 60 }] })).linhas[3], "04|H1|480|0800|1700||");
});
