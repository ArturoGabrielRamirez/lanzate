import { createClient } from '@supabase/supabase-js';
import { chromium } from 'playwright';

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000';
const AUTH_FILE = 'scripts/screenshots/.auth/user.json';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

// Cliente anon normal: canjea el OTP igual que lo haría un browser real,
// sin pasar por ningún flujo PKCE.
const supabaseAnon = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

async function main() {
  const email = process.env.PLAYWRIGHT_TEST_EMAIL!;

  console.log('1/6 generando magic link...');
  const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
    type: 'magiclink',
    email,
  });
  if (linkError || !linkData.properties?.hashed_token) {
    throw new Error(`No se pudo generar el magic link: ${linkError?.message}`);
  }

  console.log('2/6 canjeando OTP...');
  const { data: otpData, error: otpError } = await supabaseAnon.auth.verifyOtp({
    type: 'magiclink',
    token_hash: linkData.properties.hashed_token,
  });
  if (otpError || !otpData.session) {
    throw new Error(`No se pudo canjear el OTP: ${otpError?.message}`);
  }

  console.log('3/6 lanzando chromium...');
  const browser = await chromium.launch({
    channel: 'chrome',
    timeout: 30000, // feedback rápido en vez de esperar los 180s default
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const context = await browser.newContext({ baseURL: BASE_URL });

  console.log('4/6 llamando a /api/test-only/set-session...');
  // context.request comparte cookie jar con el browser context: cualquier
  // Set-Cookie de esta respuesta queda disponible para page.goto() después.
  const response = await context.request.post('/api/test-only/set-session', {
    data: {
      access_token: otpData.session.access_token,
      refresh_token: otpData.session.refresh_token,
    },
    // Generoso a propósito: es la primera vez que se pide esta ruta en el
    // dev server, y Turbopack la compila recién al primer request (puede
    // tardar bastante en frío, como ya vimos con /[locale]).
    timeout: 60000,
  });
  if (!response.ok()) {
    throw new Error(`set-session falló: ${response.status()} ${await response.text()}`);
  }
  console.log('5/6 set-session OK, verificando /dashboard...');

  // Verificación: si la sesión no quedó autenticada, el proxy redirige a /login.
  // (sin waitForLoadState('networkidle'): con polling/websockets de fondo esa
  // espera puede no resolver nunca; goto() ya sigue el redirect server-side)
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/es/dashboard`, { waitUntil: 'domcontentloaded' });
  if (page.url().includes('/login')) {
    throw new Error('La sesión no quedó autenticada (terminó en /login)');
  }

  console.log('6/6 guardando storageState...');
  await context.storageState({ path: AUTH_FILE });
  await browser.close();
  console.log(`Sesión guardada en ${AUTH_FILE}`);
}

main();
