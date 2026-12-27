# Etapa 2, revisión de código 1

Fecha: 2026-12-07. Rama `fix/auth-redirect-edge-cases`, sin commitear. Archivos revisados: `proxy.ts` (diff), `features/auth/constants/auth-redirect-hop.constants.ts` (nuevo), `features/auth/utils/resolve-signed-in-auth-redirect.ts` (nuevo), y lo que importan (`resolve-auth-redirect.ts`, `routeGuards.ts`, `validation.constants.ts`, `routes.ts`, `shouldExcludeFromSubdomainRouting.ts`).

## Resultado

**LISTO.** Sin bloqueantes ni importantes. Un hallazgo menor, opcional.

## Verificación

- `bunx eslint` sobre los 3 archivos: sin errores ni avisos.
- `bunx tsc --noEmit`: ningún error fuera de `__tests__/` y ninguno en los archivos de la etapa.
- Probé la función pura con un script temporal (sin base, ya borrado), armando el destino igual que el proxy sobre `http://localhost:3000` y con `NEXT_PUBLIC_APP_URL=http://localhost:3000`:

| `redirect` | Resultado |
|---|---|
| `/dashboard/stores?tab=2#x` | `http://localhost:3000/es/dashboard/stores?tab=2#x` (mismo host, se pone la cookie) |
| `/`, `/..` | `http://localhost:3000/es` (sin barra doble) |
| `/login`, `/signup`, `/LOGIN`, `/ES/LOGIN`, `/es/Login`, `/es/%4Cogin`, `/login;x`, `/%6Cogin`, `/a/../login`, `/x/%2e%2e/login`, `/login%00`, `/es/signup/` | `null` -> `/es/dashboard` |
| `http://test.localhost:3000/es/login`, `http://localhost:3000/en/login` | `null` -> `/es/dashboard` |
| `//evil.com`, `https://evil.com`, `\`, vacío, `null`, `undefined` | `null` -> `/es/dashboard` |
| `http://test.localhost:3000/es` | esa dirección; host distinto, no se pone la cookie |
| `http://localhost:3000/auth/store-session/issue?x=1` | esa dirección; mismo host, se pone la cookie |
| `/es//login`, `/%2Flogin`, `/%252e%252e/login` | `/es/es//login`, `/es/%2Flogin`, `/es/%252e%252e/login`: no son `/login` para el proxy (no hay bucle) y quedan en el mismo origen |
| `/../..//evil.com`, `/%2F%2Fevil.com` | `http://localhost:3000/es//evil.com`, `/es/%2F%2Fevil.com`: mismo origen. El prefijo `/${locale}` (dos letras, `[a-z]{2}`) hace que el camino nunca empiece con `//`, así que tampoco hay redirección abierta si Next pasa `Location` a relativo |

## Puntos pedidos por el coordinador

1. **Diseño.** Coincide casi letra por letra con el bloque de `spec.md` 4.2. D3: nombre `lz-auth-redirect-hop`, valor `'1'`, `httpOnly`, `sameSite: 'lax'`, `secure` solo con `NODE_ENV=production` (evaluado en cada llamada), `path: '/'`, `maxAge: 30`, sin `domain`. Se borra con `{ ...getAuthRedirectHopCookieOptions(), maxAge: 0 }` (mismos atributos). Solo se pone si hay destino aceptado y `destination.host === request.nextUrl.host`; no se pone al caer en `/dashboard`. D4: el camino a `/dashboard` sigue con `clone()` y sin `url.search = ''`. Sección 5 y 8 cubiertas.
2. **Redirección abierta y bucles.** Ver la tabla. Todo valor pasa por `resolveAuthRedirect` (solo rutas propias o direcciones del dominio de la app o sus subdominios). El control de bucle mira el `pathname` ya normalizado por `new URL` (resuelve `..`, `.` y `%2e%2e`), en minúsculas y decodificado una vez. Los casos que esquivan el control (`/es//login`, `/%2Flogin`, doble codificación) terminan en rutas que el proxy no considera de autenticación, así que no vuelven a la rama: no hay bucle.
3. **`new URL(target.value)` y puertos.** `target.value` sale de `url.toString()` dentro de `resolveAuthRedirect`, que ya validó esquema, host y que no haya usuario ni contraseña: el `new URL` no puede fallar ni salir del dominio. `URL.host` incluye el puerto solo si no es el de omisión, igual en los dos lados: `localhost:3000` vs `test.localhost:3000` da distinto; `lanzate.app` (https, 443) vs `https://lanzate.app/...` da igual. Sobre un host de tienda la rama nunca corre (`/login` se reescribe a `/s/<tienda>/...` antes, `shouldExcludeFromSubdomainRouting` no excluye `/login`), así que `request.nextUrl.host` es siempre el de la raíz.
4. **Orden.** La rama sigue en el mismo lugar, antes de la compuerta `deletion_pending` (sin cambios). `/store-session/continue` y `/auth/*` no son `AUTH_ROUTES`: no entran a la rama. `/auth/callback`, `/auth/confirm` y `/auth/store-session` siguen fuera del matcher.
5. **Cookies de sesión refrescadas.** La rama devuelve un `NextResponse.redirect` sin copiar las cookies de `sessionResponse`, igual que antes (la misma petición ya terminaba en un redirect a `/dashboard`). La cantidad de redirecciones por visita no cambia: antes la petición siguiente era a `/dashboard`, ahora es al destino, y ahí `updateSession` vuelve a refrescar. No se agrava. Sigue anotado en la sección 12 del spec.
6. **Estilo y documentación.** Imports con `@/` y en el orden de ESLint; comentarios en inglés, cortos y con el porqué; cabecera del proxy (punto 5) actualizada. Las cuatro páginas de la clase de D3, `routes.ts` y `lib/supabase/*` no aparecen en `git status`: no se tocaron.

## Hallazgos

1. **Menor, opcional.** `features/auth/utils/resolve-signed-in-auth-redirect.ts:4-6`: el tipo `SignedInAuthRedirect` vive en el archivo de la función. La convención del repo es tipos en `types/`, y su hermano `AuthRedirect` está en `features/auth/types/types.ts:21`. El plan (spec 4.2) lo declaró así, por lo que no es un desvío. Propuesta: moverlo a `features/auth/types/types.ts` junto a `AuthRedirect` si se vuelve a tocar el archivo; no bloquea.

## Documentación actualizada

- `tasks.md`: casillas de la etapa 2 verificadas (las 6 corresponden a lo que está en el código); `Estado: en tests`.
- `spec.md`: sin sección "Lo que cambió al implementar": la implementación no difiere del plan.
- `agent-os/refactor-log.md`: sin fila (no hay interfaz); la de D4 la agrega el coordinador al commitear.
- `docs/account-create.md`: nota fechada (2026-12-07) después del punto que describe el bucle sesión-sin-`dbUser` con el proxy mandando a `/dashboard`, con enlace al spec: ahora con `?redirect=` el proxy va primero al destino y la cookie corta en el segundo salto; el bucle de fondo de `PrivateShell` sigue.
- Búsqueda en `agent-os/audits/*.md`: las pruebas MX.9, MX.13 y MX.14 (`pos-manual-test-plan.md`, `sales-bajo-checkout-unused-settings.md`) son sin sesión y no cambian.

## Aviso

`proxy.ts` es zona de Horacio: avisarle y pedirle revisión del PR (spec sección 11).
