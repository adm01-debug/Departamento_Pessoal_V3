export interface Cargo {
  id: string;
  nome: string;
  descricao?: string;
  cbo?: string;
  nivel_hierarquico?: number;
  salario_base?: number;
  ativo?: boolean;
  empresa_id?: string;
  version?: number;
  created_at?: string;
  /** Vinculo esperado de quem ocupa o cargo; diferente no cadastro vira pendencia do RH. */
  tipo_contrato_padrao?: string | null;
  /** um: responde o primeiro substituto presente. juntos: so vale com todos. */
  substituicao?: string | null;
}

export interface Departamento {
  id: string;
  nome: string;
  codigo_centro_custo?: string;
  departamento_pai_id?: string;
  ativo?: boolean;
  empresa_id?: string;
  created_at?: string;
  /** Dias trabalhados: 0 domingo a 6 sabado. Vazio = a confirmar. */
  expediente_dias?: number[] | null;
  expediente_entrada?: string | null;
  expediente_saida?: string | null;
  /** Almoco em minutos; vazio = a confirmar. */
  expediente_intervalo_minutos?: number | null;
  /** Cargo que chefia: com uma pessoa nele, ela e o responsavel. */
  cargo_chefe_id?: string | null;
  cidade?: string | null;
  uf?: string | null;
}

export interface Empresa {
  id: string;
  nome_fantasia: string | null;
  razao_social: string;
  cnpj: string | null;
  inscricao_estadual?: string | null;
  inscricao_municipal?: string | null;
  cnae?: string | null;
  cep?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  telefone?: string | null;
  email?: string | null;
  logo_url?: string | null;
  ativa?: boolean;
  ativo?: boolean; // added both for compatibility
  /** QA-154: carimbo do encerramento (empresa arquivada, nunca apagada). */
  encerrada_em?: string | null;
  encerrada_motivo?: string | null;
  encerrada_por?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Colaborador {
  id: string;
  /** Vínculo com `auth.users` quando o colaborador tem acesso ao sistema. */
  user_id?: string | null;
  nome_completo: string;
  cpf: string;
  email: string;
  status: 'ativo' | 'afastado' | 'desligado';
  departamento?: string;
  cargo?: string;
  /** Colunas reais de `colaboradores` que a aba Trabalho & Hierarquia lê.
   * Opcionais porque `buscarPorId` as traz, mas listagens enxutas não. */
  cargo_id?: string | null;
  cbo?: string | null;
  centro_custo?: string | null;
  centro_custo_id?: string | null;
  local_trabalho?: string | null;
  local_trabalho_id?: string | null;
  time_id?: string | null;
  supervisor_id?: string | null;
  tipo_contrato?: string | null;
  jornada_semanal?: number | null;
  horario_entrada?: string | null;
  horario_saida?: string | null;
  /** Coluna real `intervalo_minutos` (não `horario_intervalo`). */
  intervalo_minutos?: number | null;
  empresa_id: string;
  version?: number;
  created_at?: string;
  foto_url?: string;
  data_admissao?: string;
  salario_base?: number;
  cidade?: string;
  uf?: string;
  observacoes?: string;
  matricula?: string;
  /** Dados pessoais e de contato que `buscarPorId` traz via `select('*')`.
   * Colunas reais de `public.colaboradores` (conferidas no banco canônico);
   * opcionais porque listagens enxutas não as selecionam. */
  nome_social?: string | null;
  rg?: string | null;
  rg_orgao_emissor?: string | null;
  rg_uf?: string | null;
  data_nascimento?: string | null;
  estado_civil?: string | null;
  email_pessoal?: string | null;
  telefone?: string | null;
  celular?: string | null;
  cep?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
}

export interface Ferias {
  id: string;
  colaborador_id: string;
  data_inicio: string;
  data_fim: string;
  // Espelha o mapa de transicoes de trg_ferias_status_transition no banco.
  status:
    | 'solicitada' /* estado inicial */
    | 'em_analise'
    | 'pendente_aprovacao'
    | 'aprovada'
    | 'rejeitada'
    | 'cancelada'
    | 'agendada'
    | 'em_gozo'
    | 'concluida'
    | 'vencida';
  empresa_id: string;
  created_at?: string;
  colaborador_nome?: string;
  aprovado_rh?: boolean | null;
  aprovado_gestor?: boolean | null;
  abono_pecuniario?: boolean | null;
  adiantamento_13?: boolean | null;
  adiantamento_13o?: boolean | null;
  aviso_pdf_url?: string | null;
  enviado_contabilidade?: boolean | null;
  cancelado?: boolean | null;
  pagamento_confirmado_em?: string | null;
  dias_gozo?: number;
  dias_ferias?: number | null;
  colaborador?: {
    nome_completo: string;
    foto_url?: string | null;
    cpf?: string;
    cargo?: string | null;
    departamento?: string | null;
  } | null;
}

/** ASO com embed de colaborador (select `colaborador:colaboradores(nome_completo, departamento)`). */
export type AsoComColaborador = import('@/integrations/supabase/database.types').Tables<'asos'> & {
  colaborador?: { nome_completo: string; departamento: string | null } | null;
};

/** Subconjunto de ASO usado em listagens/gráficos (fixtures de teste parciais compilam). */
export type AsoResumo = Pick<
  import('@/integrations/supabase/database.types').Tables<'asos'>,
  'id' | 'tipo' | 'data_exame' | 'data_validade' | 'medico_nome'
> & {
  colaborador?: { nome_completo?: string | null; departamento?: string | null } | null;
};

export interface Documento {
  id: string;
  nome: string;
  url: string;
  tipo: string;
  colaborador_id?: string;
  empresa_id?: string;
  created_at?: string;
}

/** Funcionario — alias semântico para Colaborador (compatibilidade) */
export interface Funcionario extends Colaborador {
  matricula: string;
}

export interface Dependente {
  id: string;
  colaborador_id: string;
  nome_completo: string;
  cpf?: string;
  data_nascimento?: string;
  grau_parentesco?: string;
  irrf_dependente?: boolean;
  salario_familia?: boolean;
  created_at?: string;
}

export interface Endereco {
  id: string;
  colaborador_id?: string;
  empresa_id?: string;
  cep: string;
  logradouro: string;
  numero?: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
  tipo?: string;
  created_at?: string;
}

export interface Periodo {
  dataInicio: string;
  dataFim: string;
}
