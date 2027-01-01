import { createClient } from '@supabase/supabase-js';
const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const r = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
console.log('users', r.data.users.length, r.error?.message || '');
for (const u of r.data.users) {
  if (u.email?.includes('prova.local') || u.email?.includes('promobrindes')) console.log(u.email, u.id.slice(0,8), u.email_confirmed_at ? 'confirmado' : 'nao');
}
