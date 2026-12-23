# Tests de la etapa 1 (manifest e instalación), vuelta 2

Resultado: **todo pasa**. Estado de la etapa: `lista para QA manual`. Sin hallazgos bloqueantes.

## Tests nuevos (`__tests__/features/offline/`)
- `install-app-button.early-event.test.tsx` (1 caso): `window.__lanzateInstallPrompt` seteado antes de importar el hook; el ítem "Instalar la app" aparece sin ningún evento nuevo, `prompt()` se llama una vez, el global queda en `null` y el ítem desaparece.
- `install-app-button.already-installed.test.tsx` (2): `window.__lanzateAppInstalled = true` (con un evento guardado también): el ítem no aparece; el hook da `isInstalled` true y `canPromptInstall` false.
- `install-prompt-capture-script.test.ts` (5): el script se evalúa con `new Function` en el window de test. Idempotente (correrlo tres veces da un solo aviso por evento, o sea no duplica listeners); hace `preventDefault`, guarda el evento en el global y dispara `lanzate:install-prompt` en document; `appinstalled` pone el flag, limpia el evento y dispara `lanzate:app-installed`. Requisito 14: `app/layout.tsx` y `app/[locale]/layout.tsx` no mencionan `InstallPromptCapture` ni `install-prompt-capture` (lectura del fuente).

Un archivo (un proceso) por escenario porque el almacén del hook es de módulo. Los tests de la vuelta 1 no se tocaron.

## Corridas
- `bun scripts/run-unit-tests.ts offline/`: 9/9 archivos, 58 tests, 0 fallos (50 de la vuelta 1 + 8 nuevos: 1 + 2 + 3 del script + 2 de los layouts).
- Existentes (por nombre): `layout/private-shell`, `layout/default-floating-nav-config`, `auth/store-session/proxy-matcher`, `proxy/proxy.test`, `proxy/subdomain-routing`: 5/5 archivos, 50 tests, 0 fallos. Sin `*.integration.test.ts`.
- `bunx tsc --noEmit`: sin errores. `bunx eslint __tests__/features/offline`: sin avisos (se arregló el orden de imports de un archivo nuevo, solo del test).
- `test:db`: no aplica (sin dbtests; `TEST_DATABASE_URL` no definida).

## Hallazgos
Ninguno. Los tests no cubren que el `<script>` salga de verdad en el HTML ni que `useServerInsertedHTML` funcione en el build: va en la prueba manual.

## Prueba manual (la hace el usuario)
Siempre `bun run build && bun start`, dueño de una tienda. Los pasos 1 a 4 y 6 a 10 de `stage-1-tests-1.md` siguen igual. Cambios:

5. (repetir el caso que falló) Chrome escritorio, `/es/dashboard`, menú de usuario: "Instalar la app" instala y abre en ventana propia. Cerrar esa ventana y **desinstalar la app** (Windows o `chrome://apps`). Volver a la pestaña normal, `Ctrl+Shift+R` en `/es/dashboard` y abrir el menú de usuario: el ítem "Instalar la app" tiene que aparecer (antes no aparecía). Repetirlo reiniciando Chrome. Hacer clic: se abre el diálogo nativo de instalación, y tras instalar el ítem desaparece. Si no aparece, en la consola correr `window.__lanzateInstallPrompt` (debe ser un evento `beforeinstallprompt`) y `window.__lanzateAppInstalled` (debe ser `undefined`), y anotar los valores.
5b. Dentro de la app recién instalada, abrir el menú: no hay ítem.
11. Código fuente (`Ctrl+U`) de `/es/dashboard`: hay un `<script>` con `__lanzateInstallPrompt` y `beforeinstallprompt`, una sola vez, en el `<head>`.
12. Código fuente de `/es/s/<subdominio>` (y del subdominio real): no hay ningún `<script>` con `__lanzateInstallPrompt`. Navegar dentro del dashboard entre páginas no debe duplicar el script (en la consola `document.querySelectorAll('script')` filtrando por ese texto da 1).
