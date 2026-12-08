# Tareas: mensaje claro cuando la contraseña nueva es igual a la actual

Plan aprobado: 2026-12-08. Escrito el 2026-12-08, ajustado por las revisiones 1 y 2. Rama `fix/password-change-clear-message`. Diseño en `spec.md`. Una sola etapa. Zona compartida: avisar a Horacio antes de tocar `features/auth/` (autenticación).

Reglas de tests para la etapa: solo unitarios. Nunca `*.integration.test.ts`, nunca `bun run test` sin filtro. Antes de cada filtro, listar lo que agarra con el comando de `agent-os/standards/feature-pipeline.md` (sección 4). Hoy: `password-sessions` -> `__tests__/features/auth/actions/password-sessions.test.ts`; `change-password` -> `__tests__/features/auth/schemas/change-password-schema.test.ts`; `security-actions` -> `__tests__/features/auth/actions/security-actions.test.ts`; `auth.schema` -> `__tests__/features/auth/schemas/auth.schema.test.ts`; `security-components` -> listar antes lo que agarra; filtro del test nuevo: `password-same-message` (hoy sin archivos). **No usar `password-reset` (agarra `workflows/password-reset-flow.integration.test.tsx`) ni `schemas` (agarra tests de otras features).**

## Etapa 1: mensajes claros para «misma contraseña» en el perfil y en la recuperación

Estado: hecha (2026-12-08; revisión de código 1: LISTO, `reviews/stage-1-code-review-1.md`; tests: `reviews/stage-1-tests-1.md`, 53 en verde; prueba manual aprobada, `reviews/stage-1-manual-1.md`)
**Depende de:** nada
**Objetivo:** el perfil rechaza en el esquema una contraseña nueva igual a la actual con un mensaje claro, y tanto el perfil (respaldo) como la recuperación traducen el `same_password` de Supabase a su mensaje, sin cerrar sesiones ni registrar actividad.

**Tareas**
- [x] `features/auth/constants/messages.ts`: `AUTH_ERROR_MESSAGES.SAME_PASSWORD = "auth.errors.samePassword"` y `SAME_PASSWORD_RESET = "auth.errors.samePasswordReset"` (junto a `SAME_EMAIL`); `AUTH_VALIDATION_MESSAGES.PASSWORD_MUST_DIFFER = "auth.validation.password.mustDiffer"` (junto a `PASSWORDS_MUST_MATCH`).
- [x] `features/auth/constants/validation.constants.ts` (o el archivo de constantes de auth más cercano, sin crear uno nuevo si no hace falta; se exporta por `constants/index.ts`): `SUPABASE_SAME_PASSWORD_CODE = 'same_password'`, con comentario (código documentado en `@supabase/auth-js`, `error-codes.ts`).
- [x] `messages/es.json` y `messages/en.json`: las tres claves con los textos de `spec.md` 4.4, al lado de `auth.validation.password.mustMatch` y de `auth.errors.sameEmail`. Voseo en es, sin guion largo.
- [x] `features/auth/schemas/auth.schema.ts:66-73`: `password` gana al **final** de la cadena `.test('differs', AUTH_VALIDATION_MESSAGES.PASSWORD_MUST_DIFFER, function (value) { const current = this.parent.currentPassword; return !value || !current || value !== current; })` (no `notOneOf`: corre antes que `required` y la fuerza); actualizar el comentario del esquema.
- [x] `features/auth/actions/handle-change-password.action.ts:82-85`: si `updateError.code === SUPABASE_SAME_PASSWORD_CODE` lanzar `AUTH_ERROR_MESSAGES.SAME_PASSWORD`; si no, `GENERIC_ERROR`. Actualizar el comentario de flujo (paso 1 menciona la comparación; paso 4 el respaldo). No mover nada de lugar: el `throw` sigue antes de `closeOtherSessionsService` y `fireLog`.
- [x] `features/auth/actions/handle-reset-password.action.ts:66-69`: si `error.code === SUPABASE_SAME_PASSWORD_CODE` lanzar `AUTH_ERROR_MESSAGES.SAME_PASSWORD_RESET`; si no, `GENERIC_ERROR`. Actualizar el comentario de flujo.
- [x] Confirmar leyendo el código, en el informe: `ChangePasswordForm.tsx` y `PasswordResetForm.tsx` no se tocaron; `handleSetupPasswordAction` y `updateProfileSchema` tampoco; y avisar que `features/auth/` es zona compartida (avisar a Horacio).
- [x] `bunx tsc --noEmit` y `bunx eslint` sobre los archivos tocados, sin errores nuevos.

**Criterio de terminado:** en el perfil, contraseña actual y nueva iguales (con la fuerza correcta) muestran «La contraseña nueva tiene que ser distinta de la actual» bajo «Contraseña nueva», sin llamadas a Supabase, sin cerrar otras sesiones y sin registro de actividad; una distinta cambia la contraseña como hoy; `updateUser` con `code: 'same_password'` muestra el mensaje claro en el perfil y el neutro («Elegí una contraseña distinta de la que usabas antes») en la recuperación; cualquier otro error sigue siendo el genérico; las tres claves existen en es y en; tsc y eslint sin errores nuevos; tests de la etapa verdes.

**Tests de la etapa** (los escribe `feature-tester`)
- `__tests__/features/auth/schemas/change-password-schema.test.ts` (ampliar): ambas vacías (`''`) -> «actual» da `required` y el primer error de «nueva» no es `mustDiffer` (es el de largo mínimo; `required` en «nueva» solo con `undefined`, también se afirma); iguales y flojas -> el primer error de «nueva» es de fuerza (no se afirma que `mustDiffer` esté ausente de la lista); iguales y válidas (`OldPassword123` en ambas) -> `auth.validation.password.mustDiffer`; distintas -> sin error; «actual» vacía con «nueva» válida -> sin error de `mustDiffer`; mayúsculas distintas y espacio de más pasan.
- `__tests__/features/auth/actions/password-same-message.test.ts` (nuevo, mismo estilo de `mock.module` que `password-sessions.test.ts`: `next/cache`, `next-intl/server`, `@/features/auth/utils` y `@/features/auth/services` con `mockBarrelExports`, `@/lib/supabase/server`, `@/features/global/utils/fire-log`; sin red ni base):
  - perfil, igual: `hasError`, mensaje `auth.validation.password.mustDiffer`; no se llaman `signInWithPassword`, `updateUser`, `signOut`, `getUser` ni `fireLog`;
  - perfil, distinta: éxito `auth.success.passwordChange`;
  - perfil, respaldo `same_password` (`status: 422`): `auth.errors.samePassword`; sin `signOut` ni `fireLog`;
  - perfil, otro `code` (`weak_password`) y error sin `code`: `auth.errors.genericError`;
  - recuperación, `same_password`: `auth.errors.samePasswordReset`; sin `signOut`, `getUser`, `ensureDbUserService` ni `fireLog`;
  - recuperación, otro error: `auth.errors.genericError`; éxito: `auth.success.passwordReset`;
  - en un `it` aparte (no dentro de los tests de la acción): las tres claves nuevas existen en `messages/es.json` y `messages/en.json` y el texto de es no contiene guion largo.
- Siguen pasando: `password-sessions.test.ts`, `security-actions.test.ts`, `auth.schema.test.ts`, `change-password-schema.test.ts`, `security-components.test.tsx` (los tests actuales usan actual y nueva distintas).
- Comandos (listar antes lo que agarra cada filtro): `bun test __tests__/features/auth/actions/password-same-message.test.ts`, `bun test __tests__/features/auth/schemas/change-password-schema.test.ts`, `bun run test password-sessions`, `bun run test security-actions`, `bun run test auth.schema`, `bun run test security-components`.

**Prueba manual** (la hace el usuario)
1. **Perfil, misma contraseña.** Iniciar sesión con una cuenta con contraseña (correo y contraseña). Ir a `http://localhost:3000/es/profile/password`. Escribir la contraseña actual en «Contraseña actual» y **la misma** en «Contraseña nueva» y «Confirmar» (que cumpla 8 caracteres, una mayúscula y un número). Enviar: bajo «Contraseña nueva» aparece «La contraseña nueva tiene que ser distinta de la actual», sin aviso de éxito.
2. Con otra sesión abierta (otro navegador o ventana privada con la misma cuenta): después del paso 1, esa otra sesión **sigue iniciada** (no se cerró) y en el historial de actividad de la cuenta no aparece un cambio de contraseña nuevo.
3. **Perfil, contraseña actual equivocada y nueva igual a ella.** Escribir una «actual» incorrecta y la misma en «nueva»: sale el mismo mensaje del paso 1 (no dice si la actual es correcta).
4. **Perfil, cambio normal.** Escribir la actual correcta y una nueva distinta: el cambio funciona como hoy (aviso de éxito; la otra sesión se cierra).
5. Repetir 1 con `http://localhost:3000/en/profile/password`: el mensaje sale en inglés («The new password must be different from your current one»).
6. **Recuperación por correo (no se puede cubrir solo con tests el recorrido completo).** Pide un enlace en `/es/reset-password` (o «Olvidé mi contraseña») con una cuenta de prueba, abrí el enlace del correo y en el formulario de nueva contraseña escribí **la misma contraseña que tiene la cuenta hoy**. Esperado: aviso de error «Elegí una contraseña distinta de la que usabas antes» y no aparece el mensaje genérico. Después, con una contraseña distinta: se restablece como hoy. Esto necesita el enlace del correo, así que lo hace el usuario con una cuenta que tenga correo propio.
7. Qué queda cubierto **solo por tests**: que Supabase devuelva `code: 'same_password'` en la recuperación y en el respaldo del perfil (condición de carrera entre reautenticar y actualizar, difícil de provocar a mano), y que los otros errores sigan siendo genéricos.

## Estimación

| Etapa | Archivos de código | Estimación |
|---|---|---|
| 1 | 5 de código (`messages.ts`, `validation.constants.ts`, `auth.schema.ts`, las dos acciones) y 2 de mensajes (`es.json`, `en.json`) | 0,5 jornada |
| **Total** | 5 de código, 2 de mensajes, 1 test nuevo y 1 ampliado | **~0,5 jornada**, más una vuelta de revisión de plan y de código |

Supuestos: el `Form` actual traduce la clave del mensaje de la acción y `InputField` la del error del resolver (verificado en `Form.tsx:132-139` y `input-field.tsx:364-372`); `this.parent.currentPassword` está disponible dentro del `.test` de `password` (el implementador lo comprueba con el test del esquema); Supabase devuelve `code: 'same_password'` en el rechazo (declarado en `@supabase/auth-js` 2.89.0; no se probó contra el servicio real).

## Riesgos

- **Mensaje neutro sin garantía total:** el rechazo de Supabase en la recuperación ya confirma al dueño del enlace que la contraseña es la actual; Lanzate solo evita el texto afirmativo (límite conocido, fuera de alcance).
- **`code` ausente en respuestas viejas:** caería a `GENERIC_ERROR` (como hoy), nunca a un mensaje equivocado.
- **Archivos compartidos:** `messages/es.json` y `messages/en.json` los tocan otras ramas; hacer rebase antes del PR.
- **Zona compartida:** `features/auth/`; avisar a Horacio y que revise el PR.
- **Límite conocido de `onChange`:** si se corrige «actual» después de ver el error en «nueva», el error queda viejo hasta el próximo cambio de «nueva» o el envío.
