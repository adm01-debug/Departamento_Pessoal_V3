// Espelho de identidades do DP no Zapp Web V2 (`external-send-message`).
//
// O Zapp resolve o destinatario por `email`/`collaborator_id` e o grupo por
// `group_key`; sem essas chaves cadastradas do lado dele o envio falha com
// `nenhum destinatario resolvido`. Quem tem o dado e o DP, entao e o DP que
// empurra: colaborador ativo e desligado (como `active: false`, nada e
// apagado) e os grupos de trabalho dos times.
//
// Funcoes puras (montagem do payload e leitura do recibo) ficam aqui para
// teste sem banco nem rede; `index.ts` so faz I/O.

export interface ColaboradorOrigem {
  id: string;
  nome_completo?: string | null;
  email?: string | null;
  email_corporativo?: string | null;
  email_pessoal?: string | null;
  whatsapp?: string | null;
  celular?: string | null;
  telefone?: string | null;
  /** Enum `status_colaborador` de public.colaboradores (ativo, ferias, afastado, desligado, pendente). */
  status?: string | null;
  /** Data (AAAA-MM-DD) do desligamento; no futuro = aviso previo, ainda ativo. */
  data_desligamento?: string | null;
}

export interface ColaboradorEspelho {
  dp_colaborador_id: string;
  email: string;
  full_name?: string;
  phone?: string;
  active: boolean;
}

/** Limite do contrato do Zapp por chamada. */
export const MAX_POR_CHAMADA = 200;

/**
 * E-mail do espelho: corporativo > principal > pessoal. O Zapp nao resolve
 * colaborador sem e-mail, entao quem nao tem nenhum fica fora `sem_email`.
 */
export function emailDoColaborador(c: ColaboradorOrigem): string | null {
  for (const candidato of [c.email_corporativo, c.email, c.email_pessoal]) {
    const v = (candidato ?? '').trim().toLowerCase();
    if (v.length > 3 && v.includes('@')) return v;
  }
  return null;
}

export function estaDesligado(c: ColaboradorOrigem, hoje: Date = new Date()): boolean {
  if ((c.status ?? '').toLowerCase() === 'desligado') return true;
  const data = (c.data_desligamento ?? '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(data) && data <= hoje.toISOString().slice(0, 10);
}

/**
 * Numeros de exemplo usados para popular a base: celular 11 99000-xxxx e fixo
 * 11 3333-xxxx (com ou sem 55). Nunca vao ao Zapp: um aviso por WhatsApp chegaria
 * ao telefone de um terceiro.
 */
export function ehTelefoneDeTeste(digitos: string): boolean {
  return /^(55)?11(99000|3333)\d{4}$/.test(digitos);
}

/** Telefone so quando parece numero: o Zapp descarta o resto e nao recebe. */
function telefoneDoColaborador(c: ColaboradorOrigem): string | undefined {
  for (const candidato of [c.whatsapp, c.celular, c.telefone]) {
    const digitos = (candidato ?? '').replace(/\D/g, '');
    if (digitos.length >= 10 && digitos.length <= 13 && !ehTelefoneDeTeste(digitos)) return digitos;
  }
  return undefined;
}

export function montarEspelho(c: ColaboradorOrigem): ColaboradorEspelho | null {
  const email = emailDoColaborador(c);
  if (!email) return null;
  const linha: ColaboradorEspelho = {
    dp_colaborador_id: c.id,
    email,
    active: !estaDesligado(c),
  };
  const nome = (c.nome_completo ?? '').trim();
  if (nome) linha.full_name = nome.slice(0, 160);
  const telefone = telefoneDoColaborador(c);
  if (telefone) linha.phone = telefone;
  return linha;
}

export function montarLote(colaboradores: ColaboradorOrigem[]): {
  linhas: ColaboradorEspelho[];
  semEmail: string[];
} {
  const linhas: ColaboradorEspelho[] = [];
  const semEmail: string[] = [];
  for (const c of colaboradores) {
    const linha = montarEspelho(c);
    if (linha) linhas.push(linha);
    else semEmail.push(c.id);
  }
  return { linhas, semEmail };
}

/** Fatia em blocos do tamanho que o contrato aceita. */
export function emBlocos<T>(itens: T[], tamanho = MAX_POR_CHAMADA): T[][] {
  const blocos: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) blocos.push(itens.slice(i, i + tamanho));
  return blocos;
}

export interface GrupoOrigem {
  id: string;
  nome: string;
  grupo_key: string | null;
}

export interface GrupoEspelho {
  project: string;
  group_key: string;
  display_name: string;
  active: boolean;
}

export const PROJETO_NO_ZAPP = 'departamento_pessoal';

/**
 * `times.grupo_key` e a chave do grupo no Zapp. Sem ela o time nao tem grupo de
 * trabalho e nao entra no espelho (nao se inventa chave no DP).
 */
export function montarGrupo(time: GrupoOrigem): GrupoEspelho | null {
  const chave = (time.grupo_key ?? '').trim();
  const nome = (time.nome ?? '').trim();
  if (!chave || !nome) return null;
  return {
    project: PROJETO_NO_ZAPP,
    group_key: chave.slice(0, 80),
    display_name: nome.slice(0, 160),
    active: true,
  };
}

export type ResultadoBloco =
  | { ok: true; espelhados: number; pulados?: number }
  | { ok: false; motivo: string };

/** Le o recibo do Zapp sem confiar em corpo vazio ou HTML. */
export function lerRecibo(status: number, corpo: string): ResultadoBloco {
  let payload: Record<string, unknown> | null;
  try {
    payload = corpo ? (JSON.parse(corpo) as Record<string, unknown>) : null;
  } catch {
    payload = null;
  }
  if (status >= 200 && status < 300 && payload?.ok === true) {
    const espelhados = Number(payload.mirrored ?? payload.groups ?? 1);
    return {
      ok: true,
      espelhados: Number.isFinite(espelhados) ? espelhados : 1,
      pulados: Number(payload.skipped ?? 0) || 0,
    };
  }
  const erro = typeof payload?.error === 'string' ? payload.error : `zapp respondeu ${status}`;
  return { ok: false, motivo: erro.slice(0, 200) };
}
