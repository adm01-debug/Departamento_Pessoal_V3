import { parseDateLocalISO } from '@/utils/dateLocal';
import type { Diferenca, NomesPorId } from '@/services/conferenciaCadastroService';

/** Cadastro sorteado para o RH conferir inteiro: não há valor a escolher, só o "está certo". */
export const CAMPO_AMOSTRA = 'amostra';

const CAMPOS: Record<string, string> = {
  amostra: 'Conferir o cadastro inteiro',
  bairro: 'Bairro',
  bitrix_id: 'Código do Bitrix',
  cargo: 'Cargo',
  cargo_id: 'Cargo',
  celular: 'Celular',
  centro_custo_id: 'Centro de custo',
  cep: 'CEP',
  cidade: 'Cidade',
  cidade_do_departamento: 'Cidade do departamento, para os feriados',
  complemento: 'Complemento',
  cpf: 'CPF',
  ctps_numero: 'Carteira de trabalho',
  data_admissao: 'Data de admissão',
  data_desligamento: 'Data de desligamento',
  data_nascimento: 'Data de nascimento',
  departamento: 'Departamento',
  email: 'E-mail',
  email_corporativo: 'E-mail corporativo',
  email_pessoal: 'E-mail pessoal',
  empregador_id: 'Empresa que registra (CNPJ)',
  escolaridade: 'Escolaridade',
  estado_civil: 'Estado civil',
  jornada_id: 'Jornada',
  jornada_semanal: 'Horas por semana',
  local_trabalho_id: 'Local de trabalho',
  logradouro: 'Endereço',
  matricula: 'Matrícula',
  nome_completo: 'Nome completo',
  nome_mae: 'Nome da mãe',
  nome_pai: 'Nome do pai',
  numero: 'Número',
  pis_pasep: 'PIS',
  rg: 'RG',
  salario_base: 'Salário',
  sexo: 'Sexo',
  status: 'Situação',
  supervisor_id: 'Gestor',
  telefone: 'Telefone',
  time_id: 'Time',
  tipo_contrato: 'Tipo de contrato',
  tipo_contrato_do_cargo: 'Contrato diferente do que o cargo pede',
  uf: 'Estado (UF)',
  unidade: 'Unidade',
  whatsapp: 'WhatsApp',
};

const ORIGENS: Record<string, string> = {
  atec: 'Relógio de ponto',
  bitrix: 'Bitrix',
  carga: 'Dado novo da carga',
  dp: 'Cadastro atual',
  people_hub: 'Banco antigo de pessoas',
};

/** Campos de lista fechada: o outro valor se escolhe, e não se digita. */
export const OPCOES: Record<string, Record<string, string>> = {
  status: { ativo: 'Ativo', ferias: 'Em férias', afastado: 'Afastado', desligado: 'Desligado', pendente: 'Pendente' },
  tipo_contrato: {
    clt: 'CLT',
    pj: 'PJ',
    estagiario: 'Estagiário',
    temporario: 'Temporário',
    intermitente: 'Intermitente',
    aprendiz: 'Aprendiz',
    representante: 'Representante',
  },
};

/** Campo sem nome cadastrado aparece legível, e nunca some. */
export const nomeDoCampo = (campo: string) => {
  const texto = CAMPOS[campo] ?? campo.replace(/_id$/, '').replace(/_/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};
export const nomeDaOrigem = (origem: string) => ORIGENS[origem] ?? nomeDoCampo(origem);

export const ehData = (campo: string) =>
  /(^|_)data_/.test(campo) || campo.endsWith('_validade') || /_fim_\d$/.test(campo);
/** Digitado como texto, "1.100" entraria no banco como 1,1. */
export const ehNumero = (campo: string) => ['codigo_firebird', 'intervalo_minutos', 'jornada_semanal'].includes(campo);
/** Campo que guarda um código: outro valor se escolhe na ficha, e não digitando. O do Bitrix é o próprio dado. */
export const ehCodigo = (campo: string) => campo.endsWith('_id') && campo !== 'bitrix_id';

/** Valor como a pessoa lê: data no formato brasileiro, dinheiro em reais, nome no lugar do código. */
export function valorLegivel(campo: string, valor: string | null | undefined, nomes: NomesPorId): string {
  if (!valor) return 'Sem informação';
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return parseDateLocalISO(valor)?.toLocaleDateString('pt-BR') ?? valor;
  if (campo === 'salario_base' && Number.isFinite(Number(valor))) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  if (ehCodigo(campo)) return nomes[`${campo}:${valor}`] ?? nomes[valor] ?? `Código ${valor}, sem nome nas listas`;
  return OPCOES[campo]?.[valor] ?? valor;
}

/** Origens na ordem de leitura: o cadastro atual primeiro. */
export function origensDe(d: Pick<Diferenca, 'valores'>): { origem: string; valor: string | null }[] {
  const valores = (d.valores ?? {}) as Record<string, string | null>;
  return Object.keys(valores)
    .sort((a, b) => Number(b === 'dp') - Number(a === 'dp') || a.localeCompare(b))
    .map((origem) => ({ origem, valor: valores[origem] || null }));
}

/** O que o RH marcou para uma diferença. */
export interface Escolha {
  origem: string;
  /** Só quando a origem é "outro". */
  valor?: string;
}

/** Pronta para gravar: "outro" sem valor ainda não é resposta. */
export const escolhaCompleta = (e: Escolha | undefined): e is Escolha =>
  !!e && (e.origem !== 'outro' || !!e.valor?.trim());

const valorEscolhido = (d: Diferenca, e: Escolha) =>
  e.origem === 'outro' ? e.valor?.trim() : origensDe(d).find((o) => o.origem === e.origem)?.valor;

/** Como a data de saída acompanha a situação "desligado". */
export type SaidaJunto =
  | { tipo: 'nao' }
  /** O banco grava a data desta mesma origem, na mesma ação. */
  | { tipo: 'junto'; data: string }
  /** A origem não informa a data: o banco usaria uma antiga do cadastro, então não vai. */
  | { tipo: 'sem_data' };

export function saidaJunto(diferencas: Diferenca[], escolhas: Record<string, Escolha | undefined>): SaidaJunto {
  const situacao = diferencas.find((d) => d.campo === 'status');
  const escolha = situacao && escolhas[situacao.id];
  if (!situacao || !escolha || escolha.origem === 'dp' || valorEscolhido(situacao, escolha) !== 'desligado') {
    return { tipo: 'nao' };
  }
  const saida = diferencas.find((d) => d.campo === 'data_desligamento');
  const data = saida && origensDe(saida).find((o) => o.origem === escolha.origem)?.valor;
  return data ? { tipo: 'junto', data } : { tipo: 'sem_data' };
}

/**
 * Escolhas de uma pessoa na ordem que o banco aceita: a situação antes da data de
 * desligamento. A data que já vai com a situação não é enviada de novo, e "desligado"
 * sem data de saída não é enviado.
 */
export function escolhasEmOrdem(diferencas: Diferenca[], escolhas: Record<string, Escolha | undefined>) {
  const { tipo } = saidaJunto(diferencas, escolhas);
  const fora = { nao: [] as string[], junto: ['data_desligamento'], sem_data: ['status', 'data_desligamento'] }[tipo];
  return diferencas
    .filter((d) => escolhaCompleta(escolhas[d.id]) && !fora.includes(d.campo))
    .sort((a, b) => Number(b.campo === 'status') - Number(a.campo === 'status'))
    .map((d) => ({ diferenca: d, escolha: escolhas[d.id] as Escolha }));
}
