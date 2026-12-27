# Etapa 7, tests, vuelta 1

## Tests escritos

### `__tests__/app/api/oauth-photo-route.test.ts` (el `GET` real; solo `fetch` y `requireAuth` mockeados)
- Sesión: 401 sin sesión y sin ninguna petición.
- `src`: 400 sin `src` o inválido; 403 sin petición para `http:`, puerto `:8443`, usuario/contraseña, `host@evil`, `host.evil.example`, punto final, `fbcdn.net` como `src` inicial.
- Camino feliz: 200 con `Content-Type`, `X-Content-Type-Options: nosniff` y `Cache-Control` `private` (sin `public`); `fetch` con `redirect: 'manual'`, `Referer` vacío y `signal`; `Content-Type` con parámetros o mayúsculas.
- Redirecciones: Facebook 302 a `*.fbcdn.net` sirve la imagen (y `body.cancel` en el 3xx); `Location` relativo; 502 con una sola petición y `body.cancel` para `evil.example`, `http:`, `fbcdn.net.evil.example`, `evilfbcdn.net`, puerto, `@evil`, usuario/contraseña, punto final, `//evil.example`, `localhost`; 3xx sin `Location`; 3 saltos pasan, el 4.º da 502; `signal` en cada salto.
- Errores del origen: 404 da 502 con `body.cancel`; `fetch` que lanza da 502.
- Tipos: 415 con `body.cancel` para `text/html`, `image/svg+xml`, `application/octet-stream` y sin tipo; se aceptan los 5 tipos permitidos.
- Tope: 413 por `Content-Length` (con `cancel`); 413 por streaming sin `Content-Length` (con `cancel`); 413 cuando `Content-Length` miente; exactamente 2 MiB se sirve.

### `__tests__/features/profile/is-allowed-oauth-photo-url.test.ts`
- Hosts permitidos (también con mayúsculas y `:443`), valor por defecto sin hosts de redirección, 11 rechazos (http, puerto, userinfo, subdominio, punto final, otro `lh*`, ftp, IPv6, IPv4), `fbcdn.net` solo en saltos, y 9 variantes de bypass para sufijos.

## Corridas
- `bun run test oauth-photo`: agarra 2 archivos (el de la ruta y el de `is-allowed-oauth-photo-url`, porque el nombre contiene `oauth-photo`). 71 pruebas pasan, 0 fallan. Ningún `*.integration.test.ts`.
- `bun run test is-allowed-oauth`: 1 archivo, 27 pasan, 0 fallan.
- `bunx eslint` sobre los 2 archivos de test: sin errores. `bunx tsc --noEmit`: sin errores en estos archivos.
- `test:db`: no aplica (sin base de datos).

## Hallazgos
Ninguno. No hay fallas ni bloqueantes. Queda como nota (de la revisión) que cualquier fallo de `requireAuth` da 401.

## Prueba manual (Arturo, Chrome, `bun dev` levantado)
Estado: lista para QA manual.
1. Google: iniciar sesión con una cuenta con foto de Google. Abrir el perfil y el selector de avatar (`/es/profile`). La foto se ve. En la pestaña Red, la petición a `/api/oauth-photo?src=...` da 200, `Content-Type: image/*`, `X-Content-Type-Options: nosniff` y `Cache-Control: private, ...`. Si no se ve, anotar el host del `src` (podría ser otro `lh*.googleusercontent.com`).
2. Facebook: con una cuenta con Facebook conectado, abrir el selector de avatar y el perfil público `/u/<usuario>`. La foto se ve. Si no, mirar la respuesta de `/api/oauth-photo`: 502 significa host de redirección no permitido; anotar el `Location` de Meta y avisar antes de agregar un host. Sin cuenta de Facebook, anotar "no probado".
3. Directo: logueado, abrir en una pestaña `/api/oauth-photo?src=https://lh3.googleusercontent.com/<foto tuya>`; devuelve la imagen. Igual con `https://graph.facebook.com/<id>/picture?type=large`.
4. 403: logueado, abrir `/api/oauth-photo?src=https://example.com/x.png`; da 403. También `src` con `http://`: 403.
5. 401: en una ventana de incógnito sin sesión, abrir la URL del paso 3; da 401 `Autenticación requerida`. Repetir tras cerrar sesión en la ventana normal.
6. Sin conexión: en DevTools, modo sin conexión y recargar el selector; la foto ya cacheada (privada, 1 h) puede verse o mostrar el avatar de respaldo, sin errores en pantalla.
