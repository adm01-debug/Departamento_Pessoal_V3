// Onda 24 — Hardening avançado: CSRF + CSV parser RFC-4180 + anti-injection
// + caps por linha + empresa_id obrigatório para tabelas multi-tenant.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'npm:zod@3.23.8';
import { corsHeaders, createErrorResponse, createValidationErrorResponse, parseJsonBody, createFieldErrorResponse } from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';
import { isAdmin, requireRh } from '../_shared/authz.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.112.4';
import {
  beginIdempotency,
  completeIdempotency,
  extractIdempotencyKey,
  failIdempotency,
} from '../_shared/idempotency.ts';
import { chaveSinteticaImportacao, mensagemImportacao, resumoImportacao, type LoteFalho } from './resultado.ts';

// Whitelist rígida — todas exigem empresa_id (multi-tenant)
const ALLOWED_TABLES = [
  'colaboradores', 'departamentos', 'cargos', 'beneficios',
  'dependentes', 'contatos_emergencia', 'documentos',
] as const;

// Ligadas à empresa só pela pessoa: não têm a coluna empresa_id.
const TABELAS_POR_PESSOA = new Set<string>(['dependentes', 'contatos_emergencia']);
// Dados de controle do cadastro: não vêm da planilha.
const COLUNAS_DE_CONTROLE = ['id', 'created_by', 'metadata', 'version', 'cpf_hash', 'cpf_last4'];
const EMAILS = ['email', 'email_corporativo', 'email_pessoal'];
const soDigitos = (v: unknown) => String(v ?? '').replace(/\D/g, '');
const minusculo = (v: unknown) => String(v ?? '').trim().toLowerCase();
// Colunas que apontam para uma pessoa: vazias saem da linha; preenchidas têm de ser da empresa.
const COLUNAS_DE_PESSOA = ['colaborador_id', 'responsavel_id', 'gestor_id', 'supervisor_id', 'gestor_ferias_id'];
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const BodySchema = z.object({
  action: z.enum(['validar', 'importar', 'template']),
  tabela: z.enum(ALLOWED_TABLES),
  formato: z.enum(['csv', 'json']).optional(),
  csvContent: z.string().max(5 * 1024 * 1024).optional(), // 5MB total
  dados: z.union([z.array(z.record(z.unknown())), z.record(z.unknown())]).optional(),
  empresaId: z.string().uuid().optional(),
});

const MAX_ROWS = 5000;
const MAX_CELL_BYTES = 8 * 1024; // 8KB por célula — evita bomba em campo único
const MAX_COLUMNS = 100;

// Prefixos que Excel/Sheets interpretam como fórmula → CSV injection
const FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

function sanitizeCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (s.length > MAX_CELL_BYTES) s = s.slice(0, MAX_CELL_BYTES);
  // Anti CSV-injection: prefixar com aspas simples se começar com char perigoso
  if (s.length > 0 && FORMULA_PREFIXES.includes(s[0])) {
    s = `'${s}`;
  }
  return s.trim();
}

/** Parser CSV RFC-4180-compliant (aspas, escape "", CRLF, vírgulas em campos). */
export function parseCSVStrict(text: string, maxRows = MAX_ROWS): Record<string, string>[] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;
  const n = text.length;

  while (i < n) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (i + 1 < n && text[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQuotes = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if (c === '"') { inQuotes = true; i++; continue; }
    if (c === ',') { cur.push(field); field = ''; i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') {
      cur.push(field); field = '';
      if (cur.some((x) => x !== '')) {
        rows.push(cur);
        // Item edge-funct-0108: aborta no teto em vez de parsear o CSV inteiro
        // (até 5MB) para só depois descartar. +1 pela linha de cabeçalho.
        if (rows.length > maxRows + 1) throw new Error(`CSV excede ${maxRows} linhas`);
      }
      cur = []; i++; continue;
    }
    field += c; i++;
  }
  if (field !== '' || cur.length > 0) {
    cur.push(field);
    if (cur.some((x) => x !== '')) {
      rows.push(cur);
      if (rows.length > maxRows + 1) throw new Error(`CSV excede ${maxRows} linhas`);
    }
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => sanitizeCell(h).toLowerCase());
  if (headers.length > MAX_COLUMNS) {
    throw new Error(`CSV excede ${MAX_COLUMNS} colunas`);
  }
  const out: Record<string, string>[] = [];
  for (let r = 1; r < rows.length; r++) {
    const values = rows[r];
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (!h) return;
      row[h] = sanitizeCell(values[idx]);
    });
    out.push(row);
  }
  return out;
}

// Etapa 144 do QA (ER-05): reserva de idempotência precisa chegar ao catch.
let idemId: string | null = null;
let clienteAdmin: SupabaseClient | null = null;

export async function handler(req: Request): Promise<Response> {
  idemId = null;
  clienteAdmin = null;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return createErrorResponse('Método não permitido', 405, 'METHOD_NOT_ALLOWED');

  try {
    // 1) CSRF fail-closed
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    // 2) Auth obrigatório
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return createErrorResponse('Autenticação obrigatória', 401, 'UNAUTHORIZED');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED');
    const userId = userData.user.id;

    // 3) Validação de input via Zod (com limite de payload 512 KB para importações CSV)
    const { body: _body, errorResponse: _plErr } = await parseJsonBody(req, 512 * 1024);
    if (_plErr) return _plErr;
    const raw = _body;
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const { action, tabela, dados, formato, csvContent, empresaId } = parsed.data;

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      // O banco aplica a quem pediu as mesmas recusas da pessoa logada (quem_pediu).
      global: { headers: { 'x-solicitante': userId } },
    });
    clienteAdmin = admin;

    // Rate limit — importações são custosas: 10 execuções / min / usuário
    if (action !== 'template') {
      const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
      const rl = await checkRateLimit(admin, { key: `importacao:${userId}`, limit: 10, windowSec: 60 });
      if (!rl.allowed) return rateLimitResponse(rl, req);
    }


    // 4) Empresa obrigatória e RH/admin nela; só o modelo em branco dispensa.
    if (action !== 'template') {
      if (!empresaId) {
        return createFieldErrorResponse('empresaId', 'empresaId é obrigatório', req);
      }
      const authz = await requireRh(admin, userId, empresaId, req);
      if (authz.denied) return authz.denied;
    }

    // 5) Handlers
    if (action === 'template') {
      const templates: Record<string, string> = {
        colaboradores: 'nome_completo,cpf,email,telefone,data_nascimento,data_admissao,cargo,departamento,salario',
        departamentos: 'nome,descricao',
        cargos: 'nome,cbo,salario_base',
        beneficios: 'nome,tipo,valor,valor_empresa,valor_colaborador',
        dependentes: 'colaborador_cpf,nome,cpf,data_nascimento,parentesco',
        contatos_emergencia: 'colaborador_cpf,nome,telefone,parentesco',
        documentos: 'colaborador_cpf,tipo,numero,orgao_emissor,data_emissao',
      };
      return json({ success: true, data: { template: templates[tabela] ?? '', tabela } });
    }

    // Materializa linhas
    let rows: Record<string, unknown>[] = [];
    if (formato === 'csv' && csvContent) {
      try { rows = parseCSVStrict(csvContent); }
      catch (e) {
        return createErrorResponse(
          e instanceof Error ? e.message : 'CSV inválido', 400, 'INVALID_CSV',
        );
      }
    } else if (dados) {
      rows = Array.isArray(dados) ? dados as Record<string, unknown>[] : [dados as Record<string, unknown>];
    } else {
      return createFieldErrorResponse('dados', 'Forneça csvContent (csv) ou dados (json)', req);
    }

    if (action === 'validar') {
      const errors: string[] = [];
      rows.forEach((row, idx) => {
        const line = idx + 2; // +1 header, +1 base-1
        if (tabela === 'colaboradores') {
          if (!row.nome && !row.nome_completo) errors.push(`Linha ${line}: nome é obrigatório`);
          if (!row.cpf && !row.email) errors.push(`Linha ${line}: cpf ou email é obrigatório`);
        }
        if (tabela === 'departamentos' && !row.nome) errors.push(`Linha ${line}: nome é obrigatório`);
        if (tabela === 'cargos' && !row.nome) errors.push(`Linha ${line}: nome é obrigatório`);
      });
      return json({
        success: true,
        data: { total: rows.length, errors, valid: errors.length === 0, preview: rows.slice(0, 5) },
      });
    }

    // action === 'importar'
    if (rows.length === 0) return createErrorResponse('Nenhum dado para importar', 400, 'EMPTY_PAYLOAD');
    if (rows.length > MAX_ROWS) {
      return createErrorResponse(`Máximo ${MAX_ROWS} linhas por importação`, 413, 'TOO_MANY_ROWS');
    }

    // Normaliza campo 'nome' → 'nome_completo' em colaboradores (backward-compat com CSVs antigos)
    if (tabela === 'colaboradores') {
      rows = rows.map((r) => {
        const mapped = { ...r };
        if ('nome' in mapped && !('nome_completo' in mapped)) {
          (mapped as Record<string, unknown>).nome_completo = mapped.nome;
          delete (mapped as Record<string, unknown>).nome;
        }
        return mapped;
      });
    }

    // A conta é ligada ao cadastro pelo administrador ou pelo portal, nunca pela planilha; e ninguém importa o próprio cadastro.
    if (tabela === 'colaboradores') {
      if (rows.some((r) => String(r.user_id ?? '').trim() !== '')) {
        return createFieldErrorResponse('dados', 'A planilha não pode trazer a coluna que liga a conta ao cadastro (user_id)', req);
      }
      if (!(await isAdmin(admin, userId))) {
        const { data: meus, error: erroMeus } = await admin
          .from('colaboradores').select('cpf, email, email_corporativo, email_pessoal').eq('user_id', userId);
        if (erroMeus) return createErrorResponse('Falha ao conferir quem importa', 500, 'QUERY_FAILED');
        const cpfs = new Set((meus ?? []).map((m) => soDigitos(m.cpf)).filter(Boolean));
        const emails = new Set([userData.user.email, ...(meus ?? []).flatMap((m) => [m.email, m.email_corporativo, m.email_pessoal])]
          .map(minusculo).filter(Boolean));
        const propria = rows.findIndex((r) => cpfs.has(soDigitos(r.cpf)) || EMAILS.some((c) => emails.has(minusculo(r[c]))));
        if (propria >= 0) {
          return createErrorResponse(
            `A linha ${propria + 1} tem o seu próprio e-mail ou CPF. O administrador faz esse cadastro.`, 403, 'FORBIDDEN',
          );
        }
      }
    }

    // Toda pessoa citada na planilha tem de ser da empresa conferida acima.
    const pessoas = new Set<string>();
    rows = rows.map((r) => {
      const linha = { ...r };
      for (const coluna of COLUNAS_DE_PESSOA) {
        const id = String(linha[coluna] ?? '').trim();
        if (id === '') delete linha[coluna];
        else {
          linha[coluna] = id;
          pessoas.add(id.toLowerCase());
        }
      }
      return linha;
    });
    const citadas = [...pessoas];
    if (citadas.some((id) => !UUID.test(id))) {
      return createFieldErrorResponse('dados', 'A planilha tem identificador de pessoa inválido', req);
    }
    if (TABELAS_POR_PESSOA.has(tabela) && rows.some((r) => !r.colaborador_id)) {
      return createFieldErrorResponse('dados', 'colaborador_id é obrigatório em cada linha desta tabela', req);
    }
    for (let i = 0; i < citadas.length; i += 200) {
      const bloco = citadas.slice(i, i + 200);
      const { data: daEmpresa, error: erroPessoas } = await admin
        .from('colaboradores').select('id').eq('empresa_id', empresaId).in('id', bloco);
      if (erroPessoas) return createErrorResponse('Falha ao conferir as pessoas da planilha', 500, 'QUERY_FAILED');
      if ((daEmpresa ?? []).length !== bloco.length) {
        return createErrorResponse('A planilha cita pessoa que não é desta empresa', 403, 'FORBIDDEN');
      }
    }

    // Etapa 144 (ER-05): reenviar a MESMA planilha devolve o resultado anterior
    // em vez de inserir de novo — cargos, benefícios, dependentes, contatos e
    // documentos não têm unique no banco e duplicavam a cada reenvio.
    const conteudoParaChave = rows.map((r) => JSON.stringify(r)).join('\n');
    const idemKey = extractIdempotencyKey(req) ?? await chaveSinteticaImportacao(tabela, empresaId, conteudoParaChave);
    const idem = await beginIdempotency(admin, {
      endpoint: 'importacao:importar',
      key: idemKey,
      requestBody: { tabela, empresa_id: empresaId ?? null, linhas: rows.length, conteudo: conteudoParaChave },
      empresaId: empresaId ?? null,
      userId,
      request: req,
    });
    if (idem.replay) return idem.replay;
    if (idem.conflict) return idem.conflict;
    idemId = idem.id ?? null;

    // Injeta empresa_id server-side — cliente NUNCA sobrescreve
    if (empresaId) {
      rows = rows.map((r) => {
        const clean = { ...r };
        delete (clean as Record<string, unknown>).empresa_id;
        if (tabela === 'colaboradores') {
          for (const coluna of ['user_id', ...COLUNAS_DE_CONTROLE]) delete (clean as Record<string, unknown>)[coluna];
        }
        return TABELAS_POR_PESSOA.has(tabela) ? clean : { ...clean, empresa_id: empresaId };
      });
    }

    let inserted = 0, errorsCount = 0;
    const batchErrors: string[] = [];
    const detalhes: LoteFalho[] = [];
    const BATCH = 50;
    // Pessoa entra com a conta de quem importa: valem as regras do banco, e a trilha guarda o autor.
    const gravador = tabela === 'colaboradores' ? userClient : admin;
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH);
      const { data, error } = await gravador.from(tabela).insert(batch).select('id');
      if (error) {
        errorsCount += batch.length;
        const lote = Math.floor(i / BATCH) + 1;
        batchErrors.push(`Batch ${lote}: ${error.message}`);
        detalhes.push({ lote, primeiraLinha: i + 1, linhas: batch.length, motivo: error.message });
      } else {
        inserted += data?.length ?? 0;
      }
    }

    // Etapa 144 (ER-05): a resposta precisa refletir o lote parcial — antes
    // `success: true` era devolvido mesmo com metade da planilha sem gravar.
    const resumo = resumoImportacao(rows.length, inserted, errorsCount, detalhes);

    // Audit: registro_id UUID válido, ação IMPORT
    await admin.from('audit_log').insert({
      tabela,
      registro_id: crypto.randomUUID(),
      acao: 'IMPORT',
      user_id: userId,
      dados_novos: {
        total: rows.length, inserted, errors: errorsCount, status: resumo.status,
        empresa_id: empresaId ?? null, batches: batchErrors.slice(0, 20),
      },
    });

    const resposta = {
      success: resumo.success,
      status: resumo.status,
      mensagem: mensagemImportacao(resumo),
      data: { total: resumo.total, inserted: resumo.inserted, errors: resumo.errors, details: resumo.detalhes },
    };
    await completeIdempotency(admin, idemId ?? undefined, resumo.success ? 200 : 207, resposta);
    return json(resposta, resumo.success ? 200 : 207);
  } catch (error: unknown) {
    try { captureException(error, { fn: 'importacao' }); } catch { /* noop */ }
    if (idemId && clienteAdmin) {
      try { await failIdempotency(clienteAdmin, idemId); } catch { /* preserva o erro original */ }
    }
    return createErrorResponse('Erro interno', 500, 'INTERNAL_SERVER_ERROR');
  }
}

if (import.meta.main) serve(handler);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
