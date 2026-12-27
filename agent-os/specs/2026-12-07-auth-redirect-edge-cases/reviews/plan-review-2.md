# Revisión del plan, vuelta 2

Carpeta: `agent-os/specs/2026-12-07-auth-redirect-edge-cases/`. Revisado: `spec.md` y `tasks.md` corregidos, contra `planning/requirements.md`, `reviews/plan-review-1.md` y el código real (`proxy.ts`, `lib/supabase/proxy.ts`, `features/auth/utils/supabaseProxy.ts`, `resolve-auth-redirect.ts`, `invite/[token]/page.tsx`, `my-orders/page.tsx`, `start-store-session.service.ts`, `private-shell.tsx`).

## Resultado: CON OBSERVACIONES

Sin bloqueantes ni importantes. La cookie `lz-auth-redirect-hop` corta de verdad el bucle página -> `/login?redirect` -> proxy -> página en el segundo salto. Quedan cinco menores (texto de una prueba manual que promete más de lo que el diseño garantiza, un detalle de testeabilidad, y casos borde que conviene dejar escritos). Se puede implementar.

## Hallazgos de la vuelta 1: verificación

| Hallazgo 1 | Estado |
|---|---|
| 1 (importante, clase de bucle) | Resuelto: D3 = opción D, lista completa de páginas en 4.2, tests de cookie en 9, aviso a Horacio en 11. Ver el análisis del diseño abajo. |
| 2 (tienda sin traspaso) | Resuelto: fila en la sección 8 y prueba manual 11. |
| 3 (D4) | Resuelto: no se toca la query; se fija con un test. |
| 4 (doble validación) | Resuelto: una validación en el callback y una pasada defensiva con comentario. |
| 5 (hoist fuera del `try`) | Resuelto: nota en 4.1 y tarea con comentario. |
| Sugerencia de tests (`/LOGIN`, `/es/Login`, `/login;x`, tienda con `/es/login`) | Resuelto: en 9 y en la tarea de tests. |

## Cobertura de requisitos

| Requisito / decisión | Spec | Etapa |
|---|---|---|
| 1. Callback conserva `redirect` en las 7 ramas, solo si es seguro | 4.1, tabla 2, sección 5 | Etapa 1 |
| 2. Camino feliz sin cambio | 4.1, sección 9 | Etapa 1 (tests, prueba manual 6) |
| 3. Con sesión en `/login` o `/signup`: ruta, dirección o `/dashboard` | 4.2, sección 8 | Etapa 2 |
| 4. Sin bucles; no se altera `/store-session/continue` ni `/auth/*` | 4.2 reglas 4 y 5, "Bucles", cookie | Etapa 2 (tareas, tests, pruebas 4, 8, 10) |
| 5. Compuerta `deletion_pending` intacta | 4.2 (h), "deletion_pending" | Etapa 2 (tarea 5, prueba 9, test 8 de cookie) |
| 6. Tests unitarios | 9 | Etapas 1 y 2 |
| Todo `redirect` por `resolveAuthRedirect` | 4.1, 4.2 | ambas |
| Sin migración, env ni `lib/supabase/*` | 3, 5 | ambas |
| D3 (cookie de un salto) | 4.2, 8, 10 | Etapa 2 |
| D4 (no tocar la query, diferido) | 4.2 (b), 10, 12 | Etapa 2 |
| Aviso a Horacio | 11 | cabecera de `tasks.md`, Riesgos |
| Pregunta abierta (probar el callback) | 9, D6 | Etapa 1 |

Todos cubiertos. Ninguna contradicción con las decisiones del usuario (D3 y D4 están como las pidió).

## Análisis del diseño de la cookie (lo nuevo)

- **¿Corta el bucle?** Sí. Con sesión de JWT vigente y página que falla (invitación, `my-orders`): petición 1 `/login?redirect=/invite/x` -> el proxy pone la cookie y va a la página; la página manda a `/login?redirect=...`; petición 2 trae la cookie -> `redirect` ignorado, cookie borrada, `/<locale>/dashboard`. Verificado contra `invite/[token]/page.tsx:65,83` (el valor lleva `/invite/<token>`, sin idioma) y `my-orders/page.tsx:34`. El camino `start`/`issue` (`start-store-session.service.ts`) también cae: el destino `/auth/store-session/issue?...` es del mismo host de la raíz, así que la cookie se pone y el segundo salto se corta.
- **Destino otra tienda:** no se pone (host distinto). Correcto: la cookie es de la raíz, no viaja a la tienda y solo taparía un `redirect` legítimo después.
- **Destino que cae en `/dashboard`:** no se pone. Correcto: `/dashboard` no manda a `/login?redirect=` (`private-shell.tsx:63` manda a `/login` **sin** `redirect`).
- **Cookie vencida (30 s):** el navegador deja de enviarla; vuelve a funcionar el destino. Correcto.
- **Dos pestañas:** la cookie es del navegador, no de la pestaña. Dentro de los 30 s, lo que una pestaña activó afecta a la otra (el segundo `/login?redirect=` va a `/dashboard`). Es el mismo caso aceptado (g); falta la fila en la sección 8 (hallazgo 3).
- **Redirección cacheada por el navegador:** `NextResponse.redirect` es 307 sin `Cache-Control`, no se cachea; cada petición pasa por el proxy y recibe su propio `Set-Cookie`. Sin riesgo. Sí hay un matiz: un `Set-Cookie` también se acepta en una precarga (`prefetch`) de un `<Link>` hacia `/login?redirect=...` con sesión; no hay hoy un enlace así a la raíz desde páginas con sesión (los de la tienda son entre hosts y no se precargan), así que solo se anota (hallazgo 3).
- **`Set-Cookie` y `NextResponse.redirect`:** `NextResponse.redirect(dest)` + `response.cookies.set(...)` es la forma correcta; el `Set-Cookie` sale en esa respuesta. El borrado repite `httpOnly`, `sameSite`, `secure`, `path` y `maxAge: 0`: el navegador lo reemplaza. Correcto.
- **Cookies de sesión de Supabase:** `updateSession` escribe los tokens refrescados en `sessionResponse` (la respuesta de next-intl), y el bloque devuelve una respuesta **nueva**, así que esas cookies se descartan en este redirect. **No es un cambio de esta rama**: el bloque actual (`proxy.ts:96-101`), la compuerta (`:108-115`) y el redirect al login (`:118-129`) hacen lo mismo hoy; `hasValidSession` ya leyó los tokens refrescados desde `request.cookies` (que `setAll` actualizó), y la petición siguiente vuelve a refrescar. Con refresco rotativo el token viejo se puede reutilizar dentro de la ventana de gracia de Supabase. Se anota (hallazgo 2), no se corrige aquí. La cookie nueva sí se adjunta a la respuesta correcta.
- **Orden respecto de la compuerta, `/store-session/continue`, `/auth/*`:** la rama sigue antes de `deletion_pending` (sin mover), `isAuthRoute` no incluye `/store-session/continue` ni `/auth/*`, y el matcher excluye `auth/callback`, `auth/confirm`, `auth/store-session`. Sin cambios en esos caminos.
- **Redirección abierta:** `resolveAuthRedirect` rechaza `//`, `\`, caracteres de control, otros hosts y `lanzate.app.otro.com`; el destino de ruta siempre se antepone con `/<locale>` sobre el origen actual. `/..//evil.com` sale como `/es//evil.com` (mismo origen). Sin hallazgo.

## Hallazgos

### 1. menor: la prueba manual 10 promete más de lo que el diseño garantiza
- Archivo: `tasks.md` etapa 2, prueba manual 10 (y `spec.md` 4.2, párrafo de "Páginas con el patrón").
- La segunda variante dice: con una sesión inútil real (token revocado, JWT vigente), abrir `/es/profile/my-orders` y esperar que "no aparece `ERR_TOO_MANY_REDIRECTS`; a lo sumo termina en `/es/dashboard`". Con una sesión realmente inútil, después del corte el proxy manda a `/es/dashboard`, `PrivateShell` (`features/layout/components/private-shell.tsx:62-63`) manda a `/es/login` sin `redirect` y el proxy vuelve a `/es/dashboard`: el bucle **ya existente** sigue y el navegador igual muestra `ERR_TOO_MANY_REDIRECTS`. El propio spec lo dice en 4.2 y en 12, pero la prueba manual lo contradice y haría fallar el QA por una expectativa equivocada.
- Propone: la prueba 10 verifica solo lo que la cookie garantiza: con sesión **válida** abrir dos veces seguidas `/es/login?redirect=%2Finvite%2Fx` (la primera va a la invitación y deja la cookie, la segunda va a `/es/dashboard` y la borra). Para la sesión inútil, anotar "puede seguir mostrando `ERR_TOO_MANY_REDIRECTS` por el bucle de `PrivateShell` que ya existe; lo nuevo es que el corte ocurre en el segundo salto y no en el primero".

### 2. menor: la redirección descarta las cookies de sesión refrescadas (ya pasa hoy)
- Archivo: `proxy.ts:84,97-101` (el bloque nuevo hereda el patrón).
- `NextResponse.redirect(...)` no copia las cookies que `updateSession` puso en `sessionResponse`. Igual que hoy en las otras tres redirecciones del proxy; no se agrava.
- Propone: nada en esta rama; una línea en la sección 12 ("fuera de alcance: las redirecciones del proxy no copian las cookies de `sessionResponse`") para que no se pierda. Si Horacio lo quiere cerrar de paso, son 3 líneas (`sessionResponse.cookies.getAll().forEach(c => response.cookies.set(c))`, como en `:152-154`), pero no lo pide ningún requisito.

### 3. menor: casos borde sin fila en la sección 8
- Archivo: `spec.md` sección 8.
- Faltan dos filas: (a) dos pestañas (la cookie es del navegador; se trata igual que (g)); (b) precarga (`prefetch`) de un enlace a `/login?redirect=` con sesión pone la cookie (hoy no existe un enlace así; solo anotarlo para quien agregue uno). Además, la invitación manda a `/login?redirect=...` **sin idioma** (`invite/[token]/page.tsx:65,83`): el proxy usa el idioma por defecto (`locale` de `proxy.ts:93-94`) y una persona en `/en` vuelve a `/es/invite/<token>`. Igual que hoy con `/dashboard`, pero ahora lo ve en el destino; se anota.
- Propone: tres filas cortas en la sección 8; sin cambio de diseño.

### 4. menor: `hopCookieOptions` como constante de módulo impide probar `secure`
- Archivo: `spec.md` 4.2 nota (d); test 1 de la cookie en la sección 9.
- `secure: process.env.NODE_ENV === 'production'` evaluado al importar `proxy.ts` queda fijo: `proxy.test.ts` importa el proxy una sola vez (`await import('@/proxy')` arriba), así que el test "`secure` solo con `NODE_ENV=production`" no puede cambiar el valor después. Se probaría solo el caso `test`.
- Propone: que las opciones salgan de una función (`getAuthRedirectHopCookieOptions()` en el archivo de constantes, evaluada en cada petición), y probar `secure` con un test de esa función sola (con `NODE_ENV` cambiado dentro del test), no a través del proxy. Aclararlo en la nota (d) y en la tarea.

### 5. menor: aserciones de borrado y de sesión que faltan en los tests de cookie
- Archivo: `spec.md` sección 9, test 3 de la cookie.
- El borrado solo exige `max-age=0`. Para que el navegador realmente la reemplace tienen que coincidir `path=/` (y `httpOnly`, `sameSite`). Además, el test 6 ("no se pone con destino de otro host") debería usar una dirección de tienda con el mismo puerto/origen distinto (`test.localhost:3000` desde `localhost:3000`) para fijar la comparación de `host`.
- Propone: sumar `path=/` al test 3 y nombrar el caso de host distinto con los dos hosts.

## Verificaciones que se piden

- **Tests listados cubren el diseño:** sí, con los ajustes de los hallazgos 4 y 5. La secuencia de tres peticiones (7) y la compuerta (8) cubren el corte y el orden.
- **Filtros sin integración:** verificado con el listado de la guía: `proxy` -> `proxy.test.ts`, `subdomain-routing.test.ts`, `proxy-matcher.test.ts`; `auth-redirect`, `route-guards`, `build-login-redirect`: un archivo cada uno; `callback-route`, `callback-login-url`, `signed-in-auth-redirect`: sin archivos hoy. Ninguno es `.integration.`. El plan evita `oauth` y `callback` a secas. `createMockRequest` hoy solo pasa `host`: los tests de cookie y `deletion_pending` necesitan `headers: { host, cookie }` (el plan ya lo supone).
- **Estimación:** ~1,25 jornadas es razonable (la etapa 2 sube a 0,75 por la cookie y sus ~14 casos de test en `proxy.test.ts`; es lo más justo). Las etapas se mergean por separado y dejan la app andando.
- **Zona de Horacio:** declarada (`proxy.ts`, `app/auth/callback/route.ts`); sin migraciones, env, permisos de empleados ni `isStockTracked`.
- **Simplicidad:** nada agregado sin requisito, salvo la cookie que es decisión explícita D3.

## Preguntas para el usuario

Ninguna.

## Conclusión

CON OBSERVACIONES (solo menores). El diseño de la cookie es correcto y la etapa 1 y la 2 se pueden implementar. Conviene que el redactor ajuste la prueba manual 10, la función de opciones de la cookie y las filas de la sección 8 antes o durante la etapa 2.

## Archivos tocados

- `agent-os/specs/2026-12-07-auth-redirect-edge-cases/reviews/plan-review-2.md` (este informe)
