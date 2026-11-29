# Revisión del plan, vuelta 1

Carpeta: `agent-os/specs/2026-11-28-password-change-sessions/`. Revisé `planning/requirements.md`, `spec.md` y `tasks.md` contra el código de la rama (`feature/password-change-close-sessions`, sobre v0.111.15) y contra `node_modules/@supabase/auth-js` 2.89.0 y `@supabase/ssr` 0.8.0. No hay informes anteriores.

**Resultado: CON OBSERVACIONES.** No hay bloqueantes. Hay dos hallazgos importantes: el riesgo de que el SDK se trague un 401/403 está mal descrito y se puede detectar por poco costo, y el paso 4 de la prueba manual no prueba lo que dice. El resto son menores. El diseño de fondo está bien: un servicio con alcance fijo, el mismo cliente, el orden y los mensajes.

## 1. Cobertura de requisitos

| Requisito (`requirements.md`) | Spec | Etapa |
|---|---|---|
| §3 Alcance: perfil + «olvidé mi contraseña»; no `handle-setup-password` | §1, §2 (llamadores), §5 (caminos recorridos), §12 | Etapa 1 (tareas 6, 7 y 8) |
| §3 Tiendas: `others` también cierra las sesiones de tienda | §8 (fila «Tienda abierta…») | Etapa 1, prueba manual 1 y 3 (solo con la tienda en B, ver hallazgo 5) |
| §3 Aviso en es/en | §4.4 | Etapa 1 (tareas 3, 4 y 5) |
| §4.1 `signOut({ scope: 'others' })` tras un `updateUser` exitoso, mismo cliente | §2.1, §4.1, §4.2 paso 6, §4.3 paso 4 | Etapa 1 (tareas 1, 6 y 7) |
| §4.2 Si falla: no fallar, log fijo sin datos, mensaje corto | §4.1, §8 (dos primeras filas), §10.2 y §10.3 | Etapa 1 (tarea 1 y tests) |
| §4.3 Solo si la contraseña cambió | §4.2 pasos 4 y 5, §4.3 paso 3 | Etapa 1 (tests: reautenticación y `updateUser` fallidos) |
| §4.4 Textos nuevos de `passwordChange` y `passwordReset` | §4.4 | Etapa 1 (tareas 4 y 5) |
| §4.5 Sin migraciones, variables de entorno, `proxy.ts`, `lib/supabase/*` ni traspaso | §1, §3, §11, §12 | Etapa 1 (criterio de terminado, `git diff`) |
| §4.6 Los tres logouts no cambian | §2 (fila «Los otros `signOut`»), §12 | Etapa 1 (criterio de terminado y `logout-scope.test.ts`) |
| §1 «Cambiar la contraseña, por sí solo, no cierra otras sesiones (a confirmar con la prueba manual)» | §2.1 | Ningún paso manual lo confirma por separado (hallazgo 6) |

Todo requisito ✅ tiene su lugar. No hay contradicciones con las decisiones del usuario. La única idea que el plan agrega (verificar el cierre) la propongo yo en el hallazgo 1.

## 2. Lo que verifiqué y está bien

- **El alcance no puede cambiar por error (punto 1).** `GoTrueClient.ts:2137` (`signOut` con valor por defecto `global`), `:2145-2175` (`_signOut`), `:2169` (`if (scope !== 'others')`, el único lugar que llama a `_removeSession`) y el comentario de `:2135`: con `others` no hay `SIGNED_OUT`. En `createServerClient.ts:185-210`, `onAuthStateChange` solo escribe cookies en `SIGNED_IN`, `TOKEN_REFRESHED`, `USER_UPDATED`, `PASSWORD_RECOVERY`, `SIGNED_OUT` y `MFA_CHALLENGE_VERIFIED`, así que `others` no toca las cookies de la sesión actual. En `GoTrueAdminApi.ts:94-118`, un alcance inválido **lanza** (`:98-101`), cosa que el `catch` del servicio cubre. El alcance va escrito dentro del servicio, sin parámetro, y un test lo fija con `toHaveBeenCalledWith({ scope: 'others' })`. Alcanza.
- **Qué token usa en el perfil.** `cookies.ts:317-320`: `getItem` lee primero `setItems` (memoria) y después las cookies. Después de `signInWithPassword`, `_useSession` → `__loadSession` (`GoTrueClient.ts:1598-1700`) usa la sesión **nueva**. Las cookies de esa sesión ya se escriben en `SIGNED_IN` (`setAll` en `lib/supabase/server.ts:38-46`, que en una acción de servidor sí escribe). La sesión vieja de este navegador pasa a ser «otra» y se revoca. Es inofensivo y el spec lo explica bien (§2.1.2).
- **Error de carga de sesión.** Si `__loadSession` falla al refrescar, `_signOut` devuelve `{ error: sessionError }` (`:2148-2150`). El servicio devuelve `false` y sale el mensaje corto. Es honesto.
- **Orden en el reset (punto 3).** Que el cierre vaya antes de `getUser`/`ensureDbUserService` es correcto. Si después `ensureDbUserService` hace su `signOut()` global (`ensure-db-user.service.ts:103`), usa la sesión de recuperación, que `others` conservó: revoca todo, también la actual, y borra cookies (como hoy). No hay conflicto, y el texto «Cerramos tus otras sesiones… Ya podés iniciar sesión» sigue siendo cierto en ese caso. El comentario de `handle-reset-password.action.ts:69-72` (mismo cliente) se respeta.
- **Mensajes (punto 4).** `Form.tsx:91` usa `useTranslations()` sin namespace y `:156-161` llama `translateMessageKey(response.message, t, displaySuccess, …)`. `translate-message-key.ts`: la regex `^[a-z0-9]+(?:[._-][a-z0-9]+)+$/i` acepta `auth.success.passwordChangeShort` (no distingue mayúsculas). `app/[locale]/layout.tsx:71` pasa el catálogo entero (`getMessages`) al proveedor del cliente. Las claves nuevas se traducen sin tocar `Form`. Las líneas citadas (`es.json:560/565`, `en.json:556/561`, `messages.ts:15/20`) coinciden.
- **Llamadores y caminos.** `handleChangePasswordAction` solo lo usan `ChangePasswordForm.tsx:46` y el mock de `security-components.test.tsx`. `handleResetPasswordAction` solo lo usan `PasswordResetForm.tsx:58`, el barril de acciones, `actions.dbtest.ts` y el `*.integration` (que no se corre). Los únicos `updateUser(` en `features/`, `app/` y `lib/` son estos dos, `handle-setup-password.action.ts:63` (fuera de alcance) y `request-email-change.service.ts:59` (correo, no contraseña). No hay `updateUserById` con contraseña.
- **Tests existentes.** Existen los 7 archivos que el plan lista como «tienen que seguir pasando». Ninguno fija el texto actual de `auth.success.passwordChange`: `security-components.test.tsx:53` mockea `messages.success` del formulario, no la clave de la acción. Los filtros `auth/actions` y `auth/services` hoy traen solo cuatro archivos `.test.ts`, ninguno `*.integration.*` (lo comprobé normalizando las barras de Windows, ver hallazgo 8).
- **Sesiones de tienda y login/reclamo (punto 5).** El plan no toca el traspaso, `proxy.ts` ni `lib/supabase/*`. Que se cierren las sesiones de tienda es la decisión ✅ del usuario. Login, «Continuar como…», el reclamo y los logouts no se modifican.
- **Aviso a Horacio (punto 7).** Está en `spec.md` §11 (con la lista de archivos) y en el encabezado de `tasks.md`. Una etapa de 0,5 día con 7 archivos es un tamaño razonable y deja la app andando.
- **Convenciones.** Servicio en kebab-case con `.service.ts`, en el barril, `SupabaseClient` como tipo (igual que `ensureDbUserService`), sin Prisma, sin UI nueva y textos en es/en al lado de sus hermanos. Bien.

## 3. Hallazgos

### 1. importante: el «no-op silencioso» de 401/403 se puede detectar, y la fila de concurrencia está mal

- **Dónde:** `spec.md:38` (§2.1.4), `spec.md:167` (fila 401/403/404: «no hay forma de detectarlo desde la acción»), `spec.md:171` (dos cambios a la vez), `spec.md:207` (§10.9).
- **Qué está mal.** El caso real en que `others` «sale bien» sin cerrar nada es que la sesión **propia** ya no exista cuando llega el `/logout`. Entonces GoTrue responde 403 `session_not_found` (o 401) y `_signOut` lo traga (`GoTrueClient.ts:2157-2167`). Esto pasa justo en el caso de concurrencia de la fila `:171`: A y B cambian la contraseña casi a la vez y el `signOut('others')` de A llega primero. Eso revoca la sesión de B. El de B recibe 403, el SDK lo toma como éxito y B ve «Cerramos tus otras sesiones», pero **la sesión de A sigue abierta**. Así que la fila está invertida: queda abierta la sesión del que cerró **primero**, no la del que terminó último, y el otro recibe un mensaje falso. Es el escenario del requisito (alguien que tiene la contraseña filtrada y una sesión abierta), aunque sea poco probable. El requisito 2 pide no prometer lo que no se puede garantizar.
- **Se puede detectar barato.** `_getUser` (`GoTrueClient.ts:1729-1771`) devuelve error cuando el JWT trae un `session_id` que ya no existe; el comentario de `:1759-1760` lo dice así. Además, en ese caso borra la sesión y las cookies, que es lo correcto para una sesión revocada.
- **Qué propongo** (una de dos):
  - (a) **Recomendado.** En el servicio, si `signOut` no devolvió error, hacer `const { error: userError } = await supabase.auth.getUser()` y devolver `!userError`. Es un pedido más en el perfil. En el reset, la acción ya llama a `getUser` justo después y se podría reusar, pero es más simple dejarlo dentro del servicio. Así `true` significa «Supabase aceptó el cierre y mi sesión sigue viva», que es lo único que se puede afirmar. Sumar un test: `signOut` sin error y `getUser` con error → `false`, una línea de log y sin datos.
  - (b) Usar `supabase.auth.admin.signOut(accessToken, 'others')` (`GoTrueAdminApi.ts:94`), que devuelve el 401/403/404 sin tragarlo. Hay precedente en `features/auth/data/burn-store-session-token.data.ts:48`, pero obliga a sacar el token con `getSession()` y se saltea el lock del cliente. Lo descarto.
  - En cualquier caso, corregir la fila `:171` y quitar «no hay forma de detectarlo» de `:167` y de §10.9 (lo que no se puede verificar son las **otras** sesiones; la propia sí).

### 2. importante: el paso 4 de la prueba manual no prueba el reset

- **Dónde:** `tasks.md:40`.
- **Qué está mal.** El paso dice: «En B iniciar sesión de nuevo. En A cerrar sesión, ir a "Olvidé mi contraseña"…». Pero el logout del panel es **global** (`handle-logout.action.ts:51`, `signOut()` sin alcance, como dice el propio paso 8). Cerrar sesión en A ya mata la sesión de B, así que «en B, recargar `/dashboard` lleva a `/login`» pasaría aunque el reset no cerrara nada.
- **Qué propongo.** Cambiar el orden: primero A cierra sesión (o usar una tercera ventana privada sin sesión para pedir el correo), **después** B inicia sesión y comprueba que entra a `/dashboard`, y recién entonces A abre el enlace y pone la contraseña nueva. Solo así B en `/login` prueba el reset.

### 3. menor: el paso 5 de la prueba manual necesita que B vuelva a tener sesión

- **Dónde:** `tasks.md:41`.
- **Qué está mal.** Después del paso 4, B ya no tiene sesión, así que «B sigue con sesión» no se puede comprobar.
- **Qué propongo.** Empezar el paso con «En B iniciar sesión otra vez y confirmar que entra a `/dashboard`».

### 4. menor: falta el paso con la cuenta de Google

- **Dónde:** `tasks.md:34-44`.
- **Qué está mal.** No hay ningún paso que compruebe que agregar contraseña a una cuenta de Google (`handle-setup-password`, fuera de alcance por decisión ✅) **no** cierra las otras sesiones.
- **Qué propongo.** Agregar un paso: una cuenta solo de Google con sesión en A y en B; en A, desde `/profile/password` (`SecurityPageView` muestra `SetupPasswordForm`), agregar una contraseña. Esperado: el mensaje de siempre y B sigue con sesión. Este paso también confirma el supuesto de `requirements.md:10` (ver hallazgo 6).

### 5. menor: la tienda en el mismo navegador A no se prueba

- **Dónde:** `tasks.md:35-39`; `requirements.md:17` («en este navegador y en los demás»).
- **Qué está mal.** Solo se prueba la tienda abierta en B. Las sesiones de tienda de A también son «otras», porque son sesiones aparte que creó el traspaso, y deberían quedar como invitadas.
- **Qué propongo.** En el paso 1, abrir también una tienda con sesión en A. Esperado: después del cambio, la tienda de A queda como invitada y el panel de A sigue con sesión.

### 6. menor: el supuesto «cambiar la contraseña por sí solo no cierra otras sesiones» no se confirma

- **Dónde:** `requirements.md:10`.
- **Qué está mal.** El requisito pide confirmarlo con la prueba manual y ningún paso lo hace por separado.
- **Qué propongo.** El paso de Google del hallazgo 4 lo cubre (`updateUser` sin `others` deja a B con sesión). Anotarlo así en el paso.

### 7. menor: el código del traspaso que esté en vuelo durante el cambio

- **Dónde:** `spec.md` §8.
- **Qué está mal.** Un código sellado del traspaso emitido antes del cambio y canjeado después crea una sesión nueva que `others` no cerró. El código dura 60 s (`STORE_SESSION_CODE_TTL_MS`, `features/auth/constants/store-session.constants.ts`) y está atado a la cookie de estado del navegador que lo pidió. El riesgo es mínimo y no pide código.
- **Qué propongo.** Agregar una fila en §8 que lo documente como riesgo aceptado.

### 8. menor: el comando para listar archivos no anda en Windows y faltan comandos para los tests que «siguen pasando»

- **Dónde:** `spec.md:195`; `tasks.md:29` y `:32`.
- **Qué está mal.**
  - El comando de `feature-pipeline.md` §4 (`f.includes('<filtro>')`) no imprime nada en Windows: `Bun.Glob` devuelve rutas con `\` y el filtro usa `/`. Puede dar una falsa sensación de que no hay `*.integration.*`. `scripts/run-unit-tests.ts:76` sí normaliza las barras.
  - Los filtros `auth/actions` y `auth/services` no traen `security-components.test.tsx`, `messages-parity.test.ts`, `store-session/logout-scope.test.ts` ni los otros que deben seguir pasando.
- **Qué propongo.**
  - Normalizar con `f.split(String.fromCharCode(92)).join('/')` antes del `includes`.
  - Listar los comandos exactos, por ejemplo `bun test __tests__/features/global/messages-parity.test.ts` y `bun test __tests__/features/auth/components/security-components.test.tsx`, o `bun run test auth/store-session auth/components auth/schemas global/messages-parity` después de listar qué agarra cada filtro.

## 4. Preguntas para el usuario

1. **¿Se verifica que la sesión propia sigue viva después del cierre (hallazgo 1)?**
   - Opción A: sí, con un `getUser` dentro del servicio. Es un pedido más, y si la sesión fue revocada sale el mensaje corto.
   - Opción B: no; se acepta el riesgo y solo se corrige el texto del spec.
   - **Recomiendo A:** cuesta unas pocas líneas y un test, y evita decir «cerramos tus otras sesiones» justo en el caso en que otra sesión quedó abierta.

## 5. Archivos tocados

- `agent-os/specs/2026-11-28-password-change-sessions/reviews/plan-review-1.md` (nuevo, este informe).
