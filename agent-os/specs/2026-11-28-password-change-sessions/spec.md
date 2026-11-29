# Cambiar la contraseña cierra las otras sesiones: diseño técnico

Rama: `feature/password-change-close-sessions` (desde `dev` v0.111.15). Requisitos: `planning/requirements.md` (decisiones de Arturo del 2026-11-28, sin preguntas abiertas). Es la «etapa 4» opcional del traspaso de sesión a las tiendas (`../2026-11-26-store-session-handoff/`, decisión T18, propuesta 4.5).

## 1. Resumen

- Después de un `updateUser({ password })` **exitoso**, el cambio de contraseña del perfil (`handleChangePasswordAction`) y «olvidé mi contraseña» (`handleResetPasswordAction`) llaman a `supabase.auth.signOut({ scope: 'others' })` con el mismo cliente.
- Una función chica compartida, `closeOtherSessionsService`, hace la llamada, atrapa cualquier falla, deja un log fijo y devuelve `true` o `false`. Las dos acciones la usan, así el `try/catch` y el log no se duplican.
- Si cerrar las otras sesiones falla, la acción **no falla** (la contraseña ya cambió): devuelve éxito con el mensaje corto de siempre. Si sale bien, devuelve el mensaje nuevo que avisa del cierre.
- Cambian dos textos de éxito y se suman dos (los cortos, para el caso de falla), en español e inglés.
- **No** se construye: migración, variables de entorno, cambios en `proxy.ts`, `lib/supabase/*` ni el traspaso de sesión; nada en `handle-setup-password`, en los tres logouts ni un botón «cerrar en todos los dispositivos».

## 2. Estado del código de partida

| Qué | Dónde | Qué cambia |
|---|---|---|
| Cambio de contraseña del perfil: `requireAuth`, `signInWithPassword(currentPassword)`, `updateUser({ password })`, `fireLog`, `revalidatePath`, `formatSuccess(PASSWORD_CHANGE)` | `features/auth/actions/handle-change-password.action.ts:55-97` (el `updateUser` está en `:76`, el `fireLog` en `:86`, el éxito en `:95`) | Tras el `updateUser` correcto (`:83`), cerrar las otras sesiones y elegir el mensaje |
| «Olvidé mi contraseña»: `updateUser`, `getUser`, `ensureDbUserService` (con try/catch propio), `fireLog`, `formatSuccess(PASSWORD_RESET)` | `features/auth/actions/handle-reset-password.action.ts:52-103` (`updateUser` en `:60`, `ensureDbUserService` en `:87`, éxito en `:101`) | Tras el `updateUser` correcto (`:67`) y **antes** de `getUser`, cerrar las otras sesiones; elegir el mensaje |
| Claves de éxito | `features/auth/constants/messages.ts:15` (`PASSWORD_RESET`) y `:20` (`PASSWORD_CHANGE`) | Se suman `PASSWORD_CHANGE_SHORT` y `PASSWORD_RESET_SHORT` |
| Textos | `messages/es.json:560` y `:565`; `messages/en.json:556` y `:561` (`auth.success.passwordReset`, `auth.success.passwordChange`) | Cambian los dos textos y se suman dos claves cortas al lado |
| Quién muestra el mensaje | `features/global/components/form/Form.tsx:156-161` (`translateMessageKey(response.message, …)` en el `toast`); lo usan `ChangePasswordForm.tsx:46` y `PasswordResetForm.tsx:58` | Nada: la clave que devuelve la acción es la que se traduce. El `successMessage` de los formularios es solo el respaldo si la acción no trae mensaje |
| Patrón de servicio que recibe el cliente de Supabase | `features/auth/services/ensure-db-user.service.ts:47` (recibe `supabase`, hace `signOut` en `:103`) | Mismo estilo para el servicio nuevo |
| Barril de servicios | `features/auth/services/index.ts:6-10` | Se suma el export del servicio nuevo |
| Cliente de servidor | `lib/supabase/server.ts:29-54` | **No cambia** |
| Los otros `signOut` | `handle-logout.action.ts` (global), `handle-store-logout.action.ts` (`local`), `handle-switch-account-logout.action.ts`; `ensure-db-user.service.ts:103` (global) | No cambian |
| Tests que tocan estas acciones | `__tests__/features/auth/actions/security-actions.test.ts:12-42` (solo validación del esquema); `__tests__/features/auth/actions.dbtest.ts:172-196` (solo validación); `__tests__/features/auth/workflows/password-reset-flow.integration.test.tsx:68-129` (`*.integration`, **no se corre**; solo validación y un «acepta contraseña válida» que no verifica el éxito) | Ninguno cambia (ver sección 9) |

Llamadores: `handleChangePasswordAction` solo lo usa `ChangePasswordForm.tsx:46` (y el mock de `__tests__/features/auth/components/security-components.test.tsx:71`); `handleResetPasswordAction` solo lo usa `PasswordResetForm.tsx:58` y `features/auth/actions/index.ts`. No hay más caminos que escriban esta contraseña: `handle-setup-password.action.ts` queda afuera por decisión.

### 2.1 Qué hace exactamente `signOut({ scope: 'others' })` (verificado en `node_modules`)

Leído en `@supabase/auth-js` (`src/GoTrueClient.ts`, la versión instalada) y `@supabase/ssr` (`src/createServerClient.ts`), con el cliente de `lib/supabase/server.ts` (cookies por `getAll`/`setAll`, `autoRefreshToken: false`, `persistSession: true`):

1. **No borra la sesión actual ni sus cookies.** `_signOut` (`GoTrueClient.ts:2145-2175`) pide al servidor `POST /logout?scope=others` con el access token de la sesión actual (`GoTrueAdminApi.ts:94-118`), y **solo** llama a `_removeSession()` si `scope !== 'others'` (`:2169`). Como no se llama a `_removeSession`, no hay evento `SIGNED_OUT` (lo dice el comentario de `:2135`) y el cliente de `@supabase/ssr` no escribe cookies: su `onAuthStateChange` (`createServerClient.ts:185-210`) solo vuelca el almacenamiento a las cookies en `SIGNED_IN`, `TOKEN_REFRESHED`, `USER_UPDATED`, `PASSWORD_RECOVERY`, `SIGNED_OUT` y `MFA_CHALLENGE_VERIFIED`. La sesión actual queda igual.
2. **Qué token usa.** `_signOut` abre `_useSession` → `__loadSession` (`:1558-1700`), que lee la sesión del almacenamiento del cliente. En el servidor ese almacenamiento mira primero lo que el propio cliente acaba de guardar en memoria (`setItems`, `cookies.ts:317-320`) y después las cookies. Por eso, en el cambio del perfil, después de `signInWithPassword` usa el access token de la **sesión nueva** que creó la reautenticación, no el de la cookie vieja. El servidor de Supabase revoca todas las sesiones de la cuenta **menos la del token que recibe**.
   - Consecuencia en el perfil: la sesión que traía este navegador antes de reautenticar (la de `requireAuth`) es ahora una «otra» sesión y se revoca. No molesta: las cookies de la respuesta ya llevan la sesión nueva (esto ya pasa hoy, con el `SIGNED_IN` de `signInWithPassword`).
3. **Si no hay sesión**, `_signOut` no lanza y **no devuelve error**: sin `accessToken` se salta la llamada y devuelve `{ error: null }` (`:2153-2173`). Es un **no-op silencioso**. En estos dos caminos no puede pasar, porque `updateUser` ya tuvo éxito (sin sesión devuelve `AuthSessionMissingError`), pero la comprobación por «sin error» no prueba que algo se cerró.
4. **Errores del servidor que se tragan.** Una respuesta 401, 403 o 404 de `/logout` **no** se devuelve como error (`:2157-2167`), porque el SDK las toma como «ya está cerrada». Para `others` eso significa que, si el access token estuviera vencido o inválido, la llamada «sale bien» sin cerrar nada. Precisión (revisión 2): si la sesión **propia** ya no existe cuando llega el `/logout` (por ejemplo, otro cambio de contraseña a la vez que la revocó), GoTrue responde 403 con código `session_not_found`; `_request` lo convierte en `AuthSessionMissingError` (`lib/fetch.ts:95-99`), que **no** es `AuthApiError`, así que el filtro de `:2157-2167` no lo traga: `signOut` devuelve `{ error }` y el servicio sale por la primera rama con `false`, sin llegar al `getUser`. Lo que el filtro sí traga son los `AuthApiError` con 401 (token inválido o vencido), 404 (usuario borrado) o 403 con otro código, y un `session_not_found` de una respuesta sin código. Esos los detecta el `getUser()` con el mismo cliente (`GoTrueClient.ts:1729-1771`): sirve de resguardo barato (4.1). Lo que no se puede verificar desde la acción son las **otras** sesiones; eso lo cubre la prueba manual.
5. **Token recién renovado.** `__loadSession` refresca el token si está por vencer (`:1649-1700`); si pasa, dispara `TOKEN_REFRESHED` y el cliente escribe las cookies nuevas, y la llamada sigue con el token nuevo (misma `session_id`, así que sigue siendo «la actual»). Es el caso de la sesión de recuperación del reset si el enlace tiene un rato. No cierra la actual.
6. **Qué lanza y qué devuelve.** Una falla de red o un 5xx vuelve como `{ error }` (el `_request` los convierte en `AuthError`); un `scope` inválido lanzaría (no aplica, es fijo). Aun así el servicio atrapa también lo que se lance, porque nada de esto puede tumbar una acción cuya contraseña ya cambió.

**Resumen del riesgo:** `others` no cierra la sesión actual por diseño del SDK. Los riesgos reales son otros: (a) pasar por error otro `scope` (por eso el valor va escrito en el servicio, sin parámetro, y un test lo fija); (b) llamar al cliente equivocado (por eso el servicio recibe el **mismo** `supabase` de la acción); (c) el no-op silencioso del punto 4, que solo se descarta con la prueba manual con dos navegadores.

## 3. Modelo de datos

Sin cambios. Sin migración, sin índices, sin `onDelete`. Sin variables de entorno nuevas.

## 4. Reglas del servidor

### 4.1 `closeOtherSessionsService` (nuevo)

Archivo: `features/auth/services/close-other-sessions.service.ts` (se exporta también desde `features/auth/services/index.ts`; las acciones lo importan por la ruta directa, como `ensure-db-user.service.ts` importa `create-user.service`).

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Closes every session of this account except the one `supabase` is using.
 * Returns true when Supabase answered without error, false when it failed.
 * Never throws: the caller has already changed the password.
 */
export async function closeOtherSessionsService(supabase: SupabaseClient): Promise<boolean> {
  try {
    const { error } = await supabase.auth.signOut({ scope: 'others' });
    if (error) {
      console.error('[closeOtherSessionsService] Could not close the other sessions');
      return false;
    }
    // signOut swallows some 401/403/404 (AuthApiError), so "no error" is not
    // proof: if our own session is gone, getUser() fails. Same client, same cookies.
    const { error: userError } = await supabase.auth.getUser();
    if (userError) {
      console.error('[closeOtherSessionsService] Could not close the other sessions');
      return false;
    }
    return true;
  } catch {
    console.error('[closeOtherSessionsService] Could not close the other sessions');
    return false;
  }
}
```

- **Entrada:** el cliente de la acción. Sin esquema Yup (no hay datos del usuario). El `scope` está escrito dentro y no es parámetro.
- **Permisos:** ninguno propio; solo se llama desde una acción que ya cambió la contraseña de la sesión actual.
- **Transacción y bloqueos:** no hay base de datos. La atomicidad es la de Supabase (revoca las sesiones en su servidor). Dos cambios de contraseña a la vez no se estorban: ambos revocan «las otras» y cada uno conserva la suya; gana el último `updateUser`.
- **Efectos:** ninguno propio (el `fireLog` de la acción no cambia; no se agrega un tipo de actividad nuevo). El log fijo no lleva datos: ni correo, ni id, ni el objeto de error (decisión ✅ 10.1).
- **Errores:** no devuelve claves de mensaje; la acción decide el texto.

### 4.2 `handleChangePasswordAction` (cambia)

Orden nuevo, el resto igual:

1. validar con `changePasswordSchema`;
2. `requireAuth()`;
3. `createClient()`;
4. `signInWithPassword` (si falla: error `INVALID_CREDENTIALS`, **sin** llamar al cierre);
5. `updateUser({ password })` (si falla: error `GENERIC_ERROR`, **sin** llamar al cierre);
6. **nuevo:** `const othersClosed = await closeOtherSessionsService(supabase)`;
7. `fireLog` `PASSWORD_CHANGE`; `revalidatePath('/profile/password')`;
8. `formatSuccess(othersClosed ? AUTH_SUCCESS_MESSAGES.PASSWORD_CHANGE : AUTH_SUCCESS_MESSAGES.PASSWORD_CHANGE_SHORT, null)`.

- **Entrada, permisos, bloqueos:** sin cambios (`changePasswordSchema`; usuario autenticado; sin transacción de base).
- **Por qué el cierre va antes del `fireLog`:** no hay motivo de orden fuerte (el `fireLog` no espera), pero así el cierre queda pegado al `updateUser` y el log no puede retrasarlo. El `fireLog` sigue siendo «dispara y sigue».
- **Errores:** los mismos dos de hoy. El cierre fallido **no** es un error.

### 4.3 `handleResetPasswordAction` (cambia)

Orden nuevo:

1. validar con `resetPasswordSchema`;
2. `createClient()`;
3. `updateUser({ password })` (si falla: `GENERIC_ERROR`, sin cierre);
4. **nuevo, aquí:** `const othersClosed = await closeOtherSessionsService(supabase)`;
5. `getUser()` y `ensureDbUserService(supabase, authUser)` con su `try/catch` actual, sin tocar;
6. `formatSuccess(othersClosed ? PASSWORD_RESET : PASSWORD_RESET_SHORT, null)`.

**Por qué antes de `getUser`/`ensureDbUserService` y no después:**

- Lo que importa por seguridad es cerrar las otras sesiones; no tiene que depender de que la fila `users` se resuelva.
- Si `ensureDbUserService` falla en su autocuración, hace `supabase.auth.signOut()` **global** (`ensure-db-user.service.ts:103`): cierra también la sesión actual y todas las demás. Si el cierre de otras fuera **después**, ese `signOut` ya habría dejado al cliente sin sesión y `others` sería el no-op del punto 2.1.3: no pasa nada malo, pero no aportaría. Antes es más simple de razonar: «el cambio de contraseña cierra las otras» vale siempre; el global posterior solo cierra de más en un caso que ya hoy cierra la sesión.
- Mismo cliente en los tres pasos, como pide el comentario de `:69-72`.
- Un `ensureDbUserService` lento no deja las otras sesiones abiertas más tiempo del necesario.

El mensaje de éxito en este camino no cambia cuando `ensureDbUserService` falla: la contraseña cambió, y las otras sesiones se cerraron si `othersClosed` es `true`.

- **Sesión actual en el reset:** es la de recuperación que creó el enlace del correo; `others` la conserva. Después `PasswordResetForm` redirige a `/login` (`PasswordResetForm.tsx:59`); eso no cambia.
- **Permisos, errores:** los de hoy.

### 4.4 Mensajes

`features/auth/constants/messages.ts`: se suman, junto a las claves hermanas, `PASSWORD_CHANGE_SHORT: "auth.success.passwordChangeShort"` y `PASSWORD_RESET_SHORT: "auth.success.passwordResetShort"`.

| Clave | es (nuevo / cambia) | en |
|---|---|---|
| `auth.success.passwordChange` (cambia) | `Contraseña actualizada. Cerramos tus otras sesiones por seguridad.` | `Password updated. We signed you out of your other sessions for security.` |
| `auth.success.passwordReset` (cambia) | `Contraseña restablecida. Cerramos tus otras sesiones por seguridad. Ya podés iniciar sesión.` | `Password reset. We signed you out of your other sessions for security. You can now log in.` |
| `auth.success.passwordChangeShort` (nueva; el texto de hoy de `passwordChange`) | `Contraseña cambiada exitosamente` | `Password changed successfully` |
| `auth.success.passwordResetShort` (nueva; el texto de hoy de `passwordReset`) | `Contraseña restablecida exitosamente. Ya podés iniciar sesión.` | `Password reset successfully. You can now log in.` |

(Los textos de hoy en `es.json:565` tienen «Contrasena» sin tilde y `:560` «sesion»; las claves cortas nuevas salen corregidas.)

## 5. Cambios en código existente

| Archivo | Cambio | Por qué |
|---|---|---|
| `features/auth/services/close-other-sessions.service.ts` | **Nuevo**, ver 4.1 | Un solo lugar para el `signOut('others')`, el `try/catch` y el log |
| `features/auth/services/index.ts` | Sumar `export { closeOtherSessionsService } …` | Convención del barril |
| `features/auth/actions/handle-change-password.action.ts` | Import del servicio; llamada tras el `updateUser`; elegir clave de éxito; actualizar el JSDoc (paso nuevo) | 4.2 |
| `features/auth/actions/handle-reset-password.action.ts` | Ídem; llamada entre el `updateUser` y el `getUser`; JSDoc | 4.3 |
| `features/auth/constants/messages.ts` | Las dos claves `*_SHORT` | 4.4 |
| `messages/es.json`, `messages/en.json` | Dos textos cambian, dos claves nuevas, junto a `passwordReset`/`passwordChange` | 4.4; el test `__tests__/features/global/messages-parity.test.ts` exige paridad |

**Caminos de escritura de contraseñas recorridos:** perfil (`handle-change-password`), recuperación (`handle-reset-password`), alta de contraseña de cuentas de Google (`handle-setup-password`, **fuera de alcance**), registro (`handle-signup`, crea la cuenta, no cambia una contraseña existente). No hay más `updateUser({ password })` (`Grep` en `features/`). No se tocan pagos, reembolsos ni órdenes. No se toca `app/auth/callback` ni `proxy.ts`.

## 6. Interfaz

Sin pantallas ni componentes nuevos. El aviso es el toast de éxito que ya muestra `Form` con la clave que devuelve la acción (`Form.tsx:156-161`); no hay estados vacío/cargando/error nuevos ni atajos. Los dos formularios (`ChangePasswordForm`, `PasswordResetForm`) no cambian; sus `successMessage` quedan como respaldo.

- En el reset, el toast aparece y la persona es redirigida a `/login`; el texto nuevo es algo más largo, pero el toast de `sonner` lo muestra completo.
- Textos nuevos: los de 4.4.

## 7. Permisos

Sin permisos nuevos. El cambio de contraseña pide sesión (`requireAuth`); el reset exige la sesión de recuperación (la valida Supabase en `updateUser`). Ninguno usa permisos de tienda ni de empleado.

## 8. Sin conexión, concurrencia y casos borde

| Caso | Qué pasa | Dónde se maneja |
|---|---|---|
| `signOut('others')` devuelve error (red, 5xx) | Se loguea la línea fija, la acción responde éxito con el mensaje corto (no se puede asegurar que se cerraron) | `closeOtherSessionsService` devuelve `false`; las acciones eligen la clave `*_SHORT` |
| `signOut` lanza una excepción | Igual que arriba | `catch` del servicio |
| Reautenticación o `updateUser` fallan | No se llama al cierre; mismos errores de hoy | Orden de 4.2 y 4.3 |
| La sesión propia ya no existe al llegar el `/logout?scope=others` (`session_not_found`) | `signOut` devuelve `AuthSessionMissingError`: el servicio devuelve `false` (primera rama) y sale el mensaje corto. Las cookies de esta respuesta no se tocan: le quedan las de una sesión revocada y `proxy.ts` lo manda al login en el próximo pedido | `closeOtherSessionsService` (4.1, 2.1.4) |
| `/logout?scope=others` responde 401, 404 o 403 con otro código (el SDK lo traga como éxito) | El `getUser()` posterior falla: `false` y mensaje corto. Si el error es `AuthSessionMissingError`, `getUser()` también **borra la sesión y las cookies de esta respuesta**: en el perfil la persona ve el toast corto y el `revalidatePath` la lleva al login; en el reset, el `getUser()` de la acción devuelve sin `authUser`, se saltean `ensureDbUserService` y **no se registra `PASSWORD_RESET_COMPLETE`**, y la persona va a `/login` igual. No es un bug: la sesión ya estaba muerta. Un error de red o 5xx en `getUser()` no borra nada (falso negativo: sale el mensaje corto) | `closeOtherSessionsService` (4.1, 2.1.4) |
| Código del traspaso emitido antes del cambio y canjeado después | Crea una sesión de tienda nueva que `others` no cerró. El código dura 60 s (`STORE_SESSION_CODE_TTL_MS`) y está atado a la cookie de estado del navegador que lo pidió | Riesgo aceptado, no pide código |
| Navegador A cambia la contraseña con el navegador B abierto | B queda revocado: su próximo pedido a Supabase (refresh o `getUser`) lo manda a login. El access token de B (JWT) puede seguir valiendo hasta que venza (por defecto 1 hora), pero `proxy.ts` y las acciones consultan al servidor | Supabase; `requireAuth` usa `getUser` |
| Tienda abierta con sesión de traspaso | Se cierra también (es otra sesión de la misma cuenta); la persona toca «Iniciar sesión» una vez | Decisión ✅ de requisitos §3 |
| Otra pestaña del **mismo** navegador con cookies viejas (perfil) | Las cookies nuevas ya viajaron en la respuesta; la pestaña las usa al próximo pedido. Si justo hizo un pedido con la cookie vieja en el medio, ese pedido falla y se la manda a login | Ventana de milisegundos, aceptada |
| Dos cambios de contraseña a la vez desde dos navegadores | El `others` del primero revoca la sesión del segundo; el `signOut` del segundo devuelve `AuthSessionMissingError` (`session_not_found`): ve el mensaje corto, no el de «cerramos tus otras sesiones». Queda abierta la sesión del que cerró primero | `getUser()` del servicio; sin bloqueo |
| El token de recuperación del reset está por vencer | `__loadSession` lo renueva antes del `signOut` y escribe cookies nuevas; sigue siendo la sesión actual | 2.1.5 |
| `ensureDbUserService` falla en el reset | Hace `signOut()` global (cierra todo, como hoy); el cierre de otras ya se había hecho | 4.3 |
| Sin conexión del lado del navegador | `Form` ya muestra el error del `toast`; la acción no llega al servidor y nada cambia | `Form.tsx:163-166` |

## 9. Tests

Todos sin base de datos (`bun run test`); el cliente de Supabase es un doble, no hay red. Nada se corre contra la base real.

**Nuevos** (los escribe `feature-tester`):
- `__tests__/features/auth/services/close-other-sessions.service.test.ts`: llama exactamente una vez a `signOut` con `[{ scope: 'others' }]` (fija el alcance: nunca `global` ni `local`, ni sin argumentos); devuelve `true` sin error; devuelve `false` y deja **una** línea de log fija cuando `signOut` devuelve error; devuelve `false` y no lanza cuando `signOut` lanza; el log no contiene el correo ni el objeto de error ni el id.
- `__tests__/features/auth/actions/password-sessions.test.ts` (patrón de `email-change-actions.test.ts`: `mock.module` de `@/lib/supabase/server`, de `next/cache`, de `@/features/auth/utils` con `mockBarrelExports`, de `fire-log`, y de `@/features/auth/services` con `mockBarrelExports('features/auth/services/index.ts', { ensureDbUserService })`; el servicio nuevo es el **real**):
  - perfil, éxito: orden `signInWithPassword` → `updateUser` → `signOut({ scope: 'others' })`; mensaje `auth.success.passwordChange`; un solo `signOut`;
  - perfil, falla la reautenticación: `signOut` no se llama; error `invalidCredentials`;
  - perfil, falla `updateUser`: `signOut` no se llama; error `genericError`;
  - perfil, falla `signOut`: éxito (`hasError` en `false`) con `auth.success.passwordChangeShort`, `fireLog` igual disparado;
  - reset, éxito: `updateUser` → `signOut({ scope: 'others' })` → `getUser` (servicio) → `getUser` (acción) → `ensureDbUserService`; mensaje `auth.success.passwordReset`. El doble responde a `getUser` en **todas** las llamadas (`mockResolvedValue`, nunca `mockResolvedValueOnce`: la segunda llamada devolvería `undefined` y la desestructuración `data: { user }` lanzaría). Con `signOut` fallido, `getUser` se llama una vez (solo la de la acción); en el perfil con éxito, una (la del servicio);
  - reset, el `getUser` del servicio falla: éxito con `auth.success.passwordResetShort`;
  - reset, falla `updateUser`: `signOut` no se llama;
  - reset, falla `signOut`: éxito con `auth.success.passwordResetShort`, y `ensureDbUserService` se llama igual;
  - reset, `ensureDbUserService` lanza: sigue el éxito (comportamiento de hoy) y el cierre ya se había llamado;
  - ninguna de las dos acciones llama a `signOut` sin `scope` ni con `global`.

**Siguen pasando sin cambios:** `__tests__/features/auth/actions/security-actions.test.ts` (validación, `:12-42`), `__tests__/features/auth/store-session/logout-scope.test.ts` (los logouts no cambian), `__tests__/features/auth/components/security-components.test.tsx` (mock de la acción), `__tests__/features/global/messages-parity.test.ts` (el par es/en tiene que quedar completo), `__tests__/features/auth/password-reset-handler.test.tsx`, `__tests__/features/auth/password-reset-confirm-route.test.ts`, `__tests__/features/auth/schemas/change-password-schema.test.ts`. `actions.dbtest.ts` y `password-reset-flow.integration.test.tsx` solo validan esquemas: no se tocan ni se corren acá (el segundo es `*.integration`, no se corre nunca).

Nuevo caso del servicio: `signOut` sin error y `getUser` con error → `false`, una línea de log fija y sin datos; `signOut` sin error y `getUser` sin error → `true` (y `getUser` se llama una sola vez); si `signOut` devuelve error, `getUser` no se llama. En los tests de las acciones, el doble de Supabase suma `getUser`.

Para correr (en Windows el comando de listado de `feature-pipeline.md` no imprime nada porque `Bun.Glob` devuelve `\`; normalizar las barras): `bun -e "for (const f of new Bun.Glob('**/*.test.{ts,tsx}').scanSync('.')) { const p = f.split(String.fromCharCode(92)).join('/'); if (p.includes('<filtro>') && !p.includes('node_modules')) console.log(p) }"`. Comandos exactos, después de listar que ninguno es `*.integration.*`: `bun run test auth/actions auth/services auth/store-session/logout-scope auth/components/security-components auth/password-reset-handler auth/password-reset-confirm-route auth/schemas/change-password-schema global/messages-parity` (o, uno por uno, `bun test <archivo>`). Después `bunx tsc --noEmit` y `bunx eslint` sobre los archivos tocados.

## 10. Decisiones técnicas

1. ✅ **Un servicio compartido** (`closeOtherSessionsService`) en vez de duplicar el bloque en las dos acciones. Razón: el `try/catch`, el log fijo y el `scope` van en un solo lugar y un solo test los fija. Va en `services` (no en `utils`) porque habla con Supabase Auth y recibe el cliente, como `ensureDbUserService`.
2. ✅ **Devuelve booleano, no lanza.** Razón: el éxito de la acción depende de eso (mensaje largo o corto) y nada de esto puede tumbar una acción cuya contraseña ya cambió (requisito 2).
3. ✅ **Log fijo sin datos**: una sola línea con el nombre del servicio, sin el objeto de error (puede traer el correo o el texto del servidor). Cuesta algo de diagnóstico; si hace falta, se agrega `error.status` más adelante.
4. ✅ **En el reset, el cierre va antes de `getUser`/`ensureDbUserService`** (razones en 4.3).
5. ✅ **En el perfil, el cierre va justo después del `updateUser`**, antes del `fireLog` y del `revalidatePath`.
6. ✅ **Claves cortas nuevas** (`passwordChangeShort`, `passwordResetShort`) en lugar de un mensaje dinámico con `messageValues`. Razón: son dos textos fijos y `Form` ya traduce la clave que llega; no hace falta tocar `ServerResponse`.
7. ✅ **El `scope` es fijo dentro del servicio**, sin parámetro (mismo criterio que `handleStoreLogoutAction`, `local` fijo).
8. ✅ **No se agrega un tipo de actividad nuevo** (`PASSWORD_CHANGE` y `PASSWORD_RESET_COMPLETE` ya cubren el evento; el cierre es parte de él).
9. ✅ **Se verifica que la sesión propia sigue viva** con `getUser()` en el mismo cliente tras el `signOut` sin error (decisión de Arturo, opción A de la revisión 1); `true` significa «Supabase aceptó el cierre y mi sesión sigue viva». Las **otras** sesiones no se pueden verificar desde la acción: eso lo cubre la prueba manual. Se descartó `auth.admin.signOut(token, 'others')` (obliga a sacar el token con `getSession()` y se saltea el lock del cliente).

Sin ❓ abiertos.

## 11. Coordinación con la hoja de ruta

- **Ítems de `agent-os/audits/launch-roadmap-2026-11.md`:** ninguno de la lista R-xx cubre este trabajo; no choca con R-11, R-12, R-15 ni R-16 (pagos, ventas, tienda pública). Es seguimiento de la T18 del traspaso de sesión (`../2026-11-26-store-session-handoff/tasks.md`, encabezado y propuesta 4.5), cuya etapa 3 ya está mergeada en `dev` (v0.111.14).
- **Archivos de zonas ajenas:** autenticación no es POS ni tienda pública, así que cae en la zona compartida con Horacio. Se tocan `features/auth/actions/handle-change-password.action.ts`, `features/auth/actions/handle-reset-password.action.ts`, `features/auth/services/index.ts`, `features/auth/services/close-other-sessions.service.ts` (nuevo), `features/auth/constants/messages.ts`, `messages/es.json` y `messages/en.json`. **Avisar a Horacio antes de empezar** (el traspaso exigía su revisión en todo lo de autenticación). No se tocan migraciones, permisos de empleados, `isStockTracked`, variables de entorno, `proxy.ts` ni `lib/supabase/*`.
- **Fechas:** estimación de 0,5 día en una sola etapa (ver `tasks.md`). No está en el camino de la beta (~30/11): puede salir sin este trabajo y no depende de nada. Si no entra todo, no hay etapa mínima menor: o entra completo o se deja para después de la beta; la parte de dar de baja una sesión robada no tiene versión a medias útil.

## 12. Fuera de alcance

- Agregar contraseña a una cuenta de Google (`handle-setup-password`).
- Un botón «Cerrar sesión en todos los dispositivos» (idea en `agent-os/branch-plan.md`).
- Distinguir sesiones de tienda de sesiones del panel (Supabase no ofrece ese filtro).
- Cambiar `handleLogoutAction`, `handleStoreLogoutAction`, `handleSwitchAccountLogoutAction` o el `signOut` global de `ensureDbUserService`.
- Un aviso por correo de «cambiaste tu contraseña» (no se pidió).
- Migraciones, variables de entorno, `proxy.ts`, `lib/supabase/*`, el traspaso de sesión.

## Cambios por revisión 1

1. Hallazgo 1 (importante): el servicio verifica con `getUser()` (mismo cliente) tras un `signOut` sin error y devuelve `!userError`; corregidos 2.1.4, 4.1, la fila 401/403/404 y la de dos cambios a la vez en la sección 8, y la decisión 10.9; test nuevo en la sección 9 (decisión de Arturo: opción A).
2. Hallazgo 2 (importante): el paso 4 de la prueba manual se reordena en `tasks.md`: B inicia sesión después de que A cierre sesión, y A recupera la contraseña sin cerrar sesión de nuevo.
3. Hallazgo 3: el paso 5 empieza con «B inicia sesión otra vez» (`tasks.md`).
4. Hallazgo 4: nuevo paso con una cuenta de Google: agregar contraseña no cierra B (`tasks.md`).
5. Hallazgo 5: el paso 1 abre también una tienda con sesión en el navegador A (`tasks.md`).
6. Hallazgo 6: el paso de Google se anota como la confirmación del supuesto de `requirements.md:10`.
7. Hallazgo 7: fila nueva en la sección 8 (código del traspaso en vuelo, riesgo aceptado).
8. Hallazgo 8: comando de listado normalizado para Windows y comandos exactos de los tests que siguen pasando (sección 9 y `tasks.md`).

## Cambios por revisión 2

1. Hallazgo 1 (menor): corregido el texto sobre el 403: `session_not_found` se convierte en `AuthSessionMissingError` y `signOut` ya lo devuelve como error (el servicio da `false` en la primera rama); el `getUser()` queda como resguardo de los 401/403/404 que el SDK sí traga. Ajustados 2.1.4, el comentario del código de 4.1 y las filas de la sección 8.
2. Hallazgo 2 (menor): la sección 8 dice qué pasa con las cookies cuando `getUser()` falla por sesión inexistente (se borran; perfil: termina en el login tras el toast corto; reset: no se registra `PASSWORD_RESET_COMPLETE`).
3. Hallazgo 3 (menor): en `tasks.md` el paso 5b pasa a ser el paso 0, antes del paso 1, como control; se redacta como observación y dice qué hacer en cada caso.
4. Hallazgo 4 (menor): orden completo del reset con las dos llamadas a `getUser` en la sección 9, con `mockResolvedValue` (no `Once`), y caso nuevo «reset, falla el `getUser` del servicio».
