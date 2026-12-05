import type { Dispatch, SetStateAction } from 'react';

export const tipoLabels: Record<string, string> = {
  advertencia_verbal: 'Advertência Verbal',
  advertencia_escrita: 'Advertência Escrita',
  suspensao: 'Suspensão',
  justa_causa: 'Justa Causa',
};
export const artigosCLT = [
  { value: 'art_482_a', label: 'Art. 482, a - Ato de improbidade' },
  { value: 'art_482_b', label: 'Art. 482, b - Incontinência de conduta' },
  { value: 'art_482_c', label: 'Art. 482, c - Negociação habitual' },
  { value: 'art_482_d', label: 'Art. 482, d - Condenação criminal' },
  { value: 'art_482_e', label: 'Art. 482, e - Desídia' },
  { value: 'art_482_f', label: 'Art. 482, f - Embriaguez habitual' },
  { value: 'art_482_g', label: 'Art. 482, g - Violação de segredo' },
  { value: 'art_482_h', label: 'Art. 482, h - Indisciplina' },
  { value: 'art_482_i', label: 'Art. 482, i - Insubordinação' },
  { value: 'art_482_j', label: 'Art. 482, j - Abandono de emprego' },
  { value: 'art_482_k', label: 'Art. 482, k - Ato lesivo à honra' },
  { value: 'outro', label: 'Outro' },
];

/** Estado do formulário de medida disciplinar. */
export interface MedidaFormState {
  colaborador_id: string;
  tipo: string;
  data_ocorrencia: string;
  data_conhecimento_fato: string;
  gravidade: string;
  descricao: string;
  dias_suspensao: string;
  artigo_clt: string;
  testemunha_1_nome: string;
  testemunha_1_cpf: string;
  testemunha_2_nome: string;
  testemunha_2_cpf: string;
  documento_url: string;
  recusa_assinatura: boolean;
  motivo_recusa: string;
}

export interface MedidaSugestao {
  tipo_sugerido: string;
  justificativa: string;
}

export const initialForm: MedidaFormState = {
  colaborador_id: '',
  tipo: 'advertencia_verbal',
  data_ocorrencia: '',
  data_conhecimento_fato: '',
  gravidade: '',
  descricao: '',
  dias_suspensao: '',
  artigo_clt: '',
  testemunha_1_nome: '',
  testemunha_1_cpf: '',
  testemunha_2_nome: '',
  testemunha_2_cpf: '',
  documento_url: '',
  recusa_assinatura: false,
  motivo_recusa: '',
};

export interface MedidaFormFieldsProps {
  form: MedidaFormState;
  setForm: Dispatch<SetStateAction<MedidaFormState>>;
  colaboradores: Array<{ id: string; nome_completo: string }>;
  sugestao?: MedidaSugestao | null;
  /** Na edição o colaborador já está lotado: trocar a pessoa reescreveria a medida de outra. */
  colaboradorTravado?: boolean;
  /** Sugestão de próxima medida só faz sentido ao registrar. */
  mostrarSugestao?: boolean;
}

