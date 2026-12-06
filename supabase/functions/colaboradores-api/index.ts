// Edge `colaboradores-api` (RB-006): leitura assinada de colaboradores,
// departamentos e cargos do DP V3 pelos outros sistemas (contrato em logica.ts).
// Deploy com verify_jwt = false (a autenticação é a assinatura HMAC; ver config.toml).
// Segredo: DP_COLABORADORES_API_SECRETS (um por sistema consumidor, separados por vírgula).
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { lerSegredos } from '../_shared/promo-tarefas/assinatura.ts';
import { criarHandler } from './logica.ts';

const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(
  criarHandler({
    segredos: lerSegredos(Deno.env.get('DP_COLABORADORES_API_SECRETS')),
    cliente: supabase,
  }),
);
