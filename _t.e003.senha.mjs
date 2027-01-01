import { createClient } from '@supabase/supabase-js';
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const d = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const pwd = randomBytes(18).toString('base64url') + 'Aa1!';
for (const c of d.contas) {
  const r = await admin.auth.admin.updateUserById(c.uid, { password: pwd });
  console.log(c.email, r.error?.message || 'senha definida');
}
d.pwd = pwd;
writeFileSync(process.argv[2], JSON.stringify(d));
