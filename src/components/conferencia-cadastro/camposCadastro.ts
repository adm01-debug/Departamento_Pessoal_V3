import { parseDateLocalISO } from '@/utils/dateLocal';
import type { Diferenca, NomesPorId } from '@/services/conferenciaCadastroService';

/** Cadastro sorteado para o RH conferir inteiro: não há valor a escolher, só o "está certo". */
export const CAMPO_AMOSTRA = 'amostra';

const CAMPOS: Record<string, string> = {
  amostra: 'Conferir o cadastro inteiro',
  bairro: 'Bairro',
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

export const ehData = (campo: string) => campo.startsWith('data_') || campo.endsWith('_validade');
/** Campo que guarda um código: outro valor se escolhe na ficha da pessoa, e não digitando. */
export const ehCodigo = (campo: string) => campo.endsWith('_id');

/** Valor como a pessoa lê: data no formato brasileiro, dinheiro em reais, nome no lugar do código. */
export function valorLegivel(campo: string, valor: string | null | undefined, nomes: NomesPorId): string {
  if (!valor) return 'Sem informação';
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return parseDateLocalISO(valor)?.toLocaleDateString('pt-BR') ?? valor;
  if (campo === 'salario_base' && Number.isFinite(Number(valor))) {
    return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  if (ehCodigo(campo)) return nomes[valor] ?? 'Não está nas listas do sistema';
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

/**
 * A situação virou "desligado": o banco grava a data de saída da mesma origem, na mesma
 * ação. Devolve essa origem, ou nada quando a data segue como escolha à parte.
 */
export function origemDaSaida(diferencas: Diferenca[], escolhas: Record<string, Escolha | undefined>) {
  const situacao = diferencas.find((d) => d.campo === 'status');
  const escolha = situacao && escolhas[situacao.id];
  if (!situacao || !escolha || escolha.origem === 'dp') return undefined;
  return valorEscolhido(situacao, escolha) === 'desligado' ? escolha.origem : undefined;
}

/**
 * Escolhas de uma pessoa na ordem que o banco aceita: a situação antes da data de
 * desligamento. Quando a data já vai com a situação, ela não é enviada de novo.
 */
export function escolhasEmOrdem(diferencas: Diferenca[], escolhas: Record<string, Escolha | undefined>) {
  const semData = origemDaSaida(diferencas, escolhas) !== undefined;
  return diferencas
    .filter((d) => escolhaCompleta(escolhas[d.id]) && !(semData && d.campo === 'data_desligamento'))
    .sort((a, b) => Number(b.campo === 'status') - Number(a.campo === 'status'))
    .map((d) => ({ diferenca: d, escolha: escolhas[d.id] as Escolha }));
}
