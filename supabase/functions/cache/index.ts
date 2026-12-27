import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { requireRh, type AdminClient } from '../_shared/authz.ts';
import { corsHeaders, createErrorResponse, createValidationErrorResponse, parseJsonBody } from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';

// Onda 23: cache tenant-isolado. O Map em memória é PER-INSTANCE e SEM
// segmentação — sem isolamento por usuário/empresa, um consumidor podia
// ler/poluir cache de outro. Aqui aplicamos:
//  - JWT obrigatória
//  - Namespacing forçado por user_id (+ empresa_id quando aplicável)
//  - Whitelist rígida de tabelas para query_cached
//  - empresa_id obrigatório e escopado em query_cached
//  - TTL clamp [5s, 15min] e limite de payload

const BodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('get'), key: z.string().min(1).max(256) }),
  z.object({
    action: z.literal('set'),
    key: z.string().min(1).max(256),
    ttlSeconds: z.number().int().min(5).max(900).optional(),
    value: z.any(),
  }),
  z.object({ action: z.literal('invalidate'), key: z.string().min(1).max(256) }),
  z.object({
    action: z.literal('query_cached'),
    table: z.string().min(1).max(64),
    empresaId: z.string().uuid(),
    ttlSeconds: z.number().int().min(5).max(900).optional(),
    query: z.object({
      select: z.string().max(256).optional(),
      limit: z.number().int().min(1).max(1000).optional(),
      orderBy: z.string().max(64).optional(),
      ascending: z.boolean().optional(),
    }).optional(),
  }),
  z.object({ action: z.literal('stats') }),
  // P4-067: invalidar cache de bridge por tabela
  z.object({ action: z.literal('invalidate_table'), table: z.string().min(1).max(64) }),
]);

// Colunas que cada consulta pode pedir. Só nome de coluna da própria tabela: tabela
// ligada, documento, conta e salário não entram. Todas têm empresa_id.
const COLUNAS: Record<string, readonly string[]> = {
  colaboradores: [
    'id', 'empresa_id', 'nome_completo', 'nome_social', 'matricula', 'status', 'cargo', 'cargo_id',
    'departamento', 'data_admissao', 'data_desligamento', 'supervisor_id', 'time_id', 'unidade', 'updated_at',
  ],
  departamentos: ['id', 'empresa_id', 'nome', 'ativo', 'departamento_pai_id', 'responsavel_id', 'gestor_id', 'updated_at'],
  cargos: ['id', 'empresa_id', 'nome', 'departamento_id', 'cbo', 'nivel_hierarquico', 'ativo', 'updated_at'],
  folhas_pagamento: [
    'id', 'empresa_id', 'competencia', 'tipo', 'status', 'data_calculo', 'data_fechamento', 'data_pagamento',
    'total_colaboradores', 'updated_at',
  ],
  ferias: ['id', 'empresa_id', 'colaborador_id', 'data_inicio', 'data_fim', 'dias_gozo', 'dias_abono', 'status', 'updated_at'],
  afastamentos: ['id', 'empresa_id', 'colaborador_id', 'tipo', 'data_inicio', 'data_fim_prevista', 'data_fim_real', 'status', 'updated_at'],
  beneficios: ['id', 'empresa_id', 'nome', 'tipo', 'categoria', 'ativo', 'status', 'data_inicio', 'data_fim', 'updated_at'],
  rubricas_folha: ['id', 'empresa_id', 'codigo', 'descricao', 'tipo', 'natureza_rubrica', 'ativo', 'updated_at'],
  feriados: ['id', 'empresa_id', 'data', 'descricao', 'tipo', 'uf', 'cidade'],
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

const MAX_ENTRIES = 5000;
const MAX_VALUE_BYTES = 256 * 1024; // 256KB por entrada

interface CacheEntry { data: unknown; expiresAt: number; bytes: number }
const cacheStore = new Map<string, CacheEntry>();
let totalBytes = 0;

function evictExpired() {
  const now = Date.now();
  for (const [k, v] of cacheStore.entries()) {
    if (v.expiresAt <= now) {
      totalBytes -= v.bytes;
      cacheStore.delete(k);
    }
  }
}

function evictLRUIfNeeded() {
  while (cacheStore.size >= MAX_ENTRIES) {
    const oldest = cacheStore.keys().next().value; // Map mantém ordem de inserção
    if (!oldest) break;
    const e = cacheStore.get(oldest);
    if (e) totalBytes -= e.bytes;
    cacheStore.delete(oldest);
  }
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    const authHeader = req.headers.get('Authorization') ?? '';
    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!jwt) return createErrorResponse('Não autenticado', 401, 'UNAUTHORIZED');

    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED');
    }
    const userId = userData.user.id;

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(admin, { key: `cache:${userId}`, limit: 60, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    const parsed = BodySchema.safeParse(_pb ?? {});
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const body = parsed.data;

    evictExpired();

    // Namespacing forçado — impossível ler cache de outro usuário
    const ns = (k: string, extra = '') => `u:${userId}:${extra}${k}`;

    switch (body.action) {
      case 'get': {
        const entry = cacheStore.get(ns(body.key));
        if (entry && entry.expiresAt > Date.now()) {
          return json({ success: true, hit: true, data: entry.data });
        }
        return json({ success: true, hit: false, data: null });
      }

      case 'set': {
        const serialized = JSON.stringify(body.value ?? null);
        if (serialized.length > MAX_VALUE_BYTES) {
          return createErrorResponse('Payload excede 256KB', 413, 'PAYLOAD_TOO_LARGE');
        }
        const ttl = (body.ttlSeconds ?? 300) * 1000;
        const key = ns(body.key);
        const prev = cacheStore.get(key);
        if (prev) totalBytes -= prev.bytes;
        evictLRUIfNeeded();
        cacheStore.set(key, {
          data: body.value ?? null,
          expiresAt: Date.now() + ttl,
          bytes: serialized.length,
        });
        totalBytes += serialized.length;
        return json({ success: true, key: body.key, expiresIn: ttl / 1000 });
      }

      case 'invalidate': {
        const key = ns(body.key);
        const prev = cacheStore.get(key);
        if (prev) totalBytes -= prev.bytes;
        const existed = cacheStore.delete(key);
        return json({ success: true, existed });
      }

      case 'query_cached': {
        const permitidas = Object.hasOwn(COLUNAS, body.table) ? COLUNAS[body.table] : null;
        if (!permitidas) {
          return createErrorResponse('Tabela não permitida em cache', 403, 'FORBIDDEN_TABLE');
        }
        // Somente RH/admin da empresa.
        const authz = await requireRh(admin as unknown as AdminClient, userId, body.empresaId, req);
        if (authz.denied) return authz.denied;

        const pedidas = (body.query?.select ?? '*').trim() === '*'
          ? permitidas
          : body.query!.select!.split(',').map((coluna) => coluna.trim());
        const ordem = body.query?.orderBy;
        const fora = [...pedidas, ...(ordem ? [ordem] : [])].filter((coluna) => !permitidas.includes(coluna));
        if (fora.length > 0) {
          return createErrorResponse('Coluna não permitida em cache', 422, 'FORBIDDEN_COLUMN');
        }

        const cacheKey = ns(
          `t:${body.table}:${body.empresaId}:${JSON.stringify(body.query ?? {})}`,
          'q:',
        );
        const entry = cacheStore.get(cacheKey);
        if (entry && entry.expiresAt > Date.now()) {
          return json({ success: true, hit: true, data: entry.data, source: 'cache' });
        }

        let q = admin.from(body.table).select(pedidas.join(',')).eq('empresa_id', body.empresaId);
        q = q.limit(body.query?.limit ?? 100);
        if (ordem) q = q.order(ordem, { ascending: body.query?.ascending ?? true });

        const { data, error } = await q;
        if (error) {
          console.warn('query_cached erro:', error.message);
          return createErrorResponse('Falha ao consultar', 500, 'QUERY_ERROR');
        }

        const serialized = JSON.stringify(data ?? []);
        if (serialized.length <= MAX_VALUE_BYTES) {
          evictLRUIfNeeded();
          cacheStore.set(cacheKey, {
            data,
            expiresAt: Date.now() + (body.ttlSeconds ?? 60) * 1000,
            bytes: serialized.length,
          });
          totalBytes += serialized.length;
        }
        return json({ success: true, hit: false, data, source: 'database' });
      }

      // P4-067: invalidar todas as entradas de cache relacionadas a uma tabela do bridge
      case 'invalidate_table': {
        let removed = 0;
        const prefix = `bridge:${body.table}`;
        for (const key of cacheStore.keys()) {
          if (key.startsWith(prefix)) {
            const e = cacheStore.get(key);
            if (e) totalBytes -= e.bytes;
            cacheStore.delete(key);
            removed++;
          }
        }
        return json({ success: true, table: body.table, removed });
      }

      case 'stats': {
        return json({
          success: true,
          stats: {
            entries: cacheStore.size,
            approx_bytes: totalBytes,
            timestamp: new Date().toISOString(),
          },
        });
      }
    }
  } catch (err) {
    await captureException(err, { function: 'cache' });
    return createErrorResponse('Erro interno', 500, 'INTERNAL_SERVER_ERROR');
  }
}

if (import.meta.main) serve(handler);

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
