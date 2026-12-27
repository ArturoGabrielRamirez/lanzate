# Mensaje claro cuando la contraseña nueva es igual a la actual: requisitos

Rama: `fix/password-change-clear-message` (desde `dev` v0.115.1). Salió de la prueba manual de `../2026-11-28-password-change-sessions/reviews/stage-1-manual-1.md` (hallazgo sobre «misma contraseña») y de la conversación del 2026-12-07 (✅ de Arturo). Es la segunda de las tres ramas de pendientes chicos (la primera fue `fix/auth-redirect-edge-cases`).

## 1. Qué hay hoy (verificado en el código)
- **Cambiar la contraseña desde el perfil** (`features/auth/actions/handle-change-password.action.ts:57-86`): valida el formulario (`changePasswordSchema`: contraseña actual obligatoria, nueva con las reglas de `passwordField`, confirmación igual a la nueva), reautentica con `signInWithPassword` (si falla: `INVALID_CREDENTIALS`) y llama a `supabase.auth.updateUser({ password })`. Si Supabase rechaza la actualización, **cualquier error se convierte en `GENERIC_ERROR`** («Ocurrio un error. Por favor intenta nuevamente.», `messages/es.json:540`). Cuando la nueva es igual a la actual, Supabase rechaza la actualización, así que la persona ve ese mensaje genérico y no sabe por qué falla.
- **Recuperar la contraseña por correo** (`features/auth/actions/handle-reset-password.action.ts:62-69`): mismo patrón, cualquier error de `updateUser` → `GENERIC_ERROR`. Acá la persona **no probó** que conoce la contraseña actual: solo tiene el enlace del correo.
- Los mensajes viven en `features/auth/constants/messages.ts` (`AUTH_ERROR_MESSAGES`, claves `auth.errors.*`) y en `messages/es.json` / `messages/en.json`. Formularios: `ChangePasswordForm.tsx`, `PasswordResetForm.tsx` (y `SetupPasswordForm.tsx`, para quien aún no tiene contraseña: no tiene «actual», no aplica).
- No hay ningún texto ni constante de «misma contraseña» en el código ni en los mensajes (verificado con búsqueda).

## 2. Problema
Quien cambia o recupera su contraseña y pone la misma que ya tenía no recibe una explicación: ve un error genérico, reintenta lo mismo y se frustra. Y no conviene resolverlo de cualquier manera: en la recuperación por correo, confirmar «es igual a la actual» le diría la contraseña a quien solo tiene acceso al correo.

## 3. Decisiones (✅ del 2026-12-07)
- ✅ **Desde el perfil, mensaje claro:** «La contraseña nueva tiene que ser distinta de la actual». La persona ya escribió su contraseña actual y la verificamos, así que no se le revela nada nuevo.
- ✅ **En la recuperación por correo, mensaje neutro:** «Elegí una contraseña distinta de la que usabas antes». Dice lo mismo sin confirmar de forma afirmativa que sea la actual.
- ✅ **Sin historial de contraseñas ni bloqueos:** no se guardan contraseñas anteriores ni se limita a quien tiene mala memoria; solo se explica el rechazo y la persona prueba con otra.
- Contexto de lo que hacen otros: NIST 800-63B pide revisar las contraseñas nuevas contra listas filtradas y no exige cambios periódicos; OWASP pide respuestas neutrales en la recuperación para no filtrar datos de la cuenta. No encontré una fuente que diga qué mensaje usan Google, GitHub o Microsoft para este caso puntual, así que esto es criterio propio.

## 4. Requisitos
1. **Perfil:** si la contraseña nueva es igual a la actual, la persona ve el mensaje claro (es y en), en el formulario, sin llamar a Supabase para actualizar y **sin cerrar otras sesiones** ni registrar el cambio en el historial de actividad (no hubo cambio). La comparación se hace con los dos valores que la persona escribió en el formulario (o tras la reautenticación): el plan elige el lugar (esquema de validación o acción) y justifica que no revela nada que la persona no tenga ya.
2. **Recuperación:** si Supabase rechaza la actualización porque la contraseña nueva es la misma (código `same_password` o equivalente; el plan lo verifica contra `@supabase/auth-js` instalado y la documentación), la persona ve el mensaje neutro (es y en) en el formulario. Cualquier otro error sigue siendo `GENERIC_ERROR`.
3. **Perfil, respaldo:** si Supabase igualmente rechaza por «misma contraseña» (por ejemplo, un cambio entre la reautenticación y la actualización), se muestra el mensaje claro y no el genérico.
4. Claves nuevas en `AUTH_ERROR_MESSAGES` y en `messages/es.json` y `messages/en.json`, junto a las demás `auth.errors.*`. Textos en voseo en es, sin guion largo.
5. Sin migraciones ni variables de entorno nuevas; sin cambiar el cierre de otras sesiones, la reautenticación ni las reglas de `passwordField`.
6. Tests unitarios: acción del perfil (igual → mensaje claro y `updateUser` no se llama; distinta → como hoy; rechazo `same_password` de Supabase → mensaje claro), acción de recuperación (`same_password` → mensaje neutro; otro error → genérico; éxito sin cambios), y el esquema/validación si se usa. Sin llamadas reales a Supabase.

## 5. Preguntas abiertas
- ❓ ¿Qué forma tiene exactamente el error de Supabase para «misma contraseña» en la versión instalada (`error.code === 'same_password'`, `error.status` 422, y texto «New password should be different from the old password»)? Lo resuelve el plan leyendo `node_modules/@supabase/auth-js` (no depende de decisión de producto).
- ❓ ¿Cómo muestran el error `ChangePasswordForm` y `PasswordResetForm` (toast, texto bajo el campo, traducción de la clave)? El plan lo lee y decide dónde queda el mensaje.

## 6. Fuera de alcance
- Historial de contraseñas, bloqueo por reutilización, revisión contra listas de contraseñas filtradas (NIST) y política de caducidad.
- `SetupPasswordForm` (la persona no tiene contraseña actual).
- Cambios de otros textos del flujo de contraseña (mensajes de éxito, avisos de cierre de sesiones).
