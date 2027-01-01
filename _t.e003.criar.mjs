import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';
const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ts = process.argv[2];
const pwd = randomBytes(18).toString('base64url') + 'Aa1!';
const contas = [
  { email: `rh.e003.${ts}@prova.local`, papel: 'rh' },
  { email: `gestor.e003.${ts}@prova.local`, papel: 'gestor' },
];
for (const c of contas) {
  const { data, error } = await admin.auth.admin.createUser({ email: c.email, password: pwd, email_confirm: true });
  if (error) { console.log('ERRO', c.email, error.message); continue; }
  c.uid = data.user.id;
  const r1 = await admin.from('user_roles').insert({ user_id: c.uid, role: c.papel });
  const r2 = await admin.from('user_empresas').insert({ user_id: c.uid, empresa_id: '66104399', is_default: true });
  console.log(c.email, c.uid.slice(0,8), c.papel, 'role:', r1.error?.message || 'ok', 'empresa:', r2.error?.message || 'ok');
}
const fs = await import('node:fs');
fs.writeFileSync(process.argv[3], JSON.stringify({ ts, pwd, contas: contas.map(c=>({email:c.email,papel:c.papel,uid:c.uid})) }));
