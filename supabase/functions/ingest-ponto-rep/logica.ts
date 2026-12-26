// Lógica pura da ingestão do relógio de ponto: contrato, hash do token e
// vínculo funcionário -> colaborador. Sem I/O, para ser testável isolada.
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const hora = z.string().regex(/^\d{2}:\d{2}:\d{2}$/);
const POSICOES = ['E1', 'S1', 'E2', 'S2', 'E3', 'S3', 'E4', 'S4', 'E5', 'S5', 'E6', 'S6'] as const;

const marcacaoSchema = z.object({
  pos: z.enum(POSICOES),
  hora: hora.nullable(),
  data: data.nullable(),
  ref: z.number().int().nullable(),
  obs: z.string().max(200).nullable(),
  justificativa: z.number().int().nullable(),
  equip: z.number().int().nullable(),
}).strict();

const diaSchema = z.object({
  funcionario_codigo: z.number().int().positive(),
  data,
  marcacoes: z.array(marcacaoSchema).max(12),
  abono: hora.nullable(),
  abono_negativo: hora.nullable(),
  folga: z.boolean(),
  neutro: z.boolean(),
  justificativa_abono: z.number().int().nullable(),
  horario_codigo: z.number().int().nullable(),
  hash: z.string().regex(/^[0-9a-f]{64}$/),
}).strict();

const funcionarioSchema = z.object({
  codigo: z.number().int().positive(),
  nome: z.string().max(120).nullable(),
  matricula: z.string().max(40).nullable(),
  cpf: z.string().regex(/^\d{1,20}$/).nullable(),
  pis: z.string().regex(/^\d{1,20}$/).nullable(),
  situacao: z.string().max(40).nullable(),
  empresa_codigo: z.number().int().nullable(),
  horario_codigo: z.number().int().nullable(),
  data_admissao: data.nullable(),
  data_desligamento: data.nullable(),
}).strict();

const justificativaSchema = z.object({
  codigo: z.number().int().positive(),
  nome: z.string().min(1).max(60),
  considera_normal: z.boolean(),
  considera_falta: z.boolean(),
}).strict();

const feriadoSchema = z.object({
  codigo: z.number().int().positive(),
  nome: z.string().max(80).nullable(),
  data,
  nao_computa_banco_horas: z.boolean(),
  vinculo_cidade: z.number().int().nullable(),
  vinculo_departamento: z.number().int().nullable(),
  vinculo_empresa: z.number().int().nullable(),
}).strict();

const parHorarioSchema = z.object({
  entrada: hora.nullable(),
  saida: hora.nullable(),
}).strict();

const horarioSchema = z.object({
  codigo: z.number().int().positive(),
  ident: z.number().int().nullable(),
  dia_semana: z.number().int().min(1).max(7),
  pares: z.array(parHorarioSchema).max(6),
  tipo_calculo: z.number().int().nullable(),
  tolerancia_falta: hora.nullable(),
  tolerancia_extra: hora.nullable(),
  neutro: z.boolean(),
  fecha: z.boolean(),
  ajuste: z.boolean(),
  folga: z.boolean(),
  extra: z.boolean(),
}).strict();

export const envioSchema = z.object({
  versao_coletor: z.string().min(1).max(20),
  periodo: z.object({ inicio: data, fim: data }).strict(),
  parte: z.number().int().positive(),
  partes: z.number().int().positive(),
  funcionarios: z.array(funcionarioSchema).max(5000),
  justificativas: z.array(justificativaSchema).max(500),
  // Coletor 1.0.0 não envia estas chaves: o default mantém o contrato antigo válido.
  feriados: z.array(feriadoSchema).max(2000).default([]),
  horarios: z.array(horarioSchema).max(5000).default([]),
  dias: z.array(diaSchema).max(1000),
}).strict();

export type Envio = z.infer<typeof envioSchema>;
export type FuncionarioEnvio = z.infer<typeof funcionarioSchema>;
export type FeriadoEnvio = z.infer<typeof feriadoSchema>;
export type HorarioEnvio = z.infer<typeof horarioSchema>;

/** Token do coletor: 32+ caracteres imprimíveis sem espaço. */
export function tokenPlausivel(token: string | null): token is string {
  return typeof token === 'string' && /^[\x21-\x7e]{32,256}$/.test(token);
}

export async function sha256Hex(texto: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function soDigitos(valor: string | null | undefined): string {
  return (valor ?? '').replace(/\D/g, '');
}

export interface ColaboradorChave {
  id: string;
  cpf: string | null;
  pis_pasep: string | null;
  matricula: string | null;
  nome_completo?: string | null;
  data_admissao?: string | null;
}

export type Vinculo = { colaborador_id: string; metodo: 'cpf' | 'pis' | 'matricula' } | null;

const nomeSimples = (nome: string | null | undefined): string =>
  (nome ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

/** Os dois lados têm o documento e ele é diferente: são pessoas diferentes. */
function documentoDiferente(a: string | null | undefined, b: string | null | undefined): boolean {
  const [x, y] = [soDigitos(a).padStart(11, '0'), soDigitos(b).padStart(11, '0')];
  return !/^0*$/.test(x) && !/^0*$/.test(y) && x !== y;
}

/**
 * Liga um funcionário do AtecSoft a um colaborador do DP: CPF, depois PIS,
 * depois matrícula. Nunca só por nome. Só vincula quando a chave aponta para UM
 * colaborador; chave que casa com dois fica pendente para decisão humana.
 *
 * O mesmo número de matrícula pode ser de pessoas diferentes em cada sede: CPF ou
 * PIS ou nome diferente recusa, e a matrícula ainda pede uma segunda prova (mesma
 * data de admissão ou mesmo nome). Sem ela, o RH decide na tela de vínculos.
 */
export function vincular(func: FuncionarioEnvio, colaboradores: ColaboradorChave[]): Vinculo {
  const tentativas: Array<['cpf' | 'pis' | 'matricula', string, (c: ColaboradorChave) => string]> = [
    ['cpf', soDigitos(func.cpf).padStart(11, '0'), (c) => soDigitos(c.cpf).padStart(11, '0')],
    ['pis', soDigitos(func.pis).padStart(11, '0'), (c) => soDigitos(c.pis_pasep).padStart(11, '0')],
    ['matricula', (func.matricula ?? '').trim(), (c) => (c.matricula ?? '').trim()],
  ];
  for (const [metodo, chave, de] of tentativas) {
    // Chave vazia ou só zeros não identifica ninguém.
    if (!chave || /^0*$/.test(chave)) continue;
    const achados = colaboradores.filter((c) => de(c) === chave);
    if (achados.length === 1) {
      const [c] = achados;
      if (metodo !== 'cpf' && documentoDiferente(func.cpf, c.cpf)) return null;
      if (metodo === 'matricula') {
        if (documentoDiferente(func.pis, c.pis_pasep)) return null;
        const [nomeRelogio, nomeDp] = [nomeSimples(func.nome), nomeSimples(c.nome_completo)];
        if (nomeRelogio && nomeDp && nomeRelogio !== nomeDp) return null;
        const mesmaAdmissao = !!func.data_admissao && func.data_admissao === c.data_admissao;
        if (!mesmaAdmissao && !(nomeRelogio && nomeRelogio === nomeDp)) return null;
      }
      return { colaborador_id: c.id, metodo };
    }
    if (achados.length > 1) return null;
  }
  return null;
}

/** Dias cujo hash difere do que já está gravado (ou que ainda não existem). */
export function diasAlterados<T extends { funcionario_codigo: number; data: string; hash: string }>(
  recebidos: T[],
  gravados: Array<{ funcionario_codigo: number; data: string; hash_conteudo: string }>,
): T[] {
  const atual = new Map(gravados.map((g) => [`${g.funcionario_codigo}|${g.data}`, g.hash_conteudo]));
  return recebidos.filter((d) => atual.get(`${d.funcionario_codigo}|${d.data}`) !== d.hash);
}

/**
 * Códigos do catálogo que sumiram do AtecSoft.
 *
 * O coletor manda o catálogo inteiro na parte 1; upsert sozinho nunca remove,
 * então feriado ou jornada excluída no AtecSoft continuaria valendo aqui. O que
 * está gravado e não veio mais precisa sair do staging.
 */
export function codigosRemovidos(
  recebidos: Array<{ codigo: number }>,
  gravados: Array<{ codigo: number }>,
): number[] {
  const presentes = new Set(recebidos.map((r) => r.codigo));
  return [...new Set(gravados.map((g) => g.codigo))].filter((c) => !presentes.has(c));
}

/**
 * O corpo trouxe a chave do catálogo de verdade?
 *
 * O coletor 1.0.0 não envia `feriados`/`horarios` e o default do schema as
 * transforma em `[]`. Tratar `[]` como "catálogo completo e vazio" apagaria o
 * catálogo já gravado nesse coletor antigo -- e o diagnóstico de conexão, que
 * não consulta o catálogo, também manda listas vazias. Só o envio que trouxe a
 * chave reconcilia.
 */
export function trazCatalogo(corpo: unknown, chave: 'feriados' | 'horarios'): boolean {
  return typeof corpo === 'object' && corpo !== null
    && Object.prototype.hasOwnProperty.call(corpo, chave);
}

/**
 * Este envio pode apagar do staging o catálogo que sumiu do AtecSoft?
 *
 * São duas condições, e as duas precisam valer: o coletor tem de ser da versão
 * que sabe o que a chave significa (1.0.1+) e a chave tem de ter vindo no corpo.
 * Versão sozinha não basta -- o diagnóstico manda 1.0.1 sem consultar o
 * catálogo. Chave sozinha também não -- o default do schema inventa `[]`.
 */
export function podeReconciliar(
  versaoColetor: string,
  corpo: unknown,
  chave: 'feriados' | 'horarios',
): boolean {
  return compararVersao(versaoColetor, '1.0.1') >= 0 && trazCatalogo(corpo, chave);
}

/** Compara `a.b.c` com `a.b.c` termo a termo; trecho não numérico vale 0. */
export function compararVersao(a: string, b: string): number {
  const partes = (v: string) => v.split('.').map((t) => {
    const n = Number.parseInt(t, 10);
    return Number.isNaN(n) ? 0 : n;
  });
  const [pa, pb] = [partes(a), partes(b)];
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const dif = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (dif !== 0) return dif;
  }
  return 0;
}

/**
 * Jornadas do catálogo que sumiram do AtecSoft, agrupadas por código.
 *
 * `ponto_rep_horarios` tem uma linha por dia da semana, então o que pode sumir
 * é o par (código, dia): jornada que trocou de dia deixa a linha antiga para
 * trás. Código removido por inteiro sai com todos os dias.
 */
export function paresRemovidos(
  recebidos: Array<{ codigo: number; dia_semana: number }>,
  gravados: Array<{ codigo: number; dia_semana: number }>,
): Array<{ codigo: number; dias: number[] }> {
  const presentes = new Set(recebidos.map((r) => `${r.codigo}|${r.dia_semana}`));
  const porCodigo = new Map<number, number[]>();
  for (const g of gravados) {
    if (presentes.has(`${g.codigo}|${g.dia_semana}`)) continue;
    const dias = porCodigo.get(g.codigo) ?? [];
    if (!dias.includes(g.dia_semana)) dias.push(g.dia_semana);
    porCodigo.set(g.codigo, dias);
  }
  return [...porCodigo].map(([codigo, dias]) => ({ codigo, dias }));
}

/**
 * Classifica o erro do UPDATE que grava o vínculo colaborador↔funcionário.
 *
 * `23505` viola `ux_ponto_rep_funcionarios_colaborador_por_empresa`: o
 * colaborador já está vinculado a outro `funcionario_codigo` (código
 * reaproveitado, no mesmo lote ou em um anterior). Isso é ambiguidade real,
 * não falha: o funcionário fica pendente para decisão humana e o lote segue.
 * Qualquer outro erro aborta o lote.
 */
export type ErroVinculo = 'ambiguidade' | 'abortar';

export function classificaErroVinculo(error: { code?: string } | null): ErroVinculo {
  return error?.code === '23505' ? 'ambiguidade' : 'abortar';
}

/**
 * Restringe um lote de vinculos a quem ainda esta sem `colaborador_id`.
 *
 * O upsert em lote nao aceita filtro por coluna: sem esta peneira ele grava
 * por cima de um vinculo que outra execucao do coletor atribuiu entre a
 * leitura de `semVinculo` e a gravacao (retry, run consecutivo). O UPDATE
 * original protegia com `.is('colaborador_id', null)`; aqui a guarda volta
 * para o caminho rapido, que e o que roda na maioria dos envios.
 */
export function apenasSemVinculo<T extends { id: string }>(lote: T[], idsLivres: Iterable<string>): T[] {
  const livres = new Set(idsLivres);
  return lote.filter((l) => livres.has(l.id));
}
