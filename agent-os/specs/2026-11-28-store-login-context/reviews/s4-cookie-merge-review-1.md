# Revisión S4: test de la mezcla de cookies (vuelta 1)

- **Rama:** `refactor/store-session-cookie-test`, PR #583, commit `120f00417`.
- **Archivos:** `__tests__/features/auth/store-session/store-session-cookie-merge.test.ts` (nuevo) y `agent-os/branch-plan.md` (fila S4).
- **Next instalado:** 16.4.6 (`package.json`: `"next": "^16.4.6"`).
- **Resultado:** LISTO. No hay bloqueantes ni importantes. Quedan 3 menores y 2 sugerencias opcionales.

## Verificación

| Qué | Resultado |
|---|---|
| `bun test` del archivo | 5 pass, 0 fail, 69 expect |
| `bunx eslint` del archivo | sin errores |
| `tsc --noEmit` (tsconfig temporal con solo el test, sin `.next`) | sin errores |
| Sin `expires` en los dos borrados (copia de `store-session-response.ts` en el scratchpad, sin tocar la app) | **4 de 5 fallan** (los dos casos de `describe.each`, en http y https). Pasa solo el de la regresión documentada, que no usa la función de la app. Coincide con lo que dice `branch-plan.md` |

## 1. ¿Ejercita la mezcla real, igual que `finalizeResponse`?

Sí. En `node_modules/next/dist/server/route-modules/app-route/module.js:283-285`, `finalizeResponse` hace esto:

```js
const headers = new Headers(res.headers);
if ((0, _requestcookies.appendMutableCookies)(headers, requestStore.mutableCookies)) { ... }
```

`finalSetCookies` del test hace lo mismo: `new Headers(res.headers)` y después `appendMutableCookies(headers, mutable)`, con los argumentos en el mismo orden. Además verifica que la función devuelva `true`: si la mezcla no ocurre, el test falla en lugar de pasar sin probar nada.

El tipo de entrada también coincide. `requestStore.mutableCookies` sale de `getMutableCookies` (`async-storage/request-store.js:68-71`): `MutableRequestCookiesAdapter.wrap(new RequestCookies(HeadersAdapter.from(headers)), onUpdateCookies)`. El test usa el mismo `wrap` sobre un `RequestCookies` real. Las diferencias no cambian el resultado:

- **Pedido sin cookies.** El test parte de `new Headers()` vacío. En el pedido real llegan la cookie `state` y quizás `sb-` viejas, y `wrap` las copia. Pero `appendMutableCookies` solo toma las modificadas (`modifiedValues` se filtra por `modifiedCookies`), así que las que solo llegaron con el pedido no aparecen.
- **Sin `onUpdateCookies` ni `HeadersAdapter`.** Solo se usan en server actions y para leer; no tocan la salida.
- **Escritura directa al adaptador.** Supabase escribe con `cookies().set`, que pasa por `userspaceMutableCookies` (`createCookiesWithMutableAccessCheck`). Ese proxy solo agrega el chequeo de fase y llama al mismo `mutableCookies.set`.

**Por qué se pierde `Max-Age=0`.** `ResponseCookies` vuelve a leer los `Set-Cookie` de la respuesta con `parseSetCookie`, y esa función termina en `compact()`, que descarta los valores falsos (`maxAge: 0`). `Expires` sobrevive porque es un `Date`, y un objeto siempre cuenta como verdadero. El test reproduce justo ese camino.

## 2. Robustez de las aserciones

Bien resuelto:
- Busca por nombre con `byName`, que además exige exactamente una línea por nombre (sin duplicados), y no depende del orden. El total (`4`, o `3` con solo `clearStateCookie`) confirma que no sobra ni falta ninguna.
- Corre en http y https con `describe.each`. Los nombres salen de `getStoreSessionStateCookieName` y `getStoreSessionLogoutMarkCookieName`, así que en https prueba `__Host-` y en http el nombre común. Chequea `Secure` en los dos sentidos y que no haya `Domain=` con `__Host-`.
- Las `sb-` siguen con su valor y su `Max-Age`.

Menores:
- **M1 (menor).** `EPOCH = 'Thu, 01 Jan 1970 00:00:00 GMT'` compara la fecha letra por letra. `toUTCString` tiene un formato fijo (RFC 7231), así que hoy no es frágil. Igual sería más directo, y menos atado a cómo Next escribe la fecha, extraer `Expires=` con una regex y verificar que `Date.parse(...) <= Date.now()`. Eso es lo que importa: que la fecha esté en el pasado. Es opcional.
- **M2 (menor).** `'SameSite=lax'` depende de que Next escriba el valor en minúsculas, como lo recibe y como lo devuelve `parseSameSite`. El navegador no distingue mayúsculas. Si Next lo normaliza a `Lax`, el test fallaría sin que haya un problema real. Conviene usar una regex sin distinción de mayúsculas: `/SameSite=lax/i`.

## 3. La regresión documentada

Está bien planteada. Antes de la mezcla, comprueba que la línea tiene `Max-Age=0`. Así, si falla, es seguro que la culpa es de la mezcla y no de cómo se armó la cookie. Después, comprueba que no quedan ni `Max-Age=0` ni `Expires=`.

Si Next deja de compactar `maxAge: 0`, o empieza a convertirlo en un `Expires`, el test falla, que es justo el aviso que se busca. No es frágil ante cambios que no tocan esto: usa solo la API pública (`NextResponse.cookies.set`) y las dos funciones internas del resto del archivo.

- **M3 (menor).** La instrucción de qué hacer cuando falle ("Next lo arregló: se puede sacar el `expires: new Date(0)` de `store-session-response.ts` y este caso") está solo en el comentario del encabezado. Quien vea el fallo en CI va a mirar primero el `it`. Hay que repetirla en una línea dentro del caso, o en el nombre del `it`, por ejemplo `'... (if this fails, Next fixed it: see header)'`.

## 4. Importar desde `next/dist/...`

Es razonable. No hay otra forma de llamar a `appendMutableCookies`, porque Next no lo exporta en su API pública. Además hay un antecedente en el repo: `proxy-matcher.test.ts` importa `next/dist/build/analysis/get-page-static-info`. El propio `next/server.js` hace `require('next/dist/server/web/spec-extension/...')`.

El riesgo es concreto, porque `^16.4.6` acepta versiones menores nuevas. Si Next mueve el archivo, el test se rompe al importar con "Cannot find module". El error es ruidoso, pero no explica por qué el test depende de ese camino.

- **Sugerencia S1 (opcional, recomendada).** Agregar un comentario arriba de los dos imports de `next/dist`: "rutas internas de Next (16.4.6), copian `finalizeResponse` de `server/route-modules/app-route/module.js`; si una versión las mueve, buscá `appendMutableCookies` en `node_modules/next/dist` y actualizá la ruta, sin borrar el test". El encabezado ya nombra `finalizeResponse`, pero no la versión ni que son rutas internas.

## 5. Valores sensibles

No hay. El ref del proyecto es `abcdefgh`, un valor inventado. Los valores son `base64-AAAA…` y `BBBB…`, con largos que imitan el partido en dos de un token real, sin ser JWT. Los orígenes son `test.localhost` y `test.lanzate.app`.

## 6. Convenciones

- El archivo se llama `*.test.ts`, en kebab-case, junto a los demás de `__tests__/features/auth/store-session/`. Es puro: no toca la base ni la red, así que no corresponde `.dbtest.ts`.
- Los imports del proyecto van con `@/`. El orden pasa `eslint`, con `import type` en su grupo. El encabezado es descriptivo y está en inglés, como los tests vecinos.
- `beforeEach`/`afterEach` restauran `NEXT_PUBLIC_APP_URL`. No hay `mock.module`, así que no contamina otros archivos.
- **Detalle.** Los dos `as unknown as StoreSessionDecision` sobran: los objetos literales ya cumplen la interfaz (`location` y los opcionales). Bastaría con tiparlos `const CLEAR_ALL: StoreSessionDecision = {...}`. `mutable as never` sí hace falta, porque el tipo de `appendMutableCookies` espera `ResponseCookies`. No bloquea.

## Sugerencia S2 (opcional)

Supabase también borra cookies en `setAll`: el `code-verifier` y los trozos que sobran, siempre con `maxAge: 0`. Esos borrados salen del lado modificado. Ahí `appendMutableCookies` usa los objetos guardados en memoria, sin volver a leer el texto, así que `Max-Age=0` sobrevive. Un caso con un `mutable.set('sb-abcdefgh-auth-token-code-verifier', '', { path: '/', maxAge: 0 })`, que verifique que sale con `Max-Age=0`, fijaría también esa mitad del comportamiento. Responde el "vigilar el mismo patrón" de S4.

## Documentación

- La fila S4 de `agent-os/branch-plan.md` es correcta: 5 casos, 4 de 5 fallan sin `expires`. Aclara que se hizo con escrituras simuladas y no con "el cliente real de Supabase", como proponía la descripción original. La diferencia queda anotada.
- En `spec.md`, en "Lo que cambió al implementar", amplié la línea "Etapa 2, borrado de cookies" con un enlace a este test y a esta revisión.

## Para el implementador (todo menor u opcional)

1. M3: repetir dentro del caso de regresión qué hacer cuando falle.
2. S1: comentario de advertencia sobre las rutas internas `next/dist` y la versión.
3. M2: `SameSite` sin distinción de mayúsculas.
4. M1 (opcional): `Expires` en el pasado por fecha y no por texto exacto.
5. Detalle: sacar los `as unknown as`.
6. S2 (opcional): caso con un borrado de Supabase del lado modificado.
