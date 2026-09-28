import { mkdir } from 'node:fs/promises';

import { chromium, devices } from 'playwright';

import { LOCALES, PROTECTED_ROUTES, PUBLIC_ROUTES, STOREFRONT_ROUTES } from './routes.ts';

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000';
const AUTH_FILE = 'scripts/screenshots/.auth/user.json';
const OUT_DIR = 'scripts/screenshots/output';

const VIEWPORTS = {
  // devices['iPhone 13'] trae viewport 390x664 (664 = alto de pantalla 844
  // menos la barra de Safari). Para capturas no hay barra real que descontar,
  // así que usamos el alto completo de pantalla (844) — si no, secciones con
  // h-screen/100vh recortan contenido que "no entra" en los 664px.
  mobile: { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } },
  laptop: { viewport: { width: 1366, height: 768 } },
  desktop: { viewport: { width: 1920, height: 1080 } },
} as const;

async function capture(routes: string[], useAuth: boolean) {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });

  for (const [viewportName, viewportConfig] of Object.entries(VIEWPORTS)) {
    const context = await browser.newContext({
      ...viewportConfig,
      ...(useAuth ? { storageState: AUTH_FILE } : {}),
      // Reduce animaciones en los componentes que respetan prefers-reduced-motion
      // (no todos — ver comentario más abajo sobre el wait explícito).
      reducedMotion: 'reduce',
    });

    // Precarga el consentimiento de cookies en localStorage antes de que
    // corra cualquier script de la página, así el banner nunca se renderiza
    // (ver features/global/components/cookie-banner/cookie-banner.tsx).
    await context.addInitScript(() => {
      window.localStorage.setItem('cookie-consent', 'true');
    });

    const page = await context.newPage();

    for (const locale of LOCALES) {
      for (const route of routes) {
        const url = `${BASE_URL}/${locale}${route}`;
        const safeName = route === '/' ? 'home' : route.replace(/\//g, '_');
        const dir = `${OUT_DIR}/${viewportName}/${locale}`;
        await mkdir(dir, { recursive: true });

        try {
          // domcontentloaded, no networkidle: varias páginas (ej. /profile)
          // tienen polling/realtime de fondo que nunca deja la red "quieta".
          // Timeout generoso: la primera visita a una ruta todavía no
          // compilada por Turbopack puede tardar bastante (ver /profile/billing).
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
          // La mayoría de las animaciones de entrada (framer-motion) del proyecto
          // terminan en ~0.5-0.8s (delay + duration). No todas respetan
          // prefers-reduced-motion, así que este wait fijo es el que realmente
          // asegura que terminen antes del screenshot.
          await page.waitForTimeout(1000);
          await page.screenshot({ path: `${dir}/${safeName}.png`, fullPage: true });
          console.log(`✓ [${viewportName}] ${url}`);
        } catch (err) {
          // Una página lenta/rota no debe tirar abajo el resto de la corrida.
          console.error(`✗ [${viewportName}] ${url}:`, (err as Error).message);
        }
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
