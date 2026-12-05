import { supabase } from '@/integrations/supabase/client';
import type { Tables, Insertable, Updatable } from '@/integrations/supabase/database.types';
import { validateInput, validateTablePayload } from '@/schemas/validate';
import {
  centroCustoSchema,
  contaBancariaSchema,
  dadosEstagiarioSchema,
  documentoPessoalSchema,
  feriasAprovacaoSchema,
  feriasArquivoSchema,
} from '@/schemas/referencias';

// Helper genérico para listar tabelas de referência
async function listarReferencia(tabela: string, orderBy = 'nome'): Promise<unknown[]> {
  const { data, error } = await supabase.from(tabela).select('*').order(orderBy);
  if (error) throw error;
  return (data as unknown[]) || [];
}

// =============================================
// Tabelas de Referência - Leitura
// =============================================
export const listarNacionalidades = () => listarReferencia('nacionalidades');
export const listarTiposDesligamento = () => listarReferencia('tipos_desligamento');
export const listarTiposAvisoPrevio = () => listarReferencia('tipos_aviso_previo');
export const listarTiposDeficiencia = () => listarReferencia('tipos_deficiencia');
export const listarTiposPagamento = () => listarReferencia('tipos_pagamento');
export const listarTiposSalario = () => listarReferencia('tipos_salario');
export const listarRelacionamentosDependentes = () => listarReferencia('relacionamentos_dependentes');
export const listarGenerosDocumento = () => listarReferencia('generos_documento');
export const listarTiposVisto = () => listarReferencia('tipos_visto');
export const listarCondicoesIngresso = () => listarReferencia('condicoes_ingresso');
export const listarTemposResidencia = () => listarReferencia('tempos_residencia');
export const listarDescricoesLogradouro = () => listarReferencia('descricoes_logradouro');
export const listarPaises = () => listarReferencia('paises');
export const listarCategoriasTrabalhador = () => listarReferencia('categorias_trabalhador');
export const listarRelacionamentosContatoEmergencia = () => listarReferencia('relacionamentos_contato_emergencia');
export const listarMotivosAfastamento = () => listarReferencia('motivos_afastamento');

// =============================================
// Centros de Custo (CRUD completo)
// =============================================
export async function listarCentrosCusto(empresaId: string): Promise<unknown[]> {
  if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
  const { data, error } = await supabase.from('centros_custo').select('*').eq('empresa_id', empresaId).order('nome');
  if (error) throw error;
  return data || [];
}

export async function criarCentroCusto(centro: Insertable<'centros_custo'>): Promise<Tables<'centros_custo'>> {
  validateInput(centroCustoSchema, centro, 'criarCentroCusto');
  const { data, error } = await supabase
    .from('centros_custo')
    .insert(validateTablePayload('centros_custo', [centro], 'tabelasReferenciaService:centros_custo'))
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Nenhum registro de centro de custo foi retornado.');
  return data;
}

export async function atualizarCentroCusto(
  id: string,
  dados: Updatable<'centros_custo'>,
  empresaId: string
): Promise<void> {
  if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
  validateInput(centroCustoSchema, dados, 'atualizarCentroCusto');
  const { error } = await supabase
    .from('centros_custo')
    .update(validateTablePayload('centros_custo', dados, 'tabelasReferenciaService:centros_custo'))
    .eq('id', id)
    .eq('empresa_id', empresaId);
  if (error) throw error;
}

export async function excluirCentroCusto(id: string, empresaId: string): Promise<void> {
  if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
  const { error } = await supabase.from('centros_custo').delete().eq('id', id).eq('empresa_id', empresaId);
  if (error) throw error;
}

// =============================================
// Contas Bancárias
// =============================================
export async function listarContasBancarias(
  colaboradorId: string,
  empresaId: string
): Promise<Tables<'contas_bancarias'>[]> {
  if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
  const { data, error } = await supabase
    .from('contas_bancarias')
    .select('*')
    .eq('colaborador_id', colaboradorId)
    .eq('empresa_id', empresaId)
    .order('principal', { ascending: false });
  if (error) throw error;
  return data || [];
}

// `empresaId` é obrigatório (mesma exigência de atualizarContaBancaria/
// excluirContaBancaria) e NUNCA é aceito a partir de `conta.empresa_id` — o
// valor informado aqui sempre prevalece sobre qualquer campo vindo da UI.
export async function criarContaBancaria(
  conta: Insertable<'contas_bancarias'>,
  empresaId: string
): Promise<Tables<'contas_bancarias'>> {
  validateInput(contaBancariaSchema, conta, 'criarContaBancaria');
  if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');

  const colaboradorId = conta.colaborador_id;
  if (!colaboradorId) throw new Error('colaborador_id obrigatório para criar conta bancária');

  // Confirma que o colaborador realmente pertence à empresa informada antes
  // de inserir — nunca confia apenas no que a UI enviou.
  const { data: colaborador, error: colaboradorError } = await supabase
    .from('v_colaboradores_pii_projetada')
    .select('id, empresa_id')
    .eq('id', colaboradorId)
    .maybeSingle();
  if (colaboradorError) throw colaboradorError;
  if (!colaborador || colaborador.empresa_id !== empresaId) {
    throw new Error('Colaborador não pertence à empresa atual — operação bloqueada por isolamento de tenant.');
  }

  // Proteção de aplicação contra uma segunda conta "principal" (não substitui
  // uma constraint de banco: sob concorrência, duas requisições simultâneas
  // ainda poderiam passar por esta checagem antes de qualquer uma inserir).
  // Nunca desmarca a conta principal existente — apenas bloqueia a nova.
  if (conta.principal) {
    const { count, error: principalError } = await supabase
      .from('contas_bancarias')
      .select('id', { count: 'exact', head: true })
      .eq('colaborador_id', colaboradorId)
      .eq('empresa_id', empresaId)
      .eq('principal', true);
    if (principalError) throw principalError;
    if ((count || 0) > 0) {
      throw new Error('Este colaborador já possui uma conta bancária principal.');
    }
  }

  const { data, error } = await supabase
    .from('contas_bancarias')
    .insert(
      validateTablePayload(
        'contas_bancarias',
        [{ ...conta, empresa_id: empresaId }],
        'tabelasReferenciaService:contas_bancarias'
      )
    )
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Nenhum registro de conta bancária foi retornado.');
  return data;
}

export async function atualizarContaBancaria(
  id: string,
  dados: Updatable<'contas_bancarias'>,
  empresaId: string
): Promise<void> {
  if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
  validateInput(contaBancariaSchema, dados, 'atualizarContaBancaria');
  const { error } = await supabase
    .from('contas_bancarias')
    .update(validateTablePayload('contas_bancarias', dados, 'tabelasReferenciaService:contas_bancarias'))
    .eq('id', id)
    .eq('empresa_id', empresaId);
  if (error) throw error;
}

export async function excluirContaBancaria(id: string, empresaId: string): Promise<void> {
  if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
  const { error } = await supabase.from('contas_bancarias').delete().eq('id', id).eq('empresa_id', empresaId);
  if (error) throw error;
}

// =============================================
// Dados de Estagiário
// =============================================
export async function obterDadosEstagiario(colaboradorId: string): Promise<Tables<'dados_estagiario'> | null> {
  const { data, error } = await supabase
    .from('dados_estagiario')
    .select('*')
    .eq('colaborador_id', colaboradorId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function salvarDadosEstagiario(
  colaboradorId: string,
  dados: Updatable<'dados_estagiario'>
): Promise<Tables<'dados_estagiario'>> {
  try {
    validateInput(dadosEstagiarioSchema, { ...dados, colaborador_id: colaboradorId }, 'salvarDadosEstagiario');
    const existing = await obterDadosEstagiario(colaboradorId);

    if (existing) {
      const { data, error } = await supabase
        .from('dados_estagiario')
        .update(validateTablePayload('dados_estagiario', dados, 'tabelasReferenciaService:dados_estagiario'))
        .eq('id', existing.id)
        .select()
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Nenhum registro de dados de estagiário foi retornado.');
      return data;
    }
    const { data, error } = await supabase
      .from('dados_estagiario')
      .insert(
        validateTablePayload(
          'dados_estagiario',
          [{ ...dados, colaborador_id: colaboradorId }],
          'tabelasReferenciaService:dados_estagiario'
        )
      )
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Nenhum registro de dados de estagiário foi retornado.');
    return data;
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Erro desconhecido';
    throw new Error(`Falha ao salvar dados de estagiário: ${msg}`, { cause: e });
  }
}

// =============================================
// Documentos Pessoais Arquivos
// =============================================
export async function listarDocumentosPessoais(
  colaboradorId: string
): Promise<Tables<'documentos_pessoais_arquivos'>[]> {
  const { data, error } = await supabase
    .from('documentos_pessoais_arquivos')
    .select('*')
    .eq('colaborador_id', colaboradorId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function criarDocumentoPessoal(
  doc: Insertable<'documentos_pessoais_arquivos'>
): Promise<Tables<'documentos_pessoais_arquivos'>> {
  validateInput(documentoPessoalSchema, doc, 'criarDocumentoPessoal');
  const { data, error } = await supabase
    .from('documentos_pessoais_arquivos')
    .insert(
      validateTablePayload(
        'documentos_pessoais_arquivos',
        [doc],
        'tabelasReferenciaService:documentos_pessoais_arquivos'
      )
    )
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Nenhum registro de documento pessoal foi retornado.');
  return data;
}

export async function excluirDocumentoPessoal(colaboradorId: string, id: string): Promise<void> {
  if (!colaboradorId) throw new Error('colaborador_id obrigatório para isolamento de tenant');
  const { error } = await supabase
    .from('documentos_pessoais_arquivos')
    .delete()
    .eq('id', id)
    .eq('colaborador_id', colaboradorId);
  if (error) throw error;
}

// =============================================
// Férias - Workflow de Aprovação
// =============================================
export async function listarFeriasAprovacoes(feriasId: string): Promise<unknown[]> {
  const { data, error } = await supabase
    .from('ferias_aprovacoes')
    .select('*')
    .eq('ferias_id', feriasId)
    .order('created_at');
  if (error) throw error;
  return data || [];
}

export async function criarFeriasAprovacao(
  aprovacao: Insertable<'ferias_aprovacoes'>
): Promise<Tables<'ferias_aprovacoes'>> {
  validateInput(feriasAprovacaoSchema, aprovacao, 'criarFeriasAprovacao');
  const { data, error } = await supabase
    .from('ferias_aprovacoes')
    .insert(validateTablePayload('ferias_aprovacoes', [aprovacao], 'tabelasReferenciaService:ferias_aprovacoes'))
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Nenhum registro de aprovação de férias foi retornado.');
  return data;
}

export async function atualizarFeriasAprovacao(
  feriasId: string,
  id: string,
  dados: Updatable<'ferias_aprovacoes'>
): Promise<void> {
  if (!feriasId) throw new Error('ferias_id obrigatório para isolamento de tenant');
  const { error } = await supabase
    .from('ferias_aprovacoes')
    .update(validateTablePayload('ferias_aprovacoes', dados, 'tabelasReferenciaService:ferias_aprovacoes'))
    .eq('id', id)
    .eq('ferias_id', feriasId);
  if (error) throw error;
}

// =============================================
// Férias - Arquivos
// =============================================
export async function listarFeriasArquivos(feriasId: string): Promise<unknown[]> {
  const { data, error } = await supabase
    .from('ferias_arquivos')
    .select('*')
    .eq('ferias_id', feriasId)
    .order('created_at');
  if (error) throw error;
  return data || [];
}

export async function criarFeriasArquivo(arquivo: Insertable<'ferias_arquivos'>): Promise<Tables<'ferias_arquivos'>> {
  validateInput(feriasArquivoSchema, arquivo, 'criarFeriasArquivo');
  const { data, error } = await supabase
    .from('ferias_arquivos')
    .insert(validateTablePayload('ferias_arquivos', [arquivo], 'tabelasReferenciaService:ferias_arquivos'))
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Nenhum registro de arquivo de férias foi retornado.');
  return data;
}

// =============================================
// Dependentes - Benefícios (vinculação)
// =============================================
export async function listarDependentesBeneficios(dependenteId: string): Promise<unknown[]> {
  const { data, error } = await supabase.from('dependentes_beneficios').select('*').eq('dependente_id', dependenteId);
  if (error) throw error;
  return data || [];
}

export async function vincularDependenteBeneficio(
  vinculo: Insertable<'dependentes_beneficios'>
): Promise<Tables<'dependentes_beneficios'>> {
  const { data, error } = await supabase
    .from('dependentes_beneficios')
    .upsert(
      validateTablePayload('dependentes_beneficios', [vinculo], 'tabelasReferenciaService:dependentes_beneficios'),
      { onConflict: 'dependente_id,beneficio_id' }
    )
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Falha ao vincular dependente ao benefício.');
  return data;
}

export async function desvincularDependenteBeneficio(dependenteId: string, beneficioId: string): Promise<void> {
  const { error } = await supabase
    .from('dependentes_beneficios')
    .delete()
    .eq('dependente_id', dependenteId)
    .eq('beneficio_id', beneficioId);
  if (error) throw error;
}
