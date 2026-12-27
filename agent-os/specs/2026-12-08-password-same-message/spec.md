# Diseño técnico: mensaje claro cuando la contraseña nueva es igual a la actual

Rama `fix/password-change-clear-message` (desde `dev` v0.115.1). Requisitos en `planning/requirements.md`. Una sola etapa. Zona compartida: avisar a Horacio (autenticación; el traspaso exigía su revisión en todo lo de autenticación, ver `../2026-11-28-password-change-sessions/spec.md:226`): este trabajo toca archivos de `features/auth/`.

## 1. Resumen

- **Perfil:** si la contraseña nueva es igual a la actual que la persona escribió en el mismo formulario, el esquema Yup la rechaza con el mensaje claro, en el campo, **antes** de reautenticar, de llamar a Supabase y de cerrar sesiones o registrar actividad.
- **Respaldo en el perfil y recuperación por correo:** si `updateUser` falla con `error.code === 'same_password'`, el perfil muestra el mensaje claro y la recuperación el mensaje neutro. Cualquier otro error sigue siendo `GENERIC_ERROR`.
- Claves nuevas en `AUTH_ERROR_MESSAGES`, `AUTH_VALIDATION_MESSAGES` y en `messages/es.json` / `messages/en.json`.
- **No se construye:** historial de contraseñas, bloqueos, listas filtradas, cambios en `SetupPasswordForm`, migraciones ni variables de entorno. No cambia el cierre de otras sesiones ni la reautenticación.

## 2. Estado del código de partida

| Qué | Dónde | Qué cambia |
|---|---|---|
| Acción del perfil: valida, `requireAuth`, reautentica con `signInWithPassword`, `updateUser`, cierra otras sesiones, `fireLog`, `revalidatePath` | `features/auth/actions/handle-change-password.action.ts:57-108`; el error de `updateUser` va a `GENERIC_ERROR` en `:82-85` | Antes de `GENERIC_ERROR`, si `code === 'same_password'` lanza el mensaje claro |
| Acción de recuperación: valida, `updateUser`, cierra otras sesiones, `ensureDbUserService`, `fireLog` | `features/auth/actions/handle-reset-password.action.ts:54-113`; error en `:66-69` | Antes de `GENERIC_ERROR`, si `code === 'same_password'` lanza el mensaje neutro |
| `changePasswordSchema` (`currentPassword` solo presencia; `password` con `passwordField`; `confirmPassword` con `oneOf`) | `features/auth/schemas/auth.schema.ts:66-73` | `password` gana un `.test('differs', ...)` al final de la cadena (no `notOneOf`, ver 4.1) |
| `resetPasswordSchema` | `auth.schema.ts:50-56` | No cambia (no hay contraseña actual que comparar) |
| `createChangePasswordSchema = () => changePasswordSchema` | `features/auth/schemas/schemaFactory.ts:43` | No cambia: devuelve el mismo objeto, así el formulario hereda la regla |
| `AUTH_ERROR_MESSAGES`, `AUTH_VALIDATION_MESSAGES` | `features/auth/constants/messages.ts:34-62` y `:64-79` | Claves nuevas |
| Mensajes es/en | `messages/es.json:530-551` (`auth.errors`) y `:520-526` (`auth.validation.password`); `messages/en.json:169-191` y `:163` | Textos nuevos junto a las claves hermanas |
| `ChangePasswordForm`, `PasswordResetForm` | `features/auth/components/ChangePasswordForm.tsx:44-52`, `PasswordResetForm.tsx:56-65` | No cambian (ver sección 6) |
| Llamadores | `handleChangePasswordAction`: solo `ChangePasswordForm.tsx:46` y el barrel `actions/index.ts:17`. `handleResetPasswordAction`: solo `PasswordResetForm.tsx:58` y `actions/index.ts:13`. `changePasswordSchema`: solo la acción, `schemaFactory.ts` y tests | Verificado con `Grep` |
| No hay ningún texto, clave ni constante de «misma contraseña» | `Grep` de `same_password`, `samePassword` en `features`, `messages` | Todo es nuevo |

### Pregunta resuelta 1: forma del error de Supabase

Versión instalada: `@supabase/auth-js` 2.89.0.

- `node_modules/@supabase/auth-js/src/lib/error-codes.ts:65` declara `'same_password'` en el tipo `ErrorCode`.
- La clase es `AuthApiError` (`src/lib/errors.ts:50-59`), hija de `AuthError`: campos `message`, `status: number`, `code: ErrorCode | string | undefined`, `name = 'AuthApiError'`.
- `src/lib/fetch.ts` (`handleError`, `:40-70`): el `code` sale de `data.code` (si la respuesta trae la versión de API `2024-01-01` o posterior) o de `data.error_code`; si no hay ninguno, `code` queda `undefined`.
- El `status` (422) y el texto («New password should be different from the old password») los pone el servidor de Supabase Auth, no la librería: no están en `node_modules`, así que **no se confía en ellos**. En `auth-js` no aparece el texto.
- **Decisión:** se detecta solo por `error.code === 'same_password'`, no por `status` ni por el texto (el texto se puede traducir o cambiar; el código es el contrato público documentado). Los otros errores de `updateUser` (`weak_password`, `reauthentication_needed`, red, etc.) siguen a `GENERIC_ERROR`.
- Riesgo residual: si una respuesta antigua no trajera `code`, caería a `GENERIC_ERROR` (el comportamiento de hoy), nunca a un mensaje equivocado. En el perfil eso casi no importa porque el esquema ya lo atrapa antes.

### Pregunta resuelta 2: cómo se muestra el error

- `Form` (`features/global/components/form/Form.tsx:121-167`) llama a `formAction(data)`. Si `response.hasError`, traduce `response.message` con `translateMessageKey(message, t, unexpectedError, messageValues)` (`:132-139`) y lo muestra en un **toast** de error (`toast.promise`, `error:` en `:163-166`). La clave se traduce en el cliente: el mensaje de la acción tiene que ser una clave `auth.errors.*` (como ya lo son `INVALID_CREDENTIALS` y `GENERIC_ERROR`).
- `ChangePasswordForm.tsx:44-52` y `PasswordResetForm.tsx:56-65` no tienen manejo propio del error: lo hace `Form`. Así llega hoy el mensaje genérico, y así llegarán los nuevos. La recuperación solo puede mostrar el mensaje neutro en un toast; el perfil, además, lo muestra **bajo el campo** (errores de validación del resolver Yup, que `InputField` traduce con `translateMessageKey` en `input-field.tsx:364-372`).
- `actionWrapper` (`features/global/utils/action-wrapper.ts`): un `ValidationError` de Yup devuelve `error.errors[0]` (la clave) como mensaje; un `Error` común devuelve su `message`. Con eso alcanza para ambos caminos.

## 3. Modelo de datos

Sin cambios de base: sin modelos, enums, índices ni migración. `onDelete` no aplica.

## 4. Reglas del servidor

### 4.1 Perfil: comparación en el esquema Yup (decisión D1)

Entrada, `features/auth/schemas/auth.schema.ts`:

```ts
export const changePasswordSchema = yup.object({
  currentPassword: yup.string().required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED),
  password: passwordField
    .required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED)
    // Last in the chain so `required` and the strength rules report first.
    // Compares the two strings the person typed; no server data is involved.
    .test('differs', AUTH_VALIDATION_MESSAGES.PASSWORD_MUST_DIFFER, function (value) {
      const current = this.parent.currentPassword;
      return !value || !current || value !== current;
    }),
  confirmPassword: /* igual que hoy */,
});
```

- **Por qué `.test` y no `notOneOf`:** en Yup 1.7.1 `notOneOf(ref)` es un test interno que corre **antes** que el resto de las reglas del campo (lo comprobó la revisión 1: `{current:'abc', new:'abc'}` daba solo `differ`, y `{current:'', new:''}` daba `differ` en vez de `required`). Un `.test` común al final de la cadena corre en orden, y los valores vacíos no lo disparan (`!value || !current`), así que primero salen `required` y las reglas de fuerza.
- La comparación usa igualdad estricta, sin recortar espacios ni normalizar (igual que Supabase). `passwordField` no hace `trim`.
- **Por qué en el esquema y no en la acción:**
  1. **No revela nada.** La comparación usa solo los dos textos que la persona escribió en el formulario; no consulta la base ni Supabase. El resultado es el mismo con la contraseña actual correcta o equivocada: no se convierte en un oráculo de la contraseña actual. Si la comparación estuviera en la acción **después** de reautenticar, «son iguales» solo saldría cuando la actual es correcta (con una equivocada saldría `INVALID_CREDENTIALS`), es decir, daría una señal extra. El esquema no tiene ese problema. La persona ya está en sesión y escribe ambas contraseñas, así que tampoco se le dice nada que no sepa.
  2. **Efectos laterales evitados.** `signInWithPassword` crea una sesión nueva y cuenta para los límites de intentos; con el esquema ni se llama. El orden de la acción (`changePasswordSchema.validate` en `:59`) ya es antes de `requireAuth`, de la reautenticación, de `updateUser`, de `closeOtherSessionsService` y de `fireLog`. No hay que tocar el orden: «sin cerrar otras sesiones ni registrar actividad» sale solo.
  3. **Se aplica dos veces gratis.** El formulario usa el mismo objeto (`createChangePasswordSchema`, `schemaFactory.ts:43`) en `yupResolver`, así que se ve bajo el campo «Contraseña nueva» sin ir al servidor; y la acción lo vuelve a validar (no se puede saltear llamando a la acción directo).
- Permisos: igual que hoy (`requireAuth` dentro de la acción; la comparación corre antes y no necesita permisos).
- Transacción y bloqueos: no hay (todo es Supabase Auth, sin base propia).
- Efectos: ninguno cuando falla la comparación (no `signOut`, no `fireLog`, no `revalidatePath`).
- Errores: clave nueva de validación `AUTH_VALIDATION_MESSAGES.PASSWORD_MUST_DIFFER = "auth.validation.password.mustDiffer"`. `actionWrapper` la devuelve como `message` (primer error de Yup).
- Orden de mensajes: ambas vacías (`''`) -> «actual» da `required` y «nueva» nunca da «distinta» como primer error (con `''` el primero de «nueva» es el de largo mínimo, como ya pasa hoy; `required` en «nueva» sale solo con `undefined`); iguales y flojas (por ejemplo «abc» y «abc») -> el primer error es de fuerza (con `abortEarly: false`, «distinta» puede figurar al final de la lista); iguales y válidas -> `mustDiffer`; distintas -> sin error; «actual» vacía con «nueva» válida -> sin error de «distinta» (el de «actual» obligatoria sale en su campo). Una contraseña floja se rechaza igual y la persona la corrige primero.
- **Límite conocido:** `Form` usa `mode: "onChange"` y RHF solo actualiza el error del campo editado. Si la persona ve «distinta» bajo «Contraseña nueva» y luego corrige «Contraseña actual», el error queda viejo hasta el próximo cambio de «nueva» o el envío (el envío revalida todo). No es un problema de seguridad; no se toca `Form`.

### 4.2 Perfil: respaldo si Supabase igual rechaza (`handle-change-password.action.ts:82-85`)

```ts
if (updateError) {
  console.error('[handleChangePasswordAction] Supabase update error:', updateError);
  throw new Error(
    updateError.code === SUPABASE_SAME_PASSWORD_CODE
      ? AUTH_ERROR_MESSAGES.SAME_PASSWORD
      : AUTH_ERROR_MESSAGES.GENERIC_ERROR,
  );
}
```

- Caso: otra sesión cambió la contraseña entre la reautenticación y la actualización, o dos sesiones con la misma entrada a la vez. Se muestra el mensaje claro en el toast, igual que `INVALID_CREDENTIALS`.
- El `throw` sale antes de `closeOtherSessionsService` y de `fireLog`: nada se cierra ni se registra. Sin cambios de estructura.
- Constante nueva `SUPABASE_SAME_PASSWORD_CODE = 'same_password'` en `features/auth/constants/validation.constants.ts` (o archivo de constantes de auth más cercano; el implementador elige entre `validation.constants.ts` y `messages.ts` sin crear un archivo nuevo si no hace falta; se exporta por el barrel `features/auth/constants/index.ts`). Comentario: es el `ErrorCode` documentado en `@supabase/auth-js`.

### 4.3 Recuperación por correo (`handle-reset-password.action.ts:66-69`)

Misma forma, con `AUTH_ERROR_MESSAGES.SAME_PASSWORD_RESET` (mensaje neutro). No hay comparación previa posible: la persona no tiene la contraseña actual y **no se debe** intentar compararla (no hay forma de saberla, y revelarla sería el riesgo que pedía evitar el requisito). Solo se traduce el rechazo de Supabase.

- Texto neutro: «Elegí una contraseña distinta de la que usabas antes». No dice «es igual a la actual» ni confirma qué contraseña es la vigente.
- Aun así, la respuesta de Supabase («misma contraseña») ya le confirma a quien tiene el enlace del correo que esa es la actual; eso lo hace Supabase y no se puede evitar acá. Lo que sí se evita es el texto afirmativo propio de Lanzate. Anotado como límite conocido; no se resuelve en este trabajo.
- Efectos: el `throw` sale antes de `closeOtherSessionsService`, `getUser`, `ensureDbUserService` y `fireLog`. No se cierra ninguna sesión ni se registra `PASSWORD_RESET_COMPLETE` (no hubo cambio).
- Errores: `auth.errors.samePasswordReset`.

### 4.4 Claves y textos

`features/auth/constants/messages.ts`:
- `AUTH_ERROR_MESSAGES.SAME_PASSWORD: "auth.errors.samePassword"` y `SAME_PASSWORD_RESET: "auth.errors.samePasswordReset"`, junto a `SAME_EMAIL`.
- `AUTH_VALIDATION_MESSAGES.PASSWORD_MUST_DIFFER: "auth.validation.password.mustDiffer"`, junto a `PASSWORDS_MUST_MATCH`.

Textos (`messages/es.json` y `messages/en.json`, al lado de las claves hermanas: `auth.validation.password.mustMatch` y `auth.errors.sameEmail`):

| Clave | es | en |
|---|---|---|
| `auth.validation.password.mustDiffer` | La contraseña nueva tiene que ser distinta de la actual | The new password must be different from your current one |
| `auth.errors.samePassword` | La contraseña nueva tiene que ser distinta de la actual | The new password must be different from your current one |
| `auth.errors.samePasswordReset` | Elegí una contraseña distinta de la que usabas antes | Choose a password different from the one you used before |

La clave de validación y la de error tienen el mismo texto a propósito: cada una vive en su espacio (`validation` para el esquema, `errors` para el respaldo de la acción), igual que el par `sameEmail` ya existente en ambos.

## 5. Cambios en código existente

| Archivo | Cambio | Por qué |
|---|---|---|
| `features/auth/schemas/auth.schema.ts:66-73` | `.test('differs', ...)` al final de `password` | Comparación en el esquema (4.1). Actualizar el comentario del esquema |
| `features/auth/actions/handle-change-password.action.ts:82-85` | Respaldo `same_password`; actualizar el comentario de flujo del paso 4 | 4.2 |
| `features/auth/actions/handle-reset-password.action.ts:66-69` | Mensaje neutro por `same_password` | 4.3 |
| `features/auth/constants/messages.ts` | 3 claves | 4.4 |
| `features/auth/constants/validation.constants.ts` (o el que corresponda) | `SUPABASE_SAME_PASSWORD_CODE` | Un solo lugar para el código |
| `messages/es.json`, `messages/en.json` | 3 textos cada uno | 4.4 |

Caminos que escriben contraseñas, recorridos para no romper nada:

- `handleChangePasswordAction` y `handleResetPasswordAction`: los dos de arriba.
- `handleSetupPasswordAction` (`features/auth/actions/handle-setup-password.action.ts`): fuera de alcance; usa `updateUser` pero la persona no tiene contraseña. No se toca; su prueba actual (`password-sessions.test.ts:228-238`) debe seguir pasando.
- `updateProfileSchema` (`auth.schema.ts:78-`) también tiene `password`, pero ningún formulario actual lo usa para cambiar contraseña con «actual»; no se toca.
- `ChangePasswordForm` / `PasswordResetForm`: sin cambios. `handleChangePasswordAction` y `handleResetPasswordAction` no tienen otros llamadores.
- No hay otro sitio que escriba pagos, reembolsos ni órdenes: el trabajo no toca esos dominios.

## 6. Interfaz

- **Perfil** (`/profile/password`): sin componentes nuevos. Al escribir la misma contraseña en «Contraseña actual» y «Contraseña nueva», al enviar aparece el error bajo «Contraseña nueva» (`FieldError` de `InputField`); no hay toast de éxito ni de carga porque el resolver frena antes de la acción. Si Supabase igual rechaza (respaldo), sale un toast de error con el mismo texto.
- **Recuperación** (`/reset-password`, página con `PasswordResetForm`): toast de error con el texto neutro. No cambia nada visual.
- Componentes globales usados: `Form` y `InputField` de `features/global/components/form` (sin cambios; nada que consultar en `agent-os/refactor-log.md` más allá de confirmar que no se agrega UI manual).
- Estados vacío, cargando y error: sin cambios (los gestiona `Form`).
- Atajos de teclado: ninguno nuevo.
- Textos nuevos: tabla de 4.4. Voseo en español y sin guion largo.

## 7. Permisos

Sin cambios. Perfil: sesión iniciada (`requireAuth`, `handle-change-password.action.ts:63`); la comparación del esquema corre antes y no revela nada. Recuperación: sesión temporal del enlace del correo, validada por Supabase.

## 8. Sin conexión, concurrencia y casos borde

| Caso | Qué pasa | Dónde se maneja |
|---|---|---|
| Perfil: nueva igual a actual | Error bajo «Contraseña nueva»; sin llamadas a Supabase, sin cierre de sesiones, sin registro de actividad | Esquema (4.1) |
| Perfil: nueva igual a actual pero la actual escrita es equivocada | El mismo error (compara solo los dos textos); no revela nada | Esquema |
| Perfil: nueva igual a actual y además floja | Se ve el error de fuerza (el test `differs` va al final de la cadena) | Esquema, orden de tests de Yup |
| Perfil: ambas vacías, o «actual» vacía y «nueva» válida | `required` en «actual» si está vacía; «distinta» nunca es el primer error de «nueva» | Esquema (`!value \|\| !current`) |
| Perfil: corregir «actual» después de ver el error de «nueva» | El error queda viejo hasta el próximo cambio de «nueva» o el envío (`mode: "onChange"`); límite conocido | `Form`, sin cambios |
| Perfil: la contraseña cambia en otra sesión entre la reautenticación y la actualización | Supabase rechaza con `same_password`; toast con el mensaje claro | 4.2 |
| Perfil: contraseñas con mayúsculas distintas o un espacio de más | Son distintas: se permite el cambio (igualdad estricta, como Supabase) | Esquema |
| Perfil: error distinto de `same_password` en `updateUser` | `GENERIC_ERROR` como hoy | 4.2 |
| Recuperación: `same_password` | Toast neutro; no se cierran sesiones ni se registra actividad | 4.3 |
| Recuperación: otro error o `code` ausente | `GENERIC_ERROR` como hoy | 4.3 |
| Recuperación: éxito | Sin cambios | `handle-reset-password.action.ts:71-112` |
| Doble envío rápido | El segundo envío cae en el mismo error; sin efectos (Supabase no cambia nada) | Sin cambios |
| Sin conexión | `Form` ya maneja fallos de la acción; sin cambios | `Form.tsx:143-145` |

## 9. Tests

Solo unitarios, sin red ni base. **Nunca** `*.integration.test.ts`, **nunca** `bun run test` sin filtro. Antes de cada filtro, listar lo que agarra con el comando de `agent-os/standards/feature-pipeline.md` sección 4. Hoy (verificado con ese comando):

| Filtro | Archivos que agarra |
|---|---|
| `password-sessions` | `__tests__/features/auth/actions/password-sessions.test.ts` |
| `change-password` | `__tests__/features/auth/schemas/change-password-schema.test.ts` |
| `security-actions` | `__tests__/features/auth/actions/security-actions.test.ts` |
| `auth.schema` | `__tests__/features/auth/schemas/auth.schema.test.ts` |
| `password-same-message` | (nuevo; hoy ninguno) |
| `reset-password` | ninguno hoy (no usar como filtro) |

No usar el filtro `schemas` (agarra tests de otras features) ni `password-reset` (agarra `workflows/password-reset-flow.integration.test.tsx`). Los archivos existentes: `password-sessions.test.ts` ya cubre las dos acciones con dobles de Supabase (`updateUser`, `signInWithPassword`, `signOut`, `getUser`, `mockBarrelExports`); se reutiliza su estilo.

- `__tests__/features/auth/schemas/change-password-schema.test.ts` (ampliar): ambas vacías (`''`) -> «actual» da `PASSWORD_REQUIRED` y el primer error de «nueva» no es `mustDiffer` (es el de largo mínimo; `required` en «nueva» solo con `undefined`, caso que también se afirma); iguales y flojas -> el primer error de «nueva» es de fuerza (no se afirma que `mustDiffer` esté ausente de la lista); iguales y válidas (`OldPassword123` en ambas) -> `auth.validation.password.mustDiffer`; distintas -> sin error; «actual» vacía con «nueva» válida -> sin error de `mustDiffer` (solo el de «actual» obligatoria); mayúsculas distintas o espacio de más pasan.
- `__tests__/features/auth/actions/password-same-message.test.ts` (nuevo; mismos `mock.module` que `password-sessions.test.ts`: `next/cache`, `next-intl/server`, `@/features/auth/utils` con `mockBarrelExports`, `@/lib/supabase/server`, `@/features/auth/services` con `mockBarrelExports`, `@/features/global/utils/fire-log`):
  - Perfil, igual: `hasError`, mensaje `auth.validation.password.mustDiffer`, y `signInWithPassword`, `updateUser`, `signOut`, `getUser` y `fireLog` **no** se llaman.
  - Perfil, distinta: éxito como hoy (`auth.success.passwordChange`; llamadas en el orden de siempre).
  - Perfil, respaldo: `updateUser` devuelve `{ error: { code: 'same_password', status: 422, message: ... } }`: mensaje `auth.errors.samePassword`; no `signOut` ni `fireLog`.
  - Perfil, otro error (`code: 'weak_password'`, y error sin `code`): `auth.errors.genericError`.
  - Recuperación, `same_password`: mensaje `auth.errors.samePasswordReset`; no `signOut`, `getUser`, `ensureDbUserService` ni `fireLog`.
  - Recuperación, otro error: `auth.errors.genericError`. Éxito: `auth.success.passwordReset`.
- Siguen pasando sin cambios (los tests actuales usan actual y nueva distintas, así que la regla nueva no los rompe): `password-sessions.test.ts` (incluido `updateUser fails` con `new Error(...)` sin `code` -> `genericError`), `security-actions.test.ts`, `auth.schema.test.ts`, `change-password-schema.test.ts`, `security-components.test.tsx`.
- Comandos (tras listar los filtros): `bun test __tests__/features/auth/actions/password-same-message.test.ts`, `bun test __tests__/features/auth/schemas/change-password-schema.test.ts`, `bun run test password-sessions`, `bun run test security-actions`, `bun run test auth.schema`, `bun run test security-components` (listar antes lo que agarra). Más `bunx tsc --noEmit` y `bunx eslint` sobre los archivos tocados.
- No se cubre con un test de la pantalla que el toast sea visible (el toast lo arma `Form`, que ya tiene sus tests); el mensaje queda cubierto por la clave devuelta en la acción y la existencia de la clave en es/en, que se comprueba en un `it` aparte (no dentro de los tests de la acción): las 3 claves existen en los dos JSON y el texto de es no tiene guion largo.

## 10. Decisiones técnicas

- ✅ **D1: la comparación del perfil va en el esquema Yup (`.test('differs')` al final de `password`, leyendo `this.parent.currentPassword`)**, no en la acción. Razones en 4.1: no revela nada (solo compara dos textos escritos en el formulario, igual con actual correcta o equivocada), evita `signInWithPassword` y todos los efectos, se ve en el campo sin ir al servidor y la acción lo vuelve a validar. Alternativa descartada: compararlo en la acción tras reautenticar (daría una señal extra sobre la contraseña actual y gastaría una reautenticación).
- ✅ **D2: se detecta `same_password` solo por `error.code`**, no por `status` 422 ni por el texto (sección 2, pregunta 1).
- ✅ **D3: dos claves de error con el mismo texto en perfil (`samePassword`, `auth.errors`) y validación (`mustDiffer`)**, igual que el par `sameEmail`; y una clave distinta y neutra para la recuperación.
- ✅ **D4: sin cambios en `ChangePasswordForm` ni en `PasswordResetForm`**: `Form` ya traduce la clave (sección 2, pregunta 2).
- ✅ **D5: sin comparar nada en la recuperación**: solo se traduce el rechazo de Supabase.
- ✅ **D6: una sola etapa** (7 archivos de código/mensajes, uno de ellos JSON por idioma).

No hay decisiones ❓ pendientes para el usuario.

## 11. Coordinación con la hoja de ruta

Lectura de `agent-os/audits/launch-roadmap-2026-11.md`: este trabajo es un pendiente chico de autenticación que sale de la prueba manual de `../2026-11-28-password-change-sessions/`. No resuelve ni choca con ningún ítem de la hoja de ruta (R-11, R-12, R-15, R-16 no aplican: no hay base, ni migraciones, ni POS, ni tienda pública).

- **Archivos de zonas ajenas (zona compartida: avisar a Horacio antes; autenticación):** `features/auth/actions/handle-change-password.action.ts`, `features/auth/actions/handle-reset-password.action.ts`, `features/auth/schemas/auth.schema.ts`, `features/auth/constants/messages.ts`, `features/auth/constants/validation.constants.ts`. Además `messages/es.json` y `messages/en.json` (archivos compartidos con cualquier otra rama; el cambio es de 3 líneas cada uno, conviene hacer rebase justo antes del PR).
- **Estimación:** ~0,5 jornada, una etapa. Es un arreglo de UX sin dependencia de fechas ni de otras etapas; si entra tarde en un hito no bloquea nada (el mensaje genérico de hoy no es un error de seguridad).

## 12. Fuera de alcance

- Historial de contraseñas, bloqueo por reutilización, listas de contraseñas filtradas (NIST) y caducidad.
- `SetupPasswordForm` y `handleSetupPasswordAction`.
- Cambiar otros textos del flujo de contraseña (éxitos, avisos de cierre de sesiones).
- Evitar que el rechazo de Supabase en la recuperación confirme que la contraseña es la actual (lo decide el servidor de Supabase).

## Cambios por revisión 1

1. (importante) `notOneOf` reemplazado por `.test('differs', ...)` al final de la cadena de `password`; corregidos secciones 2 (tabla), 4.1, 5, 8 y 10 (D1); tests nuevos: ambas vacías -> «distinta» nunca primero, iguales y flojas -> fuerza, iguales y válidas -> `mustDiffer`, distintas -> sin error, «actual» vacía con «nueva» válida -> sin error de `mustDiffer`.
2. (menor) Límite conocido de `mode: "onChange"` anotado en 4.1 y en la tabla de 8; no se toca `Form`.
3. (menor) «Zona de Horacio» cambiado por «zona compartida: avisar a Horacio» (cabecera y sección 11); quitada la frase de «las tres ramas de pendientes chicos» (no verificable).
4. (menor) Agregado `bun run test security-components` a los comandos (sección 9).
5. (menor) El chequeo de claves en es/en pasa a un `it` aparte (sección 9).
