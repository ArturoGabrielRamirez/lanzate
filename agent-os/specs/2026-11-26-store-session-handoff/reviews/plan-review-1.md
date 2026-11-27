# Revisión del plan, vuelta 1 (2026-11-26)

Revisé `spec.md` y `tasks.md` contra `planning/requirements.md`, contra el código de `feature/store-session-handoff` (= `main`, v0.111.5) y contra `node_modules/@supabase/auth-js` 2.89.0 y `@supabase/ssr` 0.8.0. Como es la vuelta 1, no hay hallazgos anteriores que verificar.

En general el diseño es sólido: el `state` va en una cookie `__Host-` y a la raíz solo viaja su hash; el código va cifrado con AES-GCM, dura 60 s y está atado al host; los tokens se crean en el servidor y no se copian; el destino final se arma solo con caminos; y sin secreto el sistema vuelve al comportamiento de hoy. No encontré ninguna forma de que un código abra una sesión en otro navegador, otro host u otra cuenta *si se cumple lo que supone el plan*. Lo que sigue son cosas que corregir en el plan antes de implementar. Ninguna obliga a rehacer el diseño.

## 1. Tabla de cobertura

| Requisito | Sección del spec | Etapa | Estado |
|---|---|---|---|
| §3 Opción B, sesión propia por tienda | §1, T1, 4.1-4.3 | 1, 2 | OK |
| §3 Traspaso solo al tocar "Iniciar sesión" | §1, 6, 12 | 3 | OK |
| §3 Cada sitio cierra su sesión; cerrar en la raíz no toca las tiendas | 4.4, P1 | 3 (tienda), 4 (raíz, **condicional**) | **Parcial** (hallazgo 1) |
| §3 Modo ruta no cambia | §5 (`storefront-auth-url.ts`, mismo host) | 3 | OK |
| §3 Prisma congelado, sin migración | §3, T11 | todas | OK |
| §3 Sesión independiente, sin copiar tokens | T1, T2 | 2 | OK (depende de A2) |
| §3 Funciona en `localhost:3000` / `test.localhost:3000` | 4.0.2 (local), pruebas a mano | 1, 2, 3 | OK |
| RF-1 Vuelve a la misma página con sesión | 4.1-4.3, 2.1 | 2, 3 | OK |
| RF-2 Ya logueada: vuelve sin contraseña | 4.2 paso 5, §8 | 2, 3 | OK (ver hallazgo 16) |
| RF-3 Email, Google, Facebook | §2 tabla "Cómo termina cada login", §8 | 3 (prueba 6) | OK (salvo Facebook sin email, 4.2 paso 8) |
| RF-4 Pedido asociado a la cuenta | §2 "Quién lee la sesión", prueba 3 | 3 | OK |
| RF-5 Cerrar sesión en la tienda solo la tienda | 4.4 | 3 | OK |
| RF-6 Falla → tienda sin sesión y con aviso | 4.3, 6 | 2, 3 | OK (tienda inexistente → 404, aceptable) |
| RF-7 Modo ruta y flujos de la raíz sin cambios | §5 "No cambian", prueba 9 | 3 | OK (A4 puede invalidar un enlace de restablecer pendiente: hallazgo 5) |
| Seg. 1 Solo a una tienda que existe, host exacto | 4.0.2 + `findStoreBySubdomainData` | 1, 2 | **Parcial**: "existe" no incluye cerrada ni oculta (hallazgo 2) |
| Seg. 2 Firmado, 60 s, host, `state` | 4.0.3, 4.0.4 | 1, 2 | OK |
| Seg. 3 Sin tokens de sesión en la URL | T2, T3 (viaja el `hashed_token` **cifrado**) | 1, 2 | OK: no es un token de sesión y viaja cifrado; conviene escribirlo explícito |
| Seg. 4 Sin reuso | §3, 4.3 pasos 9 y 11 | 2 | OK (depende de A2; hallazgo 3) |
| Seg. 5 `AUTH_HANDOFF_SECRET`, nunca al navegador ni a logs | 4.0.3, `.env.example` | 1 | OK |
| Seg. 6 `next` validado, sin redirecciones abiertas | 4.0.5 | 1 | OK |
| Seg. 7 Falla segura | 4.1-4.3, T8 | 2 | OK (hallazgo 6 sobre `start` → 400) |
| Seg. 8 Límite de frecuencia | 4.0.6, T13 | 2 | OK (hallazgos 9 y 10) |
| §7 Pruebas a mano locales 1-6 y de producción | "Pruebas a mano" | 2, 3 | OK (hallazgo 12) |
| §8 Avisar a Horacio, zonas compartidas | §11 | reglas de `tasks.md` | OK |
| §9 Preguntas de diseño (sesión, uso único, OAuth, idioma, duración) | T1, T2/T4, §2 + 4.2 paso 5, T5, T12 | — | OK |

## 2. Verificación de los hallazgos del plan

- **`handle-logout.action.ts` usa el alcance global por defecto: confirmado.** `handleLogoutAction` llama `supabase.auth.signOut()` sin opciones (`features/auth/actions/handle-logout.action.ts:51`). En `GoTrueClient.js:1563` y `:1569` el valor por defecto es `{ scope: 'global' }`. Con `'local'`, `_signOut` igual revoca **esa** sesión en el servidor (`admin.signOut(accessToken, 'local')`, `:1578`) y borra las cookies. Pasar `{ scope: undefined }` termina en el valor por defecto de `admin.signOut` (`SIGN_OUT_SCOPES[0] = 'global'`, `GoTrueAdminApi.js:42`), así que el parámetro opcional que propone 4.4 conserva el comportamiento de hoy. Hay otros `signOut()` globales que el plan no lista pero que están bien así: `features/auth/services/ensure-db-user.service.ts:103` (falla al crear la fila de un usuario nuevo), `features/profile/components/danger-zone-container.tsx:65` y `features/auth/components/AccountRemovedHandler.tsx:38`. Los llamadores de `handleLogoutAction` son cuatro (`user-avatar-menu.tsx:69`, `logout-button.tsx:30`, `storefront-account-menu.tsx:37`, `storefront-mobile-menu.tsx:34`), y ninguno lo pasa directo como manejador de evento (lo que mandaría el evento como `scope`).
- **Bucle en `my-orders` y `profile`: confirmado.** `app/[locale]/s/[subdomain]/my-orders/page.tsx:63-66` y `profile/page.tsx:68-72` redirigen al login si `getUserBySupabaseId` lanza, y esa función lanza cuando no encuentra al usuario. Con el traspaso, `start` vería la sesión de la tienda (4.1 paso 5) y devolvería a la misma página. Busqué en las otras páginas de la tienda: no hay más `redirect(` en `app/[locale]/s/`. Los otros puntos de entrada al login son `StorefrontAuthLink` (encabezado, menú móvil, `checkout-account-required.tsx`, `checkout-session-notice.tsx`, `post-checkout-banner.tsx`), que solo actúan cuando alguien toca el enlace. El aviso `SESSION_EXPIRED` del checkout (`create-storefront-order.action.ts:30`) usa el mismo `getUser` que `start`, así que no puede armar un bucle: si `start` ve sesión, la acción también la ve.
- **`matcher` de `proxy.ts`: confirmado.** `proxy.ts:155` excluye `auth/callback|auth/confirm`. Una ruta nueva `/auth/store-session/*` en la raíz pasaría por next-intl y terminaría en `/{locale}/auth/...`. En una tienda, `shouldExcludeFromSubdomainRouting` ya deja pasar `/auth/*` (`shouldExcludeFromSubdomainRouting.ts:21`), pero igual correría `updateSession`/intl. Agregar `auth/store-session` a la exclusión es correcto y alcanza. Ojo: si se excluye del proxy, nada refresca la sesión de la raíz en `issue`. No es un problema, porque `createClient().auth.getUser()` refresca solo y en un manejador de ruta las cookies se pueden escribir (`lib/supabase/server.ts`); `/auth/confirm` ya depende de eso.

## 3. Afirmaciones sobre Supabase

| Afirmación | Qué dice `node_modules` | Estado |
|---|---|---|
| `generateLink` devuelve `properties.hashed_token` | `lib/types.d.ts:729-748` (`GenerateLinkProperties`) | Confirmado (tipos) |
| `generateLink` no manda mail | `GoTrueAdminApi.d.ts:57-62` ("to be sent via a custom email provider"); `GoTrueAdminApi.js:89-117` solo hace `POST /admin/generate_link` | Confirmado del lado del cliente. Que el servidor no mande mail no se puede leer: **A3** |
| `verifyOtp({ type: 'magiclink', token_hash })` existe | `EmailOtpType` incluye `'magiclink'` y `'email'` (`types.d.ts:636`), sin marca de obsoleto; `VerifyTokenHashParams` `:629-635`; `GoTrueClient.js:915-951` hace `POST /verify` y guarda la sesión solo si vuelve `access_token` | Confirmado (cliente). Que acepte el hash de `generateLink` y lo consuma no se puede leer: **A2** |
| Las cookies de `@supabase/ssr` quedan sin `Domain` | `ssr/dist/module/utils/constants.js`: `path: '/'`, `sameSite: 'lax'`, `httpOnly: false`, sin `domain` | Confirmado. Nota: `httpOnly: false` (hallazgo 18) |
| `signOut` global por defecto; `admin.signOut(jwt, 'local')` | `GoTrueClient.js:1563-1593`, `GoTrueAdminApi.js:42-60` | Confirmado |
| Uso único del token, vida del OTP, límites de `/verify` y `/admin/generate_link`, si `magiclink` comparte lugar con el token de recuperación | No está en el repo (es el servidor GoTrue) | **Sin confirmar** (A1, A2, A4 y hallazgo 5) |

## 4. Hallazgos

1. **importante**. `spec.md:219`, `:349-352`; `tasks.md:126-130`.
   - **Qué pasa:** la decisión ✅ de `requirements.md:53` dice que "cerrar en la raíz no toca las tiendas". El plan la deja como pregunta P1, con la etapa 4 condicional y "después de la beta" (`spec.md:389`). Entonces, si sale solo la etapa 3, cerrar sesión en la raíz cierra también las tiendas (en el próximo `getUser`, que verifica la sesión contra el servidor), justo lo contrario de lo decidido. Abrir la pregunta está bien, porque hay un efecto que el usuario no tuvo en cuenta: hoy cerrar sesión cierra **todos los dispositivos**, y con la opción (a) eso deja de pasar.
   - **Propuesta:** llevar P1 al usuario ahora (ver Preguntas). Si elige (a), la etapa 4 deja de ser condicional y va junto con la 3: es una línea y evita una ventana en la que el producto contradice la decisión.

2. **importante**. `spec.md:41`, `:317`, `:342` (T7).
   - **Qué pasa:** el plan parte de un dato falso. El layout de la tienda llama a `getStorePublicDataAction` → `getStorePublicDataService`, y ese servicio responde "no existe" si la tienda tiene `deletedAt` **o** `storefrontEnabled === false` (`features/stores/services/get-store-public-data.service.ts:27`). La tienda pública **no** muestra las tiendas cerradas ni las ocultas: da 404. T7 ("se permite porque la tienda pública la sigue mostrando") deja abrir una sesión en un host que solo muestra 404. Además, `findStoreBySubdomainData` (`find-store-by-subdomain.data.ts:20-28`) no filtra nada.
   - **Propuesta:** en `start`, `issue` y `complete`, tratar como inexistente una tienda con `deletedAt` o con `storefrontEnabled` en `false`, con la misma regla del servicio público (reusarla o extraerla). Corregir la fila de §2, la de §8 y T7.

3. **importante** (seguridad, defensa en profundidad). `spec.md:203` (4.3 paso 7) y `:205` (paso 9).
   - **Qué pasa:** el paso 7 ("si la tienda ya tiene sesión de `payload.uid`, ir a `next`") va **antes** de comprobar el `state` y **no quema** el token. Ese es justo el escenario del ataque de intercambio de `state`:
     1. la víctima ya tiene sesión en la tienda S;
     2. el atacante le hace abrir `issue?host=S&sh=<hash de SU state>`;
     3. el código queda emitido con la cuenta de la víctima y el `state` del atacante;
     4. en `complete`, el paso 7 ve el mismo `uid` y redirige sin quemar.

     El código queda vivo sus 60 s (y el token en Supabase, toda la vida del OTP). Si el atacante consigue esa dirección en ese tiempo, la canjea en su navegador, donde sí tiene la cookie `state`. La quema del paso 9 existe justamente para cerrar esta ventana, y el paso 7 la saltea.
   - **Propuesta:** en el paso 7, si el `state` no coincide (o siempre), quemar el token antes de redirigir. Quemar un token ya consumido es un error inofensivo. Al hacer "recargar después del éxito" la cookie ya está borrada y la quema falla en silencio, así que el comportamiento visible no cambia.
   - **Mismo criterio:** un código que llega a otro host (paso 5) también conviene quemarlo, porque es la señal más clara de que algo anda mal.

4. **importante**. `spec.md:178`, `:256`, `:266`; `tasks.md:33`.
   - **Qué pasa:** ya existe `needsTermsAcceptance` en `features/legal/utils/needs-terms-acceptance.ts`, con **otra** regla (versión aceptada menor que la publicada, o sin fecha de nacimiento), y es la que usa el panel (`features/layout/components/private-shell.tsx:86`). El plan crea otra función con el mismo nombre en `features/auth/utils/`, con la regla de `callback/route.ts:234` (`=== 0`). Quedarían dos funciones homónimas con criterios distintos, contra la regla de reusar lo global.
   - **Propuesta:** reusar `features/legal/utils/needs-terms-acceptance.ts` con `getLegalContentService('TERMS')`, que además es el criterio vigente del panel. Si se prefiere la regla laxa del callback, no crear un archivo homónimo: comparar en línea, o nombrarla distinto y dejar escrito por qué difiere. Sacar `needs-terms-acceptance.test.ts` de la etapa 1 si se reusa.

5. **importante**. `spec.md:185` (4.2, "Transacción y bloqueos"), `:359` (A4).
   - **Qué pasa:** que "dos `issue` a la vez generan dos tokens y cada uno sirve una vez" probablemente es falso. En GoTrue, el enlace mágico de un usuario confirmado se guarda en el **mismo lugar** que el token de recuperación (uno por usuario). Si es así:
     - (a) dos traspasos casi simultáneos de la misma persona (dos tiendas, dos pestañas) hacen fallar el primero con "venció";
     - (b) un traspaso invalida un enlace de "restablecer contraseña" pendiente, y viceversa (A4, que toca RF-7);
     - (c) GoTrue podría aplicar una frecuencia mínima por usuario a `generate_link` (el típico "solo podés pedirlo cada 60 s"), y entonces un segundo traspaso dentro del minuto fallaría con `unavailable`.

     Nada de esto se puede leer en `node_modules`.
   - **Propuesta:** agregar a la prueba manual de la etapa 2:
     - dos traspasos a dos tiendas dentro de 60 s;
     - un traspaso con un enlace de restablecer pendiente, y después usar el enlace.

     Corregir el texto de 4.2 según el resultado. Si (c) se confirma, el aviso tiene que decir "probá en un minuto", no "en unos minutos".

6. **importante**. `spec.md:145` (4.1 paso 1), `:231`, `:318`, `:360` (A5).
   - **Qué pasa:**
     - `start` responde 400 en texto plano si `parseStoreHost` rechaza el host.
     - `buildStorefrontAuthUrl` va a mandar a `start` desde **cualquier** host distinto del de la app: también las vistas previas `x---rama.vercel.app` y `x.lanzate.com`, que `extractSubdomain` acepta. Hoy esas llevan al login de la raíz y la persona termina en el panel. Con el plan, terminan en un 400.
     - Peor: si A5 sale mal en producción (que `new URL(request.url).host` no sea el host real en las rutas de una tienda), el login de **todas** las tiendas termina en 400, y eso solo se descubre después de mergear. `callback/route.ts` confirma que la raíz anda, pero no hay ninguna ruta que corra hoy en un subdominio y lea su host.
   - **Propuesta:**
     - (a) En `start`, si el host no es válido, redirigir a `buildLegacyStorefrontAuthUrl` (lo de hoy, seguro porque `resolveAuthRedirect` vuelve a filtrar) en lugar de 400.
     - (b) En `buildStorefrontAuthUrl`, usar `start` solo si el host tiene forma de tienda. Se puede usar `parseStoreHost` en el navegador, porque lee variables `NEXT_PUBLIC_`.
     - (c) En la etapa 2, loguear (sin datos sensibles) si `new URL(request.url).host` difiere de la cabecera `host`, para detectarlo en la primera prueba de producción.

7. **importante**. `spec.md:356` (A1).
   - **Qué pasa:** cada traspaso hace un `POST /verify` desde los servidores de Vercel. Supabase limita las "verificaciones de token" **por IP** (en el proyecto alojado hay un límite configurable; su valor por defecto es bajo, del orden de decenas cada 5 minutos). Si cuenta la IP de Vercel, todos los compradores comparten el cupo con `/auth/confirm`. Ese cupo se podría agotar con tráfico normal y también a propósito: alguien con varias cuentas puede gastarlo hasta 30 veces por hora por cuenta. El login por email ya es una acción de servidor (`handle-login.action.ts`), así que el proyecto ya vive con algo parecido para los inicios de sesión, pero no para `/verify`.
   - **Propuesta:** A1 no bloquea empezar, pero sí **mergear la etapa 3 a `main`**: anotar en el spec el valor de "Rate limits → Token verifications" del panel de Supabase y decidir con Horacio si se sube. Sumarlo al criterio de terminado de la etapa 3.

8. **menor**. `spec.md:43`.
   - **Qué pasa:** `instrumentation-client.ts:55-66` no existe: el archivo tiene 25 líneas y `protect` está en las líneas 15-23. La conclusión (BotID solo protege `POST` del checkout y los pedidos) es correcta.
   - **Propuesta:** corregir la referencia.

9. **menor**. `spec.md:125` (4.0.6).
   - **Qué pasa:** el spec dice que dejar pasar si la base falla es el "igual criterio que el resto de los límites públicos". No es así: `guardStorefrontMpActionService` no atrapa el error de `hitPublicRateLimitData`, así que si la base falla, la acción falla (`guard-storefront-mp-action.service.ts:35-36`).
   - **Propuesta:** dejar pasar es razonable acá (lo que autoriza es la sesión), pero escribirlo como decisión propia, no como continuidad.

10. **menor**. `spec.md:82-83`, `:123`.
    - **Qué pasa:** 4.0.6 dice que `issue` limita "además por IP", pero no hay constante para eso (solo `STARTS_PER_IP`, `COMPLETES_PER_IP` e `ISSUES_PER_USER`).
    - **Propuesta:** agregar `MAX_STORE_SESSION_ISSUES_PER_IP` o sacar el límite por IP de `issue`. Ya está el límite por cuenta, y `start` limita por IP antes.
    - **Simplificación:** el HMAC del `user.id` con una clave derivada no protege nada (el id no es secreto). Un `sha256(user.id)` alcanza y no ata los límites a rotar el secreto.

11. **menor**. `spec.md:234`; `tasks.md:108`.
    - **Qué pasa:** `redirect('/s/{subdomain}')` sin idioma pasa por next-intl, que elige el idioma por cookie o por `Accept-Language`, no por el de la página.
    - **Propuesta:** `redirect(\`/${locale}/s/${subdomain}\`)`.

12. **menor**. `spec.md:417` (prueba manual 7, "Host cambiado").
    - **Qué pasa:** con `noexiste.localhost:3000`, `parseStoreHost` acepta el host (tiene forma válida), el paso 5 falla por host distinto y se redirige a `noexiste.localhost:3000/es?auth_notice=...`. El resultado es la página 404 de la tienda, no "una respuesta de error simple".
    - **Propuesta:** corregir lo esperado (o, con el hallazgo 3, quemar y después redirigir).

13. **menor**. `spec.md:195` frente a `:206` (4.3 paso 10).
    - **Qué pasa:** el spec dice que una falla "nunca toca una sesión que la tienda ya tenga", pero el paso 10 cierra la sesión de la otra persona **antes** de `verifyOtp`. Si `verifyOtp` falla, la tienda queda sin ninguna sesión. Como falla segura está bien (mejor sin sesión que con una ajena), pero el texto se contradice.
    - **Propuesta:** ajustar la frase.

14. **menor**. `spec.md:219`; `tasks.md:104`.
    - **Qué pasa:** `handleLogoutAction` pasa a recibir datos del navegador sin validar. `AGENTS.md` pide Yup para toda entrada.
    - **Propuesta:** un esquema `oneOf(['local','global'])` con valor por defecto (cualquier otro valor da `'global'`, o error). Hoy un valor raro ya hace lanzar a `admin.signOut` (`GoTrueAdminApi.js:43-44`), así que no es un riesgo, pero sí es convención.

15. **menor**. `spec.md:134-141`, `:159-169`, `:191`.
    - **Qué pasa:** no está dicho qué hace cada ruta si falla el esquema Yup (por ejemplo, `locale=fr`, porque `oneOf` con `default` no corrige un valor inválido, o `sh` mal formado).
    - **Propuesta:** escribirlo:
      - en `start`, ir al inicio de la tienda en el idioma por defecto con aviso `failed`;
      - en `issue`, a la portada de la raíz;
      - en `complete`, aviso `failed`.

      Sumar esos casos a los tests de la etapa 2.

16. **menor**. `spec.md:177` (4.2 paso 5).
    - **Qué pasa:** el plan trata igual "no hay sesión" que "`getUser()` dio error". Si `getUser` falla por un problema de red, o porque la sesión fue revocada pero el JWT local sigue vigente (`hasValidSession` usa `getClaims`, que no consulta al servidor, `supabaseProxy.ts:61-68`), `issue` manda a `/login?redirect=...`, el proxy ve una sesión "válida" y lleva a `/dashboard` (`proxy.ts:81-85`). Se pierde la vuelta a la tienda (RF-2) sin ningún aviso.
    - **Propuesta:** si `getUser` devuelve un error que no es "sin sesión", volver a la tienda con `complete?error=store_session_unavailable`.

17. **menor**. `spec.md:178`, `:321`.
    - **Qué pasa:** `issue` no mira `isAnonymized`. Si la anonimización corrió pero falló el borrado del usuario de Auth (`finalize-account-deletion.action.ts` sigue igual en ese caso), `getUser` puede seguir respondiendo y `issue` abriría una sesión para una cuenta anonimizada.
    - **Propuesta:** en el paso 6, si `dbUser.isAnonymized`, ir a `complete?error=store_session_failed`. Con el borrado pendiente (`deletionRequestedAt`) está bien dejarlo como hoy en el modo ruta, como dice el spec.

18. **menor** (para la revisión de Horacio). `spec.md` §7/§8.
    - **Qué pasa:** con la opción B, cada tienda pasa a tener una sesión **completa** de Supabase del comprador, en cookies `sb-*` con `httpOnly: false` (valor por defecto de `@supabase/ssr`). Un XSS en cualquier tienda pasaría a robar sesiones de cuenta, cuando hoy el subdominio no tiene ninguna. Hoy no hay `dangerouslySetInnerHTML` en `features/storefront` ni en `app/[locale]/s/`, así que el riesgo es bajo.
    - **Propuesta:** anotarlo en §8 como condición: la tienda pública no debe pintar HTML de los dueños.
    - **Además:** `StorefrontAuthLink` tiene que seguir siendo un `<a>` y no un `Link` de Next, para que nada precargue `start`.

19. **menor**. `spec.md:182` (4.2 paso 10).
    - **Qué pasa:** agregar `?claimed=N` a `next` "a mano" rompe si `next` ya trae una query.
    - **Propuesta:** usar `withQueryParam` de `resolve-auth-redirect.ts` (ya acepta caminos).

20. **menor**. `spec.md:106`, `:201`.
    - **Qué pasa:** comparar `payload.h !== requestHost` como cadenas es frágil (mayúsculas, puerto).
    - **Propuesta:** que `h` sea el host normalizado que devuelve `parseStoreHost` en `issue`, y compararlo con `parseStoreHost(requestHost)` en `complete`.
    - **Clave:** fijar en el spec la sal de HKDF (vacía está bien) y escribir el procedimiento de rotación. Al cambiar el secreto fallan solo los códigos en vuelo (como mucho 60 s) y se reinician los contadores por cuenta. No hace falta un "secreto anterior". El desfase de reloj entre funciones de Vercel es de segundos frente a 60 s: no hace falta margen.

21. **menor**. `tasks.md:52-89` (etapa 2).
    - **Qué pasa:** la etapa es grande (dos `data`, un guardia, tres servicios, tres rutas, proxy y cinco archivos de test) y su supuesto crítico (A2) recién se prueba al final.
    - **Propuesta:** primera tarea de la etapa 2, una prueba corta: `generateLink` + `verifyOtp` (dos veces con el mismo hash, para ver el uso único) desde una ruta temporal o una prueba manual guiada, antes de escribir los servicios. Si A2 falla, el diseño cambia y conviene saberlo el primer día. Opcional: partir la etapa en 2a (servicios con tests) y 2b (rutas, proxy y pruebas manuales).

22. **menor** (seguridad, impacto bajo). `spec.md:157-187`.
    - **Qué pasa:** `issue` es un `GET` con efectos: crea un token en Supabase y gasta el cupo por cuenta. Cualquier sitio puede navegar a la víctima ahí, porque las cookies `Lax` viajan en navegaciones de primer nivel. No hay robo de sesión (el código termina quemado en el navegador de la víctima). Lo que sí puede pasar: gastar los 30 traspasos por hora de la víctima, o invalidar su enlace de restablecer contraseña (hallazgo 5). No se puede exigir `Sec-Fetch-Site: same-site`, porque la cadena de Google o Facebook es entre sitios.
    - **Propuesta:** anotarlo como riesgo aceptado en §8.

### Cosas que revisé y están bien

- **Redirecciones abiertas:**
  - `next` solo admite caminos y `resolveAuthRedirect` rechaza `//`, `\` en cualquier lugar y caracteres de control;
  - `new URL(next, origin)` con verificación del `origin` cubre `/%2F%2F...`;
  - `issue` nunca redirige al host recibido;
  - `complete?error=` solo muestra un aviso.
- **`Cache-Control` y `Referer`:**
  - los manejadores `GET` de Next 16 no se cachean por defecto (`node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md:51`), y el plan suma `no-store` igual;
  - `Referrer-Policy: no-referrer` en las tres rutas; el código nunca llega a ser un documento, así que no puede salir como `Referer`;
  - en los logs de Vercel queda la dirección de `complete` con el código **cifrado**; si el secreto se filtrara, los tokens ya estarían consumidos o vencidos (vida del OTP).
- **Oráculo:** `issue` sin sesión no revela nada; con sesión solo actúa sobre la propia cuenta; que una tienda exista ya es público.
- **`state`:**
  - `__Host-` en https impide plantar la cookie desde otra tienda;
  - `Lax` es necesario por la cadena de OAuth;
  - el login CSRF hacia la cuenta del atacante falla por el `state`.
- **Flujos de la raíz con `redirect` hacia `issue`:** verifiqué `LoginForm.tsx:64-66`, `handle-login.action.ts:120-122` (pasa por el reclamo), `callback/route.ts:206-243`, `accept-terms-button.tsx:44-45` y `claim-anonymous-orders.action.ts:48-49`. Todos aceptan una dirección completa de la raíz.
- **Sin roces con lo existente:** las claves de textos `storefront.sessionNotice` no chocan con `storefront.checkout.sessionNotice`; `Toaster` está montado para todo el sitio (`features/layout/components/locale-providers.tsx`).
- **Beta:** nada llega a `main` hasta mergear la rama, y sin `AUTH_HANDOFF_SECRET` las rutas quedan inertes (`start` usa el enlace de hoy). La beta puede salir sin este trabajo, como dice `spec.md:388`.
- **Orden de etapas:** las etapas 1 y 2 no cambian nada visible. La 3 conecta todo de una vez. La 4 es una línea.

## 5. Riesgos A1 a A7: cuáles bloquean y cómo confirmarlos

| Riesgo | ¿Bloquea empezar? | ¿Bloquea mergear a `main`? | Cómo confirmarlo |
|---|---|---|---|
| A1 Límites de `/verify` y `/admin/generate_link` | No | **Sí** (hallazgo 7) | Panel de Supabase → Auth → Rate limits: anotar "Token verifications" y evaluar con Horacio. Opcional: diez traspasos seguidos en producción sin errores 429 |
| A2 `verifyOtp` acepta el hash de `generateLink` y lo consume una vez | No para la etapa 1; **sí para seguir la etapa 2** | Sí | Primera tarea de la etapa 2 (hallazgo 21): canjear el mismo hash dos veces; la segunda tiene que fallar. Si `magiclink` falla, probar `email` |
| A3 `generateLink` no manda mail | No | Sí (se confirma solo) | Prueba manual 2.2: ningún mail en la casilla durante las pruebas |
| A4 El enlace mágico pisa el de restablecer contraseña (y entre traspasos) | No | No (impacto bajo), pero hay que documentarlo | Hallazgo 5: pedir un restablecer, hacer un traspaso, usar el enlace de restablecer. Dos traspasos dentro de 60 s |
| A5 `request.url` trae el host real en Vercel | No | No, **si** se aplica el hallazgo 6 (fallback al enlace de hoy). Si no, sí | Log de diferencias host/`request.url` y prueba de producción 1 apenas se mergea |
| A6 `*.localhost` fuera de Chrome | No | No | Solo Chrome en local; en producción da igual |
| A7 Sesiones acumuladas en `auth.sessions` | No | No | Sin acción; revisar en un mes cuántas filas por usuario hay |

## 6. Conclusión

**BLOQUEADO.** No hay bloqueantes de diseño, pero hay siete hallazgos importantes (1 a 7). La escala del flujo no tiene un estado intermedio para "importantes sin bloqueantes", y estos hay que corregirlos en el plan antes de implementar. Son ajustes de texto y de reglas (una vuelta 2 corta), no un rediseño. La etapa 1 (piezas puras) podría arrancar en paralelo sin riesgo, salvo `needs-terms-acceptance` (hallazgo 4).

---

## Bloque de informe

**Resultado:** BLOQUEADO (sin bloqueantes; siete importantes que corregir en el plan).

**Hallazgos:** los 22 de la sección 4, con gravedad, archivo:línea y propuesta.

**Preguntas para el usuario**

1. **P1: cerrar sesión en la raíz.** Hoy cierra **todas** las sesiones de la persona, en todos sus dispositivos y, con este trabajo, también en las tiendas. Lo decidido (§3) fue que no toque las tiendas.
   - (a) La raíz pasa a cerrar solo ese navegador. Cumple §3. Cerrar en todos los dispositivos queda para el botón futuro.
   - (b) La raíz sigue cerrando todo, tiendas incluidas. Hay que corregir §3.
   - **Recomendación: (a), y que la etapa 4 vaya junto con la 3** (no después de la beta), para que no haya una versión que contradiga lo decidido.

**Archivos tocados:** solo `agent-os/specs/2026-11-26-store-session-handoff/reviews/plan-review-1.md` (nuevo).
