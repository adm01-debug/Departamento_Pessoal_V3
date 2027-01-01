import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const d = JSON.parse(readFileSync(process.argv[2], 'utf8'));
for (const c of d.contas) {
  const r = await admin.from('user_empresas').insert({ user_id: c.uid, empresa_id: d.empresa, is_default: true });
  console.log(c.email, c.papel, 'empresa:', r.error?.message || 'ok');
}
