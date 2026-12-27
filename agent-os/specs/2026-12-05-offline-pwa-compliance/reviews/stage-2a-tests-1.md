# Etapa 2a: informe de tests, vuelta 1

Fecha: 2026-12-05. Revisión de código previa: vuelta 2, LISTO (`stage-2a-code-review-2.md`).

## Resultado

LISTO. Todos los tests pasan; `tsc` y `eslint` sin errores. Los dbtests no aplican a esta etapa (no hay base de datos) y `TEST_DATABASE_URL` no está definida: no se corrió `test:db`.

## Tests existentes revisados (para no duplicar)

`__tests__/features/offline/` ya tenía 9 archivos de la etapa 1 (instalación, manifiesto, `proxy-matcher.test.ts`). Los otros archivos "offline" que se ven son de ventas y cajas (`__tests__/features/sales/offline-*`, `cash-registers/offline-*`) y no son de esta etapa. `proxy-matcher.test.ts` ya cubre que `/sw.js` queda fuera del matcher del proxy (y que `/es/sw.js` no): no se repitió.

## Tests escritos

| Archivo | Tests | Casos |
|---|---|---|
| `__tests__/helpers/fake-cache-storage.ts` (ayudante) | n/a | `CacheStorage` en memoria: `keys()` en orden de creación, `ignoreSearch`, `Vary` (solo coincide con `ignoreVary`), registro de llamadas a `match`, `failPut(cache)` para simular disco lleno. |
| `__tests__/features/offline/sw-routing.test.ts` | 44 | `classifyRequest`: navegaciones permitidas (con y sin idioma, con barra final, con query), rutas privadas, ignoradas (login, tienda pública `/es/s/x`, `/sw.js`, `/api`, `/auth`), estáticos e imágenes, POST, `RSC`/`_rsc`, otro origen, URL inválida. `splitLocalePath`, `documentCacheKey`, `offlineFallbackPath`. `pickCachedDocument`: idioma pedido, sin prefijo con idioma del dueño, otro idioma, nada guardado, otra ruta, barra final. `isCacheableDocumentResponse`: 200 HTML sí; redirigida, `opaqueredirect`, estado 0, 201/204/301/302/304/401/403/404/500/503, JSON, sin content-type no. |
| `__tests__/features/offline/build-precache-manifest.test.ts` | 7 | Prefijo `/_next/static/`, extensiones útiles, sin `.map` ni otras extensiones, tope 1.500.000 (igual al tope entra, +1 no), codificación de `[turbopack]` y espacios, mayúsculas, orden estable sin duplicados, lista vacía. |
| `__tests__/features/offline/register-service-worker.test.ts` | 6 | `shouldCheckForServiceWorkerUpdate`: sin conexión no (con y sin chequeo previo); primera vez sí; antes de 1 h no (incluye 1 ms antes); exactamente 1 h y más sí; intervalo propio. Constante en 1 h. |
| `__tests__/features/offline/sw-handlers.test.ts` | 80 | Ver detalle abajo. |
| `__tests__/features/offline/sw-build-config.test.ts` | 10 | Script de build (lee `BUILD_ID` y `.next/static`, `define`, red de seguridad, `process.exit(1)`); empaquetado en memoria de `service-worker.ts` con las mismas opciones de `Bun.build` (lleva el build id y el manifiesto, sin marcadores sin reemplazar, 4 `addEventListener`, sin `import` sueltos); `package.json` (`build` = `next build && bun scripts/build-service-worker.ts`, `build:sw`); `.gitignore` con `/public/sw.js`; headers de `/sw.js` en `next.config.ts` (`application/javascript; charset=utf-8`, `no-cache`, `nosniff`) y que ninguna otra regla ponga `no-cache`. |

Detalle de `sw-handlers.test.ts` (dependencias inyectadas):

- No interceptados (sin `respondWith`, sin `fetch`): POST, `RSC`, `_rsc`, `/api`, `/auth`, login, tienda pública, `/sw.js`, otro origen.
- Navegación permitida, red primero: guarda con `x-lanzate-saved-at` y clave sin query; usa `fetch(event.request)`; quita `content-encoding` y `content-length` de la copia; red caída con copia la sirve; lectura con `ignoreVary`; sin copia devuelve error de red; sin idioma usa el del dueño; JSON y 500 no se guardan; redirigida no se guarda; **`opaqueredirect` se entrega tal cual (misma instancia), no se guarda y no pisa la copia vieja**.
- **`cache.put` que falla**: página, archivo estático e imagen llegan igual y queda un aviso; lectura de la copia que falla termina en error de red, no en excepción.
- **Temporizador de 6 s**: es de 6000 ms y se cancela si la red gana; con copia, al vencer sirve la copia y la respuesta tardía la refresca; con copia y la red que luego falla, la copia queda; **sin copia, espera la respuesta lenta**; sin copia y falla, la navegación falla; si la red gana antes, no se usa la copia (`GET_SERVE_INFO` dice `fromCache: false`).
- Privadas, estáticos, imágenes: privada solo red y nunca se guarda; sin red, error y aviso; estático con `?dpl=` sale de la caché; estático de la compilación anterior; faltante se pide y se guarda sin query; 404 no se guarda; imagen con revalidación en segundo plano; tope de `MAX_IMAGE_ENTRIES` borra la más vieja.
- **`GET_SERVE_INFO`**: `fromCache: true` con la fecha de la copia solo si se sirvió la copia; otro cliente o sin origen, `false`; la anotación ya existe al entregar la navegación (sin esperar `waitUntil`); sobrevive a reiniciar el worker; dos navegaciones concurrentes dejan dos entradas; al pasar de 10 poda las más viejas y conserva la nueva; sin `resultingClientId` no escribe; si falla la escritura, la navegación sigue; sin caché meta, `false`.
- **`SET_OWNER` y `CLEAR_DOCS` (generación)**: primer dueño; mismo dueño no cambia nada; otro dueño vacía `docs` y sube la generación; mismo dueño con otro idioma conserva `docs` y actualiza el idioma; idioma inválido cae a `es`; `CLEAR_DOCS` borra `docs`, `meta/owner` y todas las `meta/serve/*`, sube la generación y conserva los estáticos.
- **En vuelo**: `PRECACHE_DOCS` y `CLEAR_DOCS`; `PRECACHE_DOCS` y `SET_OWNER` de otro dueño; navegación network-first y `CLEAR_DOCS` (el usuario recibe la página, no se guarda); respuesta tardía tras el temporizador y `CLEAR_DOCS`; `CLEAR_DOCS` justo entre la lectura del cuerpo y el `put`. En todos, `lanzate-docs-v1` no vuelve a existir.
- `PRECACHE_DOCS`: `redirect: 'manual'` y `credentials`; **URL redirigida (`opaqueredirect`) no se guarda y se informa**; 404 y fallo de red se omiten y sigue con la siguiente; no permitidas, otro origen y URL inválida se omiten sin pedir; URL relativa y query; `put` que falla; pantalla `/offline` permitida; `urls` no arreglo.
- `GET_STATUS`, `handleMessage` (datos que no son mensaje, tipo desconocido, error → `{ error: true }`, sin puerto).
- Instalación y activación: guarda el manifiesto y llama `skipWaiting`; **un archivo que falla (red o 404) no cancela la instalación**; `put` fallido tampoco; copia desde la compilación anterior sin ir a la red; manifiesto vacío; `activate` conserva la actual y la anterior, borra las más viejas y no toca cachés ajenas, y hace `claim`; `claim` aunque falle el listado.

## Corridas

| Comando | Resultado |
|---|---|
| `bun run test offline/sw-routing offline/build-precache offline/register-service` | 3 archivos, 57 pasan, 0 fallan |
| `bun run test offline/sw-handlers` | 80 pasan, 0 fallan (la primera corrida falló 1 por un error del test, el parámetro por defecto de un ayudante; corregido en el test) |
| `bun run test offline/sw-build-config` | 10 pasan, 0 fallan |
| `bun run test` con filtros de `features/layout`, `__tests__/proxy`, `__tests__/features/offline` y los de `auth` sin `*.integration.test.*` (archivos listados antes) | 68 archivos, 1135 tests pasan, 0 fallan. Incluye `layout/private-shell.test.tsx` (el shell monta `OfflineBootstrap`). |
| `bun run test:db` | no ejecutado: falta `TEST_DATABASE_URL` (la etapa no tiene dbtests) |
| `bunx tsc --noEmit` | sin errores |
| `bunx eslint` sobre los 6 archivos de test | sin errores |

No se corrió ningún `*.integration.test.ts`.

## Hallazgos

Ninguno bloqueante ni importante.

1. (menor, sin acción) `registerServiceWorker`, `unregisterServiceWorkerAndCaches`, `sendServiceWorkerMessage` y `offline-bootstrap.tsx` no tienen test unitario: dependen de `navigator.serviceWorker`, temporizadores y `MessageChannel` del navegador real. Quedan cubiertos por la prueba manual (pasos 1, 5 y 8).
2. (menor, informativo) El fake de `Cache` simplifica `Vary` (una respuesta con `Vary` solo coincide con `ignoreVary: true`). Es suficiente para comprobar que el código lee con `ignoreVary`; el comportamiento real del navegador se ve en la prueba manual.

## Aviso de despliegue

- **La 2a no se despliega sola.** Se fusiona y se despliega junto con la 2b: la 2a guarda HTML privado y la limpieza al cerrar sesión (watcher y `CLEAR_DOCS`) es de la 2b. Conviene fusionar también la etapa 1.
- **Build Command de Vercel**: tiene que estar **vacío** (usa `bun run build` del `package.json`) o ser exactamente `bun run build`. Si fuera `next build`, no se genera `public/sw.js` y `/sw.js` daría 404 sin que el build falle. Revisarlo en Project Settings → Build & Development Settings antes de la primera vista previa.
- Avisar a Arturo antes de fusionar (`package.json`, `.gitignore`, `private-shell.tsx`).

## Prueba manual (la hace el usuario, en su servidor)

Preparación: usuario **dueño** de una tienda (sub = `<sub>`), con Chrome o Edge. Idioma español.

1. **Build y arranque.** Cerrar `bun dev` si está corriendo. En la raíz: `bun run build && bun start`. Al final del build tiene que verse una línea `[sw] public/sw.js written: build <id>, <N> files to precache` (N de cientos). Si no aparece, parar y avisar. Abrir `http://localhost:3000`.
2. **Iniciar sesión** como dueño. Abrir `/es/dashboard` y luego `/es/stores/<sub>/operations`. Esperar unos 10 segundos.
3. **Service worker activo.** DevTools → Application → Service Workers: `sw.js`, scope `/`, estado "activated and is running". Sin errores en la consola.
4. **Cachés.** Application → Cache Storage tiene:
   - `lanzate-static-<id>` con cientos de archivos (el `<id>` es el del build);
   - `lanzate-docs-v1` con `/es/dashboard` y `/es/stores/<sub>/operations` (clic en una entrada: Headers con `x-lanzate-saved-at`);
   - `lanzate-meta-v1` con `/meta/owner`.
5. **`GET /sw.js`.** En otra pestaña, o con DevTools → Network → recargar `http://localhost:3000/sw.js`: Status 200; Response Headers `Content-Type: application/javascript; charset=utf-8` y `Cache-Control: no-cache`; el contenido es JavaScript (no HTML de login, no 404). Opcional: `curl -I http://localhost:3000/sw.js`.
6. **Sin conexión, recarga.** Network → marcar **Offline**. Recargar `/es/dashboard`: abre con lo último que se vio. Lo mismo con `/es/stores/<sub>/operations`. Application → Service Workers → "Offline" tildado da el mismo resultado. Probar también abrir `/dashboard` sin idioma: abre el dashboard en el idioma del usuario.
7. **Página no guardada sin conexión** (todavía offline): tocar un enlace a Productos y recargar en esa pantalla. Se ve el error del navegador ("Sin conexión a Internet", dinosaurio). Es lo esperado hasta la 2b.
8. **App instalada, cold start.** Con conexión: menú de usuario → "Instalar la app". Cerrar la ventana. Marcar Offline (o desconectar la red del equipo) y abrir la app instalada desde el escritorio: abre en `/dashboard`. Probar con el dispositivo en modo avión (celular o tablet instalada), si hay uno a mano.
9. **Tienda pública.** Con conexión, abrir `/es/s/<sub>`. Network: el documento HTML de sus páginas no dice "(ServiceWorker)" en Size. (Los archivos estáticos e imágenes del mismo origen sí pueden decirlo: excepción documentada.) En Cache Storage no aparece ninguna página de `/s/`.
10. **Sesión vencida.** Con conexión, borrar la cookie de sesión (Application → Cookies) y abrir `/dashboard` sin idioma: va al login, sin errores del service worker en la consola, y `lanzate-docs-v1` no gana ninguna entrada nueva.
11. **Varios dispositivos o pestañas.** Abrir la app en dos pestañas; en una, Offline y recargar: abre desde la copia. La otra, con conexión, sigue mostrando datos frescos. Con un celular en la misma red (`http://<ip-de-la-pc>:3000`) no hay service worker (no es https ni localhost): es esperado, probarlo en la vista previa de Vercel.
12. **Versión nueva.** Cambiar cualquier texto, `bun run build` de nuevo y reiniciar `bun start`. Con la pestaña abierta, recargar dos veces: Application → Service Workers muestra el worker nuevo activado y en Cache Storage quedan `lanzate-static-<id nuevo>` y el anterior (no más de dos).
13. **Desarrollo.** Detener `bun start`, levantar `bun dev` en el mismo puerto y abrir la app: Application → Service Workers queda vacío y las cachés `lanzate-*` desaparecen. La app anda como siempre.
14. **Primera vista previa de Vercel** (antes de fusionar): confirmar que el Build Command es vacío o `bun run build`; abrir `https://<vista-previa>/sw.js`: 200, `Cache-Control: no-cache`, y el texto contiene el `BUILD_ID` de ese despliegue (el log del build muestra la línea `[sw] public/sw.js written`).

No cubiertos por tests y sin impresión ni mail en esta etapa (no tiene ticket ni correo).
