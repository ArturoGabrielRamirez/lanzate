# Cambiar la contraseña cierra las otras sesiones: etapas

Plan aprobado: 2026-11-28 (dos vueltas de revisión; la vuelta 2 sin bloqueantes ni importantes). Rama: `feature/password-change-close-sessions`. Leer primero `spec.md` (diseño) y `planning/requirements.md`. Las referencias "4.x" y "2.1" son secciones de `spec.md`. Rutas desde la raíz del repo.

Reglas (`agent-os/standards/feature-pipeline.md`): imports con `@/`, acciones con `actionWrapper`, tipos en `types/`, constantes en `constants/`, textos en `messages/es.json` y `messages/en.json`. **Sin migración**, sin variables de entorno, sin tocar `proxy.ts`, `lib/supabase/*` ni el traspaso de sesión. Nunca correr un `*.integration.test.ts`. **Avisar a Horacio antes de empezar** (toca autenticación).

---

## Etapa 1. El cambio de contraseña y «olvidé mi contraseña» cierran las otras sesiones

Estado: hecha (2026-11-29, 6b084ed67; revisión de código 1: LISTO, `reviews/stage-1-code-review-1.md`; tests: `reviews/stage-1-tests-1.md`, 68 en verde en los 8 filtros del spec §9; prueba manual aprobada, `reviews/stage-1-manual-1.md`)

**Depende de:** nada.

**Objetivo:** tras un `updateUser({ password })` exitoso, cerrar las otras sesiones de la cuenta con `signOut({ scope: 'others' })` y avisarlo en el mensaje de éxito.

**Tareas**
- [x] `features/auth/services/close-other-sessions.service.ts` (nuevo): `closeOtherSessionsService(supabase: SupabaseClient): Promise<boolean>`. Llama `supabase.auth.signOut({ scope: 'others' })` (scope fijo, sin parámetro); si no hay error, verifica con `supabase.auth.getUser()` (mismo cliente) y devuelve `true` solo si tampoco da error (si la sesión propia ya no existe, el SDK se traga el 403 del `signOut` y `getUser` lo detecta); con error devuelto, `getUser` con error o excepción: una línea `console.error('[closeOtherSessionsService] Could not close the other sessions')` sin datos y `false`. Nunca lanza (4.1).
- [x] `features/auth/services/index.ts`: exportar `closeOtherSessionsService`.
- [x] `features/auth/constants/messages.ts`: sumar `PASSWORD_CHANGE_SHORT: "auth.success.passwordChangeShort"` y `PASSWORD_RESET_SHORT: "auth.success.passwordResetShort"` junto a sus hermanas.
- [x] `messages/es.json` (`auth.success`, junto a `:560` y `:565`): cambiar `passwordChange` y `passwordReset` y sumar `passwordChangeShort` y `passwordResetShort`, con los textos de 4.4.
- [x] `messages/en.json` (`auth.success`, junto a `:556` y `:561`): lo mismo, con los textos en inglés de 4.4.
- [x] `features/auth/actions/handle-change-password.action.ts`: importar el servicio por su ruta directa; después del `updateUser` correcto (no antes, y nunca en los dos caminos de error) llamar `closeOtherSessionsService(supabase)` con el **mismo** `supabase`; devolver `PASSWORD_CHANGE` si salió bien y `PASSWORD_CHANGE_SHORT` si no; actualizar el JSDoc de «Flow» (4.2).
- [x] `features/auth/actions/handle-reset-password.action.ts`: lo mismo, con la llamada entre el `updateUser` y el `getUser` (antes de `ensureDbUserService`, 4.3); devolver `PASSWORD_RESET` o `PASSWORD_RESET_SHORT`; actualizar el JSDoc. No tocar el `try/catch` de `ensureDbUserService`.
- [x] Comprobar con `Grep` que no hay otro `updateUser({ password` en `features/` ni en `app/` aparte de estos dos y `handle-setup-password.action.ts` (que no se toca).

**Criterio de terminado:** el cambio de contraseña del perfil y la recuperación cierran las otras sesiones y muestran el mensaje nuevo; si el cierre falla, la contraseña igual se cambia y sale el mensaje corto; la sesión actual sigue abierta en los dos caminos; `handle-setup-password`, los tres logouts, `proxy.ts` y `lib/supabase/*` sin cambios en `git diff`; `bunx tsc --noEmit` sin errores nuevos; `bunx eslint` limpio en los archivos tocados.

**Tests de la etapa** (los escribe `feature-tester`; sin base de datos; listar antes lo que agarra cada filtro)
- `__tests__/features/auth/services/close-other-sessions.service.test.ts`: `signOut` se llama una vez con `[{ scope: 'others' }]`; `true` sin error en `signOut` ni en `getUser` (y `getUser` se llama una vez); `false` y una línea de log fija si `signOut` devuelve error (y `getUser` no se llama); `false`, una línea de log fija y sin datos si `signOut` no da error pero `getUser` sí; `false` sin lanzar si `signOut` lanza; el log no lleva datos.
- `__tests__/features/auth/actions/password-sessions.test.ts` (cliente de Supabase doble, servicio real): perfil con éxito (orden `signInWithPassword` → `updateUser` → `signOut` `others`; mensaje `auth.success.passwordChange`); perfil con reautenticación fallida y con `updateUser` fallido (no hay `signOut`); perfil con `signOut` fallido (éxito con `passwordChangeShort`, `fireLog` igual); reset con éxito (orden y `passwordReset`); reset con `updateUser` fallido (no hay `signOut`); reset con `signOut` fallido (éxito con `passwordResetShort`, `ensureDbUserService` igual); reset con `ensureDbUserService` que lanza (sigue el éxito, el cierre ya se había hecho); nunca `global` ni `local` ni sin argumentos.
- El doble de Supabase de los tests de las acciones suma `getUser`.
- Tienen que seguir pasando: `security-actions.test.ts`, `security-components.test.tsx`, `messages-parity.test.ts`, `store-session/logout-scope.test.ts`, `password-reset-handler.test.tsx`, `password-reset-confirm-route.test.ts`, `change-password-schema.test.ts`. Comando: `bun run test auth/actions auth/services auth/store-session/logout-scope auth/components/security-components auth/password-reset-handler auth/password-reset-confirm-route auth/schemas/change-password-schema global/messages-parity`, o uno por uno con `bun test <archivo>`. Antes, listar lo que agarra cada filtro con el comando de `spec.md` sección 9 (normaliza las barras de Windows) y comprobar que no sale ningún `*.integration.*`.

**Prueba manual** (la hace el usuario; es la que confirma 2.1.4: que `others` cierra de verdad y no solo «sale sin error»). Necesita una cuenta con correo y contraseña, dos navegadores (o un navegador normal y una ventana privada) y una tienda con el traspaso de sesión funcionando (`test.localhost:3000`, como la prueba 6 de `../2026-11-26-store-session-handoff/spec.md`).
0. **Control previo: cuenta de Google sin contraseña** (`handle-setup-password`, fuera de alcance, no usa el código nuevo). Con una cuenta solo de Google con sesión en A y en B, en A ir a `/profile/password` y agregar una contraseña (`SetupPasswordForm`). **Anotar si B sigue con sesión** (recargar `/dashboard` en B). Esto mide si Supabase ya cierra las otras sesiones al cambiar la contraseña (supuesto de `requirements.md:10`; no se puede leer en `node_modules`, depende del servidor de GoTrue).
   - Si B **sigue con sesión**: el supuesto se confirma y el paso 1 sí prueba `others`.
   - Si B **queda afuera**: Supabase ya revoca las otras sesiones al cambiar la contraseña. El paso 1 pasa con o sin el código nuevo y **no distingue**: avisar a Arturo y a Horacio. No es un bug ni hace falta tocar `handle-setup-password`; la llamada a `others` sigue sirviendo como defensa.
1. **Cambio desde el perfil.** En el navegador A y en el B iniciar sesión con la misma cuenta en `http://localhost:3000`. En B, abrir una tienda (por ejemplo `http://test.localhost:3000/es/s/test`), tocar «Iniciar sesión» y pasar por «Continuar como…» para que la tienda quede con sesión. **Hacer lo mismo en A con otra tienda** (sus sesiones de tienda también son «otras»). En A, ir a `/profile/password`, completar contraseña actual y nueva, y enviar.
   - Esperado en A: aparece el aviso «Contraseña actualizada. Cerramos tus otras sesiones por seguridad.» y A sigue con sesión (recargar `/dashboard`: entra sin pedir login).
   - Esperado en A: la tienda de A queda como invitada (recargar dos veces) y el panel de A sigue con sesión.
   - Esperado en B: recargar `/dashboard` lleva a `/login`; recargar la tienda `test.localhost:3000` la muestra como invitada (puede tardar hasta que el navegador pida de nuevo a Supabase; recargar dos veces).
2. **La sesión de A sigue sirviendo.** En A, navegar por tres pantallas privadas y volver a cambiar la contraseña: funciona de nuevo (confirma que la sesión actual no se cerró por error).
3. **Segunda tienda.** Repetir el paso 1 con una segunda tienda abierta en B (otro subdominio): las dos tiendas quedan como invitadas y tocar «Iniciar sesión» en cada una pide login (una vez por tienda).
4. **Olvidé mi contraseña.** El cierre de sesión del panel es global y mataría a B por sí solo, así que el orden importa. Primero, en A cerrar sesión, ir a «Olvidé mi contraseña» y pedir el correo (o pedirlo desde una tercera ventana privada). **Después**, en B iniciar sesión y confirmar que entra a `/dashboard`. Recién entonces, en A abrir el enlace del correo y poner la contraseña nueva **sin cerrar sesión antes**. Esperado: el aviso «Contraseña restablecida. Cerramos tus otras sesiones por seguridad. Ya podés iniciar sesión.», llegada a `/login`; en B, recargar `/dashboard` lleva a `/login`.
5. **Error de reautenticación.** En B iniciar sesión otra vez y confirmar que entra a `/dashboard`; iniciar sesión en A. En el perfil de A, poner mal la contraseña actual: sale el error de siempre y **no** se cierra ninguna otra sesión (B sigue con sesión).
(El control de abajo, «paso 0», se hace **antes** del paso 1.)
6. **Inglés.** Repetir el paso 1 con la app en inglés: el aviso sale en inglés.
7. **(Si se puede) falla del cierre.** Desconectar la red de la máquina entre el `updateUser` y el cierre no es práctico; se cubre con el test. Si en algún caso el aviso sale corto («Contraseña cambiada exitosamente») sin haber hecho nada raro, anotarlo: es el camino de falla del cierre y hay que mirar el log del servidor por `[closeOtherSessionsService]`.
8. **Sin cambios en lo demás.** Cerrar sesión desde el panel y desde una tienda sigue comportándose como antes (panel: cierra todo; tienda: solo esa tienda).

**Estimación:** 0,5 día (servicio y dos acciones: 1,5 h; textos: 0,5 h; tests: 1,5 h; prueba manual y revisión: 1 h). Supuestos: sin cambios en `lib/supabase/*`; los dobles de Supabase siguen el patrón de `email-change-actions.test.ts`; Horacio revisa sin pedir cambios de diseño.

**Total del trabajo:** 0,5 día, una sola etapa.
