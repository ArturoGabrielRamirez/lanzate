# Etapa 1: tests, vuelta 1

Fecha: 2026-11-26. Resultado: **CON OBSERVACIONES** (sin bloqueantes; 1 menor ya aceptado, 1 menor nuevo). Estado de la etapa: `lista para QA manual`.

## Tests escritos (sin base, sin `*.integration.test.ts`)

| Archivo | Casos |
|---|---|
| `__tests__/features/auth/store-session/store-session-host.test.ts` (48) | Local y producción: aceptados y normalizados (mayúsculas, espacios), rechazados (otro puerto, sin puerto, raíz, `www`, dos niveles, `lanzate.app.evil.com`, `:8443`, `:443`, `x.lanzate.com`, vercel, usuario/contraseña, punto final, guiones, vacío, ruta, IPv6, `_`, 64 caracteres; 63 pasa); `localhost.lanzate.app`; app URL inválida; dominio raíz distinto; defaults desde `NEXT_PUBLIC_APP_URL` (se fija y se restaura); `isAppHost` |
| `store-session-code.test.ts` (43 + 1 todo) | `getStoreSessionKeys` (válido, determinista, otro secreto, ausente, vacío, 31 → null, 32 → ok, no lanza ni loguea); ida y vuelta (payload completo, prefijo `v1.`, IV nuevo en cada sellado, `hashed_token`/host no en claro, `next` de 1024 con comillas y `ñ`, 200 payloads); un byte cambiado en IV, cifrado y tag → `bad_signature` (y los bytes uno por uno); truncado y extendido; otro secreto; base64url no canónico; malformados (vacío, basura, prefijo distinto, `v2.`, `V1.`, caracteres fuera, `=`, `+/`, muy corto, no string); vencido abre con `expired: true` y payload completo (borde en `exp` y `exp+1`); ningún resultado ni log contiene secreto, claves ni token; helpers de `state` (43 caracteres, hash de 43, `timingSafeEqual`, longitudes distintas) |
| `store-session-next.test.ts` (81) | Rechazados (`//`, `/\`, `\\`, https, `javascript:`, `data:`, control, DEL, NUL, vacío, 1025); todas las variantes de `//` tras resolver puntos (18: `/..//`, `/.//`, `%2e%2e`, `%2E`, mezcla de mayúsculas, `/x/..//`, `/a/b/../..//`, `/../..//`, `/x/..//`, con `?x#y`) → `null` en `sanitizeStoreSessionNext` y en `buildStoreRedirect`; pasan y quedan en la tienda (`/%2F%2Fevil.com`, `/..%2f/evil.com`, `/..;//evil.com`, `/..?//evil.com` → `/?//evil.com`, `/..#//evil.com` → `/#//evil.com`, query + hash, `//` en el medio, `/a/../b`); `buildStoreRedirect` rechaza otro origen, `http` contra `https`, look-alike; origen inválido no lanza; sanitize y build coinciden |
| `get-origin-from-headers.test.ts` (21) | `x-forwarded-host` gana, solo `host`, listas, minúsculas, cabecera vacía, sin cabeceras, `x-forwarded-proto`, http en `localhost`/`127.0.0.1`/`*.localhost`, https en lo demás |
| `store-session-request.test.ts` (14) | `request.url` en `localhost:3000` con `Host: test.localhost:3000` → mismatch `true`; producción con `x-forwarded-host`; minúsculas; `bad host`, `[::1`, proto con espacio → vacío sin lanzar; `evil@…`, `…/evil`, `?x`, `#x` → `https://test.lanzate.app`; `request.url` inválida; sin cabeceras |
| `store-session-schema.test.ts` (19) | start/issue/complete: `locale=fr`, `page=otra`, `sh` mal formado (42, 44, `=`, `+`), `next` 1024/1025, host 253/254, `claimed` (0, 1, 1000, 1001, decimal, texto, negativo, `'5'` → 5); `complete` con `code`+`error` o ninguno inválido, los 4 avisos válidos, aviso desconocido, `code` 4096 pasa y 4097 no; defaults |
| `__tests__/features/stores/is-storefront-public.test.ts` (4) | visible, cerrada, oculta, cerrada y oculta |
| `__tests__/features/storefront/get-request-origin.test.ts` (6) | `getRequestOrigin` con cabeceras normales (proxy en producción, solo host, `*.localhost`, `localhost`, sin cabeceras) y `getStorefrontLoginUrlForRequest`: el resultado no cambió (mock de `next/headers`) |

## Corridas

- `bun run test auth/store-session` (listados antes los 6 archivos que agarra: ninguno `.integration.`): **6/6 archivos, 226 tests pasan, 0 fallan** (+ 1 `todo`).
- Archivos uno por uno con `bun test <archivo>`: los 7 nuevos de arriba pasan, más `get-request-origin.test.ts` (6).
- Siguen pasando: `__tests__/features/auth/resolve-auth-redirect.test.ts` (14) y `__tests__/features/storefront/storefront-auth-url.test.ts` (7).
- `bunx tsc --noEmit`: 0 líneas de salida (sin errores; no hizo falta el `tsconfig` temporal).
- `bunx eslint` sobre los tests nuevos: limpio (se aplicó `--fix` solo al orden de imports).
- `test:db`: no corresponde, la etapa no tiene dbtests. `TEST_DATABASE_URL` no está definida y no se corrió nada contra base.

## Hallazgos

1. **menor, conocido y aceptado** (`features/auth/constants/store-session.constants.ts`, `STORE_SESSION_CODE_MAX_LENGTH = 4096`): un `next` válido de 3 bytes por carácter (`'/' + 'あ'.repeat(1023)`) pasa `sanitizeStoreSessionNext` y sella a **4401** caracteres en mi medición (4533 en la del revisor, con otro largo de token): más que el tope, así que `complete` no lo leería y no quemaría el token. Documentado como `test.todo` en `store-session-code.test.ts`, no como test que pase. Propuesta (ya dada por la revisión 2): subir el tope a 6144 o limitar `next` por bytes en `sanitizeStoreSessionNext`.
2. **menor, sin acción**: `parseStoreHost` compara el subdominio con `BASE_DOMAINS` (`store-session-host.ts`), pero esa lista tiene dominios completos (`lanzate.app`, `vercel.app`, `lanzate.com`) que nunca pasan el patrón de subdominio (llevan punto). Solo `localhost` tiene efecto. Hoy no es un hueco: `vercel.lanzate.app` se acepta por forma y después lo frena la regla de tienda visible. Lo dejo escrito para que el implementador de la 2a no cuente con esa comprobación.

No hay hallazgos bloqueantes ni importantes: ningún caso hostil del host, del `next`, del código ni del esquema dio un resultado distinto del que fija el spec.

## Preguntas para el usuario

Ninguna.

## Prueba manual (etapa 1)

La etapa no cambia nada visible. Con tu servidor ya levantado (`bun dev`) y sin tocar la configuración:

1. En Chrome abrí `http://test.localhost:3000/es/s/test`. Tiene que verse la tienda `test` como siempre (portada con su encabezado).
2. Abrí `http://localhost:3000/es/s/test` (modo ruta): se ve igual que antes.
3. Con una tienda cuya **tienda pública esté desactivada** (en el panel de esa tienda, apagar la tienda pública), abrí `http://<subdominio>.localhost:3000/es/s/<subdominio>`: tiene que dar **404**, igual que antes. Volvé a activarla al terminar.
4. Con una tienda cerrada (si tenés una de prueba): también 404.
5. Con una sesión iniciada, en una tienda: el encabezado muestra el menú de cuenta como siempre, y "Iniciar sesión" (sin sesión) sigue llevando al login de `http://localhost:3000` y volviendo a la tienda.
6. La app levanta igual: en la terminal de `bun dev`, ningún error nuevo al cargar esas páginas.
7. No hace falta tocar `.env`: `AUTH_HANDOFF_SECRET` todavía no se usa en esta etapa.

Sin conexión, varios dispositivos, impresión y mail: no aplican a esta etapa.
