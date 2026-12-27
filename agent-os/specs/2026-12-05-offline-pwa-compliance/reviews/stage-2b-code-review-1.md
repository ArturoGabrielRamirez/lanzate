# Etapa 2b, revisión de código, vuelta 1

Fecha: 2026-12-05. Resultado: **CON OBSERVACIONES** (sin bloqueantes ni importantes; solo menores). Estado de la etapa: `en tests`.

Verificación: `bunx tsc --noEmit` sin errores fuera de `__tests__/`. `bunx eslint` sobre los archivos: 2 errores `react-hooks/refs` en `use-navi-chat.ts:97-98` (asignar refs en render), preexistentes y fuera del cambio. `sw-handlers.test.ts` (80) y `sw-routing.test.ts` (44) siguen pasando.

## Qué se siguió con datos concretos
- Watcher sin cookie: `CLEAR_DOCS` y nada más. `clearOfflineData()` es `keepQueue: true` y no toca `lanzate_pos`: la cola no se borra por ningún camino. Con cookie `sb-*-auth-token` (entera o `.0`, `.1`; las cookies de `@supabase/ssr` no son httpOnly) no hace nada; `-code-verifier` no cuenta.
- Montado solo en `PublicShell` (`(public)/layout.tsx` y `app/not-found.tsx` para anónimos). La tienda pública no lo usa. Una persona con sesión en el 404 ve `PrivateShell`, sin watcher.
- `send-service-worker-message`: `getRegistration()` evita el `ready` colgado. `OfflineBootstrap` espera `registerServiceWorker()` antes de mandar `SET_OWNER`/`PRECACHE_DOCS`, así que no pierde el primer mensaje.
- `/offline` no está en `PROTECTED_ROUTES` (proxy no redirige) y el layout `(offline)` no pide sesión ni llama al servidor. `classifyRequest` ignora `/es/offline` (no es permitida ni privada), así que nunca se sirve como copia de otra página por esa vía.
- Pantalla servida: solo `isOfflinePagePath(chosen) && offlineScreen` la entrega; con `offlineScreen: false` devuelve `null`. No escribe `meta/serve` (no cuenta como "copia guardada"). `PRECACHE_DOCS` ya aceptaba la ruta.
- Fallback `stores/<sub>` a `operations`: pide `readOwner()` y la copia de esa misma tienda; solo se guardan tiendas propias del dueño, un empleado cae a la pantalla.
- i18n: `offline.page.title/description/retry/goSell/goHome` existen en es y en. Sin duplicados.

## Hallazgos
1. **menor**, `messages/es.json:5333-5334` y `en.json`: `offline.page.notSaved` y `noDataYet` no se usan en la 2b (el plan los usa en la 6). Dejarlos está bien, pero anotarlo para que la 6 no los vuelva a agregar.
2. **menor**, `features/offline/utils/sw-routing.ts` (`storeHomeToOperationsPath`): usa punto y coma y el resto del archivo no. Alinear.
3. **menor**, falta el registro escrito de la auditoría de hidratación (la tarea pide anotar la lista). Lo que verifiqué: del shell privado, solo `ai-assistant` llamaba acciones al montar (`fetchQuota`, `useNaviStores`, `navi-chat-card`), las tres ahora con `catch`. La campanita llama acciones solo al hacer clic; `user-avatar-container`, `mp-reauth-alert-banner` son de servidor; `operations-onboarding-auto-start` y el checklist no llaman acciones. La lista queda en `spec.md`, "Lo que cambió al implementar".
4. **menor**, sin tests todavía de lo nuevo (los escribe el tester): `offline-page-content`, `offline-session-watcher`, `clear-offline-data`, `has-supabase-session-cookie`, `storeHomeToOperationsPath`, y casos del worker (sin copia y red caída sirve `/offline`; tiempo vencido sin copia espera la red y cae a la pantalla si falla; `stores/<sub>` sirve `operations`; la pantalla no escribe `meta/serve`), `send-service-worker-message` sin registro devuelve `null`, y las tres correcciones de `ai-assistant` (la acción rechaza: no tira).
5. **menor, a probar a mano:** la pantalla se entrega con la URL de otra página (por ejemplo `/es/profile`). Verificar en el navegador que hidrata sin recargar solo ni mostrar `error.tsx`, y que "Reintentar" recarga esa URL.

## Documentación
- `tasks.md`: Estado en `en tests`; nota de lo arrastrado de la 2a; tarea nueva en la etapa 3 (precarga del inicio del empleado).
- `spec.md`: cuatro líneas en "Lo que cambió al implementar".
- `refactor-log.md`: sin fila (la pantalla usa solo componentes globales existentes). Sin notas de `audits/` ni `docs/` afectadas.

## Preguntas para el usuario
Ninguna.

## Archivos tocados por la revisión
`agent-os/specs/2026-12-05-offline-pwa-compliance/tasks.md`, `.../spec.md`, `.../reviews/stage-2b-code-review-1.md`.
