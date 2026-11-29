# Etapa 2, revisión de código 1

Fecha: 2026-11-28. Rama: `feature/store-logout-mark` (sin commitear). Revisado contra `spec.md` 4.0.1 a 4.5, `tasks.md` (etapa 2) y las reglas del traspaso.

Archivos revisados: `features/auth/constants/store-session.constants.ts`, `features/auth/types/store-session.types.ts`, `features/auth/utils/store-session-response.ts`, `features/auth/utils/store-session-urls.ts`, `features/auth/actions/handle-store-logout.action.ts`, `app/auth/store-session/start/route.ts`, `features/auth/services/start-store-session.service.ts`, `features/auth/services/complete-store-session.service.ts`. Además se leyeron `store-session-request.ts`, `get-origin-from-headers.ts`, `store-session-host.ts`, la ruta `complete` y el esquema de `issue`.

## Resultado: LISTO

Sin bloqueantes ni importantes. Dos menores para el implementador y uno para el tester.

## Lo que se verificó

**La cookie de marca (4.0.1).**
- Nombre: `__Host-lz-store-logout` en https y `lz-store-logout` en http. Sale de `getStoreSessionLogoutMarkCookieName(origin)`, que usa la misma regla que el `state` (`isSecureStoreSessionOrigin`). La acción, la ruta `start` y `applyStoreSessionDecision` usan ese helper.
- Atributos al escribir (`handle-store-logout.action.ts:77-83`): `httpOnly`, `sameSite: 'lax'`, `path: '/'`, `maxAge: 604800`, `secure` solo en https. No hay `domain`, así que la cookie es del host de la tienda, y con `__Host-` otro subdominio no la puede plantar.
- Solo se escribe si `parseStoreHost(base.host)` no es `null`. En modo ruta, en la raíz (`lanzate.app`, `localhost:3000`), con `www` o en una vista previa de Vercel, no se escribe.
- El origen sale de `readStoreSessionRequestBase(await headers(), '')`, igual que en `start` (`request.headers`). El protocolo sale de `x-forwarded-proto` en los dos casos, así que el nombre que escribe la acción y el que lee `start` siempre coinciden.

**El cierre de sesión (4.4).**
- `signOut({ scope: 'local' })` no cambió. Si `signOut` da error, lanza antes de llegar a la marca: no queda cookie.
- La lectura de `headers()`, `cookies()` y el `set` están dentro de un `try/catch`. Si fallan, se loguea `[store-session] logout mark not set` sin datos y el cierre sale bien igual. Pasa así en el test actual `logout-scope.test.ts`, que no mockea `next/headers`: `headers()` falla fuera de una petición, el error se atrapa y los 13 casos pasan.
- El orden es el correcto: `signOut` → `fireLog` → marca → `revalidatePath('/')` → respuesta.
- Sigue sin parámetros. El navegador no decide ni el alcance ni la marca.

**`start` (4.3).**
- La ruta lee `request.cookies.get(name)?.value === '1'`. Cualquier otro valor (vacío, `0`, basura) da `false`.
- `choose: input.logoutMark` aparece solo en el paso 8. En los pasos 1 a 7 (host sin forma de tienda, consulta inválida, límite, tienda no visible, tienda ya logueada, sin secreto) la salida no cambia y no lleva `choose`.
- `start` no borra la marca.
- `buildStoreSessionIssueUrl` agrega `choose=1` solo si `choose` es `true`. Su otro llamador, `issue` (`issue-store-session.service.ts:86`, `thisAddress`), no lo pasa.

**`issue` no cambia.** No se tocó. `issueStoreSessionQuerySchema` no tiene `choose` y `issue` valida con `stripUnknown: true` (`issue-store-session.service.ts:54`), así que lo descarta. `parseStoreSessionIssueRedirect` (etapa 1) también lo ignora, y tiene un test para eso. Los 62 tests de `issue-store-session.service.test.ts` pasan.

**`complete` (4.5).**
- `clearLogoutMark: true` aparece solo en tres salidas: el paso 8 con la sesión de `payload.uid` ya puesta (línea 114, sin `clearStateCookie`, como antes), el paso 11 (línea 129) y el paso 14 (línea 166).
- `home(...)` no la borra, ni ninguna salida de falla: consulta inválida, `error` de `issue`, sin claves, código que no abre, host distinto, tienda no visible, cliente que falla, paso 8 sin sesión, vencido, canje que lanza o falla, y `uid` distinto. La ruta `complete` no cambió.
- Para que el paso 8 la borre hace falta que la tienda ya tenga la sesión de esa misma cuenta. Una recarga de `complete` después de cerrar sesión cae en `home(..., 'store_session_failed')` y la marca queda, que es lo correcto.

**`applyStoreSessionDecision`.** Si llega `clearLogoutMark`, borra la marca con el nombre por origen y los mismos atributos (`httpOnly`, `lax`, `/`, `secure` según el origen), con `maxAge: 0`. El borrado es independiente del `state` (los dos `Set-Cookie` pueden salir juntos). Sin el campo, la marca no se toca.

**Registros.** Solo hay un mensaje nuevo, `[store-session] logout mark not set`, sin host, sin cuenta y sin el error. No se loguea nada del `state`, del código ni del token.

**Convenciones.** Imports con `@/`, constantes en `constants/`, tipos en `types/`, comentarios en inglés. No hay Prisma ni UI nueva.

**Verificación.**
- `bunx eslint` sobre los 8 archivos: limpio.
- `bunx tsc --noEmit`: un error nuevo, en `__tests__/features/auth/store-session/start-store-session.service.test.ts:33`, porque `logoutMark` ahora es obligatorio en `StartStoreSessionInput`. No hay errores en el código de la app. Es el test que la etapa ya manda actualizar (menor 3).
- Se corrieron los tests de a un archivo (ninguno es `*.integration.test.ts`):
  - pasan sin cambios `logout-scope` (13), `start-store-session.service` (52), `store-session-response` (20), `store-session-urls` (20) e `issue-store-session.service` (62);
  - fallan, como el plan anticipaba (spec 9, revisión 1 hallazgo 2):
    - `store-session-routes`: 1 caso, porque `complete` ahora devuelve dos `Set-Cookie` y el test espera uno;
    - `complete-store-session.service`: 5 casos, porque los `toEqual` exactos de los pasos 8, 11, 11b y 14 no incluyen `clearLogoutMark: true`.

## Hallazgos

1. **menor**: `features/auth/actions/handle-store-logout.action.ts:77-83` y `features/auth/utils/store-session-response.ts:86-93`.
   - **Qué pasa:** los atributos de la marca (`httpOnly`, `sameSite`, `path`, `secure`) están escritos en dos lugares. El spec (4.0.1, último párrafo) pide que el nombre **y** los atributos salgan de un helper, para que no diverjan. Hoy el helper solo da el nombre. Coinciden, pero si alguien cambia uno y no el otro, el navegador no borra la marca: una cookie solo se pisa si el borrado tiene el mismo nombre, camino y dominio.
   - **Qué propongo:** una función `getStoreSessionLogoutMarkCookieOptions(origin, maxAge)` en `store-session-response.ts`, que usen la acción (`maxAge` = TTL) y `applyStoreSessionDecision` (`maxAge: 0`). Si se prefiere dejarlo así, queda anotado en "Lo que cambió al implementar".

2. **menor**: `features/auth/actions/handle-store-logout.action.ts:74-87`.
   - **Qué pasa:** la marca se escribe aunque no hubiera sesión antes del cierre (`authUser` `null`): `signOut` local sin sesión no da error. El único efecto es que, la próxima vez en esa tienda, `issue` va a preguntar con qué cuenta entrar (cuando exista la etapa 3). Es inocuo y el spec no lo prohíbe ("después de un `signOut` sin error").
   - **Qué propongo:** nada por ahora. Si se quiere más precisión, escribir la marca solo si `authUser` no es `null`. Lo decide el coordinador.

3. **menor (para el tester, no para el implementador)**: `__tests__/features/auth/store-session/start-store-session.service.test.ts:33`, `store-session-routes.test.ts:365` y `complete-store-session.service.test.ts` (5 casos).
   - **Qué pasa:** el error de `tsc` y los 6 casos en rojo de arriba son los cambios de tests que la etapa ya tiene listados.
   - **Qué propongo:**
     - que el helper del test de `start` reciba `logoutMark` (por defecto `false`);
     - que el test de rutas busque las cookies por nombre;
     - que los `toEqual` exactos de las salidas exitosas incluyan `clearLogoutMark: true`;
     - en el paso 11b, comprobar la salida del paso 14.

## Documentación

- `tasks.md`: casillas de la etapa 2 verificadas; `Estado: en tests`.
- `spec.md`: línea de estado al día y una línea de la etapa 2 en "Lo que cambió al implementar" (menor 1).
- `agent-os/refactor-log.md`: sin fila, porque la etapa no tiene UI.
- `agent-os/audits/*.md` y `docs/*.md`: no hay notas que esta etapa cierre (se buscó la marca, `choose` y "elegir cuenta"). La fila S1 de `agent-os/branch-plan.md` se actualiza cuando termine la etapa 3.

## Preguntas para el usuario

Ninguna.

## Archivos tocados

- `agent-os/specs/2026-11-28-store-login-context/reviews/stage-2-code-review-1.md` (nuevo)
- `agent-os/specs/2026-11-28-store-login-context/tasks.md`
- `agent-os/specs/2026-11-28-store-login-context/spec.md`
