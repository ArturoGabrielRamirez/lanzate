# Revisión del plan, vuelta 1

Carpeta: `agent-os/specs/2026-12-07-auth-redirect-edge-cases/`. Revisado: `spec.md`, `tasks.md`, contra `planning/requirements.md` y el código real.

## Resultado: CON OBSERVACIONES

Sin bloqueantes. Un hallazgo `importante` (el alcance del bucle de la decisión D3 es mayor que el que dice el plan) que necesita decisión del usuario antes de implementar la etapa 2. La etapa 1 se puede implementar ya.

## Cobertura de requisitos

| Requisito (requirements.md) | Spec | Tasks |
|---|---|---|
| 1. Callback conserva `redirect` en las 7 ramas, solo si `safeAuthRedirectValue` lo acepta, sin tocar `info`/`error`/`message` | 4.1, tabla 2, sección 5 | Etapa 1 (tareas 1 a 3) |
| 2. Camino feliz del callback no cambia | 4.1 (misma variable), sección 9 | Etapa 1 (tests de camino feliz, prueba manual 6) |
| 3. Con sesión en `/login` o `/signup`: ruta del sitio, dirección completa, o `/dashboard` | 4.2, sección 8 | Etapa 2 (tareas 1 y 2) |
| 4. Sin bucles; no se altera `/store-session/continue` ni `/auth/*` | 4.2 reglas 4 y 5, "Bucles" | Etapa 2 (tarea 4, tests, prueba manual 4 y 8) |
| 5. Compuerta `deletion_pending` intacta | 4.2 "deletion_pending" | Etapa 2 (tarea 4, prueba manual 9) |
| 6. Tests unitarios callback / proxy / existentes | 9 | Etapas 1 y 2 |
| Decisión: todo `redirect` pasa por `safeAuthRedirectValue` / `resolveAuthRedirect` | 4.1, 4.2 | ambas |
| Decisión: sin migraciones, env ni `lib/supabase/*` | 3, 5 | ambas |
| Aviso a Horacio (zona de autenticación) | 11 | cabecera de `tasks.md`, Riesgos |
| Pregunta abierta: cómo probar el callback | 9, D6 | Etapa 1 |

Todos los requisitos están cubiertos. No hay contradicciones con decisiones del usuario.

## Verificado contra el código

- `app/auth/callback/route.ts`: las 7 ramas existen en las líneas citadas (`:61-66`, `:68-72`, `:75-82`, `:91-97`, `:102-108`, `:173-179`, `:246-252`); `safeRedirect` hoy se lee en `:194`. Solo hay esas redirecciones al login (grep de `redirect(` en `app/`). El hoist de `safeAuthRedirectValue` no cambia el camino feliz (mismo valor, misma función).
- `proxy.ts:96-101` es como el spec lo describe; la compuerta `deletion_pending` (`:103-115`) queda después. El matcher excluye `auth/callback`, `auth/confirm` y `auth/store-session`.
- `AUTH_ROUTES`, `isAuthRoute` (`startsWith`), `getPathnameWithoutLocale` (`/^\/([a-z]{2})(\/.*)?$/`), `resolveAuthRedirect` (rechaza `\`, control, `//`, otros hosts): coinciden con lo citado.
- Filtros de tests (listados con el comando de la guía): `proxy` -> 3 archivos (`proxy.test.ts`, `subdomain-routing.test.ts`, `proxy-matcher.test.ts`); `auth-redirect` -> `resolve-auth-redirect.test.ts`; `route-guards` -> `route-guards-store-continue.test.ts`; `build-login-redirect` -> `build-login-redirect.test.ts`. Ninguno es `.integration.`. `callback-route`, `callback-login-url`, `signed-in-auth-redirect` hoy no agarran nada (correcto). Existen `__tests__/helpers/mock-barrel-exports.ts` y `__tests__/app/` (con `signup/`). Los archivos a mockear existen: `features/auth/data/delete-auth-user.data.ts`, `features/storefront/orders/data/count-claimable-orders-by-email.data.ts`.

## Hallazgos

### 1. importante: el bucle de D3 es una clase de casos, no solo dos páginas
- Archivos: `proxy.ts:97` (usa `hasValidSession` = `getClaims()`, que solo valida el JWT, `features/auth/utils/supabaseProxy.ts:64`), `app/[locale]/(public)/invite/[token]/page.tsx:62-84`, `app/[locale]/(private)/profile/my-orders/page.tsx:31-35`, `features/auth/services/get-store-continue-view.service.ts:52-66`, `features/auth/services/start-store-session.service.ts:115`.
- **Confirmado que es real.** `invite/:83` (usuario sin fila en `users`; `getSession` no valida) y `my-orders/:34` (`getUser()` valida contra Supabase y falla con la sesión revocada) mandan a `/login?redirect=<ellas mismas>` mientras el proxy cree que hay sesión. Con la etapa 2: página -> login -> proxy -> la misma página, hasta `ERR_TOO_MANY_REDIRECTS`. Pasa solo con JWT vigente y sesión inútil (hasta que vence el token).
- **Pero no son solo esas dos.** Otros que mandan al login con un `redirect` tras un `getUser()` fallido: la pantalla `/store-session/continue` (`loginUrl` con `redirect=<issueUrl>` en `get-store-continue-view.service.ts:52-66`; `/auth/store-session/*` no pasa por el proxy, pero el login sí), y el camino `start`/`issue` del traspaso de sesión de tienda. El plan solo nombra invite y my-orders.
- **No es nuevo en esencia:** hoy la misma sesión inútil ya rebota por `private-shell.tsx:63` -> `/login` (sin `redirect`) -> proxy -> `/dashboard` -> ... Cambia que ahora también rebotan páginas públicas (invitación, tienda) que antes salían del bucle yendo a `/dashboard` (y de ahí caían en el bucle viejo, así que el usuario igual no entraba: es un empate técnico, no una regresión de "antes andaba").
- **Qué opción conviene:** A (aceptar y anotar) es defendible, **si** el spec dice la verdad completa (la clase entera, no dos páginas) y lo aprueba el usuario. B solo arregla la invitación y deja el resto: no la recomiendo. C está fuera de alcance (zona de equipos). Si el usuario quiere cerrar la clase entera en esta rama, hay una **opción D** barata: cuando el proxy redirige desde `/login?redirect=` a un destino, deja una cookie corta (por ejemplo 30 s, `auth_redirect_hop=1`); si el proxy ve esa cookie al volver a `/login` con sesión, ignora `redirect` y manda a `/dashboard` (corta el bucle al segundo salto). Son ~10 líneas más en `proxy.ts` (zona de Horacio) y un test.
- Propone: reescribir D3 del spec con la lista completa de páginas, y preguntar al usuario A o D (ver preguntas).

### 2. menor: destino de tienda con sesión solo en la raíz (modo sin traspaso)
- Archivos: `features/storefront/utils/storefront-auth-url.ts:81-93` (camino "legacy": `/login?redirect=<dirección completa de la tienda>`), `start-store-session.service.ts:121-133` (`AUTH_HANDOFF_SECRET` ausente), memoria del proyecto (la variable falta en Vercel hasta el merge a `main`).
- Quien ya tiene sesión en la raíz y toca «Iniciar sesión» desde una tienda en modo legacy hoy cae en `/dashboard`; con la etapa 2 vuelve a la tienda **como invitado** (las cookies no se comparten entre hosts), sin aviso. No es un bucle automático (la tienda se dibuja y hay que tocar otra vez). Es lo que pide el requisito 3, así que no se cambia el diseño.
- Propone: una fila en la sección 8 del spec y un punto en la prueba manual de la etapa 2 (caso "sesión en la raíz, botón de la tienda en modo legacy"). Con el traspaso activo, `start` ya resuelve el caso antes del login.

### 3. menor: D4 (limpiar la query al ir a `/dashboard`) no lo pide ningún requisito
- Archivo: `spec.md` 4.2 nota (b), D4; `tasks.md` etapa 2 tarea 2.
- El requisito 3 dice "`/<locale>/dashboard` como hoy". Limpiar `url.search` es un cambio de comportamiento no pedido (menor y razonable, pero es lo que la regla de simplicidad llama agregado sin requisito).
- Propone: dejar la opción B (no tocar) salvo que el usuario quiera la barra limpia. Si se mantiene, está bien que el test lo fije.

### 4. menor: doble validación en `buildCallbackLoginUrl`
- Archivo: `spec.md` 4.1.
- El callback ya valida una vez (`safeRedirect`) y la función vuelve a validar. Es idempotente y barato, pero son dos fuentes de verdad y el requisito no lo pide. Propone: mantener una sola (la de la función es la más segura, porque cubre llamadores futuros) y que el callback le pase el valor crudo, o dejar la doble validación con un comentario de una línea. Cualquiera de las dos sirve; no bloquea.

### 5. menor: `safeAuthRedirectValue` sale del `try` del callback
- Archivo: `app/auth/callback/route.ts` (hoist).
- Hoy la lectura vive dentro del `try` (error -> `unexpected_error`); tras el hoist, una excepción ahí sería un 500. `resolveAuthRedirect` captura sus `new URL`, así que en la práctica no lanza. Propone: una línea en el spec que lo diga, nada más.

## Respuestas a los puntos pedidos

**(a) Bucle D3.** Ver hallazgo 1. Otras páginas con sesión "no útil" que mandan a `/login?redirect=`: `store-session/continue`, el traspaso de tienda; `claim/page.tsx:25` y `(legal)/layout.tsx:9` mandan a `/login` **sin** `redirect` (no activan la rama nueva, igual que el plan dice). `storefront-auth-url.ts` no genera bucle automático (ver hallazgo 2).

**(b) Lista de destinos descartados.** Suficiente y sin falsos positivos relevantes:
- `getPathnameWithoutLocale` trata cualquier par de letras como idioma (`/ab/login` también se descarta): inofensivo.
- `isAuthRoute` usa `startsWith`: descarta `/loginfoo` y `/signup-x`; no existe ninguna ruta real con ese prefijo (en `app/[locale]/(public)` solo están `login` y `signup`). Aceptable, como dice el spec.
- Decodificar una sola vez cubre `/%6Cogin`; `/%256Cogin` queda como página literal inexistente (404, sin bucle). `new URL` normaliza `..`, `.` y `%2e%2e`. Un destino que quede `//x` tras normalizar (`/..//evil.com`) sale como `/es//evil.com`, mismo origen: no es redirección abierta, porque siempre se antepone `/<locale>`.
- Mayúsculas: se lleva a minúsculas antes de comprobar; Next no resuelve `/Login`, así que no hay bucle real.
- Sugerencia menor de tests: sumar `/LOGIN`, `/es/Login`, `/login;x` y una dirección de tienda cuyo path sea `/es/login` (todas deben caer a `null`).

**(c) Callback.** Las 7 ramas con `buildCallbackLoginUrl`, `safeRedirect` ya validado; los valores inseguros quedan en `null`. El camino feliz usa la misma variable: sin cambio. Correcto.

**(d) Filtros de tests.** Verificados (ver "Verificado"). Ninguno agarra integración. Evitar `oauth` y `callback` a secas, como dice el plan.

**(e) Supabase devuelve `redirectTo` con el error agregado.** No se puede comprobar en el repo (el servidor de Auth no está en `node_modules`). Evidencia indirecta: el callback ya lee `error`/`error_description` de la query y su rama de cancelación existe, y el camino feliz ya depende de que la query de `redirectTo` (`redirect`) sobreviva al viaje por Supabase. La doc de Supabase dice que los errores de OAuth vuelven al `redirectTo` como parámetros agregados; si cambiara la forma (por ejemplo el error en el fragmento), la prueba manual 1 lo detecta. El plan ya lo tiene como supuesto verificable; basta.

**(f) Bucles con `/store-session/continue`, `/auth/*` y `deletion_pending`.**
- `/store-session/continue` y `/auth/*` no son `AUTH_ROUTES`, no entran a la rama; `auth/callback`, `auth/confirm` y `auth/store-session` ni pasan por el proxy (matcher). Sin bucle propio. El test existente `route-guards-store-continue.test.ts` fija el primero.
- `deletion_pending`: la rama nueva está antes de la compuerta, como la actual. Un destino protegido se decide en la petición siguiente (dos saltos, como hoy con `/dashboard`); un destino no protegido (`/invite/...`, tienda) esquiva la compuerta igual que hoy. Correcto.

## Revisión por punto de la guía

- Modelo de datos, concurrencia, permisos: no aplica (sin base, sin escritura, callback público).
- Convenciones: archivos nuevos en kebab-case y en `features/auth/utils/`; sin textos nuevos; Prisma no se toca.
- Etapas: cada una deja la app andando y se puede mergear sola; tamaño correcto. Tests y prueba manual alcanzan (sumar el punto del hallazgo 2).
- Zona de Horacio: `proxy.ts` y `app/auth/callback/route.ts` declaradas.

## Preguntas para el usuario

1. **D3 (bucle con sesión inútil).** Opciones: A, aceptar y anotar la clase completa; D, cookie corta de un salto que corta el bucle en el proxy (~10 líneas, zona de Horacio). Recomendación: A si se quiere cerrar rápido y la etapa 2 es opcional para el hito; D si se prefiere no dejar un bucle nuevo en páginas públicas antes del lanzamiento. No recomiendo B ni C.
2. **D4 (limpiar la query en `/dashboard`).** A: limpiar; B: no tocar. Recomendación: B (mínimo cambio, no lo pide ningún requisito).

## Conclusión

CON OBSERVACIONES. La etapa 1 está lista para implementar. La etapa 2 puede arrancar cuando el usuario decida D3; el plan debe reescribir D3 con la lista completa (hallazgo 1).

## Archivos tocados

- `agent-os/specs/2026-12-07-auth-redirect-edge-cases/reviews/plan-review-1.md` (este informe)
