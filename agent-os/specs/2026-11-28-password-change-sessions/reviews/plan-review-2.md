# Revisión del plan, vuelta 2

Carpeta: `agent-os/specs/2026-11-28-password-change-sessions/`. Revisé `planning/requirements.md`, `spec.md` (con la sección «Cambios por revisión 1»), `tasks.md` y `reviews/plan-review-1.md`. Lo comparé con el código de la rama y con `node_modules/@supabase/auth-js` 2.89.0 (`src/GoTrueClient.ts`, `src/GoTrueAdminApi.ts`, `src/lib/fetch.ts`, `src/lib/errors.ts`) y `@supabase/ssr` 0.8.0 (`src/createServerClient.ts`).

**Resultado: CON OBSERVACIONES.** No hay bloqueantes ni importantes. Los ocho hallazgos de la vuelta 1 están resueltos. El `getUser()` nuevo no rompe nada ni en el perfil ni en el reset. Quedan cuatro menores: dos sobre el texto del spec y dos sobre los tests y la prueba manual. Uno de ellos corrige un dato que di mal en la vuelta 1.

## 1. Cobertura de requisitos

| Requisito (`requirements.md`) | Spec | Etapa |
|---|---|---|
| §1 (línea 10) Cambiar la contraseña, por sí solo, no cierra otras sesiones (a confirmar) | §2.1 | Etapa 1, prueba manual 5b (ver hallazgo 3) |
| §3 Alcance: perfil + «olvidé mi contraseña»; no `handle-setup-password` | §1, §2 (llamadores), §5, §12 | Etapa 1 (tareas 6, 7 y 8), prueba 5b |
| §3 Tiendas: `others` también cierra las sesiones de tienda, en este navegador y en los demás | §8 (fila «Tienda abierta…») | Etapa 1, prueba manual 1 (tienda en A y en B) y 3 |
| §3 Aviso en es/en | §4.4 | Etapa 1 (tareas 3, 4 y 5), prueba 6 |
| §4.1 `signOut({ scope: 'others' })` tras un `updateUser` exitoso, mismo cliente | §2.1, §4.1, §4.2 paso 6, §4.3 paso 4 | Etapa 1 (tareas 1, 6 y 7) |
| §4.2 Si falla: no fallar, log fijo sin datos, mensaje corto | §4.1, §8, §10.2, §10.3, §10.9 | Etapa 1 (tarea 1 y tests) |
| §4.3 Solo si la contraseña cambió | §4.2 pasos 4 y 5, §4.3 paso 3 | Etapa 1 (tests de reautenticación y `updateUser` fallidos), prueba 5 |
| §4.4 Textos nuevos `passwordChange` / `passwordReset` | §4.4 | Etapa 1 (tareas 4 y 5) |
| §4.5 Sin migraciones, variables de entorno, `proxy.ts`, `lib/supabase/*` ni traspaso | §1, §3, §11, §12 | Criterio de terminado (`git diff`) |
| §4.6 Los tres logouts no cambian | §2, §12 | Criterio de terminado, `logout-scope.test.ts`, prueba 8 |

Cada requisito ✅ tiene su sección en el spec y su lugar en la etapa. El `getUser()` agregado amplía el requisito 2 en la dirección que pide: si no se puede asegurar el cierre, sale el mensaje corto. Lo decidió Arturo (opción A). No contradice nada.

## 2. Verificación de la vuelta 1

| Hallazgo v1 | Estado | Dónde |
|---|---|---|
| 1. Detectar la sesión propia revocada; fila de concurrencia | Resuelto en el diseño (`getUser()` en 4.1, decisión 10.9, test nuevo en §9). El mecanismo descrito tiene un error que vino de mi informe anterior (hallazgo 1 abajo) | `spec.md:38`, `:54-82`, `:174`, `:179`, `:203`, `:217` |
| 2. El paso 4 no probaba el reset | Resuelto: A cierra sesión y pide el correo, después B inicia sesión y entra, y recién ahí A abre el enlace. El enlace es `token_hash` con `verifyOtp` (`app/auth/confirm/route.ts:33`), no PKCE, así que abrirlo en A sirve aunque el correo se haya pedido desde otra ventana | `tasks.md:42` |
| 3. B tiene que volver a iniciar sesión en el paso 5 | Resuelto | `tasks.md:43` |
| 4. Paso con cuenta de Google | Resuelto (5b), con la salvedad del hallazgo 3 | `tasks.md:44` |
| 5. Tienda también en A | Resuelto | `tasks.md:36`, `:38` |
| 6. Supuesto de `requirements.md:10` | Resuelto: anotado en 5b | `tasks.md:44` |
| 7. Código del traspaso en vuelo | Resuelto: fila de riesgo aceptado | `spec.md:175` |
| 8. Listado en Windows y comandos exactos | Resuelto. Corrí el comando normalizado con los ocho filtros. Agarran `messages-parity`, `password-reset-confirm-route`, `password-reset-handler`, `logout-scope`, `change-password-schema`, `security-components` y los cuatro de `auth/actions` (`email-change-actions`, `email-change-status-detection`, `resend-signup-confirmation`, `security-actions`). Ninguno es `*.integration.*` ni toca la base (`email-change-actions` mockea `@/lib/prisma`). `auth/services` todavía no agarra nada: va a agarrar el test nuevo. `scripts/run-unit-tests.ts:34-46` y `:78` aceptan varios filtros y normalizan las barras | `spec.md:205`, `tasks.md:33` |

### Lo que verifiqué del `getUser()` nuevo (las preguntas del coordinador)

- **Qué hace `_getUser` con un `session_id` que ya no existe.** `GoTrueClient.ts:1729-1771`: pide `GET /user` con el access token de la sesión cargada. Si GoTrue responde con código `session_not_found`, `lib/fetch.ts:95-99` lo convierte en `AuthSessionMissingError`. El `catch` de `:1759-1765` llama entonces a `_removeSession()` y borra el `code-verifier`. `_removeSession` emite `SIGNED_OUT`, y `createServerClient.ts:185-210` vuelca los borrados a las cookies de la respuesta (`setAll` de `lib/supabase/server.ts`, que en una acción de servidor sí escribe). En resumen: **sí, devuelve error y limpia las cookies**, pero solo en ese caso. Si el error es de red o un 5xx, no se borra nada.
- **¿Afecta a la sesión actual si el usuario está vivo?** No. Si la sesión existe, `GET /user` responde 200: no hay error, no hay evento y no se escriben cookies. Corre dentro de `_acquireLock` (`:1718`), después de que `signOut` soltó el suyo, así que no se cruzan. Lo único que puede pasar con la sesión viva es un falso negativo (red o 5xx en el `getUser`): sale el mensaje corto aunque el cierre haya salido bien. Es conservador y es lo que pide el requisito 2.
- **Perfil (sesión nueva de `signInWithPassword`).** `__loadSession` lee la sesión de `setItems`, en memoria (`cookies.ts:317-320`), o sea la sesión nueva, que es la que `others` conservó. `getUser` responde 200 con ese token. No rompe nada. Si esa sesión hubiera sido revocada, las cookies quedan borradas en la respuesta. Después, `revalidatePath('/profile/password')` vuelve a pintar la página sin sesión y la persona termina en el login. Es correcto, porque su sesión ya estaba muerta, pero el spec no lo dice (hallazgo 2).
- **Reset (sesión de recuperación).** Es el mismo `getUser` que la acción ya hace hoy en `handle-reset-password.action.ts:73-75` con esa sesión, ahora hecho dos veces. Si la sesión de recuperación está viva, los dos responden igual. Si estuviera revocada, el del servicio borra la sesión. El de la acción devuelve `AuthSessionMissingError` sin ir a la red (`:1746-1748`), `authUser` queda `null` y se saltean `ensureDbUserService` y el `fireLog`. Sale `PASSWORD_RESET_SHORT` y la persona va a `/login` igual (`PasswordResetForm.tsx:59`). No rompe nada; solo se pierde la línea del registro de actividad en un caso rarísimo (hallazgo 2).
- **Orden con el `signOut()` global de `ensureDbUserService` (`ensure-db-user.service.ts:103`).** No cambia respecto de la vuelta 1: va después y sobre la misma sesión.

## 3. Hallazgos

### 1. menor: el 403 `session_not_found` no lo traga el SDK; lo devuelve `signOut` como error

- **Dónde:** `spec.md:38` (§2.1.4: «GoTrue responde 403 y el SDK lo toma como éxito»), `spec.md:69-70` (comentario del código del servicio), `spec.md:174` y `:179` (filas de la sección 8). El dato equivocado salió de mi hallazgo 1 de la vuelta 1.
- **Qué está mal.**
  - `admin.signOut` (`GoTrueAdminApi.ts:94-118`) usa `_request`, y `_request` convierte el código `session_not_found` en `AuthSessionMissingError` (`lib/fetch.ts:95-99`). Esa clase se llama `'AuthSessionMissingError'` (`lib/errors.ts:120-124`), no `'AuthApiError'`.
  - El filtro de `_signOut` (`GoTrueClient.ts:2157-2167`) solo traga los errores que cumplen `isAuthApiError(error) && status ∈ {401, 403, 404}`, y `isAuthApiError` (`errors.ts:61-63`) mira el nombre. Así que un 403 con `session_not_found` **no** se traga: `signOut` devuelve `{ error }` y el servicio sale por la primera rama (`false`) sin llegar al `getUser`.
  - En el caso de dos cambios a la vez, el resultado es el mismo que dice la fila de `:179` (el segundo ve el mensaje corto y queda abierta la sesión del primero), pero por otro camino. Tampoco se borran las cookies del segundo: le quedan las de una sesión revocada, y `proxy.ts` lo manda al login en el próximo pedido.
  - Los errores que el filtro sí traga, y que el `getUser()` detecta, son `AuthApiError` con 401 (`bad_jwt`, token inválido o vencido), 404 (`user_not_found`) o un 403 con otro código. Además, si la respuesta no trae ni `code` ni `error_code` (`fetch.ts:60-70`), `session_not_found` llega como `AuthApiError` 403 y también se traga.
- **Qué propongo.** No tocar el código: el `getUser()` sigue valiendo como resguardo barato para esos casos, y Arturo ya lo decidió. Corregir el texto:
  - en 2.1.4, «si la sesión propia ya no existe, el SDK devuelve `AuthSessionMissingError` y el servicio devuelve `false`; el `getUser()` cubre los 401/403/404 que el SDK sí traga (token inválido, usuario borrado, respuestas sin código)»;
  - en la fila de `:179`, «el `signOut` del segundo devuelve `AuthSessionMissingError`»;
  - el comentario del código (`:69-70`) ajustado en el mismo sentido;
  - en la fila de `:174`, separar los dos casos.

### 2. menor: falta decir qué pasa con las cookies cuando el `getUser()` del servicio falla por sesión inexistente

- **Dónde:** `spec.md` §8 (filas `:174` y `:179`) y §4.3.
- **Qué está mal.** Cuando `getUser()` recibe `AuthSessionMissingError`, borra la sesión y las cookies de la respuesta (`GoTrueClient.ts:1759-1765`).
  - En el perfil, la persona ve «Contraseña cambiada exitosamente» y queda sin sesión: el `revalidatePath` la lleva al login.
  - En el reset, el `getUser()` de la acción devuelve `null` y se saltean `ensureDbUserService` y el `fireLog` de `PASSWORD_RESET_COMPLETE`.
  - No es un error, porque la sesión ya estaba revocada, pero quien implemente o pruebe puede tomarlo como un bug.
- **Qué propongo.** Agregar una frase en la fila de `:174`: «el `getUser()` también borra la sesión y las cookies de esta respuesta: en el perfil la persona termina en el login; en el reset, sin `authUser`, no se registra `PASSWORD_RESET_COMPLETE`». No pide código.

### 3. menor: el paso 5b da por hecho un resultado que puede no darse, y es el único control del paso 1

- **Dónde:** `tasks.md:35` («es la que confirma 2.1.4: que `others` cierra de verdad») y `tasks.md:44` (5b, «Esperado: … B sigue con sesión»).
- **Qué está mal.**
  - Que `updateUser({ password })` no revoque las otras sesiones no se puede leer en `node_modules`. Es del lado del servidor de GoTrue. La revisión 2 del traspaso (`../2026-11-26-store-session-handoff/reviews/plan-review-2.md:153`) ya dejó anotado que «GoTrue suele revocar las demás sesiones al cambiar la contraseña», y la prueba opcional de la etapa 3 que lo iba a medir no quedó registrada.
  - Si GoTrue las revoca, el paso 1 pasa con o sin el código nuevo y no prueba `others`. Además, el 5b «falla» (B queda afuera) sin que haya un bug, y alguien podría intentar «arreglar» `handle-setup-password`, que está fuera de alcance.
- **Qué propongo.**
  - Correr el 5b **antes** del paso 1, como control.
  - Redactar su resultado como observación: «anotar si B sigue con sesión».
  - Agregar qué hacer en cada caso. Si B sigue con sesión, el supuesto se confirma y el paso 1 prueba `others`. Si B queda afuera, GoTrue ya revoca al cambiar la contraseña: el paso 1 no distingue y se avisa a Arturo y a Horacio. La llamada a `others` igual sirve como defensa y no hace falta tocar `handle-setup-password`.

### 4. menor: el doble de Supabase de los tests del reset recibe dos `getUser`

- **Dónde:** `spec.md:195` y `:203`; `tasks.md:31-32`.
- **Qué está mal.**
  - En el reset con éxito, `getUser` se llama dos veces: una en el servicio y otra en la acción (`handle-reset-password.action.ts:73-75`). El orden escrito en el spec («`updateUser` → `signOut` → `getUser` → `ensureDbUserService`») muestra una sola llamada.
  - Si el doble usa `mockResolvedValueOnce`, la segunda llamada devuelve `undefined`. La desestructuración `data: { user }` lanza un `TypeError` y `actionWrapper` lo convierte en error: el test falla por el doble, no por el código.
  - En el reset con `signOut` fallido, `getUser` se llama **una** vez (solo la de la acción). En el perfil con éxito, también una.
- **Qué propongo.**
  - Escribir el orden del reset como `updateUser` → `signOut({ scope: 'others' })` → `getUser` (servicio) → `getUser` (acción) → `ensureDbUserService`, y pedir que el doble responda a `getUser` en todas las llamadas (`mockResolvedValue`).
  - Opcional: sumar el caso «reset, el `getUser` del servicio falla → `PASSWORD_RESET_SHORT`».

## 4. Lo que no encontré

- No hay caminos nuevos que escriban la contraseña. Los llamadores de las dos acciones no cambiaron.
- Las líneas citadas coinciden: `handle-change-password.action.ts:55-97/76/83/86/95`, `handle-reset-password.action.ts:52-103/60/67/87/101`, `ensure-db-user.service.ts:47/103`, `messages.ts:15/20`, `es.json:560/565`, `en.json:556/561` y `Form.tsx:156-161`.
- El servicio nuevo se importa por su ruta directa. Así, el `mockBarrelExports('features/auth/services/index.ts', …)` del test de acciones no lo reemplaza, y el test usa el servicio real, como pide el spec.
- Sin modelo de datos, permisos nuevos ni bloqueos de base: los puntos 4 a 6 de la guía no aplican.
- La simplicidad está bien. El único agregado es el `getUser()`, que el usuario decidió.

## 5. Conclusión

**CON OBSERVACIONES.** Los cuatro hallazgos son menores. Los cuatro se arreglan con texto en `spec.md` y `tasks.md`, sin cambiar el diseño ni el código propuesto. Se puede pasar a implementar.
