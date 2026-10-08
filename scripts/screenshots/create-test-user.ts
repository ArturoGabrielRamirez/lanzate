import { createClient } from '@supabase/supabase-js';

import { createUserService } from '@/features/auth/services';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

async function main() {
  const email = process.env.PLAYWRIGHT_TEST_EMAIL!;

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    email_confirm: true, // evita el mail de confirmación
  });
  if (error) throw error;

  const dbUser = await createUserService({
    email,
    supabaseId: data.user.id,
  });

  console.log(`Usuario de test creado: supabaseId=${data.user.id} userId=${dbUser.id} username=${dbUser.username}`);
}

main();
