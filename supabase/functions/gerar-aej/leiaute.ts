/**
 * AEJ — Arquivo Eletrônico de Jornada, leiaute versão 002 (Portaria MTP 671/2021).
 * Fonte: gov.br/trabalho-e-emprego/.../fiscalizacao-do-trabalho/leiaute-do-arquivo-eletronico-de-jornada-aej.pdf
 *
 * Texto em ISO 8859-1, uma linha por registro terminada em CR LF, campos separados por "|" (sem "|" no último).
 * Módulo puro: recebe os dados prontos e devolve o arquivo. Quem busca no banco é o `index.ts`.
 */

export interface Batida {
  id: string;
  colaborador_id: string;
  data: string;
  hora: string;
  tipo: string;
  origem: string | null;
  dispositivo_id: string | null;
  motivo_ajuste: string | null;
  desconsiderada_em: string | null;
  /** Por que a batida deixou de contar, quando deixou. */
  motivo_desconsiderada?: string | null;
}

export interface Marcacao {
  colaborador: string;
  data: string;
  hora: string;
  tipo: "E" | "S" | "D";
  par: number;
  fonte: "O" | "I" | "T";
  relogio: string | null;
  motivo: string;
}

const LANCADA_POR_PESSOA = new Set(["ajuste_manual", "manual", "afdt_reconciliacao"]);

/** Numera os pares do dia pela hora: a entrada abre o par, a saída fecha. A desconsiderada entra como "D". */
export function marcacoesDoDia(batidas: Batida[]): Marcacao[] {
  let par = 0;
  let aberta = false;
  return [...batidas].sort((a, b) => a.hora.localeCompare(b.hora) || a.id.localeCompare(b.id)).map((b) => {
    const lancada = LANCADA_POR_PESSOA.has(b.origem ?? "");
    const base = {
      colaborador: b.colaborador_id,
      data: b.data,
      hora: b.hora.slice(0, 5),
      fonte: (b.origem === "relogio" ? "O" : lancada ? "I" : "T") as Marcacao["fonte"],
      relogio: b.origem === "relogio" ? b.dispositivo_id : null,
    };
    if (b.desconsiderada_em) {
      return { ...base, tipo: "D" as const, par: 0, motivo: b.motivo_desconsiderada || "Motivo não registrado" };
    }
    if (b.tipo === "entrada") {
      par++;
      aberta = true;
    } else {
      if (!aberta) par++;
      aberta = false;
    }
    return {
      ...base,
      tipo: b.tipo === "entrada" ? ("E" as const) : ("S" as const),
      par,
      motivo: lancada ? b.motivo_ajuste || "Motivo não registrado" : "",
    };
  });
}

export interface Horario {
  codigo: string;
  pares: Array<[string, string]>;
  /** Intervalo em minutos quando o cadastro não diz a que horas ele começa: sai da duração, não vira hora inventada. */
  intervalo?: number;
}

const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

/** Duração em minutos com a hora noturna reduzida (22h às 5h, 52min30s valem 60), como o leiaute pede. */
export function duracao(pares: Horario["pares"]): number {
  let total = 0;
  for (const [ini, fim] of pares) {
    const a = minutos(ini);
    const b = minutos(fim) > a ? minutos(fim) : minutos(fim) + 1440;
    let noturnos = 0;
    for (const [n1, n2] of [[0, 300], [1320, 1740], [2760, 2880]]) noturnos += Math.max(0, Math.min(b, n2) - Math.max(a, n1));
    total += b - a - noturnos + (noturnos * 60) / 52.5;
  }
  return Math.round(total);
}

export interface Ausencia {
  colaborador: string;
  tipo: 1 | 2 | 3 | 4;
  data: string;
  minutos?: number;
  /** 1 inclui no banco de horas, 2 compensa. */
  movimento?: 1 | 2;
}

export interface DadosAej {
  empregador: { cnpj: string; razao: string };
  inicio: string;
  fim: string;
  geradoEm: Date;
  reps: Array<{ id: string; tipo: number; numero: string }>;
  vinculos: Array<{ id: string; cpf: string; nome: string; matricula: string | null }>;
  horarios: Horario[];
  /** Código do horário contratual da pessoa naquele dia. */
  horarioDe: (colaborador: string, data: string) => string | null;
  marcacoes: Marcacao[];
  ausencias: Ausencia[];
  programa: { nome: string; versao: string; cnpj: string; razao: string; email: string };
}

const digitos = (s: string) => s.replace(/\D/g, "");

/** Texto do arquivo: sem separador nem quebra, só o que a ISO 8859-1 representa. */
export function texto(s: string, max: number): string {
  const limpo = s
    .normalize("NFC")
    .replace(/[|\s]+/g, " ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^\u0020-\u007e\u00a0-\u00ff]/g, "?");
  return limpo.trim().slice(0, max);
}

/** Data e hora de Brasília no formato do leiaute. O Brasil não tem horário de verão desde 2019. */
export const dataHora = (data: string, hora: string) => `${data}T${hora.slice(0, 5)}:00-0300`;
export function agora(d: Date): string {
  const iso = new Date(d.getTime() - 3 * 3_600_000).toISOString();
  return dataHora(iso.slice(0, 10), iso.slice(11, 16));
}

export function montarAej(d: DadosAej): { linhas: string[]; bytes: Uint8Array<ArrayBuffer> } {
  const linhas: string[] = [];
  const total = new Map<string, number>();
  const reg = (tipo: string, ...campos: Array<string | number>) => {
    linhas.push([tipo, ...campos].join("|"));
    total.set(tipo, (total.get(tipo) ?? 0) + 1);
  };
  const numero = (ids: string[]) => new Map(ids.map((id, i) => [id, i + 1]));
  const doRep = numero(d.reps.map((r) => r.id));
  const doVinculo = numero(d.vinculos.map((v) => v.id));

  reg("01", 1, digitos(d.empregador.cnpj), "", "", texto(d.empregador.razao, 150), d.inicio, d.fim, agora(d.geradoEm), "002");
  for (const r of d.reps) reg("02", doRep.get(r.id)!, r.tipo, r.numero);
  for (const v of d.vinculos) reg("03", doVinculo.get(v.id)!, digitos(v.cpf), texto(v.nome, 150));
  for (const h of d.horarios) {
    const horas = h.pares.flatMap(([a, b]) => [a, b].map((x) => x.slice(0, 5).replace(":", "")));
    while (horas.length < 4) horas.push("");
    reg("04", h.codigo, duracao(h.pares) - (h.intervalo ?? 0), ...horas);
  }
  for (const m of d.marcacoes) {
    const primeira = m.tipo === "E" && m.par === 1;
    reg(
      "05",
      doVinculo.get(m.colaborador)!,
      dataHora(m.data, m.hora),
      m.relogio ? doRep.get(m.relogio)! : "",
      m.tipo,
      String(m.par).padStart(3, "0"),
      m.fonte,
      primeira ? (d.horarioDe(m.colaborador, m.data) ?? "") : "",
      texto(m.motivo, 150),
    );
  }
  // Matrícula só para quem tem mais de um vínculo no arquivo.
  const vezes = new Map<string, number>();
  for (const v of d.vinculos) vezes.set(digitos(v.cpf), (vezes.get(digitos(v.cpf)) ?? 0) + 1);
  for (const v of d.vinculos) {
    if (vezes.get(digitos(v.cpf))! > 1 && v.matricula) reg("06", doVinculo.get(v.id)!, texto(v.matricula, 30));
  }
  for (const a of d.ausencias) {
    reg("07", doVinculo.get(a.colaborador)!, a.tipo, a.data, a.tipo === 3 ? (a.minutos ?? 0) : "", a.tipo === 3 ? (a.movimento ?? "") : "");
  }
  const p = d.programa;
  reg("08", texto(p.nome, 150), texto(p.versao, 8), 1, digitos(p.cnpj), texto(p.razao, 150), texto(p.email, 50));
  linhas.push(["99", ...["01", "02", "03", "04", "05", "06", "07", "08"].map((t) => total.get(t) ?? 0)].join("|"));
  linhas.push("ASSINATURA_DIGITAL_EM_ARQUIVO_P7S".padEnd(100, " "));

  return { linhas, bytes: Uint8Array.from(linhas.map((l) => l + "\r\n").join(""), (c) => c.charCodeAt(0)) };
}
