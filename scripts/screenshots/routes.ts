export const LOCALES = ['es', 'en'];

// Debe coincidir con el subdominio sembrado por create-test-store.ts (paso 3).
export const TEST_STORE_SUBDOMAIN = process.env.PLAYWRIGHT_TEST_STORE_SUBDOMAIN ?? 'mi-tienda-demo';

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
