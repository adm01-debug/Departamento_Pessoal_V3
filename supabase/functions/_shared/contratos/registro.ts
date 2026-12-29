/**
 * Registro de contratos: TODA Edge Function precisa estar aqui.
 *
 * `contratos.test.ts` falha se existir pasta de função sem registro, então
 * endpoint novo só entra no CI declarando o corpo válido e os campos
 * obrigatórios. Os casos de campo ausente, tipo errado e valor vazio são
 * derivados de `obrigatorios`.
 */
import { SUPABASE_URL_FALSO } from './arnes.ts';

type Corpo = Record<string, unknown>;

export interface ContratoComSchema {
  tipo: 'schema';
  /** Corpo que precisa passar pela validação. */
  valido: Corpo;
  /** Campos (caminho com ponto) cuja falta, tipo errado ou vazio devolve 422. */
  obrigatorios: string[];
  /** Outros corpos recusados: `[descrição, corpo, campo esperado em fields]`. */
  invalidos?: Array<[string, Corpo, string]>;
  /** Onde a entrada viaja. Padrão: JSON no corpo de um POST. */
  entrada?: 'json' | 'query' | 'form';
  cabecalhos?: (corpo: string) => Promise<Record<string, string>> | Record<string, string>;
}

export type Contrato =
  | ContratoComSchema
  /** Não usa corpo nem parâmetro: o teste confirma no código-fonte. */
  | { tipo: 'sem-entrada' }
  /** Formato combinado com outros sistemas; não segue o 422 deste repositório. */
  | { tipo: 'externo'; motivo: string; testes: string };

const E = '11111111-1111-4111-8111-111111111111';
const ID = '22222222-2222-4222-8222-222222222222';
const COMP = '2026-05';
const ARQUIVO = `${SUPABASE_URL_FALSO}/storage/v1/object/sign/documentos/a.pdf`;
const PERIODO = { empresa_id: E, periodo_inicio: '2026-05-01', periodo_fim: '2026-05-31' };

export const SEGREDO_WEBHOOK = 'segredo-webhook-de-teste';
const SEGREDO_CALENDARIO = 'c'.repeat(40);
const CHAVE_DISPARO = 'chave-disparo-de-teste';

export const AMBIENTE_DO_REGISTRO = {
  WEBHOOK_SECRET: SEGREDO_WEBHOOK,
  // Longe de propósito: a data real não pode derrubar os testes quando chegar.
  WEBHOOK_V1_SUNSET: '2999-01-01',
  WEBHOOK_DISPATCH_KEY: CHAVE_DISPARO,
  CALENDARIO_API_SECRETS: SEGREDO_CALENDARIO,
  ENCRYPTION_MASTER_KEY: 'k'.repeat(40),
  ZAPP_MENSAGENS_URL: 'https://zapp.exemplo.com/mensagens',
  ZAPP_MENSAGENS_SECRET: 'zapp-de-teste',
};

export const TABELAS_DO_REGISTRO = {
  ponto_rep_dispositivos: [{ id: ID, empresa_id: E, ativo: true, revogado_em: null }],
};

async function hmac(segredo: string, texto: string): Promise<string> {
  const enc = new TextEncoder();
  const chave = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', chave, enc.encode(texto)));
  return `sha256=${[...mac].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}
const agora = () => String(Math.floor(Date.now() / 1000));

export async function assinarWebhook(corpo: string): Promise<Record<string, string>> {
  const ts = agora();
  return { 'x-webhook-timestamp': ts, 'x-hub-signature-256': await hmac(SEGREDO_WEBHOOK, `${ts}.${corpo}`) };
}
async function assinarCalendario(corpo: string): Promise<Record<string, string>> {
  const ts = agora();
  return { 'x-timestamp': ts, 'x-signature': await hmac(SEGREDO_CALENDARIO, `${ts}.${corpo}`) };
}

const schema = (valido: Corpo, obrigatorios: string[], extra: Partial<ContratoComSchema> = {}): ContratoComSchema => ({
  tipo: 'schema',
  valido,
  obrigatorios,
  ...extra,
});
const semEntrada: Contrato = { tipo: 'sem-entrada' };

export const CONTRATOS: Record<string, Contrato> = {
  OCR: schema({ fileUrl: ARQUIVO, documentType: 'cpf' }, [], {
    invalidos: [
      ['sem arquivo', { documentType: 'cpf' }, 'body'],
      ['fileUrl de tipo errado', { fileUrl: 123 }, 'fileUrl'],
      ['fileUrl vazio', { fileUrl: '' }, 'fileUrl'],
    ],
  }),
  'adiantamento-salarial': schema(
    { empresa_id: E, colaborador_id: ID, valor_centavos: 10000, competencia: COMP },
    ['empresa_id', 'colaborador_id', 'valor_centavos', 'competencia'],
  ),
  'admin-retencao-auditoria': schema({ acao: 'listar' }, ['acao'], {
    invalidos: [['campo desconhecido', { acao: 'listar', id: 'x' }, 'id']],
  }),
  'admin-usuarios': schema({ acao: 'desativar', user_id: ID }, ['acao', 'user_id']),
  'admissao-publica': schema(
    { token: 't'.repeat(32), tipo: 'rg', file: new File(['conteudo'], 'rg.pdf', { type: 'application/pdf' }) },
    ['tipo', 'file'],
    {
      entrada: 'form',
      invalidos: [
        ['extensão proibida', { token: 't'.repeat(32), tipo: 'rg', file: new File(['x'], 'rg.exe') }, 'file'],
        [
          'OCR sem tipo de documento',
          { token: 't'.repeat(32), tipo: 'rg', file: new File(['x'], 'rg.pdf'), ocr: 'true' },
          'doc_type',
        ],
      ],
    },
  ),
  'alertas-dp': schema({ empresaId: E }, ['empresaId']),
  'alertas-preditivos': schema({ empresaId: E, mode: 'both' }, ['empresaId']),
  assinaturaDigital: schema({ action: 'verificar', tokenId: ID, token: 't'.repeat(32) }, ['action', 'tokenId', 'token']),
  'assistente-ia': schema({ message: 'Olá' }, ['message']),
  auditoria: schema({ action: 'listar', empresaId: E }, ['action', 'empresaId']),
  'auth-gov-br': schema({ action: 'callback', code: 'abc', state: ID }, ['action', 'code', 'state']),
  'auth-login': schema({ email: 'pessoa@exemplo.com', password: 'senha-de-teste' }, ['email', 'password']),
  backup: semEntrada,
  'backup-automatico': schema({ action: 'status', empresaId: E }, ['action'], {
    invalidos: [
      ['execução sem empresa', { action: 'run' }, 'empresaId'],
      ['nenhuma tabela válida', { action: 'status', tables: ['inexistente'] }, 'tables'],
    ],
  }),
  cache: schema({ action: 'get', key: 'chave' }, ['action', 'key']),
  'calcular-13-salario': schema(
    {
      colaborador_id: ID, empresa_id: E, competencia: '2026-11', parcela: '1',
      salario_base: 3000, data_admissao: '2024-01-10',
    },
    ['colaborador_id', 'empresa_id', 'competencia', 'parcela', 'salario_base', 'data_admissao'],
  ),
  'calcular-ferias': schema({ salario_base: 3000, dias_ferias: 30 }, ['salario_base'], {
    invalidos: [['férias + abono acima de 30 dias', { salario_base: 3000, dias_ferias: 30, dias_abono: 10 }, 'dias_abono']],
  }),
  'calcular-folha': schema({ empresa_id: E, competencia: COMP }, ['empresa_id', 'competencia']),
  'calcular-provisoes': schema({ empresa_id: E, competencia: COMP }, ['empresa_id', 'competencia']),
  'calcular-rescisao': schema(
    {
      salario_base: 3000, data_admissao: '2024-01-10', data_desligamento: '2026-05-10',
      decimo_terceiro_pago: { valor: 0, quitado: false },
    },
    ['salario_base', 'data_admissao', 'data_desligamento', 'decimo_terceiro_pago'],
    {
      invalidos: [[
        'desligamento antes da admissão',
        {
          salario_base: 3000, data_admissao: '2026-05-10', data_desligamento: '2024-01-10',
          decimo_terceiro_pago: { valor: 0, quitado: false },
        },
        'data_desligamento',
      ]],
    },
  ),
  'calendario-api': schema({ acao: 'dia_util', empresa_id: E, data: '2026-05-04' }, ['acao', 'empresa_id', 'data'], {
    cabecalhos: assinarCalendario,
  }),
  'cnab-remessa': schema(
    {
      empresa_id: E,
      banco_codigo: '341',
      itens: [{
        nome_favorecido: 'Fulano', cpf_cnpj_favorecido: '52998224725',
        valor_centavos: 1000, data_pagamento: '2026-05-05',
      }],
    },
    ['empresa_id', 'banco_codigo', 'itens', 'itens.0.nome_favorecido', 'itens.0.valor_centavos'],
  ),
  'colaboradores-api': {
    tipo: 'externo',
    motivo: 'API assinada lida por outros sistemas; recusa em { erro: codigo } com 400',
    testes: 'colaboradores-api/logica.test.ts',
  },
  consultarCEP: schema({ cep: '01310-100' }, ['cep']),
  consultarCNPJ: schema({ cnpj: '11.222.333/0001-81' }, ['cnpj']),
  criptografia: schema({ action: 'hash', data: 'texto' }, ['action']),
  dctfweb: schema(
    {
      empresa_id: E, competencia: COMP, total_remuneracao_centavos: 1000, total_fgts_centavos: 80,
      debitos: [{ codigo_receita: '1082', descricao: 'INSS', valor_centavos: 100 }],
    },
    ['empresa_id', 'competencia', 'total_remuneracao_centavos', 'total_fgts_centavos', 'debitos', 'debitos.0.descricao'],
  ),
  'disparo-webhooks': schema(
    { empresa_id: E, evento: 'colaborador.criado', payload: { id: ID }, event_id: ID },
    ['empresa_id', 'evento'],
    {
      cabecalhos: () => ({ 'x-dispatch-key': CHAVE_DISPARO }),
      invalidos: [['event_id inválido', { empresa_id: E, evento: 'x', event_id: 'nao-uuid' }, 'event_id']],
    },
  ),
  'distribuir-holerites': schema({ folha_id: ID }, ['folha_id']),
  'emprestimo-consignado': schema(
    {
      empresa_id: E, colaborador_id: ID, instituicao_financeira: 'Banco',
      valor_principal_centavos: 100000, taxa_juros_mensal: 1.5, prazo_meses: 12,
    },
    ['empresa_id', 'colaborador_id', 'instituicao_financeira', 'valor_principal_centavos', 'taxa_juros_mensal', 'prazo_meses'],
  ),
  'enviar-email-admissao': schema(
    { empresa_id: E, admissao_id: ID, token_id: ID },
    ['empresa_id', 'admissao_id', 'token_id'],
  ),
  'enviar-esocial': schema({ empresaId: E, eventoId: ID }, ['empresaId', 'eventoId']),
  'enviar-relatorio': schema(
    {
      tipoRelatorio: 'folha_resumo', formato: 'csv', emailDestinatario: 'pessoa@exemplo.com',
      parametros: { empresaId: E },
    },
    ['tipoRelatorio', 'formato', 'emailDestinatario', 'parametros', 'parametros.empresaId'],
  ),
  'eventos-despachante': {
    tipo: 'externo',
    motivo: 'kit promo-tarefas (vendorizado, travado por hash)',
    testes: 'eventos_inbox_handler_test.ts',
  },
  'eventos-inbox': {
    tipo: 'externo',
    motivo: 'kit promo-tarefas (vendorizado, travado por hash), com versão própria de contrato por evento',
    testes: '_shared/eventosInbox.contrato.test.ts',
  },
  exportacao: schema({ action: 'colaboradores', empresaId: E }, ['action']),
  'external-db-bridge': schema({ action: 'select', table: 'colaboradores', columns: 'id', limit: 1 }, ['action'], {
    invalidos: [['campo desconhecido', { action: 'select', table: 'colaboradores', sql: 'x' }, 'sql']],
  }),
  'fechar-folha': schema({ empresaId: E, folhaId: ID, version: 1 }, ['empresaId', 'folhaId', 'version']),
  'fgts-digital': schema(
    { empresa_id: E, competencia: COMP, tipo: 'mensal', valor_total_centavos: 1000, vencimento: '2026-06-20' },
    ['empresa_id', 'competencia', 'tipo', 'valor_total_centavos', 'vencimento'],
  ),
  'folha-metrics': schema({ empresa_id: E }, ['empresa_id'], { entrada: 'query' }),
  'gerar-aej': schema(PERIODO, ['empresa_id', 'periodo_inicio', 'periodo_fim'], {
    invalidos: [['mais de 366 dias', { ...PERIODO, periodo_inicio: '2024-01-01' }, 'periodo_fim']],
  }),
  'gerar-afd': schema(PERIODO, ['empresa_id', 'periodo_inicio', 'periodo_fim'], {
    invalidos: [['mais de 366 dias', { ...PERIODO, periodo_inicio: '2024-01-01' }, 'periodo_fim']],
  }),
  'gerar-contrato-pdf': schema({ admissao_id: ID }, ['admissao_id']),
  'gerar-guias': schema({ empresa_id: E, competencia: COMP, tipo: 'GPS' }, ['empresa_id', 'competencia', 'tipo'], {
    invalidos: [[
      'código de receita de outro tipo',
      { empresa_id: E, competencia: COMP, tipo: 'GPS', codigo_receita: '9999' },
      'codigo_receita',
    ]],
  }),
  'gerar-holerite': schema({ colaboradorId: ID, competencia: COMP }, ['colaboradorId', 'competencia']),
  'gerar-ltcat-os': schema(
    { tipo: 'os', empresa_id: E, escopo: 'cargo', titulo: 'Ordem de serviço', responsavel_nome: 'Fulano' },
    ['tipo', 'empresa_id', 'escopo', 'titulo', 'responsavel_nome'],
  ),
  'gerar-medida-disciplinar-pdf': schema({ medida_id: ID }, ['medida_id']),
  'gerar-pgr': schema({ empresa_id: E }, ['empresa_id']),
  healthcheck: semEntrada,
  importacao: schema(
    { action: 'validar', tabela: 'cargos', formato: 'json', dados: [{ nome: 'Analista' }], empresaId: E },
    ['action', 'tabela'],
    {
      invalidos: [
        ['sem empresa', { action: 'validar', tabela: 'cargos', dados: [{ nome: 'x' }] }, 'empresaId'],
        ['sem linhas', { action: 'validar', tabela: 'cargos', empresaId: E }, 'dados'],
      ],
    },
  ),
  'ingest-ponto-rep': schema(
    {
      versao_coletor: '1.0.0', periodo: { inicio: '2026-05-01', fim: '2026-05-31' },
      parte: 1, partes: 1, funcionarios: [], justificativas: [], dias: [],
    },
    ['versao_coletor', 'periodo', 'parte', 'partes'],
    { cabecalhos: () => ({ 'x-coletor-token': 'r'.repeat(40) }) },
  ),
  integracao: schema({ action: 'ping', empresaId: E }, ['action', 'empresaId']),
  limpeza: semEntrada,
  'manutencao-observabilidade': schema({ acao: 'estado' }, ['acao']),
  'metabase-embed': schema({ empresaId: E, dashboardId: 1 }, ['empresaId', 'dashboardId']),
  metricas: schema({ empresaId: E }, ['empresaId']),
  metrics: semEntrada,
  notificacao: schema(
    { action: 'enviar', empresaId: E, destinatarios: [{ user_id: ID }], assunto: 'Aviso', conteudo: 'Texto' },
    ['action', 'empresaId', 'destinatarios', 'destinatarios.0.user_id', 'assunto', 'conteudo'],
  ),
  'pagar-desligamento': schema({ empresaId: E, desligamentoId: ID }, ['empresaId', 'desligamentoId']),
  'parse-afdt': schema({ conteudo: 'linha', tipo: 'AFDT', empresa_id: E }, ['conteudo', 'empresa_id'], {
    invalidos: [['tipo desconhecido', { conteudo: 'linha', tipo: 'XYZ', empresa_id: E }, 'tipo']],
  }),
  'pix-lote': schema(
    {
      action: 'criar', empresa_id: E, valor_total_centavos: 1000,
      itens: [{ tipo_chave: 'email', chave_pix: 'pessoa@exemplo.com', valor_centavos: 1000 }],
    },
    ['action', 'empresa_id', 'itens', 'itens.0.chave_pix', 'itens.0.valor_centavos', 'valor_total_centavos'],
  ),
  'process-document-ocr': schema({ fileUrl: ARQUIVO }, ['fileUrl']),
  'processar-agendamentos': semEntrada,
  'processar-ponto': schema({ colaboradorId: ID, empresaId: E, data: '2026-05-04' }, ['empresaId', 'colaboradorId'], {
    invalidos: [
      ['data fora do formato', { colaboradorId: ID, empresaId: E, data: '04/05/2026' }, 'data'],
      ['lote sem data final', { empresaId: E, dataInicio: '2026-05-01' }, 'colaboradorId'],
      ['lote acima de 31 dias', { empresaId: E, dataInicio: '2026-01-01', dataFim: '2026-05-31' }, 'dataFim'],
    ],
  }),
  'processar-ponto-offline': schema(
    {
      registros: [{
        id: '1', empresa_id: E, colaborador_id: ID, timestamp: '2026-05-04T08:00:00Z',
        tipo: 'entrada', dispositivoId: 'd1',
      }],
    },
    ['registros'],
  ),
  rateLimit: schema({ key: 'chave' }, ['key']),
  'reabrir-folha': schema(
    { empresaId: E, folhaId: ID, version: 1, motivo: 'Correção de lançamento' },
    ['empresaId', 'folhaId', 'version', 'motivo'],
  ),
  relatorio: schema({ tipo: 'folha', empresaId: E, competencia: COMP }, ['tipo', 'empresaId', 'competencia']),
  // Desligada (410): só confere se o corpo é JSON e ignora o conteúdo.
  'sincronizar-bitrix': semEntrada,
  'tabelas-dominio': schema({ type: 'cbo' }, ['type'], {
    invalidos: [['ano fora da faixa', { type: 'inss', ano: 1900 }, 'ano']],
  }),
  'training-image-dispatch': semEntrada,
  'training-image-generate': schema(
    { empresa_id: E, content_type: 'course', content_id: ID },
    ['empresa_id', 'content_type', 'content_id'],
  ),
  'upload-certificado': schema(
    { empresaId: E, nome: 'Certificado', arquivoBase64: 'A'.repeat(80), senha: 'senha-de-teste' },
    ['empresaId', 'nome', 'arquivoBase64', 'senha'],
  ),
  'validar-biometria': schema(
    { batidaId: ID, colaboradorId: ID, fotoBase64: 'AAAA' },
    ['batidaId', 'colaboradorId', 'fotoBase64'],
  ),
  warmup: semEntrada,
  webhook: schema({ event_id: 'evt-1', event: 'user.created', data: { id: '1' } }, ['event_id', 'event', 'data'], {
    cabecalhos: assinarWebhook,
    invalidos: [
      ['versão desconhecida', { event_id: 'evt-1', event: 'x', data: {}, version: 'v3' }, 'version'],
      ['v2 sem timestamp', { event_id: 'evt-1', event: 'x', data: {}, version: 'v2' }, 'timestamp'],
    ],
  }),
  'webpush-key': semEntrada,
  'whatsapp-config': schema({ action: 'status', empresa_id: E }, ['action', 'empresa_id']),
  'whatsapp-send': schema({ empresa_id: E, telefone: '11999999999', mensagem: 'Olá' }, ['empresa_id'], {
    invalidos: [['sem mensagem nem modelo', { empresa_id: E, telefone: '11999999999' }, 'body']],
  }),
  'zapp-sync-identidades': schema({ empresa_id: E }, [], {
    invalidos: [
      ['empresa_id de tipo errado', { empresa_id: 123 }, 'empresa_id'],
      ['empresa_id vazio', { empresa_id: '' }, 'empresa_id'],
    ],
  }),
};
