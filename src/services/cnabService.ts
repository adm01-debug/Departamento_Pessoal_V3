import { supabase, type QueryBuilderType } from '@/integrations/supabase/client';
import { formatDateLocalISO } from '@/utils/dateLocal';
import { validateInput, validateTablePayload } from '@/schemas/validate';
import { cnabConfiguracaoSchema } from '@/schemas/workflowsPremiacoesCnab';
import { validarCPF } from '@/lib/documentos';
import { lerTodasAsPaginas, type RespostaPagina } from '@/lib/paginacao';
import {
  edgeFunctionsService,
  mensagemPagamento,
  type ItemCnabRemessa,
  type ItemPixLote,
  type TipoChavePix,
} from '@/services/edgeFunctionsService';

export interface CNABConfig {
  banco_codigo: string;
  agencia: string;
  agencia_digito?: string;
  conta: string;
  conta_digito: string;
  convenio: string;
  codigo_empresa?: string;
  nome_empresa?: string;
}

interface CnabConfigRecord {
  id: string;
  empresa_id: string;
  banco_codigo: string;
  agencia: string;
  agencia_digito?: string;
  conta: string;
  conta_digito: string;
  convenio: string;
  codigo_empresa?: string;
  nome_empresa?: string;
}

const onlyDigits = (v: unknown) => String(v ?? '').replace(/\D/g, '');

interface CnabRemessaRecord {
  id: string;
  empresa_id: string;
  banco_codigo: string;
  status: string;
  valor_total: number;
  total_pagamentos: number;
  arquivo_remessa?: string;
  folha_id?: string;
  created_at?: string;
}

/**
 * Contas bancárias dos colaboradores em lotes de LOTE_IN: .in() com 1000+
 * valores estoura a URL do PostgREST e volta truncado sem erro — a remessa
 * saía com favorecidos faltando (etapa 247/TR-20).
 */
const LOTE_IN = 200;
async function lerContasPorColaborador(colaboradorIds: string[]): Promise<ContaBancariaRecord[]> {
  const ids = [...new Set(colaboradorIds.filter(Boolean))];
  if (!ids.length) return [];
  const contas: ContaBancariaRecord[] = [];
  for (let i = 0; i < ids.length; i += LOTE_IN) {
    const { data, error } = await supabase
      .from('contas_bancarias')
      .select('*')
      .in('colaborador_id', ids.slice(i, i + LOTE_IN))
      .eq('principal', true);
    if (error) throw error;
    if (data?.length) contas.push(...(data as ContaBancariaRecord[]));
  }
  return contas;
}

interface ContaBancariaRecord {
  id: string;
  colaborador_id: string;
  banco_codigo: string;
  agencia: string;
  agencia_digito?: string;
  conta: string;
  digito?: string;
  tipo_conta?: string;
  pix_chave?: string;
  pix_tipo?: string;
  principal?: boolean;
}

/** Um favorecido da folha apto a pagamento, no contrato da edge `cnab-remessa`. */
export interface FavorecidoRemessa extends ItemCnabRemessa {
  tem_pix: boolean;
  banco_codigo: string;
}

interface CnabItemRecord {
  id: string;
  remessa_id: string;
  colaborador_id: string;
  folha_item_id?: string;
  nome_favorecido: string;
  cpf_cnpj_favorecido: string;
  valor_pagamento: number;
  seu_numero: string;
  status: string;
  codigo_ocorrencia?: string;
  mensagem_ocorrencia?: string;
}

interface FolhaItemRecord {
  id: string;
  colaborador_id: string;
  folha_id: string;
  total_liquido: number;
  colaborador?: { id: string; nome_completo: string; cpf: string };
}

/**
 * Só quem tem o que receber vai para o banco. Líquido zero (mês inteiro de férias, já
 * pago no recibo) e negativo (com a decisão do RH registrada) são normais: antes iam
 * no CNAB 240 com esse valor e derrubavam o CNAB 400 de todo mundo.
 */
function comLiquidoAPagar(itens: FolhaItemRecord[]): FolhaItemRecord[] {
  const aPagar = itens.filter((i) => Number(i.total_liquido) > 0);
  if (aPagar.length === 0) throw new Error('Nenhum colaborador desta folha tem valor a receber.');
  return aPagar;
}

type DataRecord = Record<string, unknown>;

// Uma remessa por folha é garantida por índice único parcial. O bridge troca o
// código pg 23505 por INSERT_ERROR, então o detect da corrida é o re-query:
// achou remessa do mesmo banco → reusa arquivo 'enviado' ou aborta com geração
// em andamento; banco diferente → rejeita (nunca devolve arquivo de outro
// banco); não achou → o erro era outro e volta a propagar.
async function remessaConcorrente(
  empresaId: string,
  folhaId: string,
  original: unknown,
  bancoCodigo: string
): Promise<string> {
  const { data } = await supabase
    .from('cnab_remessas')
    .select('status, arquivo_remessa, banco_codigo')
    .eq('empresa_id', empresaId)
    .eq('folha_id', folhaId)
    .maybeSingle();
  const rec = data as Pick<CnabRemessaRecord, 'status' | 'arquivo_remessa' | 'banco_codigo'> | null;
  if (rec?.status === 'enviado' && rec.arquivo_remessa && rec.banco_codigo === bancoCodigo) {
    return rec.arquivo_remessa;
  }
  if (rec?.status === 'enviado') {
    throw new Error(`Folha já possui remessa enviada para outro banco (${rec.banco_codigo}).`);
  }
  if (rec) throw new Error('Remessa já está sendo gerada para esta folha — aguarde e tente novamente.');
  throw original instanceof Error ? original : new Error('Falha ao criar remessa');
}

// Claim atômico de remessa pendente: só o primeiro UPDATE que casa
// status='pendente' leva a linha (o bridge devolve as linhas atualizadas).
// 'processando' parado >10min é tentativa abortada e pode ser retomado.
// O filtro de banco impede retomar remessa de outro banco (config trocada):
// sem claim, cai no re-query que rejeita banco divergente.
async function claimRemessa(remessaId: string, bancoCodigo: string): Promise<CnabRemessaRecord | null> {
  const payload = validateTablePayload(
    'cnab_remessas',
    { status: 'processando' } as Partial<CnabRemessaRecord>,
    'cnabService:cnab_remessas'
  );
  const table = () => supabase.from('cnab_remessas') as unknown as QueryBuilderType;
  const fresh = await table()
    .update(payload)
    .eq('id', remessaId)
    .eq('status', 'pendente')
    .eq('banco_codigo', bancoCodigo);
  const freshRows = (fresh.data ?? []) as CnabRemessaRecord[];
  if (freshRows.length > 0) return freshRows[0];
  // O bridge rejeita filtros não-eq em writes — o claim stale fazia
  // .lt('updated_at') num UPDATE e falhava sempre, travando a remessa em
  // 'processando' para sempre. Em dois passos: SELECT stale (leitura aceita
  // .lt) → UPDATE por eq, com o updated_at lido como lock otimista.
  const staleBefore = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const staleFound = await table()
    .select('id, updated_at')
    .eq('id', remessaId)
    .eq('status', 'processando')
    .eq('banco_codigo', bancoCodigo)
    .lt('updated_at', staleBefore);
  const staleRow = ((staleFound.data ?? []) as { id: string; updated_at: string }[])[0];
  if (!staleRow) return null;
  const stale = await table()
    .update(payload)
    .eq('id', remessaId)
    .eq('status', 'processando')
    .eq('banco_codigo', bancoCodigo)
    .eq('updated_at', staleRow.updated_at);
  const staleRows = (stale.data ?? []) as CnabRemessaRecord[];
  return staleRows[0] ?? null;
}

// Recovery de tentativa abortada pode ter deixado itens gravados; sob o claim
// exclusivo, limpar e regravar mantém a remessa idempotente.
async function limparItensRemessa(remessaId: string): Promise<void> {
  const { error } = await (supabase.from('cnab_itens') as unknown as QueryBuilderType)
    .delete()
    .eq('remessa_id', remessaId);
  if (error) throw error;
}

// ─── Peças puras do CNAB240 (QA-069) ────────────────────────────────────────
// O caminho por edge formata o arquivo com ESTAS funções — não existe um segundo
// formatador. Layout FEBRABAN posicional: qualquer mudança aqui muda o arquivo.

const padCnab = (val: unknown, len: number, char = ' ', side: 'left' | 'right' = 'right') => {
  // CNAB é ASCII posicional: diacríticos viram 2+ bytes em UTF-8 e deslocariam
  // todos os campos seguintes — remove antes de medir.
  const s = String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '')
    .substring(0, len);
  return side === 'right' ? s.padEnd(len, char) : s.padStart(len, char);
};

/** Valor em centavos, 15 dígitos — QA-r4: `Math.trunc` perdia 1 centavo. */
const formatAmountCnab = (val: number) => padCnab(Math.round(val * 100), 15, '0', 'left');

/**
 * Documentos de uma remessa já gravada (edge `cnab-remessa` cria a remessa e os
 * itens; a formatação é do cliente). Devolve a CNPJ da empresa e o sequencial.
 */
async function dadosRemessaParaArquivo(remessaId: string): Promise<{ cnpjEmpresa: string; sequencial: number }> {
  const { data, error } = await (supabase.from('cnab_remessas') as unknown as QueryBuilderType)
    .select('empresa_id, banco_codigo, sequencial_arquivo')
    .eq('id', remessaId)
    .maybeSingle();
  if (error) throw error;
  const rec = data as { empresa_id?: string; sequencial_arquivo?: number | string } | null;
  if (!rec?.empresa_id || rec.sequencial_arquivo == null) {
    throw new Error('Remessa não encontrada para montar o arquivo.');
  }
  const { data: empresaRow, error: empresaError } = await supabase
    .from('empresas')
    .select('cnpj')
    .eq('id', rec.empresa_id)
    .maybeSingle();
  if (empresaError) throw empresaError;
  const cnpjEmpresa = onlyDigits((empresaRow as DataRecord | null)?.cnpj ?? '');
  if (!/^\d{14}$/.test(cnpjEmpresa) || /^0+$/.test(cnpjEmpresa)) {
    throw new Error('CNPJ da empresa ausente ou inválido — regularize o cadastro antes de gerar a remessa.');
  }
  return { cnpjEmpresa, sequencial: Number(rec.sequencial_arquivo) };
}

/**
 * Formata o CNAB240 de uma remessa que a edge `cnab-remessa` já reservou e
 * gravou. `favorecidos` vem de `montarFavorecidosRemessa` — o mesmo dado que foi
 * enviado à edge, para que posições e valores batam com o que foi auditado.
 */
export function formatarCnab240(params: {
  config: CNABConfig;
  sequencial: number;
  cnpjEmpresa: string;
  remessaId: string;
  favorecidos: FavorecidoRemessa[];
  dataPagamento: string;
}): { conteudo: string; itens: DataRecord[]; totalCentavos: number } {
  const { config, sequencial, cnpjEmpresa, remessaId, favorecidos } = params;
  const pad = padCnab;
  const formatAmount = formatAmountCnab;
  const dateStr = params.dataPagamento.split('-').reverse().join(''); // DDMMAAAA — FEBRABAN
  const timeStr = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
  const lines: string[] = [];
  const itens: DataRecord[] = [];
  let detailSequence = 1;
  let totalCentavos = 0;

  lines.push(
    (
      pad(config.banco_codigo, 3, '0', 'left') +
      '00000' +
      pad('', 9) +
      '2' +
      pad(cnpjEmpresa, 14, '0', 'left') +
      pad(config.convenio, 20) +
      pad(config.agencia, 5, '0', 'left') +
      pad(config.agencia_digito || '', 1) +
      pad(config.conta, 12, '0', 'left') +
      pad(config.conta_digito, 1) +
      ' ' +
      pad(config.nome_empresa || 'EMPRESA', 30) +
      pad('BANCO', 30) +
      pad('', 10) +
      '1' +
      dateStr +
      timeStr +
      pad(sequencial, 6, '0', 'left') +
      '081' +
      '00000' +
      pad('', 69)
    ).padEnd(240, ' ')
  );

  lines.push(
    (
      pad(config.banco_codigo, 3, '0', 'left') +
      '0001' +
      '1' +
      'C' +
      '30' +
      '01' +
      '040' +
      ' ' +
      '2' + // tipo inscrição: 2 = CNPJ
      pad(cnpjEmpresa, 14, '0', 'left') +
      pad(config.convenio, 20) +
      pad(config.agencia, 5, '0', 'left') +
      pad(config.agencia_digito || '', 1) +
      pad(config.conta, 12, '0', 'left') +
      pad(config.conta_digito, 1) +
      ' ' +
      pad(config.nome_empresa || 'EMPRESA', 30) +
      pad('', 40) +
      pad('', 30) +
      pad('', 5) +
      pad('', 15) +
      pad('', 20) +
      pad('', 5) +
      pad('', 3) +
      pad('', 2) +
      dateStr +
      pad('', 10)
    ).padEnd(240, ' ')
  );

  for (const f of favorecidos) {
    const valorCentavos = f.valor_centavos;
    const valor = valorCentavos / 100;
    totalCentavos += valorCentavos;
    const seuNumero = `${remessaId.substring(0, 8)}-${detailSequence}`;

    itens.push({
      remessa_id: remessaId,
      colaborador_id: f.colaborador_id ?? null,
      folha_item_id: f.folha_item_id ?? null,
      nome_favorecido: f.nome_favorecido,
      cpf_cnpj_favorecido: f.cpf_cnpj_favorecido,
      valor_pagamento: valor,
      data_pagamento: params.dataPagamento,
      seu_numero: seuNumero,
      status: 'processando',
    });

    lines.push(
      (
        pad(config.banco_codigo, 3, '0', 'left') +
        '00013' +
        pad(detailSequence++, 5, '0', 'left') +
        'A' +
        '000' +
        '000' +
        pad(f.banco_codigo || '000', 3, '0', 'left') +
        pad(f.agencia_favorecido || '', 5, '0', 'left') +
        pad('', 1) +
        pad(f.conta_favorecido || '', 12, '0', 'left') +
        pad('', 1) +
        ' ' +
        pad(f.nome_favorecido, 30) +
        pad(seuNumero, 20) +
        dateStr +
        'BRL' +
        pad('', 15, '0') +
        formatAmount(valor) +
        pad('', 20) +
        pad('', 8, '0') +
        pad('', 15, '0') +
        pad('', 40) +
        '00' +
        pad('', 10)
      ).padEnd(240, ' ')
    );
  }

  lines.push(
    (
      pad(config.banco_codigo, 3, '0', 'left') +
      '00015' +
      pad('', 9) +
      pad(detailSequence + 1, 6, '0', 'left') +
      pad(totalCentavos, 18, '0', 'left') +
      pad('', 18, '0') +
      pad('', 6) +
      pad('', 165) +
      pad('', 10)
    ).padEnd(240, ' ')
  );

  lines.push(
    (
      pad(config.banco_codigo, 3, '0', 'left') +
      '99999' +
      pad('', 9) +
      '000001' +
      pad(lines.length + 1, 6, '0', 'left') +
      pad('', 6, '0') +
      pad('', 205)
    ).padEnd(240, ' ')
  );

  return { conteudo: lines.join('\r\n'), itens, totalCentavos };
}

/**
 * Lê os dados que a remessa precisa e devolve os favorecidos no contrato da edge.
 * Só entra quem tem conta principal cadastrada — a mesma regra do caminho
 * antigo, para que o arquivo não perca ninguém.
 */
export async function montarFavorecidosRemessa(folhaId: string, dataPagamento: string): Promise<FavorecidoRemessa[]> {
  // Paginado: a consulta sem range voltava no máximo o teto do PostgREST
  // (1000) e a remessa saía sem os pagamentos seguintes, sem erro nenhum
  // (etapa 247/TR-20). `order('id')` é o desempate estável entre páginas.
  const itens = await lerTodasAsPaginas<FolhaItemRecord>(
    (inicio, fim) =>
      supabase
        .from('folha_itens')
        .select(
          `
      *,
      colaborador:colaboradores(id, nome_completo, cpf)
    `
        )
        .eq('folha_id', folhaId)
        .order('id')
        .range(inicio, fim) as unknown as PromiseLike<RespostaPagina<FolhaItemRecord>>,
    'itens da folha'
  );
  if (!itens.length) throw new Error('Nenhum pagamento encontrado para gerar CNAB.');

  const typedItens = comLiquidoAPagar(itens as FolhaItemRecord[]);
  // Contas em lotes de ids: `.in()` com 1000+ valores estoura a URL do
  // PostgREST e volta truncado/sem erro (etapa 247/TR-20).
  const typedContas = await lerContasPorColaborador(typedItens.map((i) => i.colaborador_id));

  const favorecidos: FavorecidoRemessa[] = [];
  for (const item of typedItens) {
    const conta = typedContas.find((c) => c.colaborador_id === item.colaborador_id);
    if (!conta) continue;
    const cpf = onlyDigits(item.colaborador?.cpf ?? '');
    if (!cpf) continue;
    favorecidos.push({
      colaborador_id: item.colaborador_id,
      folha_item_id: item.id,
      nome_favorecido: item.colaborador?.nome_completo ?? '',
      cpf_cnpj_favorecido: cpf,
      banco_favorecido: conta.banco_codigo,
      agencia_favorecido: conta.agencia,
      conta_favorecido: conta.conta,
      valor_centavos: Math.round(Number(item.total_liquido) * 100),
      data_pagamento: dataPagamento,
      tem_pix: Boolean(conta.pix_chave),
      banco_codigo: conta.banco_codigo,
    });
  }

  if (favorecidos.length === 0) {
    throw new Error(
      'Nenhum colaborador da folha tem conta bancária principal cadastrada — a remessa sairia sem favorecidos.'
    );
  }
  return favorecidos;
}

/** Um favorecido PIX da folha, no contrato da edge `pix-lote`. */
export interface FavorecidoPix extends ItemPixLote {
  nome_favorecido: string;
  /** CPF do colaborador, só dígitos — coluna CPF/CNPJ do CSV analítico. */
  cpf_favorecido: string;
  folha_item_id: string;
}

/** Estado de um lote PIX pendente de aprovação (etapa 070). */
export interface LotePixPendente {
  id: string;
  status: string;
  valor_total: number;
  quantidade_pagamentos: number;
  exige_dupla_aprovacao: boolean;
  criado_por_mim: boolean;
}

// A edge aceita só estes tipos de chave; `pix_tipo` do cadastro tem variações.
const TIPO_CHAVE_PIX_VALIDO: TipoChavePix[] = ['cpf', 'cnpj', 'email', 'telefone', 'evp', 'aleatoria'];

function normalizarTipoChavePix(bruto: unknown, chave: string): TipoChavePix {
  const t = String(bruto ?? '')
    .trim()
    .toLowerCase();
  if ((TIPO_CHAVE_PIX_VALIDO as string[]).includes(t)) return t as TipoChavePix;
  const c = chave.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) return 'email';
  if (/^\+[1-9]\d{7,14}$/.test(c)) return 'telefone';
  const digitos = c.replace(/\D/g, '');
  if (digitos.length === 11 && /^[0-9a-f-]{36}$/i.test(c) === false) return 'cpf';
  if (digitos.length === 14) return 'cnpj';
  return 'aleatoria';
}

/**
 * Favorecidos PIX da folha, no contrato da edge. Só entra quem tem conta
 * principal com chave PIX — a mesma regra do caminho antigo.
 */
export async function montarItensPix(folhaId: string): Promise<FavorecidoPix[]> {
  // Ver comentário em montarFavorecidosRemessa: sem range a lista era cortada
  // no teto do PostgREST em silêncio (etapa 247/TR-20).
  const itens = await lerTodasAsPaginas<FolhaItemRecord>(
    (inicio, fim) =>
      supabase
        .from('folha_itens')
        .select(
          `
      *,
      colaborador:colaboradores(id, nome_completo, cpf)
    `
        )
        .eq('folha_id', folhaId)
        .order('id')
        .range(inicio, fim) as unknown as PromiseLike<RespostaPagina<FolhaItemRecord>>,
    'itens da folha'
  );
  if (!itens.length) throw new Error('Nenhum pagamento encontrado para gerar lote PIX.');

  const typedItens = comLiquidoAPagar(itens as FolhaItemRecord[]);
  const typedContas = await lerContasPorColaborador(typedItens.map((i) => i.colaborador_id));

  const favorecidos: FavorecidoPix[] = [];
  for (const item of typedItens) {
    const conta = typedContas.find((c) => c.colaborador_id === item.colaborador_id);
    if (!conta?.pix_chave) continue;
    favorecidos.push({
      colaborador_id: item.colaborador_id,
      folha_item_id: item.id,
      nome_favorecido: item.colaborador?.nome_completo ?? '',
      cpf_favorecido: onlyDigits(item.colaborador?.cpf ?? ''),
      tipo_chave: normalizarTipoChavePix(conta.pix_tipo, conta.pix_chave),
      chave_pix: String(conta.pix_chave).trim(),
      valor_centavos: Math.round(Number(item.total_liquido) * 100),
      descricao: 'Pagamento Salarial',
    });
  }

  if (favorecidos.length === 0) throw new Error('Nenhum colaborador com chave PIX cadastrada nesta folha.');
  return favorecidos;
}

/**
 * Mesmo CSV analítico do caminho antigo (`generatePIXBatch`), montado a partir
 * dos itens que a edge gravou. Só é liberado depois da aprovação.
 */
export function formatarCsvPixLote(favorecidos: FavorecidoPix[]): { conteudo: string; totalCentavos: number } {
  // QA-r4: campos crus permitiam injeção — ';' criava coluna extra e '\n' na
  // chave PIX injetava uma linha pagável no arquivo.
  const csvField = (v: unknown) =>
    String(v ?? '')
      .replace(/[;\r\n]/g, ' ')
      .trim();
  const linhas = ['Nome;CPF/CNPJ;Chave Pix;Tipo Chave;Valor;Descricao;ID_Folha_Item'];
  let totalCentavos = 0;
  for (const f of favorecidos) {
    totalCentavos += f.valor_centavos;
    linhas.push(
      `${csvField(f.nome_favorecido)};${csvField(f.cpf_favorecido)};${csvField(f.chave_pix)};${csvField(
        f.tipo_chave.toUpperCase()
      )};${(f.valor_centavos / 100).toFixed(2).replace('.', ',')};Pagamento Salarial;${f.folha_item_id}`
    );
  }
  return { conteudo: linhas.join('\n'), totalCentavos };
}

export const cnabService = {
  async getConfig(empresaId: string): Promise<CNABConfig | null> {
    const { data, error } = await supabase
      .from('cnab_configuracoes')
      .select('*')
      .eq('empresa_id', empresaId)
      .maybeSingle();

    if (error) throw error;
    return data as CnabConfigRecord | null as CNABConfig | null;
  },

  async saveConfig(empresaId: string, config: CNABConfig) {
    validateInput(cnabConfiguracaoSchema, config, 'cnab.saveConfig');
    const { data: existing } = await supabase
      .from('cnab_configuracoes')
      .select('id')
      .eq('empresa_id', empresaId)
      .maybeSingle();

    if (existing) {
      const existingRecord = existing as DataRecord;
      const { error } = await supabase
        .from('cnab_configuracoes')
        .update(validateTablePayload('cnab_configuracoes', config, 'cnabService:cnab_configuracoes'))
        .eq('id', String(existingRecord.id))
        .eq('empresa_id', empresaId);
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from('cnab_configuracoes')
        .insert(
          validateTablePayload(
            'cnab_configuracoes',
            [{ ...config, empresa_id: empresaId }],
            'cnabService:cnab_configuracoes'
          )
        );
      if (error) throw error;
    }
  },

  async listRemessas(empresaId: string) {
    const { data, error } = await supabase
      .from('cnab_remessas')
      .select('*')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async listPixLotes(empresaId: string) {
    const { data, error } = await supabase
      .from('pix_lotes')
      .select('*')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async generateCNAB240(empresaId: string, folhaId: string): Promise<string> {
    const config = await this.getConfig(empresaId);
    if (!config) throw new Error('Configuração CNAB não encontrada para esta empresa.');

    // Idempotency guard (C46/C47): reject if a remessa already exists in 'enviado'
    // status for this folha to prevent double-payment. Allow recovery if 'pendente'
    // (previous attempt failed before sending).
    const { data: existingRemessa, error: remessaErr } = await (
      supabase.from('cnab_remessas') as unknown as QueryBuilderType
    )
      .select('id, status, arquivo_remessa')
      .eq('empresa_id', empresaId)
      .eq('folha_id', folhaId)
      .maybeSingle();
    // Sem saber se a remessa já existe, o pagamento sairia em dobro.
    if (remessaErr) throw remessaErr;

    if (existingRemessa) {
      const rec = existingRemessa as CnabRemessaRecord;
      if (rec.status === 'enviado' && rec.arquivo_remessa) {
        return rec.arquivo_remessa;
      }
    }

    // Ver comentário em montarFavorecidosRemessa (etapa 247/TR-20).
    const itens = await lerTodasAsPaginas<FolhaItemRecord>(
      (inicio, fim) =>
        supabase
          .from('folha_itens')
          .select(
            `
        *,
        colaborador:colaboradores(id, nome_completo, cpf)
      `
          )
          .eq('folha_id', folhaId)
          .order('id')
          .range(inicio, fim) as unknown as PromiseLike<RespostaPagina<FolhaItemRecord>>,
      'itens da folha'
    );

    if (!itens.length) throw new Error('Nenhum pagamento encontrado para gerar CNAB.');

    const typedItens = comLiquidoAPagar(itens as FolhaItemRecord[]);
    const colaboradorIds = typedItens.map((i) => i.colaborador_id);
    const typedContas = await lerContasPorColaborador(colaboradorIds);

    // Fetch monotonically increasing sequence per (empresa, banco) — fixes C46
    // hardcoded=1. Alocado antes do insert: sequencial_arquivo é NOT NULL sem
    // default no canônico.
    const { data: seqData, error: seqError } = await supabase.rpc('next_cnab_sequencial', {
      p_empresa_id: empresaId,
      p_banco_codigo: config.banco_codigo,
    });
    if (seqError || seqData == null) throw seqError ?? new Error('Falha ao alocar sequencial CNAB');
    const sequence = seqData as number;

    // Re-use pending remessa from a failed previous attempt; otherwise create new.
    let remessaRecord: CnabRemessaRecord;
    const existingRec = existingRemessa as CnabRemessaRecord | null;
    if (existingRec && (existingRec.status === 'pendente' || existingRec.status === 'processando')) {
      const claimed = await claimRemessa(existingRec.id, config.banco_codigo);
      if (!claimed)
        return remessaConcorrente(empresaId, folhaId, new Error('Remessa em geração concorrente'), config.banco_codigo);
      remessaRecord = claimed;
      await limparItensRemessa(remessaRecord.id);
    } else {
      const { data: remessa, error: rError } = await (supabase.from('cnab_remessas') as unknown as QueryBuilderType)
        .insert(
          validateTablePayload(
            'cnab_remessas',
            [
              {
                empresa_id: empresaId,
                folha_id: folhaId,
                banco_codigo: config.banco_codigo,
                status: 'pendente',
                valor_total: typedItens.reduce((acc, i) => acc + Number(i.total_liquido), 0),
                total_pagamentos: typedItens.length,
                sequencial_arquivo: sequence,
              },
            ],
            'cnabService:cnab_remessas'
          )
        )
        .select()
        .single();

      if (rError || !remessa) return remessaConcorrente(empresaId, folhaId, rError, config.banco_codigo);
      remessaRecord = remessa as CnabRemessaRecord;
    }

    const lines: string[] = [];

    const pad = (val: unknown, len: number, char = ' ', side: 'left' | 'right' = 'right') => {
      // CNAB é ASCII posicional: diacríticos viram 2+ bytes em UTF-8 e
      // deslocariam todos os campos seguintes — remove antes de medir.
      const s = String(val || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\x20-\x7E]/g, '')
        .substring(0, len);
      return side === 'right' ? s.padEnd(len, char) : s.padStart(len, char);
    };

    // QA-r4: Math.trunc(9.95*100) perdia 1 centavo (~5,9% dos valores) —
    // FEBRABAN espera valor em centavos arredondado, igual ao CNAB400.
    const formatAmount = (val: number) => pad(Math.round(val * 100), 15, '0', 'left');

    const today = new Date();
    const dateStr = formatDateLocalISO(today).split('-').reverse().join(''); // DDMMAAAA — FEBRABAN
    const timeStr = today.toTimeString().slice(0, 8).replace(/:/g, '');

    // CNPJ da empresa — inscrição dos headers de arquivo e lote (FEBRABAN).
    // Falha de leitura ou CNPJ ausente/inválido aborta: remessa com inscrição
    // zerada é inválida no banco e ficaria persistida como 'enviado'.
    const { data: empresaRow, error: empresaError } = await supabase
      .from('empresas')
      .select('cnpj')
      .eq('id', empresaId)
      .maybeSingle();
    if (empresaError) throw empresaError;
    const cnpjEmpresa = onlyDigits((empresaRow as DataRecord | null)?.cnpj ?? '');
    if (!/^\d{14}$/.test(cnpjEmpresa) || /^0+$/.test(cnpjEmpresa)) {
      throw new Error('CNPJ da empresa ausente ou inválido — regularize o cadastro antes de gerar a remessa.');
    }

    const header =
      pad(config.banco_codigo, 3, '0', 'left') +
      '00000' +
      pad('', 9) +
      '2' +
      pad(cnpjEmpresa, 14, '0', 'left') +
      pad(config.convenio, 20) +
      pad(config.agencia, 5, '0', 'left') +
      pad(config.agencia_digito || '', 1) +
      pad(config.conta, 12, '0', 'left') +
      pad(config.conta_digito, 1) +
      ' ' +
      pad(config.nome_empresa || 'EMPRESA', 30) +
      pad('BANCO', 30) +
      pad('', 10) +
      '1' +
      dateStr +
      timeStr +
      pad(sequence, 6, '0', 'left') +
      '081' +
      '00000' +
      pad('', 69);
    lines.push(header.padEnd(240, ' '));

    let detailSequence = 1;
    let totalValue = 0;
    const cnabItensToInsert: DataRecord[] = [];

    // Header de Lote (Tipo 1) — posições FEBRABAN CNAB240:
    // 14-16 versão '040' · 17 uso FEBRABAN · 18-19 tipo+nº inscrição
    // (1+14) · 33-52 convênio · 53-57 agência · 59-70 conta.
    const lotHeader =
      pad(config.banco_codigo, 3, '0', 'left') +
      '0001' +
      '1' +
      'C' +
      '30' +
      '01' +
      '040' +
      ' ' +
      '2' + // tipo inscrição: 2 = CNPJ
      pad(cnpjEmpresa, 14, '0', 'left') +
      pad(config.convenio, 20) +
      pad(config.agencia, 5, '0', 'left') +
      pad(config.agencia_digito || '', 1) +
      pad(config.conta, 12, '0', 'left') +
      pad(config.conta_digito, 1) +
      ' ' +
      pad(config.nome_empresa || 'EMPRESA', 30) +
      pad('', 40) + // mensagem
      pad('', 30) + // logradouro
      pad('', 5) + // número
      pad('', 15) + // complemento
      pad('', 20) + // cidade
      pad('', 5) + // CEP
      pad('', 3) + // complemento CEP
      pad('', 2) + // UF
      dateStr + // 223-230
      pad('', 10); // 231-240 uso FEBRABAN
    lines.push(lotHeader.padEnd(240, ' '));

    for (const item of typedItens) {
      const colab = item.colaborador;
      const conta = typedContas.find((c) => c.colaborador_id === item.colaborador_id);
      if (!conta) continue;

      const valor = Number(item.total_liquido);
      totalValue += valor;
      const seuNumero = `${remessaRecord.id.substring(0, 8)}-${detailSequence}`;

      cnabItensToInsert.push({
        remessa_id: remessaRecord.id,
        colaborador_id: item.colaborador_id,
        folha_item_id: item.id,
        nome_favorecido: colab?.nome_completo ?? '',
        cpf_cnpj_favorecido: colab?.cpf ?? '',
        valor_pagamento: valor,
        data_pagamento: formatDateLocalISO(today),
        seu_numero: seuNumero,
        status: 'processando',
      });

      // Segmento A (Crédito em Conta)
      const segA =
        pad(config.banco_codigo, 3, '0', 'left') +
        '00013' +
        pad(detailSequence++, 5, '0', 'left') +
        'A' +
        '000' +
        '000' +
        pad(conta.banco_codigo || '000', 3, '0', 'left') +
        pad(conta.agencia || '', 5, '0', 'left') +
        pad(conta.agencia_digito || '', 1) +
        pad(conta.conta || '', 12, '0', 'left') +
        pad(conta.digito || '', 1) +
        ' ' +
        pad(colab?.nome_completo || '', 30) +
        pad(seuNumero, 20) +
        dateStr +
        'BRL' +
        pad('', 15, '0') +
        formatAmount(valor) +
        pad('', 20) +
        pad('', 8, '0') +
        pad('', 15, '0') +
        pad('', 40) +
        '00' +
        pad('', 10);
      lines.push(segA.padEnd(240, ' '));

      // Se tiver chave PIX, adiciona Segmento B (PIX). Tipo de inscrição
      // segue o documento: 1=CPF (11), 2=CNPJ (14) — antes declarava '2'
      // carregando CPF, e o banco rejeitava a inscrição.
      if (conta.pix_chave) {
        const docFav = onlyDigits(colab?.cpf || '');
        const segB =
          pad(config.banco_codigo, 3, '0', 'left') +
          '00013' +
          pad(detailSequence++, 5, '0', 'left') +
          'B' +
          pad('', 3) +
          (docFav.length > 11 ? '2' : '1') +
          pad(docFav, 14, '0', 'left') +
          pad('', 30) +
          pad('', 30) +
          pad('', 30) +
          pad('', 30) +
          pad(conta.pix_chave, 60) +
          pad('', 25);
        lines.push(segB.padEnd(240, ' '));
      }
    }

    // Trailer de Lote (Tipo 5) — FEBRABAN: somatória dos valores é pos.
    // 24-41 (18 dígitos), depois qtd. moeda (18), aviso débito (6), uso
    // FEBRABAN (165) e ocorrências (10). A soma de 15 dígitos desalinhava
    // o trailer inteiro.
    const lotTrailer =
      pad(config.banco_codigo, 3, '0', 'left') +
      '00015' +
      pad('', 9) +
      pad(detailSequence + 1, 6, '0', 'left') +
      pad(Math.round(totalValue * 100), 18, '0', 'left') +
      pad('', 18, '0') +
      pad('', 6) +
      pad('', 165) +
      pad('', 10);
    lines.push(lotTrailer.padEnd(240, ' '));

    // Trailer de Arquivo (Tipo 9)
    const trailer =
      pad(config.banco_codigo, 3, '0', 'left') +
      '99999' +
      pad('', 9) +
      '000001' +
      pad(lines.length + 1, 6, '0', 'left') +
      pad('', 6, '0') +
      pad('', 205);
    lines.push(trailer.padEnd(240, ' '));

    const fullFile = lines.join('\r\n');

    // Sem nenhum favorecido, o arquivo sai só com headers e trailers e a
    // remessa era marcada 'enviado' — foi assim que o canônico ficou com 3
    // remessas enviadas e 0 cnab_itens. Aborta antes de persistir: remessa
    // sem pagamento não é remessa, e o banco rejeitaria o arquivo.
    if (cnabItensToInsert.length === 0) {
      throw new Error(
        'Nenhum colaborador da folha tem conta bancária principal cadastrada — a remessa sairia sem favorecidos.'
      );
    }

    // Insert cnab_itens BEFORE marking remessa as 'enviado' (fixes C47):
    // if we crash after updating status but before inserting items, the remessa
    // would appear sent but have no payment records. Insert items first so the
    // DB is always consistent — a pending remessa with items is recoverable.
    if (cnabItensToInsert.length > 0) {
      const { error: itensError } = await (supabase.from('cnab_itens') as unknown as QueryBuilderType).insert(
        validateTablePayload('cnab_itens', cnabItensToInsert, 'cnabService:cnab_itens')
      );
      if (itensError) throw itensError;
    }

    // Only after items are persisted, mark remessa as sent with the full file
    await (supabase.from('cnab_remessas') as unknown as QueryBuilderType)
      .update(
        validateTablePayload(
          'cnab_remessas',
          {
            arquivo_remessa: fullFile,
            status: 'enviado',
            sequencial_arquivo: sequence,
          } as Partial<CnabRemessaRecord>,
          'cnabService:cnab_remessas'
        )
      )
      .eq('id', remessaRecord.id)
      .eq('empresa_id', empresaId)
      .eq('status', 'processando');

    return fullFile;
  },

  /**
   * CNAB240 pelo caminho do servidor (etapa 069, flag `VITE_PAGAMENTO_VIA_EDGE`).
   *
   * A edge `cnab-remessa` é quem autoriza (RH + AAL2), aplica o teto de itens e
   * de valor, reserva o sequencial de forma atômica e audita com hash. Ela não
   * devolve o arquivo: devolve o `sequencial_arquivo` e o id da remessa, que
   * este método usa para formatar as linhas com o mesmo formatador de sempre.
   */
  async generateCNAB240ViaEdge(empresaId: string, folhaId: string): Promise<string> {
    const config = await this.getConfig(empresaId);
    if (!config) throw new Error('Configuração CNAB não encontrada para esta empresa.');

    const dataPagamento = formatDateLocalISO(new Date());
    const favorecidos = await montarFavorecidosRemessa(folhaId, dataPagamento);

    let reserva;
    try {
      reserva = await edgeFunctionsService.cnabRemessa({
        empresaId,
        bancoCodigo: config.banco_codigo,
        itens: favorecidos,
        // Clique repetido na mesma folha devolve a mesma remessa em vez de
        // reservar um segundo sequencial.
        idempotencyKey: `cnab240-${empresaId}-${folhaId}`,
      });
    } catch (err) {
      throw new Error(mensagemPagamento(err), { cause: err });
    }
    if (!reserva?.id) throw new Error('A remessa não foi registrada no servidor. Tente novamente.');

    const { cnpjEmpresa, sequencial } = await dadosRemessaParaArquivo(reserva.id);
    const { conteudo, itens, totalCentavos } = formatarCnab240({
      config,
      sequencial,
      cnpjEmpresa,
      remessaId: reserva.id,
      favorecidos,
      dataPagamento,
    });

    // A edge já gravou os itens; reescrever evita duplicidade e garante que o
    // valor gravado é o mesmo que saiu no arquivo.
    await limparItensRemessa(reserva.id);
    if (itens.length > 0) {
      const { error: itensError } = await (supabase.from('cnab_itens') as unknown as QueryBuilderType).insert(
        validateTablePayload('cnab_itens', itens, 'cnabService:cnab_itens')
      );
      if (itensError) throw itensError;
    }

    const { error: updateError } = await (supabase.from('cnab_remessas') as unknown as QueryBuilderType)
      .update(
        validateTablePayload(
          'cnab_remessas',
          {
            arquivo_remessa: conteudo,
            status: 'enviado',
            valor_total: totalCentavos / 100,
            total_pagamentos: itens.length,
          } as Partial<CnabRemessaRecord>,
          'cnabService:cnab_remessas'
        )
      )
      .eq('id', reserva.id)
      .eq('empresa_id', empresaId);
    if (updateError) throw updateError;

    return conteudo;
  },

  /**
   * Cria o lote PIX pelo servidor (etapa 070, flag `VITE_PAGAMENTO_VIA_EDGE`).
   *
   * A edge `pix-lote` aplica RH + AAL2, teto por item e por lote, grava o lote
   * como `pendente_aprovacao` e audita com hash. **Ninguém recebe arquivo
   * aqui**: o CSV só é liberado em `liberarLotePixViaEdge`, depois da
   * aprovação por outra pessoa (segregação de funções).
   */
  async criarLotePixViaEdge(
    empresaId: string,
    folhaId: string
  ): Promise<{ loteId: string; exigeDuplaAprovacao: boolean }> {
    const { data: folhaRow, error: folhaError } = await supabase
      .from('folhas_pagamento')
      .select('empresa_id')
      .eq('id', folhaId)
      .maybeSingle();
    if (folhaError) throw folhaError;
    if ((folhaRow as { empresa_id?: string } | null)?.empresa_id !== empresaId) {
      throw new Error('Folha não pertence a esta empresa.');
    }

    const itens = await montarItensPix(folhaId);
    const valorTotalCentavos = itens.reduce((acc, i) => acc + i.valor_centavos, 0);

    try {
      const r = await edgeFunctionsService.pixLote({
        empresaId,
        itens,
        valorTotalCentavos,
        // Clique repetido na mesma folha devolve o mesmo lote.
        idempotencyKey: `pix-${empresaId}-${folhaId}`,
      });
      return { loteId: r.lote_id, exigeDuplaAprovacao: Boolean(r.exige_dupla_aprovacao) };
    } catch (err) {
      throw new Error(mensagemPagamento(err), { cause: err });
    }
  },

  /** Lote PIX da folha aguardando aprovação (ou já aprovado), para a tela de conferência. */
  async lotePixPendente(empresaId: string, folhaId: string): Promise<LotePixPendente | null> {
    const { data, error } = await (supabase.from('pix_lotes') as unknown as QueryBuilderType)
      .select('id, status, valor_total, quantidade_pagamentos')
      .eq('empresa_id', empresaId)
      .eq('folha_id', folhaId)
      .limit(1);
    if (error) throw error;
    const rows = (data ?? []) as Array<{
      id: string;
      status: string;
      valor_total: number | null;
      quantidade_pagamentos: number | null;
    }>;
    const lote = rows[0];
    if (!lote) return null;

    // Quem criou e quem já aprovou vivem na auditoria (o schema não tem colunas
    // dedicadas) — a edge usa a mesma fonte para a segregação.
    const { data: authData } = await supabase.auth.getUser();
    const meuId = authData?.user?.id ?? null;
    const { data: auditoria } = await (supabase.from('auditoria') as unknown as QueryBuilderType)
      .select('acao, usuario_id')
      .eq('entidade', 'pix_lotes')
      .eq('entidade_id', lote.id);
    const linhas = (auditoria ?? []) as Array<{ acao: string; usuario_id: string | null }>;
    const criador = linhas.find((a) => a.acao === 'PIX_LOTE_CRIADO')?.usuario_id;
    const jaAprovou = linhas.some((a) => a.acao === 'PIX_LOTE_APROVADO' && a.usuario_id === meuId);

    return {
      id: lote.id,
      status: lote.status,
      valor_total: Number(lote.valor_total ?? 0),
      quantidade_pagamentos: Number(lote.quantidade_pagamentos ?? 0),
      exige_dupla_aprovacao: ['aprovado_parcial'].includes(lote.status),
      criado_por_mim: Boolean(meuId) && criador === meuId && !jaAprovou,
    };
  },

  /** Aprova o lote. O criador NUNCA pode aprovar — a edge recusa com `SEGREGATION_OF_DUTIES`. */
  async aprovarLotePixViaEdge(loteId: string): Promise<{ status: string; aprovacoes: number }> {
    try {
      const r = await edgeFunctionsService.aprovarPixLote({ loteId });
      return { status: r.status, aprovacoes: r.aprovacoes };
    } catch (err) {
      throw new Error(mensagemPagamento(err), { cause: err });
    }
  },

  /**
   * Libera o CSV analítico de um lote **aprovado**. Devolve `null` quando o
   * lote ainda não foi aprovado — nesse caso não existe arquivo a baixar.
   */
  async liberarLotePixViaEdge(empresaId: string, loteId: string): Promise<string | null> {
    const { data, error } = await (supabase.from('pix_lotes') as unknown as QueryBuilderType)
      .select('id, status, arquivo_lote')
      .eq('id', loteId)
      .eq('empresa_id', empresaId)
      .maybeSingle();
    if (error) throw error;
    const lote = data as { id: string; status: string; arquivo_lote?: string | null } | null;
    if (!lote) throw new Error('Lote PIX não encontrado.');
    if (lote.status !== 'aprovado') return null;
    if (lote.arquivo_lote) return lote.arquivo_lote;

    const { data: itensEdge, error: itensError } = await (supabase.from('pix_itens') as unknown as QueryBuilderType)
      .select('chave_pix, tipo_chave, valor, colaborador_id')
      .eq('lote_id', loteId);
    if (itensError) throw itensError;

    const { data: colabs } = await supabase
      .from('colaboradores')
      .select('id, nome_completo, cpf')
      .in(
        'id',
        ((itensEdge ?? []) as Array<{ colaborador_id: string | null }>)
          .map((i) => i.colaborador_id)
          .filter((v): v is string => Boolean(v))
      );
    const porId = new Map(
      ((colabs ?? []) as Array<{ id: string; nome_completo: string; cpf: string | null }>).map((c) => [c.id, c])
    );

    const favorecidos: FavorecidoPix[] = (
      (itensEdge ?? []) as Array<{
        chave_pix: string;
        tipo_chave: string;
        valor: number;
        colaborador_id: string | null;
      }>
    ).map((i) => {
      const c = i.colaborador_id ? porId.get(i.colaborador_id) : undefined;
      return {
        colaborador_id: i.colaborador_id,
        folha_item_id: '',
        nome_favorecido: c?.nome_completo ?? '',
        cpf_favorecido: onlyDigits(c?.cpf ?? ''),
        tipo_chave: normalizarTipoChavePix(i.tipo_chave, i.chave_pix),
        chave_pix: i.chave_pix,
        valor_centavos: Math.round(Number(i.valor) * 100),
        descricao: 'Pagamento Salarial',
      };
    });
    if (favorecidos.length === 0) throw new Error('Lote aprovado sem itens — acione o suporte.');

    const { conteudo, totalCentavos } = formatarCsvPixLote(favorecidos);
    const { error: updErr } = await (supabase.from('pix_lotes') as unknown as QueryBuilderType)
      .update({
        status: 'finalizado',
        arquivo_lote: conteudo,
        valor_total: totalCentavos / 100,
        quantidade_pagamentos: favorecidos.length,
      })
      .eq('id', loteId)
      .eq('empresa_id', empresaId);
    if (updErr) throw updErr;
    return conteudo;
  },

  async parseRetornoCNAB(empresaId: string, fileContent: string) {
    // CR-only (mainframe legado) também separa registros — antes só o 1º
    // era processado em silêncio.
    const lines = fileContent.split(/\r\n|[\r\n]/);
    const results = {
      sucesso: 0,
      // erro = rejeição do banco; falhasTecnicas = falha de leitura/update no
      // banco de dados — separado para a UI não chamar falha interna de
      // 'rejeitado pelo banco'.
      erro: 0,
      falhasTecnicas: 0,
      // Item marcado pago mas sem folha_item_id — reimportar não restaura o
      // vínculo; precisa de conciliação manual (bucket separado).
      semVinculoFolha: 0,
      naoEncontrados: 0,
      detalhes: [] as Array<{ nome: string; status: string; ocorrencia: string }>,
    };

    // cnab_itens não tem empresa_id — o tenant é conferido item a item via
    // cnab_remessas (cache por remessa; evita listar todas as remessas da
    // empresa, que estouraria a paginação do bridge).
    const remessaEmpresa = new Map<string, string>();
    const empresaDaRemessa = async (id: string): Promise<string> => {
      const cached = remessaEmpresa.get(id);
      if (cached !== undefined) return cached;
      const { data, error } = await (supabase.from('cnab_remessas') as unknown as QueryBuilderType)
        .select('empresa_id')
        .eq('id', id)
        .maybeSingle();
      // Falha de leitura propaga — nunca é cacheada como 'empresa vazia'
      // (senão itens válidos virariam 'não encontrado' em silêncio).
      if (error) throw error;
      const emp = (data as { empresa_id?: string } | null)?.empresa_id ?? '';
      remessaEmpresa.set(id, emp);
      return emp;
    };

    for (const line of lines) {
      if (line.length < 240) continue;

      // CNAB 240: registro detalhe tipo '3' + segmento 'A' (pos 8 e 14).
      // CNAB 400: registro detalhe tipo '1' em linha de 400 posições.
      const is240 = line.substring(7, 8) === '3' && line.substring(13, 14) === 'A';
      const is400 = !is240 && line.length === 400 && line.substring(0, 1) === '1';
      if (!is240 && !is400) continue;

      const codigoOcorrencia = is240 ? line.substring(230, 232) : line.substring(108, 110);
      // CNAB400: primário = pos 68-77 (onde generateCNAB400 grava seu_numero);
      // secundário = pos 63-72 (só fallback — pode invadir o campo do nome).
      const candidatos = is240
        ? [line.substring(73, 93).trim()]
        : [...new Set([line.substring(67, 77).trim(), line.substring(62, 72).trim()])].filter(Boolean);
      if (candidatos.length === 0) continue;

      // CNAB400: o arquivo ecoa só 10 posições de `seu_numero`; remessas antigas
      // gravaram 12 — casa por prefixo (stored LIKE 'candidato%'). CNAB240: eq.
      let query = (supabase.from('cnab_itens') as unknown as QueryBuilderType).select(
        'id, remessa_id, folha_item_id, nome_favorecido, seu_numero'
      );
      // Bancos ecoam seu_numero em caixa diferente do gravado — ilike é
      // case-insensitive nos dois lados (240: eq case-insensitive; 400:
      // prefixo case-insensitive). O match final também normaliza caixa.
      if (is240) {
        query = query.ilike('seu_numero', candidatos[0]);
      } else {
        query = query.or(candidatos.map((c) => `seu_numero.ilike.${c}%`).join(','));
      }
      const { data: itens, error: findError } = await query;
      // Tenant ANTES do match: dois tenants podem compartilhar o mesmo
      // seu_numero — sem o filtro, o match pegaria (ou rejeitaria por
      // ambiguidade) o item da outra empresa e deixaria o desta pendente.
      // Falha de leitura de uma remessa conta erro NA LINHA (não aborta o
      // arquivo nem vira 'não encontrado' em silêncio) e nunca é cacheada.
      const itemList: CnabItemRecord[] = [];
      let lookupFailed = false;
      for (const i of (itens ?? []) as CnabItemRecord[]) {
        try {
          if ((await empresaDaRemessa(i.remessa_id)) === empresaId) itemList.push(i);
        } catch {
          lookupFailed = true;
          break;
        }
      }
      if (lookupFailed) {
        results.falhasTecnicas++;
        results.detalhes.push({
          nome: '—',
          status: 'erro',
          ocorrencia: 'Falha ao verificar a remessa do item (leitura do banco)',
        });
        continue;
      }
      // Match só aceito quando inequívoco: exato primeiro; prefixo só com
      // candidato de 10 posições completas (fragmento de padding do nome nunca
      // casa — evita creditar o pagamento de outro favorecido/remessa).
      const matchFor = (cand: string) => {
        const candUp = cand.toUpperCase();
        const exact = itemList.filter((i) => i.seu_numero.toUpperCase() === candUp);
        if (exact.length === 1) return exact[0];
        if (exact.length > 1 || cand.length !== 10) return undefined;
        const prefix = itemList.filter((i) => i.seu_numero.toUpperCase().startsWith(candUp));
        return prefix.length === 1 ? prefix[0] : undefined;
      };
      const item = is240
        ? itemList[0]
        : (matchFor(candidatos[0]) ?? (candidatos[1] !== undefined ? matchFor(candidatos[1]) : undefined));

      if (findError) {
        results.falhasTecnicas++;
        results.detalhes.push({ nome: candidatos[0], status: 'erro', ocorrencia: 'FALHA_CONSULTA' });
        continue;
      }
      if (!item) {
        results.naoEncontrados++;
        continue;
      }

      const isSuccess = ['00', '02'].includes(codigoOcorrencia);
      const status = isSuccess ? 'pago' : 'erro';

      const { error: updError } = await (supabase.from('cnab_itens') as unknown as QueryBuilderType)
        .update(
          validateTablePayload(
            'cnab_itens',
            {
              status,
              codigo_ocorrencia: codigoOcorrencia,
              mensagem_ocorrencia: isSuccess ? 'Confirmado' : 'Rejeitado pelo banco',
            },
            'cnabService:cnab_itens'
          )
        )
        .eq('id', item.id);

      let folhaOk = true;
      if (!updError && isSuccess && item.folha_item_id) {
        const { error: fiError } = await (supabase.from('folha_itens') as unknown as QueryBuilderType)
          .update(validateTablePayload('folha_itens', { status_pagamento: 'pago' }, 'cnabService:folha_itens'))
          .eq('id', item.folha_item_id);
        folhaOk = !fiError;
      }

      if (updError) {
        results.falhasTecnicas++;
      } else if (isSuccess && !item.folha_item_id) {
        // Pago confirmado no cnab_itens mas sem folha_itens pra atualizar —
        // reimportar não resolve: é conciliação manual, não falha transitória.
        results.semVinculoFolha++;
      } else if (isSuccess && !folhaOk) {
        results.falhasTecnicas++;
      } else if (isSuccess) {
        results.sucesso++;
      } else {
        results.erro++;
      }

      results.detalhes.push({
        nome: item.nome_favorecido,
        status: updError ? 'erro' : status,
        ocorrencia: updError ? 'FALHA_UPDATE' : codigoOcorrencia,
      });
    }
    return results;
  },

  async generatePIXBatch(empresaId: string, folhaId: string): Promise<string> {
    // Idempotência (BUG-2.5): o CSV PIX pagável fica registrado em pix_lotes
    // igual ao CNAB240 — um lote por (empresa, folha). Remessa finalizada é
    // reutilizada; uma segunda geração nunca cria arquivo paralelo.
    const { data: existingLote, error: loteErr } = await (supabase.from('pix_lotes') as unknown as QueryBuilderType)
      .select('id, status, arquivo_lote')
      .eq('empresa_id', empresaId)
      .eq('folha_id', folhaId)
      .maybeSingle();
    if (loteErr) throw loteErr;

    if (existingLote) {
      const rec = existingLote as { id: string; status: string; arquivo_lote?: string | null };
      if (rec.status === 'finalizado' && rec.arquivo_lote) return rec.arquivo_lote;
      if (rec.status === 'aberto')
        throw new Error('Lote PIX já está sendo gerado para esta folha — aguarde e tente novamente.');
    }

    // Titularidade: a folha precisa pertencer a esta empresa — gravar pagamentos
    // de outro tenant sob este empresa_id exporia dados bancários alheios.
    const { data: folhaRow, error: folhaError } = await supabase
      .from('folhas_pagamento')
      .select('empresa_id')
      .eq('id', folhaId)
      .maybeSingle();
    if (folhaError) throw folhaError;
    if ((folhaRow as { empresa_id?: string } | null)?.empresa_id !== empresaId) {
      throw new Error('Folha não pertence a esta empresa.');
    }

    const { data: itens, error: hError } = await supabase
      .from('folha_itens')
      .select(
        `
        *, 
        colaborador:colaboradores(id, nome_completo, cpf)
      `
      )
      .eq('folha_id', folhaId);

    if (hError) throw hError;
    if (!itens?.length) throw new Error('Nenhum pagamento encontrado para gerar lote PIX.');

    const typedItens = comLiquidoAPagar(itens as FolhaItemRecord[]);
    const colaboradorIds = typedItens.map((i) => i.colaborador_id);
    const typedContas = await lerContasPorColaborador(colaboradorIds);

    // QA-r4: campos concatenados crus permitiam injeção — ';' criava coluna
    // extra e '\n' na chave PIX injetava uma linha pagável no arquivo.
    const csvField = (v: unknown) =>
      String(v ?? '')
        .replace(/[;\r\n]/g, ' ')
        .trim();
    const csvLines = ['Nome;CPF/CNPJ;Chave Pix;Tipo Chave;Valor;Descricao;ID_Folha_Item'];
    for (const item of typedItens) {
      const colab = item.colaborador;
      const conta = typedContas.find((c) => c.colaborador_id === item.colaborador_id);
      if (!conta || !conta.pix_chave) continue;
      const valor = Number(item.total_liquido);
      csvLines.push(
        `${csvField(colab?.nome_completo)};${csvField(colab?.cpf)};${csvField(conta.pix_chave)};${csvField(conta.pix_tipo || 'CPF')};${valor.toFixed(2).replace('.', ',')};Pagamento Salarial;${item.id}`
      );
    }

    if (csvLines.length === 1) throw new Error('Nenhum colaborador com chave PIX cadastrada nesta folha.');

    const csv = csvLines.join('\n');
    const totalPix = typedItens
      .filter((i) => typedContas.some((c) => c.colaborador_id === i.colaborador_id && c.pix_chave))
      .reduce((acc, i) => acc + Number(i.total_liquido), 0);

    // Persiste o lote com o arquivo — o unique (empresa_id, folha_id) rejeita
    // concorrentes: quem perde a corrida reusa o arquivo do vencedor.
    if (existingLote) {
      const rec = existingLote as { id: string };
      const { error: updErr } = await (supabase.from('pix_lotes') as unknown as QueryBuilderType)
        .update({
          status: 'finalizado',
          arquivo_lote: csv,
          valor_total: totalPix,
          quantidade_pagamentos: csvLines.length - 1,
        })
        .eq('id', rec.id);
      if (updErr) throw updErr;
    } else {
      const { error: insErr } = await (supabase.from('pix_lotes') as unknown as QueryBuilderType).insert({
        empresa_id: empresaId,
        folha_id: folhaId,
        status: 'finalizado',
        arquivo_lote: csv,
        valor_total: totalPix,
        quantidade_pagamentos: csvLines.length - 1,
      });
      if (insErr) {
        // Perdeu a corrida (o bridge devolve INSERT_ERROR, não 23505 — o
        // único índice único em pix_lotes é (empresa_id, folha_id)): re-lê
        // o lote e devolve o arquivo do vencedor se já está finalizado.
        const { data: won } = await (supabase.from('pix_lotes') as unknown as QueryBuilderType)
          .select('status, arquivo_lote')
          .eq('empresa_id', empresaId)
          .eq('folha_id', folhaId)
          .maybeSingle();
        const wonRec = won as { status?: string; arquivo_lote?: string | null } | null;
        if (wonRec?.status === 'finalizado' && wonRec.arquivo_lote) return wonRec.arquivo_lote;
        throw insErr;
      }
    }
    return csv;
  },

  /**
   * P5-078: Gera arquivo CNAB 400 (layout padrão Febraban para pagamento)
   *
   * Layout: cada linha = exatamente 400 bytes.
   * Tipos de registro:
   *   0 — Header de arquivo
   *   1 — Detalhe (um por favorecido)
   *   9 — Trailer de arquivo
   *
   * Campos críticos validados antes da geração:
   *   - dígito agência/conta (módulo 11)
   *   - CPF/CNPJ do favorecido (módulo 11 para CPF)
   *   - data no formato DDMMAA
   *   - valor > 0
   *
   * Simulação de cenários:
   *   1. agência_digito ausente → usa ' ' (branco)
   *   2. CPF inválido → erro REGRA_CPF antes de gerar
   *   3. soma diverge do trailer → lança ConsistencyError
   */
  async generateCNAB400(
    empresaId: string,
    folhaId: string,
    opts: { banco_codigo?: string; convenio?: string; nome_empresa?: string } = {}
  ): Promise<string> {
    // ── 1. Carregar config ────────────────────────────────────────────
    const config = opts.banco_codigo
      ? {
          banco_codigo: opts.banco_codigo,
          convenio: opts.convenio ?? '',
          nome_empresa: opts.nome_empresa ?? '',
          agencia: '',
          agencia_digito: '',
          conta: '',
          conta_digito: '',
        }
      : await this.getConfig(empresaId);

    if (!config) throw new Error('Configuração CNAB não encontrada.');

    // ── 2. Idempotency: se já enviado, retorna arquivo existente ───────
    const { data: existingRemessa, error: remessaErr } = await (
      supabase.from('cnab_remessas') as unknown as QueryBuilderType
    )
      .select('id, status, arquivo_remessa')
      .eq('empresa_id', empresaId)
      .eq('folha_id', folhaId)
      .eq('banco_codigo', config.banco_codigo)
      .maybeSingle();
    // Sem saber se a remessa já existe, o pagamento sairia em dobro.
    if (remessaErr) throw remessaErr;

    if (existingRemessa) {
      const rec = existingRemessa as CnabRemessaRecord;
      if (rec.status === 'enviado' && rec.arquivo_remessa) return rec.arquivo_remessa;
    }

    // ── 3. Carregar itens ─────────────────────────────────────────────
    const itens = await lerTodasAsPaginas<FolhaItemRecord>(
      (inicio, fim) =>
        supabase
          .from('folha_itens')
          .select('*, colaborador:colaboradores(id, nome_completo, cpf)')
          .eq('folha_id', folhaId)
          .order('id')
          .range(inicio, fim) as unknown as PromiseLike<RespostaPagina<FolhaItemRecord>>,
      'itens da folha'
    );

    if (!itens.length) throw new Error('Nenhum pagamento encontrado.');

    const typedItens = comLiquidoAPagar(itens as FolhaItemRecord[]);
    const colaboradorIds = typedItens.map((i) => i.colaborador_id);

    const typedContas = await lerContasPorColaborador(colaboradorIds);

    // ── 4. Sequencial + remessa pendente ────────────────────────────
    // sequencial_arquivo é NOT NULL sem default no canônico — alocar via RPC
    // monotônica por (empresa, banco), igual ao CNAB240.
    const { data: seqData400, error: seqError400 } = await supabase.rpc('next_cnab_sequencial', {
      p_empresa_id: empresaId,
      p_banco_codigo: config.banco_codigo,
    });
    if (seqError400 || seqData400 == null) throw seqError400 ?? new Error('Falha ao alocar sequencial CNAB');
    const sequence = seqData400 as number;

    const valorTotal = typedItens.reduce((acc, i) => acc + Number(i.total_liquido), 0);
    let remessaRecord: CnabRemessaRecord;
    const existingRec400 = existingRemessa as CnabRemessaRecord | null;
    if (existingRec400 && (existingRec400.status === 'pendente' || existingRec400.status === 'processando')) {
      const claimed = await claimRemessa(existingRec400.id, config.banco_codigo);
      if (!claimed)
        return remessaConcorrente(empresaId, folhaId, new Error('Remessa em geração concorrente'), config.banco_codigo);
      remessaRecord = claimed;
      await limparItensRemessa(remessaRecord.id);
    } else {
      const { data: remessa, error: rError } = await (supabase.from('cnab_remessas') as unknown as QueryBuilderType)
        .insert(
          validateTablePayload(
            'cnab_remessas',
            [
              {
                empresa_id: empresaId,
                folha_id: folhaId,
                banco_codigo: config.banco_codigo,
                status: 'pendente',
                valor_total: valorTotal,
                total_pagamentos: typedItens.length,
                sequencial_arquivo: sequence,
              },
            ],
            'cnabService:cnab_remessas'
          )
        )
        .select()
        .single();

      if (rError || !remessa) return remessaConcorrente(empresaId, folhaId, rError, config.banco_codigo);
      remessaRecord = remessa as CnabRemessaRecord;
    }

    // ── 5. Helpers de formatação CNAB 400 ─────────────────────────────
    /**
     * Monta uma string de tamanho fixo com padding e validação.
     * @param val valor a formatar
     * @param len tamanho total (em bytes/cols)
     * @param type 'N' = numérico (zeros à esquerda), 'A' = alfabético (brancos à direita)
     * @param decimals usado só em N: número de casas decimais (divide por 10^decimals)
     */
    const fmt = (val: unknown, len: number, type: 'N' | 'A', decimals = 0): string => {
      let s: string;
      if (type === 'N') {
        if (val === null || val === undefined || val === '') return ''.padStart(len, '0');
        const n = Number(val);
        if (isNaN(n)) return ''.padStart(len, '0');
        const scaled = decimals > 0 ? Math.round(n * Math.pow(10, decimals)) : Math.round(n);
        s = String(scaled);
      } else {
        s = String(val ?? '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^\x20-\x7E]/g, '')
          .toUpperCase()
          .substring(0, len);
      }
      return type === 'N' ? s.padStart(len, '0') : s.padEnd(len, ' ');
    };

    /**
     * Validação de dígito verificador (módulo 11) usado por bancos brasileiros.
     * Multiplicadores: 2..9 cíclico da direita para esquerda.
     */
    const digitoMod11 = (num: string): string => {
      const digits = num.replace(/\D/g, '');
      if (!digits) return '0';
      let sum = 0;
      let mult = 2;
      for (let i = digits.length - 1; i >= 0; i--) {
        sum += parseInt(digits[i], 10) * mult;
        mult = mult === 9 ? 2 : mult + 1;
      }
      const remainder = sum % 11;
      const dv = remainder <= 1 ? '0' : String(11 - remainder);
      return dv;
    };

    // Etapa 139 do QA: validação de CPF vem do módulo único (src/lib/documentos.ts).
    const validarCpfFavorecido = validarCPF;

    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yy = String(today.getFullYear()).slice(2);
    const dateStr = dd + mm + yy; // DDMMAA (6)
    const dateDMA = dd + mm + yy; // mesmo formato para data crédito

    // Sequencial do arquivo via RPC monotônica (mesma do CNAB240)
    const seqFile = String(sequence).padStart(5, '0');

    // Sequencial de linha (2..99999)
    let seqLine = 2;
    const lines: string[] = [];
    let somaValores = 0;
    const validationErrors: string[] = [];

    // ── 6. Header de arquivo (tipo 0) ────────────────────────────────
    // Posição   Tam  Conteúdo
    // 001-007   7    Zeros
    // 008-011   4    Código do banco (3) + literal 'CX' (2) = '001' ignorado em 007
    // 012-019   8    Zeros
    // 020-026   7    zeros
    // 027-046   20   Nome do empresa (20)
    // 047-076   30   Data + hora (ignorado = brancos)
    // 077-394   318  Brancos
    // 395-400   6    Sequencial do arquivo

    // Febraban: 001-007 = posição no registro
    // 001-001: tipo = 0
    // 002-002: código arquivo = 1 (remessa)
    // 003-009: literal 'REMESSA'
    // 010-011: código do serviço = '01' (pagamento)
    // 012-026: literal banco + brancos
    // 027-046: nome da empresa
    // 047-076: data + brancos
    // 077-394: brancos
    // 395-400: sequencial

    const header = [
      '0', // 001-001: tipo registro
      '1', // 002-002: código operação
      'REMESSA', // 003-009: literal
      '01', // 010-011: código serviço
      fmt(config.banco_codigo, 3, 'N'), // 012-014: banco
      '        ', // 015-022: brancos
      fmt(config.nome_empresa ?? 'EMPRESA', 30, 'A'), // 023-052: nome empresa
      fmt('', 7, 'A'), // 053-059: brancos
      dateStr, // 060-065: data DDMMAA
      fmt('', 295, 'A'), // 066-360: brancos
      '000001', // 361-366: endereco banco? não — sequencial 6dig
      seqFile, // 367-371: sequencial 5dig
      fmt('', 29, 'A'), // 372-400: brancos
    ].join('');

    if (header.length !== 400) {
      throw new Error(`Header CNAB400: tamanho ${header.length} ≠ 400 — abortar geração`);
    }
    lines.push(header);

    // ── 7. Detalhes (tipo 1) ─────────────────────────────────────────
    const itensParaInsert: DataRecord[] = [];

    for (let idx = 0; idx < typedItens.length; idx++) {
      const item = typedItens[idx];
      const colab = item.colaborador;
      const conta = typedContas.find((c) => c.colaborador_id === item.colaborador_id);

      if (!conta) continue;

      const cpfFav = colab?.cpf?.replace(/\D/g, '') ?? '';
      if (!validarCpfFavorecido(cpfFav)) {
        validationErrors.push(`Item ${idx + 1} (${colab?.nome_completo}): CPF inválido`);
        continue;
      }

      const valor = Number(item.total_liquido);
      if (valor <= 0) {
        validationErrors.push(`Item ${idx + 1}: valor ${valor} deve ser > 0`);
        continue;
      }
      somaValores += valor;

      // Exatamente 10 posições: o campo no arquivo é 068-077 e o banco devolve
      // só essas 10 — mais caracteres ficariam truncados e o retorno não casaria.
      const seuNumero = `${remessaRecord.id.slice(0, 6)}${String(idx + 1).padStart(4, '0')}`;
      const nomeFav = (colab?.nome_completo ?? '').normalize('NFC').toUpperCase().substring(0, 40);
      const agenciaFmt = fmt(conta.agencia, 4, 'N');
      const contaFmt = fmt(conta.conta, 10, 'N');
      const dvAgencia = conta.agencia_digito ? conta.agencia_digito.replace(/\D/g, '') : '0';
      const dvConta = conta.digito ? conta.digito.replace(/\D/g, '') : '0';

      // Segmento A — dados do favorecido
      const segA = [
        '1', // 001-001: tipo registro = detalhe
        fmt('', 1, 'A'), // 002-002: código movimento (0=inserir)
        fmt('', 2, 'A'), // 003-004: brancos
        fmt(conta.banco_codigo || '001', 3, 'N'), // 005-007: banco favorecido
        fmt(agenciaFmt, 5, 'N'), // 008-012: agência (5)
        fmt(dvAgencia, 1, 'A'), // 013-013: dígito agência
        fmt(contaFmt, 12, 'N'), // 014-025: conta (12)
        fmt(dvConta, 1, 'A'), // 026-026: dígito conta
        fmt('', 1, 'A'), // 027-027: dígito conjunto? brancos
        fmt(nomeFav, 40, 'A'), // 028-067: nome favorecido
        fmt(seuNumero, 10, 'A'), // 068-077: seu número
        fmt('', 20, 'A'), // 078-097: brancos
        fmt(String(valor.toFixed(2)).replace('.', ''), 15, 'N'), // 098-112: valor (2 dec)
        fmt('', 5, 'A'), // 113-117: brancos
        dateDMA, // 118-123: data crédito DDMMAA
        fmt('', 19, 'A'), // 124-142: brancos
        fmt('', 3, 'A'), // 143-145: brancos
        cpfFav.padStart(14, '0'), // 146-159: CPF favorecido
        fmt('', 18, 'A'), // 160-177: brancos
        fmt('', 40, 'A'), // 178-217: brancos
        fmt('', 3, 'A'), // 218-220: brancos
        fmt('', 180, 'A'), // 221-400: brancos
      ].join('');

      if (segA.length !== 400) {
        validationErrors.push(`Item ${idx + 1}: segmento A tamanho ${segA.length} — inconsistência de layout`);
        continue;
      }

      lines.push(segA);
      seqLine++;

      itensParaInsert.push({
        remessa_id: remessaRecord.id,
        colaborador_id: item.colaborador_id,
        folha_item_id: item.id,
        nome_favorecido: nomeFav,
        cpf_cnpj_favorecido: cpfFav,
        valor_pagamento: valor,
        data_pagamento: formatDateLocalISO(today),
        // O arquivo escreve fmt(...,'A') → uppercase; gravar o mesmo casing
        // senão parseRetornoCNAB (LIKE case-sensitive) nunca casa.
        seu_numero: seuNumero.toUpperCase(),
        status: 'processando',
      });
    }

    if (validationErrors.length > 0) {
      const err = new Error(`CNAB400: ${validationErrors.join('; ')}`);
      (err as Error & { cnabErrors: string[] }).cnabErrors = validationErrors;
      throw err;
    }

    if (itensParaInsert.length === 0) {
      throw new Error('Nenhum pagamento válido após validação CNAB 400.');
    }

    // ── 8. Trailer de arquivo (tipo 9) ─────────────────────────────
    // Layout: 1 ('9') + 376 brancos + 17 soma valores + 6 total registros = 400
    const somaFmt = fmt(String(Math.round(somaValores * 100)), 17, 'N');
    const totalRegistros = String(seqLine).padStart(6, '0');
    const blanks = ''.padEnd(376, ' ');
    const trailer = '9' + blanks + somaFmt + totalRegistros;
    if (trailer.length !== 400) {
      lines.push(trailer.substring(0, 400).padEnd(400, ' '));
    } else {
      lines.push(trailer);
    }

    // ── 9. Persistir e retornar ──────────────────────────────────────
    if (itensParaInsert.length > 0) {
      const { error: itensError } = await (supabase.from('cnab_itens') as unknown as QueryBuilderType).insert(
        validateTablePayload('cnab_itens', itensParaInsert, 'cnabService:cnab_itens')
      );
      if (itensError) throw itensError;
    }

    const fullFile = lines.join('\r\n');

    await (supabase.from('cnab_remessas') as unknown as QueryBuilderType)
      .update(
        validateTablePayload(
          'cnab_remessas',
          {
            arquivo_remessa: fullFile,
            status: 'enviado',
            sequencial_arquivo: sequence,
          },
          'cnabService:cnab_remessas'
        )
      )
      .eq('id', remessaRecord.id)
      .eq('empresa_id', empresaId)
      .eq('status', 'processando');

    return fullFile;
  },
};
