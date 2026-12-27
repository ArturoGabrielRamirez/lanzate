# Etapa 2a: revisión de código, vuelta 1

Fecha: 2026-12-05. Resultado: **LISTO** (sin bloqueantes ni importantes; 4 observaciones menores). Estado de la etapa: `en tests`.

## Verificación

- `bunx tsc --noEmit`: sin errores en `features/offline/**`, `scripts/build-service-worker.ts` ni `private-shell.tsx`.
- `bunx eslint` sobre los archivos de la etapa: limpio.
- `bun scripts/build-service-worker.ts` contra el `.next` existente: escribe `public/sw.js` (21 KB, build `9FBNKelGvkuFOntD3XJwU`, 291 archivos a precargar); `__BUILD_ID__` y `__PRECACHE_MANIFEST__` quedan reemplazados. `public/sw.js` no aparece en `git status` (ignorado).
- Nada de Prisma, ni de `createPosOrderAction` y compañía, ni de `next.config.ts`, `vercel.json` o dependencias. `proxy.ts` no se tocó en esta etapa (ya excluía `sw.js`). No hay textos de interfaz nuevos (sin `messages/*.json`) ni UI nueva (sin fila en `refactor-log.md`).

## Revisión del comportamiento (con datos concretos)

- **Redirección y sesión vencida:** navegación a `/dashboard` sin idioma o con sesión vencida: `fetch(event.request)` devuelve `opaqueredirect`, `isCacheableDocumentResponse` la descarta y se entrega tal cual. Bien. Un 200 con `redirected` o un 404 tampoco se guardan.
- **Red lenta (6 s):** gana el temporizador, se sirve lo guardado y la petición sigue; si vuelve tarde se guarda pasando por `storeDocument` (que revisa la generación). Sin nada guardado: `Response.error()`, como se planeó.
- **Generación de `docs`:** `storeDocument` compara antes del `arrayBuffer`, después y tras `caches.open`, justo antes del `put`. `precacheDocs` compara al empezar cada URL y tras el `fetch`. `clearDocs` y `setOwner` con otro dueño suben el contador antes de borrar. Cubre "precarga en vuelo y `CLEAR_DOCS`" y "navegación en vuelo y `CLEAR_DOCS`".
- **`GET_SERVE_INFO`:** una entrada por cliente, escrita con `waitUntil` y esperada (`await write`) antes de devolver la navegación; poda al pasar de 10. No se anota la pantalla `/offline`. Sin `resultingClientId` responde `fromCache: false`.
- **Tienda pública y POST/RSC:** `classifyRequest` ignora todo lo que no es GET del mismo origen, `RSC`/`_rsc`, `/api`, `/auth`, login, `/s/` y `/sw.js`. `/stores/**` solo de red (`document-private`).
- **Mensajes:** `PRECACHE_DOCS` rechaza URLs de otro origen o fuera de la lista permitida (`not-allowed`); un mensaje desconocido o mal formado no rompe el worker.
- **Escrituras:** la etapa no escribe ningún modelo de base de datos ni toca la cola. Los únicos "caminos de escritura" nuevos son las cachés `lanzate-*`, todas pasan por `storeDocument`, `writeOwner`, `writeServeEntry`, `handleStatic` o `refreshImage`.
- **Desarrollo:** `OfflineBootstrap` desregistra el worker y borra solo cachés `lanzate-*` si `NODE_ENV !== 'production'`.

## Hallazgos

1. **menor** | `eslint.config.mjs:12-18` y `:117` | `bun lint` es `eslint . --fix` y la configuración no ignora `public/sw.js`. Después de un `bun run build` ese archivo generado y minificado da 7 advertencias (`no-unused-expressions`) y `--fix` podría reescribirlo. No hay errores, pero ensucia la salida. Propone: agregar `public/sw.js` a `globalIgnores` (y al `ignores` de la línea 117). Es un cambio de una línea fuera de la lista de archivos de la etapa; el coordinador decide si lo hace el implementador.
2. **menor** | `features/offline/components/offline-bootstrap.tsx:78-84` | Cada carga completa del área privada pide `getUserStoresAction` y manda `PRECACHE_DOCS` con hasta 6 páginas (se renderizan en el servidor). No hay intervalo mínimo. El plan lo resuelve en la etapa 3 (`PRELOAD_MIN_INTERVAL_MS`, 6 h) y en 2a es lo que pedía `tasks.md`; se anota para no olvidar que la 3 tiene que cortarlo (y que la 2a no conviene desplegarla sola).
3. **menor** | `features/offline/components/offline-bootstrap.tsx:59-62,91-94` | Si el efecto se limpia (cambio de idioma) mientras `registerServiceWorker()` sigue pendiente, `stopUpdateChecks` se asigna después del cleanup y el `setInterval` y el listener de `visibilitychange` quedan sin limpiar. Efecto real casi nulo (el chequeo es idempotente), pero conviene que `run` llame `stopUpdateChecks?.()` si `cancelled` ya era verdadero al volver del `await`.
4. **menor** | `features/offline/components/offline-bootstrap.tsx:21,24` | `getUserStoresAction(5)` trae las 5 primeras tiendas y recién después se filtran las de rol `OWNER`; con 5 o más tiendas de empleado antes que las propias, no se precarga ninguna `operations`. Es un caso raro y la etapa 3 reemplaza esta lista por `getOfflineSessionAction`; no hace falta corregirlo ahora.

Notas sin acción (ya conocidas en el plan): con `getQueueOwnerId()` en `null` (token vencido sin red) no se manda `SET_OWNER`; lo resuelve la etapa 3. La limpieza al cerrar sesión es de la 2b: la 2a no se despliega sola.

## Preguntas para el usuario

Ninguna.

## Documentación actualizada

- `tasks.md`: estado de la etapa 2a en `en tests`; todas las casillas verificadas contra el código (las 11 tareas están hechas).
- `spec.md`, "Lo que cambió al implementar": 4 líneas nuevas (archivo extra `send-service-worker-message.ts`, `SET_OWNER` sin dueño previo, cabeceras al guardar, sin `/offline` ni `/new-sale`).
- `refactor-log.md`: sin cambios (no hay UI). `agent-os/audits/*.md` y `docs/*.md`: no citan nada que esta etapa cierre.
