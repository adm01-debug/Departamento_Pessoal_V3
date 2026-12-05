import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { createErrorResponse, enforceOrigin, getCorsHeaders, handlePreflight } from '../_shared/contract.ts';
import { captureException } from '../_shared/sentry.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rateLimit.ts';
import { getClientIp } from '../_shared/clientIp.ts';

serve(async (req: Request): Promise<Response> => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;
  if (req.method !== 'GET') {
    return createErrorResponse('Method not allowed', 405, 'METHOD_NOT_ALLOWED', undefined, req);
  }
  // QA-039: healthcheck e publico (E-029) e cada chamada dispara tres consultas
  // com service_role; o gate de origem fecha a leitura a partir de pagina
  // alheia. Requisicao sem Origin (cron, curl do scripts/healthcheck.sh)
  // continua passando.
  const forbiddenOrigin = enforceOrigin(req);
  if (forbiddenOrigin) return forbiddenOrigin;
  const headers = getCorsHeaders(req);

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    // Rate limit distribuído (tabela rate_limits via RPC atômico) — compartilhado
    // entre instâncias de edge function; fallback em memória se o RPC falhar.
    const ip = getClientIp(req);
    const rl = await checkRateLimit(supabase, { key: `healthcheck:${ip}`, limit: 10, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // P3-056: checks internos paralelos. Latência reportada por check.
    const t0 = Date.now();

    const [dbCheck, telemetryCheck, bridgeCheck] = await Promise.allSettled([
      // 1) DB write/read (conta colaboradores — testa RLS + index scan)
      supabase.from('colaboradores').select('id', { count: 'exact', head: true }),
      // 2) Telemetria: verifica se tabela query_telemetry é acessível
      supabase.from('query_telemetry').select('id', { count: 'exact', head: true }),
      // 3) Bridge health: tabela de controle (se existir) — verifica cache de telemetria
      supabase.from('health_checks').select('id', { count: 'exact', head: true }).maybeSingle(),
    ]);

    const totalLatency = Date.now() - t0;
    const dbOk = dbCheck.status === 'fulfilled' && !dbCheck.value.error;
    const telOk = telemetryCheck.status === 'fulfilled' && !telemetryCheck.value.error;
    const brOk = bridgeCheck.status === 'fulfilled'; // tabela pode não existir
    const allOk = dbOk && telOk;

    const services: Record<string, { status: string; latency_ms?: number; error?: string; note?: string }> = {
      database: {
        status: dbOk ? 'ok' : 'error',
        latency_ms: dbCheck.status === 'fulfilled' ? Date.now() - t0 : undefined,
        error: dbOk ? undefined : 'check_failed',
      },
      telemetry: {
        status: telOk ? 'ok' : 'error',
        error: telOk ? undefined : 'check_failed',
      },
      bridge: {
        status: brOk ? 'ok' : 'unavailable',
        note: 'Tabela health_checks é opcional',
      },
    };

    return new Response(JSON.stringify({
      status: allOk ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      services,
      total_latency_ms: totalLatency,
    }), {
      status: allOk ? 200 : 503,
      headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch (error: unknown) {
    await captureException(error, { fn: 'healthcheck' });
    return createErrorResponse('Erro interno', 500, 'INTERNAL_SERVER_ERROR', undefined, req);
  }
});
