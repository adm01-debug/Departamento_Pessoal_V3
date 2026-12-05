/**
 * OCR de documentos do fluxo de admissao.
 *
 * Extraido de `process-document-ocr/index.ts` para ser reusado por
 * `admissao-publica/index.ts`. O portal publico /contratacao e anonimo: o
 * upload direto no Storage pelo cliente e negado por RLS (nenhuma policy
 * concede INSERT a `anon`), entao upload e OCR do candidato precisam acontecer
 * na mesma chamada de servidor, com service_role. Aquela funcao ja sobe o
 * arquivo — aqui so falta ler o texto dele.
 */
import { safeFetchWithRetry } from './safe-fetch.ts';
import { CircuitBreaker } from './circuitBreaker.ts';
import { AI_CHAT_URL, AI_NO_THINKING, aiApiKey, aiModel } from './aiProvider.ts';
import { registrarEnvioIa, type EnvioIa } from './registroIa.ts';

type AdminLike = { from: (tabela: string) => any };

// `identidade` aceita RG **ou** CNH: o campo da UI é único ("RG ou CNH") e o
// candidato não informa qual dos dois anexou. Mandar `rg` fazia o provedor
// reprovar uma CNH legível por "tipo errado".
export const OCR_DOC_TYPES = ['cpf', 'rg', 'cnh', 'identidade', 'comprovante_residencia', 'generic'] as const;
export type OcrDocType = (typeof OCR_DOC_TYPES)[number];

const OCR_DOC_TYPE_LABEL: Record<OcrDocType, string> = {
  rg: 'RG (cédula de identidade)',
  cnh: 'CNH (carteira nacional de habilitação)',
  identidade: 'documento de identidade brasileiro — aceite RG ou CNH',
  cpf: 'CPF',
  comprovante_residencia: 'comprovante de residência',
  generic: 'documento',
};

export const OCR_FALLBACK_ERROR = 'Nao foi possivel processar o documento automaticamente.';
export const OCR_CIRCUIT_ERROR = 'Conferencia automatica indisponivel no momento.';

/**
 * Status do provedor que apontam para o ARQUIVO enviado (imagem corrompida,
 * grande demais, formato nao suportado) e nao para a saude do servico. Nao
 * alimentam o breaker: um candidato com foto ruim nao pode derrubar a
 * conferencia automatica dos demais.
 */
const ERRO_DO_ARQUIVO = new Set([400, 413, 415, 422]);

/**
 * Provedor de IA fora do ar: `safeFetchWithRetry` ja limita cada chamada
 * (30 s x 3 tentativas), mas sem breaker CADA candidato pagava esse tempo
 * inteiro enquanto o provedor seguia degradado — o envio fica bloqueado
 * esperando o OCR. O estado vive no isolate (mesma semantica do breaker do
 * push), o que basta para parar de enfileirar espera em serie.
 */
const ocrBreaker = new CircuitBreaker({
  failureThreshold: 3,
  resetTimeoutMs: 60_000,
  successThreshold: 1,
});

/** Uso em teste: descarta o estado acumulado pelo isolate. */
export function resetarBreakerOcr(): void {
  ocrBreaker.reset();
}

export function estadoBreakerOcr(): string {
  return ocrBreaker.estado();
}

export type OcrResult = {
  valid: boolean;
  confidence: number;
  extractedData?: Record<string, unknown>;
  error?: string;
};

export function isOcrDocType(value: string): value is OcrDocType {
  return (OCR_DOC_TYPES as readonly string[]).includes(value);
}

/**
 * So aceita URL de arquivo do proprio projeto: o provedor de IA baixa a URL
 * recebida, entao qualquer host externo seria um vetor de SSRF.
 */
export function isAllowedFileUrl(urlStr: string): boolean {
  try {
    const url = new URL(urlStr);
    const h = url.hostname;
    if (h === 'localhost' || h === '127.0.0.1' || h.startsWith('192.168.') ||
        h.startsWith('10.') || h.startsWith('172.16.') || h === '0.0.0.0' ||
        h === '169.254.169.254' || h.endsWith('.internal') || h.endsWith('.local')) {
      return false;
    }
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    if (!supabaseUrl) return false;
    const supabaseHost = new URL(supabaseUrl).hostname;
    return url.hostname === supabaseHost && url.pathname.includes('/storage/v1/');
  } catch {
    return false;
  }
}

export type OcrRun =
  | { ok: true; result: unknown }
  | { ok: false; status: number; error: string };

/**
 * `trilha` carrega o cliente admin que grava o envio em `audit_log`. As duas
 * rotas que chamam (process-document-ocr e admissao-publica) sempre informam —
 * enviar documento de identidade ao provedor sem registro e o defeito QA-044.
 */
export type TrilhaOcr = { admin: AdminLike; envio?: Omit<EnvioIa, 'finalidade' | 'tipoDocumento'> };

export async function runDocumentOcr(
  fileUrl: string,
  docType: OcrDocType,
  trilha?: TrilhaOcr | null,
): Promise<OcrRun> {
  if (!isAllowedFileUrl(fileUrl)) {
    return { ok: false, status: 422, error: 'URL de arquivo nao permitida' };
  }

  const aiKey = aiApiKey();
  if (!aiKey) {
    return { ok: false, status: 503, error: 'Servico OCR nao configurado' };
  }

  // A tolerancia RG<->CNH vale SO para `identidade` (o campo unico "RG ou CNH"
  // da UI). Aplicada a todos os tipos, ela instruia o provedor a aceitar uma CNH
  // no lugar de um CPF ou de um comprovante de residencia — validando o anexo
  // errado.
  const tolerancia = docType === 'identidade'
    ? `
    O campo e unico ("RG ou CNH") e o candidato nao informa qual dos dois
    anexou: se o arquivo for RG ou CNH legivel, trate como valido e informe o
    que encontrou.`
    : `
    Nao aceite documento de outro tipo: se o arquivo nao for do tipo declarado,
    marque valid=false e diga em error qual documento parece ser.`;

  const systemPrompt = `Voce e um especialista em OCR de documentos brasileiros (RG, CPF, CNH, Comprovante de Residencia).
    Sua tarefa e extrair os dados do documento fornecido e retornar APENAS um objeto JSON estruturado.
    Nao inclua explicacoes ou texto fora do JSON.
    O tipo declarado pelo usuario e o que se espera do arquivo.${tolerancia}

    Campos esperados no JSON:
    - valid: boolean (indica se o documento e legivel e do tipo correto)
    - confidence: number (0-1)
    - extractedData: {
        nome?: string,
        cpf?: string (formatado),
        data_nascimento?: string (YYYY-MM-DD),
        rg?: string,
        logradouro?: string,
        bairro?: string,
        cidade?: string,
        uf?: string,
        cep?: string
      }
    - error?: string (se valid for false)`;

  const userPrompt = `Analise este documento do tipo: ${OCR_DOC_TYPE_LABEL[docType]}.`;

  // Registrado ANTES do envio: se o provedor cair no meio, o dado ja saiu do
  // controle e a trilha precisa existir mesmo assim.
  if (trilha) {
    await registrarEnvioIa(trilha.admin, {
      ...trilha.envio,
      finalidade: 'ocr_documento',
      tipoDocumento: docType,
    });
  }

  // Fora de hora: com o circuito aberto o envio responde na hora com o fallback
  // em vez de esperar o timeout inteiro para descobrir que o provedor caiu.
  const geracao = ocrBreaker.permite();
  if (geracao === null) {
    return { ok: false, status: 503, error: OCR_CIRCUIT_ERROR };
  }

  let aiResponse: Response;
  try {
    aiResponse = await safeFetchWithRetry(
      AI_CHAT_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${aiKey}`,
        },
        body: JSON.stringify({
          model: aiModel(),
          ...AI_NO_THINKING,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: [{ type: 'text', text: userPrompt }, { type: 'image_url', image_url: { url: fileUrl } }] },
          ],
          response_format: { type: 'json_object' },
          max_tokens: 1000,
        }),
        timeoutMs: 30_000,
        tag: 'openai',
      },
      { maxAttempts: 3, baseDelayMs: 2_000, tag: 'openai' }
    );
  } catch (err) {
    ocrBreaker.registrarFalha(geracao);
    throw err;
  }

  if (!aiResponse.ok) {
    // 4xx de requisicao invalida (imagem corrompida, grande demais, formato nao
    // suportado) e problema DO ARQUIVO, nao do provedor: contar como falha faria
    // um unico documento ruim abrir o circuito para todos os candidatos.
    if (!ERRO_DO_ARQUIVO.has(aiResponse.status)) {
      ocrBreaker.registrarFalha(geracao);
    }
    return { ok: false, status: 502, error: 'Erro no servico de OCR' };
  }

  const aiData = await aiResponse.json();
  const content = aiData.choices?.[0]?.message?.content || '{}';

  let resultado: unknown;
  try {
    resultado = JSON.parse(content);
  } catch {
    // HTTP 200 com corpo fora do contrato e falha da conferencia automatica, nao
    // saude do provedor: sem registrar falha o circuito ficaria fechado enquanto
    // todo documento voltasse "invalido".
    ocrBreaker.registrarFalha(geracao);
    return { ok: true, result: { valid: false, confidence: 0, error: 'Resposta invalida do OCR' } };
  }

  ocrBreaker.registrarSucesso(geracao);
  return { ok: true, result: resultado };
}