# Tests de la etapa 1 (manifest e instalación), vuelta 1

Resultado: **todo pasa**. Estado de la etapa: `lista para QA manual`. Sin hallazgos bloqueantes.

## Tests escritos (`__tests__/features/offline/`)
- `detect-install-platform.test.ts` (30 casos): iPhone Safari, iPad modo móvil, iPad modo escritorio (MacIntel con maxTouchPoints > 1), Chrome y Edge en iOS, MacIntel con 1 punto táctil (no es iPad), Chrome Android, Samsung, Chrome/Edge/Opera escritorio, laptop Windows táctil, Firefox escritorio y Android, Safari en Mac, valores vacíos, standalone en las cuatro plataformas.
- `manifest-route.test.ts` (8): 200 y `application/manifest+json`; id, name, short_name; start_url, scope, display, orientation; start_url dentro del scope; colores hex; íconos 192 y 512 `any` y 512 `maskable`; cada `src` existe en `public/`; el ancho y alto del PNG coinciden con `sizes`.
- `proxy-matcher.test.ts` (4 grupos): `/sw.js` y `/manifest.webmanifest` excluidos; `/es/dashboard`, `/es/login`, `/es/s/tienda`, `/en/dashboard`, `/`, `/dashboard` siguen pasando por el proxy; exclusiones previas intactas; la copia con idioma de esos archivos no queda excluida.
- `install-app-button.chromium.test.tsx` (7): oculto sin evento; el hook informa chromium; `promptInstall` sin evento da `unavailable`; con evento aparece, llama `prompt()` una vez, suprime el mini-infobar y el ítem desaparece; no abre el diálogo iOS; "dismissed" también descarta el evento; `appinstalled` lo oculta.
- `install-app-button.ios.test.tsx` (5): ítem visible sin evento y llama `onShowIosInstructions`; oculto tras `appinstalled`; diálogo con título, tres pasos, aviso de "empieza sin sesión" y nota de Safari; botón "Entendido" llama `onOpenChange(false)`; cerrado no renderiza.
- `install-app-button.other.test.tsx` (1): Firefox escritorio, nunca muestra el ítem, ni con evento.

El almacén de módulo de `use-install-prompt.ts` no se puede reiniciar: se fija el navigator antes del `import` dinámico, un archivo (un proceso) por plataforma, y los casos van en orden (`appinstalled`, que es permanente, al final).

No se agregaron tests de `user-avatar-menu.tsx`: la etapa no los pide y no hay ninguno existente que lo monte (el diff del revisor no tocó `handleLogout`).

## Corridas
- `bun scripts/run-unit-tests.ts offline/` (6 archivos, los míos): 6/6, 50 tests, 0 fallos.
- Existentes que tienen que seguir pasando (archivos nombrados uno por uno, sin `*.integration.test.ts`): `layout/private-shell` (10), `layout/default-floating-nav-config` (4), `layout/navigation` (0 tests, ya era así), `auth/store-session/proxy-matcher` (14), `proxy/proxy` (16), `proxy/subdomain-routing` (6): todos pasan.
- `bunx tsc --noEmit`: sin errores. `bunx eslint __tests__/features/offline`: sin avisos.
- `bun run test:db`: no aplica (la etapa no tiene dbtests; `TEST_DATABASE_URL` no está definida).

## Hallazgos
Ninguno bloqueante. Pendiente heredado de la revisión: el `bun run build` no se corrió; va en la prueba manual (paso 1).

## Prueba manual (la hace el usuario)
Siempre con `bun run build && bun start` (nunca `bun dev`). Usuario: el dueño de una tienda.

1. Build: `bun run build` termina sin errores ni avisos sobre rutas duplicadas o manifest. Luego `bun start`.
2. `curl -i http://localhost:3000/manifest.webmanifest` (o abrirlo en el navegador): 200, `content-type: application/manifest+json`, sin redirección a `/es/...` y sin pedir sesión. Si el build falla o responde 404/redirige, anotarlo: el plan prevé `app/pwa/manifest/route.ts` con `metadata.manifest = '/pwa/manifest'`.
3. Tienda pública: abrir `/es/s/<subdominio>` y el subdominio real, ver código fuente (Ctrl+U) y buscar `manifest`: no hay `<link rel="manifest">` ni `apple-mobile-web-app`. El navegador no ofrece instalar.
4. Chrome escritorio, entrar como dueño a `/es/dashboard`. Ver código fuente: sí hay `<link rel="manifest" href="/manifest.webmanifest">` y el `theme-color`. DevTools, Application, Manifest: sin errores ni avisos, nombre Lanzate, íconos 192 y 512 visibles, el maskable se ve completo en la vista de "maskable".
5. Menú de usuario, "Instalar la app" (después de "Repetir el recorrido"): instala y abre en ventana propia con el nombre y el ícono. Abrir el menú otra vez dentro de la app instalada: el ítem ya no está. Si el ítem no aparece sin service worker, anotarlo (lo resuelve la 2a); si aparece solo tras recargar, anotarlo (observación 2 de la revisión: el evento se pierde si llega antes de cargar el menú).
6. Chrome Android (o emulación en DevTools con perfil de celular, que tiene que dar `beforeinstallprompt`): el ítem instala y el ícono queda en la pantalla de inicio, con forma correcta (maskable).
7. iPhone, Safari: menú de usuario, "Instalar la app" abre las instrucciones con los 3 pasos y el aviso de que la app instalada empieza sin sesión; en Chrome para iPhone también aparece con la nota de abrir en Safari. Seguir los pasos y comprobar que se agrega a inicio con el ícono; al abrirla pide iniciar sesión. Vista de celular: el diálogo sube como hoja inferior.
8. Firefox escritorio: el menú de usuario no muestra "Instalar la app".
9. Varios dispositivos y sin conexión: con la app instalada y la red cortada (modo avión) abre la pantalla del navegador, no la app (esperado: lo resuelve la 2a). No hay mail ni impresión en esta etapa.
10. Que la app siga igual: navegar dashboard, tiendas y cerrar sesión desde el menú con normalidad; el menú de usuario se ve igual salvo el ítem nuevo (en es y en en: cambiar idioma y comprobar el texto del ítem y del diálogo).
