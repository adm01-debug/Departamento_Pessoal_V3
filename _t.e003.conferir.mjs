import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const d = JSON.parse(readFileSync(process.argv[2], 'utf8'));
for (const c of d.contas) {
  const r = await admin.from('user_roles').select('role').eq('user_id', c.uid);
  const e = await admin.from('user_empresas').select('empresa_id').eq('user_id', c.uid);
  console.log(c.email, 'roles', JSON.stringify(r.data), 'empresas', JSON.stringify(e.data));
}
