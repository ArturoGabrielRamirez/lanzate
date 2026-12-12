# Etapa 2b, tests, vuelta 1 (2026-12-05)

Resultado: **CON OBSERVACIONES**. 1 test falla por un defecto del código (menor, solo desarrollo). El resto pasa. La etapa queda en `en tests` hasta que se corrija ese hallazgo.

## Tests escritos

Nuevos (8 archivos) y extendidos (2):

- `__tests__/features/offline/sw-handlers.test.ts` (extendido, 114 tests):
  - pantalla `lanzate-offline-<BUILD_ID>`: `install` la baja con `redirect: 'manual'` y solo guarda HTML 200 (no `opaqueredirect`, 404, JSON ni `redirected`); la red caída en `install` no cancela (`skipWaiting` igual, aviso); `CLEAR_DOCS` y el cambio de dueño no la tocan; `activate` borra las de otros builds y deja docs y cachés ajenas; `PRECACHE_DOCS` no la pide ni la reescribe si ya está, la guarda en su cache (no en docs) si falta, informa `redirect`; nunca escribe en `meta` ni `meta/serve` (se comprueba que no haya entradas: leer abre cachés vacías);
  - pantalla en vez del error: ruta permitida sin copia y ruta privada, con 200 (no `Response.error()`), idioma pedido / el otro idioma / idioma del dueño sin prefijo, con copia sigue ganando la copia, `ignoreVary`, entrada vieja de `/offline` en `docs` no se sirve, sin nada guardado sigue el error, servir la pantalla no marca "copia guardada";
  - tope de 10 s en `handlePrivateDocument`: timer de 10 s y se cancela si la red gana; vencido con copia de `operations`, con pantalla, sin nada (espera la red lenta y, si falla, la navegación falla); la respuesta tardía no guarda nada;
  - raíz de tienda `stores/<sub>` a `operations`: con dueño y copia (anotada como copia guardada), con barra final y otro idioma, sin dueño (empleado) cae a la pantalla aunque haya `operations` guardada, con dueño y sin copia de esa tienda, `products` nunca se contesta con `operations`, con red va a la red y no guarda;
  - `/offline` y `/es/offline` no se interceptan (se sumaron a la tabla de "no se intercepta");
  - se corrigió el nombre engañoso: `the offline screen path is allowed in the list` pasó a `the offline screen URL is accepted and saved in its own per-build cache, not in docs` (y ahora comprueba el cache propio).
- `__tests__/features/offline/sw-routing.test.ts` (extendido, 62): `/offline` ignorada por `classifyRequest`, `isOfflinePagePath`, `storeHomeToOperationsPath` (4 entradas positivas, 8 negativas), `pickCachedDocument` de la pantalla.
- `has-supabase-session-cookie.test.ts` (7): entera, fragmentos `.0/.1/.12`, entre otras cookies, valor vacío, sin `=`, `-code-verifier`, nombres parecidos.
- `send-service-worker-message.test.ts` (9): sin `serviceWorker`, sin registro (`null` sin esperar `ready`), sin worker activo, `shouldSend` false no envía, true envía y devuelve la respuesta, `shouldSend` se evalúa después de `ready`, `{ error: true }` es `null`, API que tira es `null`.
- `clear-offline-data.test.ts` (5): sin parámetros es `keepQueue: true`, manda `CLEAR_DOCS`, `null` cuenta como paso fallido, sender que tira no tira, `shouldSend` llega al sender.
- `offline-session-watcher.test.tsx` (7): sin cookie manda la limpieza una vez, con cookie (entera o en fragmentos) no, `-code-verifier` no es sesión, `shouldSend` vuelve a mirar la cookie (si aparece antes de enviar dice no).
- `offline-page-content.test.tsx` (12): textos, solo pide `GET_STATUS`, Reintentar recarga, enlaces solo si `GET_STATUS` dice guardado (home, vender, ambos, otro idioma no cuenta, sin respuesta, respuesta después de desmontar); paridad es/en de `offline.page.*` (mismas claves, no vacías, en inglés traducido, claves que usa el componente).
- `offline-bootstrap.test.tsx` (7, con register / worker / dueño / acciones falsos): desarrollo solo limpia, sin soporte no hace nada, producción en orden pantalla `/es/offline` primero, después `SET_OWNER`, después páginas (solo tiendas propias); sin dueño solo pide la pantalla; sin conexión no precarga pero registra el dueño; falla de la lista de tiendas igual guarda el dashboard; desmontar frena las búsquedas de versión.
- `unregister-service-worker.test.ts` (2): limpieza de desarrollo. **Uno falla (hallazgo 1).**
- `__tests__/features/ai-assistant/navi-offline-rejections.test.tsx` (10): `useNaviChat` / `fetchQuota` (rechaza: sin error, cuota queda en null; camino feliz; respuesta con error), `useNaviStores` (rechaza: lista vacía, sin fallback; camino feliz), `NaviChatCard` (control: cargando muestra el spinner; rechaza: `storesLoaded` queda true, sin spinner y el chat se ve; las dos acciones rechazan y el cierre anda; desmontar antes del rechazo; camino feliz con una tienda). Bun marca una promesa rechazada sin capturar como fallo de test, así que sacar cualquier `.catch` rompe el test.

Tests de base (`*.dbtest.ts`): ninguno; la etapa no toca la base. dbtests no ejecutados: falta `TEST_DATABASE_URL` (no hay nada que ejecutar).

`offline-bootstrap` se pudo probar sin navegador real con fakes (`NODE_ENV` se cambia en el test). No prueba que un worker real se instale: eso es la prueba manual.

## Corridas

- `bun run test features/offline/`: 21 archivos, 20 pasan, 305 tests pasan, 1 falla (`unregister-service-worker.test.ts`, hallazgo 1).
- `bun run test features/ai-assistant/`: 10 archivos, 67 tests pasan.
- `bun run test features/layout/`: 4 archivos, 16 tests pasan.
- `bun run test features/auth/`: 63 archivos, 979 tests pasan.
- Filtro `offline` a secas: NO usado (agarra `offline-replay.integration.test.ts`, que escribe en la base real). Los filtros usados fueron revisados y no incluyen `.integration.`.
- `bunx tsc --noEmit`: sin errores en los archivos de esta etapa (ni en los tests nuevos).
- `bunx eslint` sobre `__tests__/features/offline` y el test nuevo de ai-assistant: sin avisos (se arregló el orden de imports de uno).

## Hallazgos

1. **menor** (la limpieza de desarrollo deja `lanzate-offline-<id>`) — `features/offline/utils/register-service-worker.ts` (`unregisterServiceWorkerAndCaches`, el filtro de cachés): borra las que empiezan con `lanzate-static-` y los nombres `lanzate-docs-v1`, `lanzate-images-v1` y `lanzate-meta-v1`, pero no las que empiezan con `lanzate-offline-` (`OFFLINE_SCREEN_CACHE_PREFIX`). La spec (4.5, paso 1) dice "borra las cachés `lanzate-*`" y la revisión de código vuelta 2 dio por hecho que la incluía. Efecto: con `bun dev` después de `bun start` queda una caché con la pantalla vieja (no se sirve, porque el worker se desregistra, pero no se limpia). Entrada: caché `lanzate-offline-b1` con `/es/offline`, llamar a la función. Esperado: borrada. Obtenido: sigue. Test: `unregister-service-worker.test.ts`, caso "also deletes the offline screens cache". Propuesta: sumar `name.startsWith(OFFLINE_SCREEN_CACHE_PREFIX)` al filtro.
2. **menor, informativo** — `reviews/stage-2b-code-review-2.md`, menor 2 (sin cambio): si el `install` de un build nuevo no baja la pantalla, `activate` borra la del build anterior y queda sin pantalla hasta el próximo `PRECACHE_DOCS`. No se probó porque la spec no pide otro comportamiento.
3. **menor, informativo** — `offline-page-content.tsx`: el enlace "Ir a vender" depende de `/<idioma>/new-sale` guardada; esa ruta se guarda recién en la etapa 4, así que hoy nunca aparece. El test cubre ambos casos; no es un defecto.

## Preguntas para el usuario

Ninguna.

## Pasos de prueba manual

Preparación: `bun run build && bun start` (nunca `bun dev`). Chrome de escritorio. Usuario dueño con al menos una tienda.

1. **Precarga y cachés.** Entrar a `/es/login`, iniciar sesión, esperar unos 30 s en `/es/dashboard`. DevTools, Application, Cache Storage: tiene que haber `lanzate-offline-<build>` con `/es/offline` y `/en/offline`; además `lanzate-docs-v1` con `/es/dashboard` y `/es/stores/<sub>/operations`, y `lanzate-static-<build>`. (Para saber el `<build>`: abrir `.next/BUILD_ID`.)
2. **Pantalla en una ruta privada sin copia.** Network, "Offline". Escribir en la barra `localhost:3000/es/profile` y entrar. Tiene que verse "Sin conexión" con "Reintentar" (no la pantalla de Chrome). La barra de direcciones sigue diciendo `/es/profile`. La consola no muestra el error rojo de React ni se ve `error.tsx`.
3. **Reintentar sin red.** Tocar "Reintentar": recarga esa misma URL y vuelve a mostrar "Sin conexión" (sin pantalla de error).
4. **Reintentar con red.** Sin volver a cargar, poner "Online" y tocar "Reintentar": tiene que cargar `/es/profile` de verdad.
5. **Enlaces de la pantalla.** Offline, abrir la pantalla otra vez (paso 2): aparece "Ir al inicio" (el dashboard está guardado). "Ir a vender" no aparece (se suma en la etapa 4). Tocar "Ir al inicio": abre el dashboard guardado.
6. **Tarjeta de tienda sin red.** Offline, desde el dashboard guardado, tocar una tarjeta de tienda: debe llevar a `operations` de esa tienda (la guardada) y no a un error. Probar también un enlace a Productos: pantalla "Sin conexión".
7. **Tienda de otra persona o empleado.** Con un empleado (sin tiendas propias) offline, tocar la tarjeta de su tienda: debe mostrar "Sin conexión", nunca una copia de `operations` ajena.
8. **Cerrar sesión con red, luego sin red.** Con red, cerrar sesión desde el menú de usuario. Al llegar al login, Application, Cache Storage: `lanzate-docs-v1` y `lanzate-meta-v1` ya no existen o están vacíos; `lanzate-offline-<build>` sigue ahí. Poner "Offline" y abrir `/es/profile`: sigue saliendo "Sin conexión" (y no hay datos de la sesión anterior).
9. **Login rápido tras cerrar sesión.** Cerrar sesión e iniciar sesión de inmediato (en menos de unos segundos). Esperar 30 s y comprobar que `lanzate-docs-v1` tiene otra vez dashboard y `operations` (la limpieza no tiene que haber borrado la precarga nueva).
10. **Cola de ventas.** Antes de cerrar sesión, dejar una venta pendiente hecha sin conexión (si el POS todavía no abre sin red en esta etapa, usar una que esté en IndexedDB `lanzate_pos`). Cerrar sesión: IndexedDB `lanzate_pos` conserva la venta.
11. **Tienda pública sin cambios.** Abrir `/es/s/<subdominio>`: Network no marca el HTML como "(ServiceWorker)", no se registra el watcher (sin `CLEAR_DOCS` en consola) y se ve igual que antes.
12. **30 s sin red en el dashboard.** Con el dashboard guardado, "Offline", recargar `/es/dashboard` y dejarlo 30 s. Se debe ver la pantalla guardada, sin `error.tsx`, y la consola sin errores rojos de las acciones de Navi (cuota, lista de tiendas). Abrir la tarjeta de Navi: no queda girando para siempre.
13. **Desarrollo.** Parar `bun start`, levantar `bun dev` en el mismo puerto y abrir la app: el worker desaparece. Mirar Cache Storage: hoy `lanzate-offline-<build>` queda (hallazgo 1); cuando se corrija debe borrarse.
14. **Safari / iOS** (si hay dispositivo): repetir 1 a 4 en Safari con la app instalada o no. Safari borra el almacenamiento de sitios sin uso: anotar si la pantalla `/offline` sigue guardada después de cerrar la app.
