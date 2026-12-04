import type { MedidaDisciplinarComColaborador } from '@/types/medidasDisciplinares';
import { initialForm, type MedidaFormState } from './medidaFormConstants';

type MedidaEditavel = Pick<
  MedidaDisciplinarComColaborador,
  | 'colaborador_id'
  | 'tipo'
  | 'data_ocorrencia'
  | 'data_conhecimento_fato'
  | 'gravidade'
  | 'descricao'
  | 'dias_suspensao'
  | 'artigo_clt'
  | 'testemunha_1_nome'
  | 'testemunha_1_cpf'
  | 'testemunha_2_nome'
  | 'testemunha_2_cpf'
  | 'documento_url'
  | 'recusa_assinatura'
  | 'motivo_recusa'
  | 'status_workflow'
  | 'colaborador_ciente'
  | 'assinado_em'
>;

/**
 * Só rascunho (ou status nulo) é corrigível. Ciência registrada ou assinatura presente
 * bloqueiam a edição mesmo em rascunho: o colaborador já viu o documento.
 */
export function podeEditarMedida(
  m: Pick<MedidaEditavel, 'status_workflow' | 'colaborador_ciente' | 'assinado_em'>
): boolean {
  const status = m.status_workflow ?? 'rascunho';
  if (status !== 'rascunho') return false;
  if (m.colaborador_ciente) return false;
  if (m.assinado_em) return false;
  return true;
}

/** Motivo exibido no tooltip quando o lápis está desabilitado. */
export function motivoBloqueioEdicao(
  m: Pick<MedidaEditavel, 'status_workflow' | 'colaborador_ciente' | 'assinado_em'>
): string {
  if (m.colaborador_ciente) return 'Colaborador já deu ciência: rejeite e registre outra medida';
  if (m.assinado_em) return 'Documento já assinado: rejeite e registre outra medida';
  const status = m.status_workflow ?? 'rascunho';
  if (status !== 'rascunho') return 'Já está no fluxo de aprovação: rejeite e registre outra medida';
  return 'Corrigir medida';
}

const texto = (v: string | null | undefined) => v ?? '';

/** Preenche o formulário a partir da medida existente. */
export function inicializarForm(m: MedidaEditavel | null | undefined): MedidaFormState {
  if (!m) return { ...initialForm };
  return {
    colaborador_id: texto(m.colaborador_id),
    tipo: texto(m.tipo) || initialForm.tipo,
    data_ocorrencia: texto(m.data_ocorrencia),
    data_conhecimento_fato: texto(m.data_conhecimento_fato),
    gravidade: texto(m.gravidade),
    descricao: texto(m.descricao),
    dias_suspensao: m.dias_suspensao == null ? '' : String(m.dias_suspensao),
    artigo_clt: texto(m.artigo_clt),
    testemunha_1_nome: texto(m.testemunha_1_nome),
    testemunha_1_cpf: texto(m.testemunha_1_cpf),
    testemunha_2_nome: texto(m.testemunha_2_nome),
    testemunha_2_cpf: texto(m.testemunha_2_cpf),
    documento_url: texto(m.documento_url),
    recusa_assinatura: !!m.recusa_assinatura,
    motivo_recusa: texto(m.motivo_recusa),
  };
}

/** Converte o formulário no payload de update (mesmos campos do cadastro). */
export function formParaAtualizacao(d: MedidaFormState) {
  return {
    tipo: d.tipo,
    descricao: d.descricao,
    data_ocorrencia: d.data_ocorrencia,
    dias_suspensao: d.dias_suspensao ? Number(d.dias_suspensao) : null,
    artigo_clt: d.artigo_clt || null,
    gravidade: d.gravidade || null,
    data_conhecimento_fato: d.data_conhecimento_fato || null,
    testemunha_1_nome: d.testemunha_1_nome || null,
    testemunha_1_cpf: d.testemunha_1_cpf || null,
    testemunha_2_nome: d.testemunha_2_nome || null,
    testemunha_2_cpf: d.testemunha_2_cpf || null,
    documento_url: d.documento_url || null,
    recusa_assinatura: d.recusa_assinatura || false,
    motivo_recusa: d.motivo_recusa || null,
  };
}