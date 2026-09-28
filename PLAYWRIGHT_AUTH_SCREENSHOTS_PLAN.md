# Plan: Screenshots automatizados de todas las páginas con Playwright (auth incluida)

Objetivo: recorrer todas las rutas de la app (públicas y protegidas) y sacar un screenshot de cada una, sin depender de la pantalla real de OAuth de Google.

## 1. Contexto del auth actual (relevante para el plan)

- **Supabase Auth** vía `@supabase/ssr`, sesión guardada en **cookies** (no localStorage).
- [`lib/supabase/proxy.ts`](lib/supabase/proxy.ts) → `updateSession()`, invocado desde el `proxy.ts` raíz (en Next 16 el antiguo `middleware.ts` se llama `proxy.ts`). Refresca el JWT en cada request.
- [`lib/supabase/server.ts`](lib/supabase/server.ts) → cliente Supabase para Server Components / Server Actions.
- [`lib/supabase/admin.ts`](lib/supabase/admin.ts) → cliente con `service_role` key, bypassa RLS. Ya existe en el proyecto, solo server-side.
- [`features/auth/constants/routes.ts`](features/auth/constants/routes.ts):
  - `PROTECTED_ROUTES`: `/dashboard`, `/profile`
  - `AUTH_ROUTES`: `/login`, `/signup` (si ya estás logueado, te redirige afuera)
  - `PUBLIC_ROUTES`: `/`, `/about`, `/help`, `/terms-and-conditions`, `/privacy-policy`, `/cookies`, `/reset-password`
- Rutas con locale prefix (`next-intl`, [`i18n/routing.ts`](i18n/routing.ts)): locales `es` (default) y `en`.
- Login con email/password: [`features/auth/components/LoginForm.tsx`](features/auth/components/LoginForm.tsx) — campos `email` / `password`, redirige a `/dashboard`.
- Login con Google: [`features/auth/actions/handle-google-login.action.ts`](features/auth/actions/handle-google-login.action.ts) → `supabase.auth.signInWithOAuth()` → redirige a Google → Google redirige a [`app/auth/callback/route.ts`](app/auth/callback/route.ts), que hace `exchangeCodeForSession(code)` (flujo **PKCE**).
- `playwright` (librería core, v1.58) ya está en `devDependencies` (usado por `@vitest/browser-playwright`). **No** está `@playwright/test`, pero no hace falta instalarlo para este script.

### Por qué NO se automatiza el login real de Google

- Google bloquea navegadores automatizados (mensajes tipo "This browser or app may not be secure", captchas, 2FA sorpresa).
- Va contra los Términos de Servicio de Google automatizar su pantalla de consentimiento.
- El callback usa **PKCE** (`exchangeCodeForSession`) — el `code` solo es válido si viene de un intercambio real iniciado por el mismo browser/verifier, no se puede fabricar a mano.

### Bypass elegido: magic link admin + ruta de bypass dev-only

La primera idea (navegar el link de `generateLink()` y dejar que `/auth/callback` haga `exchangeCodeForSession`) **no es confiable**: ese callback usa PKCE, que requiere un `code_verifier` guardado por quien *inició* el flujo desde un browser real — el Admin API nunca inicia ese flujo, así que no hay garantía de que el link redirija con `?code=` en vez de tokens en el fragmento de la URL (`#access_token=...`), que el callback no sabe leer.

En su lugar:
1. `supabaseAdmin.auth.admin.generateLink({ type: 'magiclink' })` genera el link, pero en vez de navegarlo se usa su `hashed_token` para canjearlo directamente por una sesión con `supabase.auth.verifyOtp()` — server-to-server, sin browser de por medio.
2. Esa sesión (`access_token` + `refresh_token`) se manda a una rutita de bypass agregada a la app, `app/api/test-only/set-session/route.ts`, que llama a `supabase.auth.setSession()` usando el **mismo** `createClient()` de [`lib/supabase/server.ts`](lib/supabase/server.ts) que ya usa el resto de la app.

Como esa ruta usa el cliente real del proyecto, las cookies quedan con el formato exacto que `@supabase/ssr` espera — sin depender de conocer (o mantener actualizado) su formato interno, que no es público ni estable entre versiones. Cero interacción con la UI de Google, funciona igual en CI, y para Supabase la sesión resultante es indistinguible de un login real (no importa qué proveedor usa el usuario en producción).

## 2. Estructura de archivos a crear

```
scripts/screenshots/
├── create-test-user.ts     # una sola vez: crea el usuario de test confirmado
├── auth-setup.ts           # genera .auth/user.json (sesión autenticada)
├── create-test-store.ts    # una sola vez: siembra la tienda de test (después de create-test-user)
├── routes.ts               # lista de rutas públicas y protegidas
├── capture.ts              # recorre rutas y saca screenshots
├── .auth/                  # storageState generado (gitignored)
└── output/                 # screenshots generados (gitignored)

app/api/test-only/set-session/
└── route.ts                # bypass dev-only usado por auth-setup.ts (nuevo archivo de la app)
```

Agregar a `.gitignore`:

```
scripts/screenshots/.auth/
scripts/screenshots/output/
```

## 3. Variables de entorno

```env
# .env.local
SUPABASE_SERVICE_ROLE_KEY=eyJ...        # Dashboard > Settings > API > service_role
PLAYWRIGHT_BASE_URL=http://localhost:3000
PLAYWRIGHT_TEST_EMAIL=test-e2e@tudominio.com
PLAYWRIGHT_TEST_STORE_SUBDOMAIN=mi-tienda-demo   # opcional, mismo default que routes.ts y create-test-store.ts
```

`SUPABASE_SERVICE_ROLE_KEY` nunca se commitea ni se expone al cliente — solo se usa en estos scripts server-side, igual que en `lib/supabase/admin.ts`. `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` no son nuevos: ya tienen que estar en `.env.local` para que `bun dev` funcione, y `auth-setup.ts` los reusa.

## 4. Paso 1 — Crear el usuario de test (una sola vez)

`scripts/screenshots/create-test-user.ts`:

Crea el usuario en Supabase Auth **y** su fila en la tabla `User` de Prisma en el mismo paso, reutilizando [`createUserService`](features/auth/services/create-user.service.ts) (la misma función que usa `/auth/callback` en un login real) — necesario porque el bypass de la sección 5 no pasa por ese callback.

```ts
// scripts/screenshots/create-test-user.ts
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
```

Ejecutar una sola vez:

```bash
bun run scripts/screenshots/create-test-user.ts
```

> Es idempotente a medias: si corre dos veces, `admin.createUser` va a fallar porque el email ya existe en Supabase Auth — si eso pasa, el usuario y su fila en Prisma ya están creados, no hace falta re-ejecutar este paso.

## 5. Paso 2 — Generar la sesión sin tocar Google

### 5.1 Ruta de bypass dev-only (`app/api/test-only/set-session/route.ts`)

Reutiliza el `createClient()` real de [`lib/supabase/server.ts`](lib/supabase/server.ts), así las cookies que escribe son exactamente las que el resto de la app espera. Bloqueada fuera de `bun dev`:

```ts
// app/api/test-only/set-session/route.ts
import { NextResponse } from 'next/server';

import { createClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  // Vercel construye los previews con NODE_ENV=production igual que prod,
  // así que este chequeo alcanza para bloquear la ruta en cualquier deploy
  // y dejarla activa solo en local (`bun dev` / `next dev`).
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not available in production' }, { status: 403 });
  }

  const { access_token, refresh_token } = await request.json();

  if (!access_token || !refresh_token) {
    return NextResponse.json({ error: 'Missing tokens' }, { status: 400 });
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.setSession({ access_token, refresh_token });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
```

> No necesita estar en la allowlist de redirect URLs de Supabase — no es parte de ningún flujo de OAuth, es un endpoint interno que solo corre en local.

### 5.2 `auth-setup.ts`

```ts
// scripts/screenshots/auth-setup.ts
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

  const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
    type: 'magiclink',
    email,
  });
  if (linkError || !linkData.properties?.hashed_token) {
    throw new Error(`No se pudo generar el magic link: ${linkError?.message}`);
  }

  const { data: otpData, error: otpError } = await supabaseAnon.auth.verifyOtp({
    type: 'magiclink',
    token_hash: linkData.properties.hashed_token,
  });
  if (otpError || !otpData.session) {
    throw new Error(`No se pudo canjear el OTP: ${otpError?.message}`);
  }

  const browser = await chromium.launch();
  const context = await browser.newContext({ baseURL: BASE_URL });

  // context.request comparte cookie jar con el browser context: cualquier
  // Set-Cookie de esta respuesta queda disponible para page.goto() después.
  const response = await context.request.post('/api/test-only/set-session', {
    data: {
      access_token: otpData.session.access_token,
      refresh_token: otpData.session.refresh_token,
    },
  });
  if (!response.ok()) {
    throw new Error(`set-session falló: ${response.status()} ${await response.text()}`);
  }

  // Verificación: si la sesión no quedó autenticada, el proxy redirige a /login.
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/es/dashboard`);
  await page.waitForLoadState('networkidle');
  if (page.url().includes('/login')) {
    throw new Error('La sesión no quedó autenticada (terminó en /login)');
  }

  await context.storageState({ path: AUTH_FILE });
  await browser.close();
  console.log(`Sesión guardada en ${AUTH_FILE}`);
}

main();
```

Como este flujo evita `/auth/callback` a propósito (nunca pasa por `exchangeCodeForSession`), la fila `User` de Prisma **no** se crea acá — por eso el paso 1 (`create-test-user.ts`) ya la crea explícitamente por adelantado. Al llegar a este paso, el `User` ya existe.

## 6. Paso 3 — Sembrar la tienda de test (`create-test-store.ts`)

Se hace con **Prisma directo**, no con `createStoreService`, a propósito: ese servicio ([`features/stores/services/create-store.service.ts`](features/stores/services/create-store.service.ts)) valida límites de plan según la suscripción real del usuario (`getUserSubscriptionData` / `hasReachedStoreLimit`) y pide todos los campos del wizard multi-step de branch — lógica de negocio pensada para el flujo real de un usuario, no para un fixture de test. Para sembrar datos, igual que `create-test-user.ts` bypassea el signup normal con el admin API de Supabase, acá se bypassea el wizard y se insertan las filas mínimas necesarias para que las páginas rendericen sin 404: la `Store` y su `Branch` principal (`isMain: true`), que es lo único que `createStoreService` garantiza siempre.

```ts
// scripts/screenshots/create-test-store.ts
import { prisma } from '@/lib/prisma';

const SUBDOMAIN = process.env.PLAYWRIGHT_TEST_STORE_SUBDOMAIN ?? 'mi-tienda-demo';

async function main() {
  const user = await prisma.user.findUniqueOrThrow({
    where: { email: process.env.PLAYWRIGHT_TEST_EMAIL! },
  });

  const store = await prisma.store.upsert({
    where: { subdomain: SUBDOMAIN },
    update: { ownerId: user.id },
    create: {
      name: 'Tienda Demo Playwright',
      description: 'Tienda de test para screenshots automatizados',
      subdomain: SUBDOMAIN,
      ownerId: user.id,
      isEnabled: true,
      storefrontEnabled: true,
    },
  });

  const existingMainBranch = await prisma.branch.findFirst({
    where: { storeId: store.id, isMain: true },
  });

  if (!existingMainBranch) {
    await prisma.branch.create({
      data: {
        storeId: store.id,
        name: store.name,
        isMain: true,
        supportsDelivery: true,
        supportsPickup: true,
      },
    });
  }

  console.log(`Tienda de test lista: /${SUBDOMAIN} (storeId=${store.id})`);
}

main().finally(() => prisma.$disconnect());
```

Ejecutar una sola vez, **después** de `create-test-user.ts` (no depende de `auth-setup.ts`, solo del `User` de Prisma):

```bash
bun run scripts/screenshots/create-test-store.ts
```

`upsert` por `subdomain` (que es `@unique` en el schema) lo hace idempotente — correrlo de nuevo no duplica la tienda, solo la reafirma como propiedad del test user.

> Esto deja la tienda vacía (sin productos ni pedidos) — alcanza para que `/stores/{subdomain}/*` y `/s/{subdomain}/*` carguen y muestren sus estados vacíos, que también son válidos para revisar en el screenshot. Si más adelante querés capturas con datos reales (un producto, una orden), es un paso opcional aparte — no hace falta para que el plan funcione.

## 7. Paso 4 — Lista de rutas (`routes.ts`)

La lista original (4 rutas) era solo ilustrativa. Escaneando `app/[locale]/**/page.tsx` esta es la lista real y completa, separada en 4 categorías:

```ts
export const LOCALES = ['es', 'en'];

// Debe coincidir con el subdominio sembrado por create-test-store.ts (paso 3).
export const TEST_STORE_SUBDOMAIN = 'mi-tienda-demo';

// ── Públicas: sin sesión ────────────────────────────────────────────────
export const PUBLIC_ROUTES = [
  '/',
  '/about',
  '/cookies',
  '/deletion-status',
  '/login',
  '/privacy-policy',
  '/reset-password',
  '/reset-password/confirmation',
  '/reset-password/update',
  '/signup',
  '/signup/confirmation',
  '/terms-and-conditions',
  '/auth/email-confirmed',
];

// ── Storefront público de una tienda: también sin sesión de admin ──────
export const STOREFRONT_ROUTES = [
  `/s/${TEST_STORE_SUBDOMAIN}`,
  `/s/${TEST_STORE_SUBDOMAIN}/products`,
  `/s/${TEST_STORE_SUBDOMAIN}/checkout`,
  `/s/${TEST_STORE_SUBDOMAIN}/my-orders`,
];

// ── Protegidas: requieren el storageState autenticado ───────────────────
export const PROTECTED_ROUTES = [
  '/dashboard',
  '/new-sale',
  '/reply',
  '/legal',
  '/profile',
  '/profile/account',
  '/profile/billing',
  '/profile/billing/my-plan',
  '/profile/danger',
  '/profile/docs',
  '/profile/email',
  '/profile/my-orders',
  '/profile/my-orders/claim',
  '/profile/password',
  '/profile/settings',
  '/profile/settings/notifications',
  '/profile/support',
  '/stores',
  `/stores/${TEST_STORE_SUBDOMAIN}`,
  `/stores/${TEST_STORE_SUBDOMAIN}/analytics`,
  `/stores/${TEST_STORE_SUBDOMAIN}/docs`,
  `/stores/${TEST_STORE_SUBDOMAIN}/history`,
  `/stores/${TEST_STORE_SUBDOMAIN}/operations`,
  `/stores/${TEST_STORE_SUBDOMAIN}/operations/branches`,
  `/stores/${TEST_STORE_SUBDOMAIN}/operations/employees`,
  `/stores/${TEST_STORE_SUBDOMAIN}/operations/purchase-orders`,
  `/stores/${TEST_STORE_SUBDOMAIN}/operations/suppliers`,
  `/stores/${TEST_STORE_SUBDOMAIN}/orders`,
  `/stores/${TEST_STORE_SUBDOMAIN}/products`,
  `/stores/${TEST_STORE_SUBDOMAIN}/products/categories`,
  `/stores/${TEST_STORE_SUBDOMAIN}/products/expiry`,
  `/stores/${TEST_STORE_SUBDOMAIN}/promotions`,
  `/stores/${TEST_STORE_SUBDOMAIN}/settings/alerts`,
  `/stores/${TEST_STORE_SUBDOMAIN}/settings/appearance`,
  `/stores/${TEST_STORE_SUBDOMAIN}/settings/danger`,
  `/stores/${TEST_STORE_SUBDOMAIN}/settings/general`,
  `/stores/${TEST_STORE_SUBDOMAIN}/settings/legal`,
  `/stores/${TEST_STORE_SUBDOMAIN}/settings/payments`,
  `/stores/${TEST_STORE_SUBDOMAIN}/settings/pos`,
  `/stores/${TEST_STORE_SUBDOMAIN}/support`,
];

// ── Rutas con ID de entidad puntual: no se pueden completar solas ───────
// Requieren un registro real (orden, producto, variante, sucursal, usuario,
// invitación) en la DB de test. Completar el {placeholder} y descomentar
// una vez que exista el dato sembrado.
export const DYNAMIC_ROUTES_TODO = [
  // `/stores/${TEST_STORE_SUBDOMAIN}/operations/branches/{branchId}`,
  // `/stores/${TEST_STORE_SUBDOMAIN}/orders/{orderId}`,
  // `/stores/${TEST_STORE_SUBDOMAIN}/products/{productId}`,
  // `/stores/${TEST_STORE_SUBDOMAIN}/products/{productId}/variants/{variantId}`,
  // `/s/${TEST_STORE_SUBDOMAIN}/products/{slug}`,
  // `/s/${TEST_STORE_SUBDOMAIN}/orders/{orderId}`,
  // `/u/{username}`,
  // `/invite/{token}`,
];
```

Notas:
- Route groups (`(public)`, `(private)`, `(legal)`, `(print)`) no afectan la URL, solo organización de carpetas — no van en las rutas.
- `/stores/{subdomain}/...` (panel de administración) es distinto de `/s/{subdomain}/...` (storefront público que ve el comprador) — son dos árboles de rutas separados y ambos están cubiertos arriba.
- `/legal` en `PROTECTED_ROUTES` es la página de legales del usuario dentro del dashboard; no confundir con `(legal)/accept-terms`, que se muestra puntualmente a usuarios nuevos que todavía no aceptaron términos y no forma parte de la navegación normal — se puede omitir de la lista.
- Las rutas de `DYNAMIC_ROUTES_TODO` quedan comentadas a propósito: si se agregan sin datos reales, el `goto` va a caer en una página de error/404 y el screenshot no sirve. Sembrar al menos un registro de cada tipo en la DB de test (o reusar IDs existentes) antes de habilitarlas.
- Alternativa a mantener la lista a mano: un crawler BFS que arranca autenticado en `/` y sigue todos los `<a href>` del mismo origen. Más completo para páginas con data dinámica, pero puede no llegar a rutas sin links visibles. Se puede agregar como complemento más adelante.

## 8. Paso 5 — Script de captura, 3 tamaños (`capture.ts`)

Se define un set de 3 viewports y se itera también sobre ellos, no solo sobre locale/ruta:

- **`mobile`** — `devices['iPhone 13']` de Playwright, que ya trae viewport, `userAgent`, `deviceScaleFactor` y `isMobile` correctos (emula un mobile real, no solo achica la ventana).
- **`laptop`** — `1366×768`. Sigue siendo la resolución más común en notebooks (Steam Hardware Survey / StatCounter la ubican consistentemente entre las top 3 a nivel global), así que es el piso realista de "desktop pequeño" a validar — layouts que se rompen ahí se rompen para una porción grande de usuarios.
- **`desktop`** — `1920×1080` (Full HD), para cubrir monitores grandes donde puede aparecer espacio vacío mal aprovechado, contenido centrado sin max-width, etc.

```ts
import { chromium, devices } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { LOCALES, PROTECTED_ROUTES, PUBLIC_ROUTES, STOREFRONT_ROUTES } from './routes';

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000';
const AUTH_FILE = 'scripts/screenshots/.auth/user.json';
const OUT_DIR = 'scripts/screenshots/output';

const VIEWPORTS = {
  mobile: { ...devices['iPhone 13'] },
  laptop: { viewport: { width: 1366, height: 768 } },
  desktop: { viewport: { width: 1920, height: 1080 } },
} as const;

async function capture(routes: string[], useAuth: boolean) {
  const browser = await chromium.launch();

  for (const [viewportName, viewportConfig] of Object.entries(VIEWPORTS)) {
    const context = await browser.newContext({
      ...viewportConfig,
      ...(useAuth ? { storageState: AUTH_FILE } : {}),
    });
    const page = await context.newPage();

    for (const locale of LOCALES) {
      for (const route of routes) {
        const url = `${BASE_URL}/${locale}${route}`;
        const safeName = route === '/' ? 'home' : route.replace(/\//g, '_');
        const dir = `${OUT_DIR}/${viewportName}/${locale}`;
        await mkdir(dir, { recursive: true });

        await page.goto(url, { waitUntil: 'networkidle' });
        await page.screenshot({ path: `${dir}/${safeName}.png`, fullPage: true });
        console.log(`✓ [${viewportName}] ${url}`);
      }
    }

    await context.close();
  }

  await browser.close();
}

async function main() {
  await capture(PUBLIC_ROUTES, false);
  await capture(STOREFRONT_ROUTES, false);
  await capture(PROTECTED_ROUTES, true);
}

main();
```

Salida resultante:

```
scripts/screenshots/output/
├── mobile/
│   ├── es/...
│   └── en/...
├── laptop/
│   ├── es/...
│   └── en/...
└── desktop/
    ├── es/...
    └── en/...
```

**Por qué contextos separados (auth):** si abrís `/login` con `storageState` autenticado, `AUTH_ROUTES` te redirige a `/dashboard` y el screenshot sale mal. Por eso `PUBLIC_ROUTES` y `STOREFRONT_ROUTES` corren sin sesión, y `PROTECTED_ROUTES` con la sesión guardada — en los 3 viewports.

**Nota sobre `storageState` y viewports:** el `storageState` generado en `auth-setup.ts` son cookies HTTP, no dependen del viewport — el mismo archivo `.auth/user.json` sirve para los 3 contextos (`mobile`, `laptop`, `desktop`) sin regenerarlo.

## 9. Orden de ejecución

El único orden estricto es `create-test-user.ts` antes que todo lo demás: tanto `create-test-store.ts` (necesita el `User` de Prisma) como `auth-setup.ts` (necesita el usuario de Supabase Auth) dependen de él. Entre esos dos no hay dependencia mutua.

```bash
bun dev &                                          # levantar el server (incluye la ruta de bypass, sección 5.1)
bun run scripts/screenshots/create-test-user.ts    # Paso 1 (sección 4) -> usuario en Supabase Auth + Prisma
bun run scripts/screenshots/auth-setup.ts          # Paso 2 (sección 5) -> genera .auth/user.json, sin Google
bun run scripts/screenshots/create-test-store.ts   # Paso 3 (sección 6) -> siembra Store + Branch principal
bun run scripts/screenshots/capture.ts             # Paso 4 (secciones 7 y 8) -> recorre rutas y saca screenshots
```

## 10. Checklist antes de correr

- [ ] `SUPABASE_SERVICE_ROLE_KEY` configurado en `.env.local` (no commiteado)
- [ ] `PLAYWRIGHT_TEST_EMAIL` apunta a un usuario de test dedicado, no una cuenta personal
- [ ] `app/api/test-only/set-session/route.ts` existe y devuelve 403 si se prueba con `NODE_ENV=production` (verificar una vez que no quede accesible en un deploy)
- [ ] `create-test-user.ts` corrió antes que `create-test-store.ts` y que `auth-setup.ts` (ambos dependen de él)
- [ ] El `TEST_STORE_SUBDOMAIN` de `routes.ts` coincide con el que sembró `create-test-store.ts`
- [ ] `scripts/screenshots/.auth/` y `scripts/screenshots/output/` están en `.gitignore`
- [ ] Server corriendo (`bun dev`) antes de ejecutar `auth-setup.ts` y `capture.ts` (`create-test-user.ts` y `create-test-store.ts` no lo necesitan, hablan directo con Supabase/Prisma)
- [ ] Si se agregan páginas nuevas a la app, actualizar `routes.ts`
- [ ] Antes de habilitar `DYNAMIC_ROUTES_TODO`, sembrar al menos un registro de cada entidad (orden, producto, variante, sucursal, usuario con username, invitación) y completar los `{placeholder}`

## 11. Fuera de alcance (a propósito)

- No se automatiza la pantalla real de Google OAuth (frágil, contra ToS de Google, innecesario para el objetivo).
- No se instala `@playwright/test` — la librería `playwright` (core) ya presente en `package.json` alcanza para este script puntual. Si el proyecto evoluciona hacia una suite de tests e2e real (con `expect`, reportes HTML, `webServer` que levanta `bun dev` automáticamente), ahí sí conviene sumarlo.
- El crawler automático de descubrimiento de rutas queda como mejora futura, no parte de este plan inicial.
