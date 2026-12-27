# Cambiar la contraseña cierra las otras sesiones: requisitos

Rama: `feature/password-change-close-sessions` (desde `dev` v0.111.15). Es la «etapa 4» opcional del traspaso de sesión a las tiendas (`../2026-11-26-store-session-handoff/`, ver §7 y la prueba 6 de `spec.md`). Decisiones de Arturo del 2026-11-28 (✅).

## 1. Qué hay hoy (verificado en el código)
- `features/auth/actions/handle-change-password.action.ts`: reautentica con `signInWithPassword(currentPassword)` y llama `supabase.auth.updateUser({ password })`. No cierra ninguna otra sesión.
- `features/auth/actions/handle-reset-password.action.ts` («olvidé mi contraseña», con la sesión de recuperación): llama `updateUser({ password })`, `getUser`, `ensureDbUserService`. No cierra otras sesiones.
- `features/auth/actions/handle-setup-password.action.ts` (cuentas de Google que agregan contraseña): fuera de alcance.
- Según la documentación de Supabase, `signOut({ scope })` tiene tres alcances: `global` (por defecto, todas las sesiones), `local` (la actual) y `others` (todas menos la actual). Las sesiones de las tiendas (traspaso) son sesiones **independientes de la misma cuenta**.
- Cambiar la contraseña, por sí solo, no cierra las otras sesiones (a confirmar con la prueba manual: dos navegadores con la misma cuenta).

## 2. Problema
Si alguien cambia la contraseña porque cree que se la filtraron, o recupera su cuenta con «olvidé mi contraseña», cualquier sesión abierta en otro navegador, dispositivo o tienda **sigue viva** hasta que venza su refresh token.

## 3. Decisiones
- ✅ **Alcance:** el cambio de contraseña del perfil y «olvidé mi contraseña». **No** la acción de agregar contraseña a una cuenta de Google (`handle-setup-password`).
- ✅ **Tiendas:** `others` también cierra las sesiones de las tiendas (son sesiones aparte de la misma cuenta, en este navegador y en los demás). Es aceptable: la persona vuelve a tocar «Iniciar sesión» en cada tienda, una vez.
- ✅ **Aviso:** el mensaje de éxito dice que se cerraron las otras sesiones (español e inglés), por ejemplo «Contraseña actualizada. Cerramos tus otras sesiones por seguridad.».

## 4. Requisitos
1. Tras un `updateUser({ password })` **exitoso**, llamar `supabase.auth.signOut({ scope: 'others' })` con el mismo cliente (la sesión actual sigue abierta; en el cambio del perfil la sesión «actual» es la que creó la reautenticación).
2. Si `signOut({ scope: 'others' })` falla, **la contraseña ya cambió**: no fallar la acción; registrar un log fijo (sin datos) y devolver el éxito, avisando con el mensaje corto de siempre (sin la frase de «otras sesiones»), porque no se puede garantizar que se cerraron.
3. Solo se llama si la contraseña se cambió; nunca en un error de reautenticación ni de actualización.
4. El mensaje de éxito nuevo (`auth.success.passwordChange` y `auth.success.passwordReset` en `messages/es.json` y `en.json`) menciona el cierre de las otras sesiones.
5. Sin migraciones, sin variables de entorno nuevas, sin tocar `proxy.ts` ni `lib/supabase/*` ni el traspaso de sesión.
6. `handleLogoutAction`, `handleStoreLogoutAction` y `handleSwitchAccountLogoutAction` no cambian.

## 5. Preguntas abiertas
Ninguna.

## 6. Fuera de alcance
- Agregar contraseña a una cuenta de Google.
- Un botón «Cerrar sesión en todos los dispositivos» (queda como idea, `agent-os/branch-plan.md`).
- Distinguir sesiones de tienda de sesiones de panel (Supabase no ofrece ese filtro).
