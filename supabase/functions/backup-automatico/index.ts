import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { corsHeaders, createErrorResponse, createValidationErrorResponse, parseJsonBody } from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';
import { BACKUP_AUDIT_READ_ACTIONS } from './backupAudit.ts';
import type { AdminClient } from '../_shared/authz.ts';
import {
  BACKUP_PAGE_SIZE,
  BackupSnapshotError,
  fetchAllRowsPaginated,
} from './backupSnapshot.ts';
import { buildPart, deveParar, type BackupManifest, type BackupPart } from './backupParts.ts';
import { sha256Hex } from '../_shared/integrityHash.ts';

// Onda 22: hardening completo — auth JWT, CSRF, admin-only, tenant scope, audit,
// e execução server-side com service_role. Fail-closed em todos os pontos.

const BodySchema = z.object({
  action: z.enum(['run', 'status', 'list']),
  empresaId: z.string().uuid().optional(),
  tables: z.array(z.string().min(1).max(64)).max(50).optional(),
  destino: z.enum(['storage', 'inline']).optional().default('storage'),
});

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

// P3-060: registra a execucao em public.backup_logs (log dedicado, RLS por
// empresa). Best-effort: uma falha aqui nao pode derrubar um backup concluido.
const recordRun = async (
  admin: AdminClient,
  params: {
    empresaId: string;
    startedAtMs: number;
    status: 'success' | 'error';
    records?: number;
    tables?: number;
    error?: string | null;
    createdBy?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<void> => {
  try {
    const { error } = await admin.rpc('record_backup_run', {
      p_empresa_id: params.empresaId,
      p_status: params.status,
      p_duration_ms: Date.now() - params.startedAtMs,
      p_records: params.records ?? 0,
      p_tables: params.tables ?? 0,
      p_error: params.error ?? null,
      p_created_by: params.createdBy ?? null,
      p_metadata: params.metadata ?? {},
    });
    if (error) await captureException(error, { function: 'backup-automatico:record_backup_run' });
  } catch (recordError) {
    await captureException(recordError, { function: 'backup-automatico:record_backup_run' });
  }
};

serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // Contexto da execucao para registrar falhas inesperadas em backup_logs.
  let runContext: { empresaId: string; startedAtMs: number } | null = null;

  try {
    // 1) CSRF fail-closed em state-changing
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    // 2) Auth JWT obrigatória
    const authHeader = req.headers.get('Authorization') ?? '';
    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!jwt) {
      return createErrorResponse('Não autenticado', 401, 'UNAUTHORIZED', undefined, req);
    }

    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: claimsData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !claimsData?.user?.id) {
      return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED', undefined, req);
    }
    const user = { id: claimsData.user.id };

    // 3) Validação
    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    const parsed = BodySchema.safeParse(_pb ?? {});
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const { action, empresaId, tables, destino } = parsed.data;

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 4) Admin-only (backup é operação sensível — expõe dados em massa)
    const { data: isAdmin } = await admin.rpc('is_admin', { _user_id: user.id });
    if (!isAdmin) {
      return createErrorResponse('Somente administradores podem executar backups', 403, 'FORBIDDEN', undefined, req);
    }

    // 5) Tenant scope: se empresaId for informado, exige vínculo
    if (empresaId) {
      const { data: belongs } = await admin.rpc('user_belongs_to_empresa', {
        _user_id: user.id,
        _empresa_id: empresaId,
      });
      if (!belongs) {
        return createErrorResponse('Sem acesso a esta empresa', 403, 'FORBIDDEN', undefined, req);
      }
    }

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(admin, { key: `backup:${user.id}`, limit: 3, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // 6) Whitelist de tabelas exportáveis (evita dump de auth/storage/vault)
    // Cobre toda tabela de tenant com dado real em produção. Tabelas de
    // auditoria/telemetria (audit_log*, pii_access_*, *_logs) ficam de fora de
    // proposito: sao alto volume e tem retencao propria.
    const ALLOWED_TABLES = new Set([
      'colaboradores', 'folhas_pagamento', 'holerites', 'ferias', 'afastamentos',
      'departamentos', 'cargos', 'admissoes', 'desligamentos', 'batidas_ponto',
      'beneficios', 'documentos', 'esocial_eventos', 'guias_fgts', 'guias_inss',
      'dependentes', 'rubricas_folha', 'plano_contas', 'solicitacoes_hora_extra',
      'contas_bancarias', 'despesas', 'asos', 'exames_agendamentos',
      'epis_entregas', 'emprestimos_consignados', 'adiantamentos_salariais',
      'lancamentos_contabeis', 'cnab_remessas', 'sst_extintores',
      'sst_riscos_ambientais', 'sst_programas', 'sst_regimento_interno',
      'locais_trabalho', 'turnos', 'escalas_trabalho', 'feriados',
      'contrato_templates', 'onboarding_colaborador', 'onboarding_tarefas',
      'onboarding_templates', 'ciclos_avaliacao', 'feedbacks_360',
      'feedbacks_360_consolidacoes', 'feedbacks_360_operacoes',
      'feedbacks_360_aprovacoes_gestor', 'premiacoes_campanhas', 'vagas',
      'candidatos', 'candidaturas', 'catalogo_cursos', 'clinicas_partners',
      'solicitacoes_ajuste_ponto', 'contabilidade_contatos',
      'contabilidade_threads', 'contabilidade_mensagens',
      'workflows_definicoes', 'workflows_execucoes', 'notificacoes',
      'user_empresas',
    ]);
    const targetTables = (tables ?? [...ALLOWED_TABLES]).filter((t) => ALLOWED_TABLES.has(t));
    if (targetTables.length === 0) {
      return createErrorResponse('Nenhuma tabela válida para backup', 422, 'VALIDATION_ERROR', undefined, req);
    }

    if (action === 'status') {
      let q = admin
        .from('audit_log')
        .select('created_at, dados_novos')
        .in('acao', [...BACKUP_AUDIT_READ_ACTIONS])
        .order('created_at', { ascending: false })
        .limit(1);
      if (empresaId) q = q.contains('dados_novos', { empresa_id: empresaId });
      const { data: lastRows, error: statusError } = await q;
      if (statusError) return createErrorResponse('Falha ao consultar status do backup', 500, 'AUDIT_ERROR', undefined, req);
      const last = lastRows?.[0] ?? null;
      return new Response(JSON.stringify({ ok: true, last }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'list') {
      let q = admin.from('audit_log').select('id, created_at, dados_novos')
        .in('acao', [...BACKUP_AUDIT_READ_ACTIONS]).order('created_at', { ascending: false }).limit(50);
      if (empresaId) q = q.contains('dados_novos', { empresa_id: empresaId });
      const { data: list, error: listError } = await q;
      if (listError) return createErrorResponse('Falha ao listar backups', 500, 'AUDIT_ERROR', undefined, req);
      return new Response(JSON.stringify({ ok: true, backups: list ?? [] }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // action === 'run' — executa backup escopado por empresa (obrigatório)
    if (!empresaId) {
      return createErrorResponse('empresaId é obrigatório para executar backup', 422, 'VALIDATION_ERROR', undefined, req);
    }

    const startedAtMs = Date.now();
    runContext = { empresaId, startedAtMs };

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupId = `backup-${timestamp}`;

    const parts: BackupPart[] = [];
    const counts: Record<string, number> = {};
    // `inline` devolve os dados no corpo da resposta, entao para ele o snapshot
    // em memoria continua necessario. `storage` (caminho de producao) grava uma
    // parte por tabela e nao acumula nada.
    const inlineData: Record<string, unknown> | null = destino === 'inline' ? {} : null;
    let bytesTotal = 0;
    let concluido = true;
    let proximaTabela: string | null = null;

    for (const table of targetTables) {
      // Etapa 242: teto de bytes por execucao. A tabela que nao coube volta como
      // `proxima_tabela` e a proxima invocacao comeca por ela — mesmo espirito de
      // retomada da etapa 239. Sempre grava ao menos uma tabela.
      if (parts.length > 0 && deveParar(bytesTotal)) {
        concluido = false;
        proximaTabela = table;
        break;
      }
      try {
        // E50-43: pagina por keyset em BACKUP_PAGE_SIZE ate esgotar a
        // tabela, em vez de um unico limit() que fazia tudo acima do cap
        // falhar o backup inteiro silenciosamente.
        const complete = await fetchAllRowsPaginated(table, async (afterId) => {
          let q = admin
            .from(table)
            .select('*', { count: afterId ? undefined : 'exact' })
            // P1: so as 9 tabelas com empresa_id NOT NULL tem o filtro estrito.
            // Nas demais existem linhas globais legitimas (rubricas_folha 16/27,
            // departamentos, feriados, webhooks, times, backup_logs). Filtrar
            // por empresa descartava essas linhas em silencio — e o backup saia
            // "completo" sem elas.
            .or(`empresa_id.eq.${empresaId},empresa_id.is.null`)
            .order('id', { ascending: true })
            .limit(BACKUP_PAGE_SIZE);
          if (afterId) q = q.gt('id', afterId);
          const { data, count, error } = await q;
          return { data, count: afterId ? null : count, error };
        });
        counts[table] = complete.count;
        if (inlineData) inlineData[table] = complete.data;

        // Etapa 242: o SHA-256 sai da string que vai ser gravada, e a tabela
        // deixa de existir na memoria antes da proxima paginacao.
        const { body, part } = await buildPart(empresaId, table, complete.data, `${backupId}/${table}.json`);
        bytesTotal += part.bytes;
        parts.push(part);

        if (destino === 'storage') {
          const { error: upErr } = await admin.storage
            .from('backups')
            .upload(part.file, new Blob([body], { type: 'application/json' }), {
              contentType: 'application/json',
              upsert: false,
            });
          if (upErr && !/already exists/i.test(upErr.message)) {
            await captureException(upErr, { function: 'backup-automatico', empresaId, table });
            await recordRun(admin, {
              empresaId,
              startedAtMs,
              status: 'error',
              tables: targetTables.length,
              createdBy: user.id,
              error: 'STORAGE_ERROR',
            });
            return createErrorResponse('Falha ao gravar backup', 500, 'STORAGE_ERROR', undefined, req);
          }
        }
      } catch (error) {
        if (error instanceof BackupSnapshotError) {
          await captureException(error, {
            function: 'backup-automatico',
            table,
            code: error.code,
          });
          await recordRun(admin, {
            empresaId,
            startedAtMs,
            status: 'error',
            tables: targetTables.length,
            createdBy: user.id,
            error: error.publicMessage,
          });
          return createErrorResponse(error.publicMessage, error.httpStatus, error.code, undefined, req);
        }
        throw error;
      }
    }

    const manifest: BackupManifest = {
      empresa_id: empresaId,
      backup_id: backupId,
      generated_at: new Date().toISOString(),
      generated_by: user.id,
      destino,
      concluido,
      proxima_tabela: proximaTabela,
      tables: parts.map((part) => part.table),
      counts,
      bytes: bytesTotal,
      partes: parts,
    };
    const manifestStr = JSON.stringify(manifest);
    const manifestBytes = new TextEncoder().encode(manifestStr).byteLength;
    // Hash SHA-256 de integridade (nao-repudio + verificacao pos-upload)
    const manifestHash = await sha256Hex(manifestStr);

    const path = `${backupId}/manifest.json`;

    let signedUrl: string | null = null;
    let integrityVerified = false;
    if (destino === 'storage') {
      const { error: upErr } = await admin.storage
        .from('backups')
        .upload(path, new Blob([manifestStr], { type: 'application/json' }), {
          contentType: 'application/json',
          upsert: false,
        });
      if (upErr && !/already exists/i.test(upErr.message)) {
        await captureException(upErr, { function: 'backup-automatico', empresaId });
        await recordRun(admin, {
          empresaId,
          startedAtMs,
          status: 'error',
          tables: targetTables.length,
          createdBy: user.id,
          error: 'STORAGE_ERROR',
        });
        return createErrorResponse('Falha ao gravar backup', 500, 'STORAGE_ERROR', undefined, req);
      }

      // Etapa 242: a conferencia baixa so o manifest (pequeno) — o SHA-256 de
      // cada parte ja saiu da string gravada, sem re-download do backup inteiro.
      try {
        const { data: dl, error: dlErr } = await admin.storage.from('backups').download(path);
        if (dlErr || !dl) throw dlErr ?? new Error('download vazio');
        const dlBuf = new Uint8Array(await dl.arrayBuffer());
        const verifyBuf = await crypto.subtle.digest('SHA-256', dlBuf);
        const verifyHash = Array.from(new Uint8Array(verifyBuf))
          .map((b) => b.toString(16).padStart(2, '0')).join('');
        integrityVerified = verifyHash === manifestHash;
        if (!integrityVerified) {
          await captureException(new Error('Backup integrity mismatch'), { path, expected: manifestHash, got: verifyHash });
          await recordRun(admin, {
            empresaId,
            startedAtMs,
            status: 'error',
            tables: targetTables.length,
            createdBy: user.id,
            error: 'INTEGRITY_ERROR',
          });
          return createErrorResponse('Falha de integridade no backup', 500, 'INTEGRITY_ERROR', undefined, req);
        }
      } catch (verifyErr) {
        await captureException(verifyErr, { function: 'backup-automatico:verify', path });
        await recordRun(admin, {
          empresaId,
          startedAtMs,
          status: 'error',
          tables: targetTables.length,
          createdBy: user.id,
          error: 'INTEGRITY_ERROR',
        });
        return createErrorResponse('Falha ao verificar integridade do backup', 500, 'INTEGRITY_ERROR', undefined, req);
      }

      const { data: signed } = await admin.storage
        .from('backups')
        .createSignedUrl(path, 60 * 60 * 24); // 24h TTL
      signedUrl = signed?.signedUrl ?? null;
    }

    // 7) Audit log com hash de integridade
    const { error: auditErr } = await admin.from('audit_log').insert({
      tabela: 'backups',
      registro_id: empresaId,
      user_id: user.id,
      acao: 'BACKUP_CREATED',
      dados_novos: {
        evento: 'BACKUP_RUN',
        empresa_id: empresaId, path, counts, tables: manifest.tables, destino,
        sha256: manifestHash, bytes: manifestBytes, bytes_backup: bytesTotal,
        partes: parts.length, concluido, proxima_tabela: proximaTabela,
        integrity_verified: integrityVerified,
      },
    });
    if (auditErr) throw auditErr;

    await recordRun(admin, {
      empresaId,
      startedAtMs,
      status: 'success',
      records: Object.values(counts).reduce((total, value) => total + Number(value ?? 0), 0),
      tables: targetTables.length,
      createdBy: user.id,
      metadata: {
        path: destino === 'storage' ? path : null,
        destino,
        sha256: manifestHash,
        bytes: bytesTotal,
        partes: parts.length,
        concluido,
        proxima_tabela: proximaTabela,
        integrity_verified: integrityVerified,
      },
    });

    return new Response(JSON.stringify({
      ok: true,
      empresa_id: empresaId,
      counts,
      path: destino === 'storage' ? path : null,
      signed_url: signedUrl,
      sha256: manifestHash,
      bytes: manifestBytes,
      bytes_backup: bytesTotal,
      partes: parts.length,
      concluido,
      proxima_tabela: proximaTabela,
      integrity_verified: integrityVerified,
      inline: inlineData ?? undefined,
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Cache-Control': 'no-store', 'Content-Type': 'application/json' },
    });
  } catch (err) {
    await captureException(err, { function: 'backup-automatico' });
    if (runContext) {
      const failureAdmin = createClient(SUPABASE_URL, SERVICE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      }) as unknown as AdminClient;
      await recordRun(failureAdmin, {
        empresaId: runContext.empresaId,
        startedAtMs: runContext.startedAtMs,
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
      });
    }
    return createErrorResponse('Erro interno no backup', 500, 'INTERNAL_SERVER_ERROR', undefined, req);
  }
});
