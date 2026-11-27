# Revisión del plan, vuelta 3 (2026-11-26)

Vuelta corta. Revisé solo lo que cambió desde `reviews/plan-review-2.md`: la nueva decisión de cierre de sesión, cuándo `complete` borra la cookie `state`, la quita del límite por IP de `complete`, la forma de armar las redirecciones, la propuesta de contraseña y la consistencia entre documentos. Lo verifiqué contra el código de `feature/store-session-handoff` (= `main`, v0.111.5), `node_modules/@supabase/auth-js` y `node_modules/next` (16.4.6).

Resumen: la decisión de cierre de sesión está bien aplicada y no rompe ningún otro camino. Lo que cambió en la cookie `state` no abre ningún ataque. Pero encontré un problema **importante** que no es de esta vuelta y que las anteriores no vieron: en `next dev` (y en `next start`), `request.url` de un manejador de ruta **no trae el host real**, así que el traspaso no puede funcionar en local tal como está escrito.

## 1. Cobertura (solo las filas que cambiaron)

| Requisito | Sección del spec | Etapa | Estado |
|---|---|---|---|
| §3 Cerrar en una tienda cierra solo esa tienda (`local`) | 4.4, T15, T17 | 3 | OK |
| §3 Cerrar en la raíz cierra todo (`global`, como hoy) | 4.4 (`handleLogoutAction` intacta) | 3 (test `logout-scope`) | OK |
| §3 Los cierres por borrado de cuenta siguen globales | 2, 4.4 | — (no se tocan) | OK |
| §3 Una tienda tarda en notar el cierre donde no consulta al servidor | 4.4, §8 | — | OK (hallazgo 3: el texto de 4.2 paso 6 dice otra cosa) |
| §3 💡 Cambiar la contraseña cierra las demás sesiones | 4.5, T18 (❓), §12, `tasks.md:203` | fuera de las etapas | OK: escrito como propuesta |
| §3 Funciona en `localhost:3000` / `test.localhost:3000` | 4.0.8, pruebas 2b y 1-10 | 2b, 3 | **Falla** (hallazgo 1) |
| RF-5 Tienda local, raíz global | 4.4, §7, §8 | 3 | OK |
| §7 Prueba 4b | "Pruebas a mano" 4b | 3 | OK |
| Seg. 8 Límite de frecuencia (sin el de `complete`) | 4.0.1, 4.0.6, T13 | 2a | OK |

## 2. Lo que pidió el coordinador

**1. Cierre de sesión.**
- (a) `handleLogoutAction` (`features/auth/actions/handle-logout.action.ts:43-72`, `signOut()` sin opciones = `'global'`, `GoTrueClient.js:1563,1569`) no se toca. Tiene cuatro llamadores y quedan bien repartidos:
  - en el panel quedan los dos que siguen con la acción global: `features/layout/components/user-avatar-menu.tsx:69` (solo lo monta `user-avatar-container.tsx:33`) y `features/dashboard/components/logout-button.tsx:30`;
  - en la tienda, los otros dos pasan a la acción nueva: `storefront-account-menu.tsx:37` y `storefront-mobile-menu.tsx:34`.
- (b) Los dos menús de la tienda son los únicos componentes de cierre que se montan en la tienda (`storefront-header.tsx:161,168,187`). No hay otro.
- (c) No hay otro cierre de sesión que cambie sin querer. Los demás `signOut` siguen como están:
  - `danger-zone-container.tsx:65`, `AccountRemovedHandler.tsx:38` y `ensure-db-user.service.ts:103` siguen globales;
  - `delete-auth-user.data.ts` borra la cuenta entera;
  - el ícono `LogOut` de `employee-row-actions.tsx:64` es solo un ícono.

  Una server action es un endpoint público, así que cualquiera podría llamar a `handleLogoutAction` desde una tienda. Eso solo puede cerrar la propia cuenta de quien la llama: no es un riesgo.
- (d) El modo ruta está descrito con honestidad (4.4, §8). Cerrar desde el menú de la tienda cierra la raíz en ese navegador, y ya no corta los otros dispositivos ni las tiendas por subdominio. Es aceptable: en modo ruta la tienda y la raíz son el mismo sitio, y es coherente con la decisión "cerrar en la tienda cierra solo la tienda". Sin hallazgo.
- (e) La tienda nota el cierre global al instante, porque todos los lugares que importan usan `getUser()`:
  - el encabezado, el checkout, Mis pedidos y Perfil;
  - las acciones de compra, que pasan por `getAuthUser`, que a su vez usa `getUser()`;
  - `requireAuth`.

  La tienda no usa el cliente de Supabase del navegador. `getClaims` (`supabaseProxy.ts:64`) solo decide las redirecciones de la raíz. Ver los hallazgos 3 y 5 para dos detalles.

**2. La cookie `state` se borra menos.** Lo miré con mentalidad de atacante y no abre nada nuevo:
- **Una cookie vieja vive más:** solo cuando el propio navegador pasa por los pasos 6 a 8, y vence a los 30 min igual. Para usarla haría falta un código atado a su hash, y ese código solo lo genera `issue` en el navegador de la víctima.
- **Fijar el `state`:** `__Host-` lo impide en producción.
- **Que un tercero fuerce el borrado:** sigue siendo posible con los pasos 1 a 4 (un código basura). Solo corta un traspaso en curso, que se reintenta, y el plan lo anota.

La regla de oro sigue en pie: los pasos 6, 7 y 8 queman igual. Queda un caso en que el texto promete de más (hallazgo 2).

**3. Límite por IP de `complete`.** No quedan referencias colgadas en `spec.md`, `tasks.md` ni `requirements.md`: ni la constante, ni el `scope`, ni el test, ni el texto. Quitarlo no deja a `complete` sin protección: el único costo por petición es una quema (un `/verify`), que solo ocurre con códigos válidos, y esos ya pasaron el límite por cuenta de `issue`.

**4. `new URL(decision.location, request.url)`.** Ver el hallazgo 1: en local, `request.url` siempre trae `localhost:3000`, aunque el navegador haya pedido `test.localhost:3000`.

**5. Propuesta de contraseña y ruta temporal.** Las dos están bien escritas:
- La contraseña es 💡/❓ en 4.5, T18 y §12, y figura "fuera de estas etapas" en `tasks.md:203`. El paso de la prueba 6 dice "opcional".
- La ruta temporal es parte obligatoria del punto de control de la 2a, aprobada en las vueltas 1 y 2. Tiene sus controles: no se commitea, y `git log` tiene que salir vacío.

**6. Consistencia.**
- La estimación cuadra: 0,5 + 1-1,25 + 0,5-0,75 + 0,75-1,25 = 2,75-3,75.
- §3, 4.4, §5, §7 y las pruebas a mano coinciden con `requirements.md` §3 y §7, incluida la 4b.
- Hay un resto de la decisión anterior en §11 (hallazgo 4).

## 3. Hallazgos

1. **importante**. `spec.md:77` (4.0, `new URL(decision.location, request.url)`), `:144` (4.0.8, `host = new URL(request.url).host`), `:472` (A5); `tasks.md:124`.
   - **Qué pasa:**
     - En Next 16.4.6, fuera de Vercel, la dirección base de la petición se arma con el **nombre del servidor**, no con la cabecera `Host`. Salvo que esté activado `experimental.trustHostHeader`, queda `http://${opts.hostname || 'localhost'}:${opts.port}${req.url}`. Lo verifiqué en tres lugares: `node_modules/next/dist/server/lib/router-utils/resolve-routes.js:117`, `next-server.js:1302` y `route-modules/route-module.js:475`.
     - `NextRequestAdapter.fromNodeNextRequest` usa esa base para `request.url` (`web/spec-extension/adapters/next-request.js:86-98`), y `NextURL.host` no la corrige (`web/next-url.js:96-98`: la cabecera solo se usa para el idioma por dominio).

     Resultado: con `bun dev`, una petición a `http://test.localhost:3000/auth/store-session/start` ve `request.url` = `http://localhost:3000/...`. Entonces:
     - `parseStoreHost` da `null` y `start` siempre cae en el enlace de hoy;
     - `complete` quemaría todo en el paso 6;
     - las pruebas 2b.1 a 2b.4 y 1 a 8 fallan;
     - se incumple la decisión ✅ de `requirements.md` §3 ("tiene que funcionar en local").

     No es un agujero de seguridad: todo cae en la salida segura. Pero el diseño no anda donde se prueba. El proyecto ya sabe esto: `extractSubdomain.ts:41` y `getRequestOrigin` (`get-request-origin.ts:17`) leen la cabecera, no `request.url`. Además, donde la base sea `localhost`, resolver una dirección relativa contra `request.url` llevaría a `http(s)://localhost/...`.
   - **Propuesta:**
     - En 4.0.8, `host` = la cabecera `x-forwarded-host ?? host` normalizada, como `getRequestOrigin`. El log `host mismatch` queda como dato de diagnóstico, comparando contra `new URL(request.url).host`.
       - Confiar en la cabecera es seguro acá. Quien la falsea solo cambia su propia respuesta (`no-store`). La cookie de sesión la escribe el navegador para su host real. El código sigue atado a `h`, al `state` y a la tienda visible. En Vercel, `x-forwarded-host` lo pone la plataforma.
     - En 4.0 y en `tasks.md:124`, resolver una `location` relativa contra `NEXT_PUBLIC_APP_URL`, no contra `request.url`. Es el único caso en que sale relativa (`storefront-auth-url.ts:35`, `current.host === app.host`).
     - Un test de ruta que lo cubra: `request.url` = `http://localhost:3000/auth/store-session/start?...` con `Host: test.localhost:3000` tiene que comportarse como tienda.
     - Reescribir A5: el riesgo ya no es "que `request.url` traiga el host", sino "que `x-forwarded-host`/`host` traigan el de la tienda en Vercel". El log lo sigue mostrando.

2. **menor**. `spec.md:124` (4.0.4, "el segundo sigue andando"), `:238` (4.3), `:405` (§8, dos pestañas); `tasks.md:98`; `spec.md:433` (§9).
   - **Qué pasa:** el paso 2 (llega un `error` desde `issue`) sigue borrando la cookie, y ese `error` puede ser de **otro** traspaso. Un caso realista si P-D da 429:
     1. A hace `start` (`sA`);
     2. B hace `start` (la cookie queda en `sB`);
     3. el `issue` de B saca su código;
     4. el `issue` de A recibe 429 y va a `complete?error=wait`, que **borra `sB`**;
     5. el `complete` de B no encuentra la cookie: quema y aviso `failed`.

     Fallan los dos. Es falla segura, pero 4.0.4 y §8 prometen que el segundo sigue andando.
   - **Propuesta:** borrar la cookie **solo cuando el `state` coincidió** (pasos 9 y 11 a 14). Según el propio argumento de 4.0.4, una cookie `state` sin un código atado a su hash no sirve y vence sola a los 30 min. De paso desaparece el borrado forzado por un tercero con un código basura (pasos 1 a 4). La alternativa es que `issue` agregue `sh` al `complete?error=` y que el paso 2 borre solo si coincide. Ajustar 4.0.4, 4.3, §8, §9 y `tasks.md:98`.

3. **menor**. `spec.md:206` (4.2 paso 6, "sesión revocada con un JWT todavía vigente" como "otro error"); `tasks.md:97` (caso "otro error de `getUser`").
   - **Qué pasa:**
     - Una sesión revocada no es "otro error". GoTrue responde `session_not_found`, y la librería la convierte en `AuthSessionMissingError` (`node_modules/@supabase/auth-js/dist/module/lib/fetch.js:50-54`).
     - Además, `getUser` borra la sesión guardada (`GoTrueClient.js:1281-1285`). En `issue`, que es un manejador de ruta, eso borra las cookies de la raíz.

     Entonces, después de un cierre global desde otro dispositivo, `issue` manda al login. Es el comportamiento correcto, y es mejor que el `unavailable` que el texto anuncia. El código que propone el plan ya hace eso, porque mira `isAuthSessionMissingError`; solo el ejemplo está mal. Importa con la nueva decisión, porque el cierre global es justo lo que deja sesiones revocadas con un JWT vigente.
   - **Propuesta:** cambiar el ejemplo de 4.2 paso 6 por "red o Supabase caído" y anotar que una sesión revocada va al login. En el test de `issue`, usar un error de red como "otro error" y sumar un caso con `AuthSessionMissingError`, que ya figura.

4. **menor**. `spec.md:503` (§11, "Qué tiene que ir junto").
   - **Qué pasa:** dice "conectar la tienda y el cierre de sesión `local` **en la raíz y en la tienda** salen juntos". Es un resto de la decisión anterior y contradice §3, 4.4 y T15 (la raíz sigue global).
   - **Propuesta:** "conectar la tienda y el cierre de sesión `local` de la tienda salen juntos".

5. **menor**. `spec.md:291` (4.4, cierre en la raíz) y `:417` (§8).
   - **Qué pasa:** en una computadora compartida, cerrar sesión en el panel revoca todo, pero **no borra** las cookies `sb-*` de las tiendas de ese navegador, porque son de otro host.
     - En la app quedan muertas: `getUser` falla y el token de renovación está revocado. Lo que dice el plan es cierto.
     - Pero el token de acceso que guardan conserva una firma válida hasta que vence (por defecto, una hora). La API de datos y el Storage de Supabase validan solo la firma, no la sesión. Las cookies tienen `httpOnly: false` (§8).

     Hoy, cerrar en el panel no deja ningún token en ese navegador. Con la opción B quedan, por un rato, en los hosts de las tiendas. Que tenga impacto depende de que la API de datos esté expuesta y de las políticas RLS. La app usa Prisma y Storage desde el servidor, pero esto no se puede confirmar leyendo el repo.
   - **Propuesta:** sin cambios de código. Una línea en 4.4 y un punto para la revisión de seguridad de Horacio: confirmar que la API de datos y el Storage no dan acceso útil con el rol `authenticated` (RLS activo o API de datos desactivada). Si lo dan, el riesgo es el mismo que ya existe hoy con los otros dispositivos durante esa hora, pero ahora también en el mismo navegador.

### Cosas que revisé y están bien

- `handleStoreLogoutAction` sin parámetros, con el mismo envoltorio, el registro `USER_LOGOUT` y `revalidatePath`. El test `logout-scope` deja fijado que el panel sigue sin opciones.
- Con `'local'`, igual se revoca la sesión en el servidor y se borran las cookies del host (`GoTrueClient.js:1578-1590`).
- La tabla de 4.3 (pasos 6-8 sin borrar, 9 y 11-14 borrando) es coherente entre 4.0.4, 4.3, §9 y `tasks.md:98`, salvo el hallazgo 2.
- La propuesta de contraseña y la ruta temporal están bien acotadas. La estimación cuadra.

## 4. Conclusión

**BLOQUEADO**, por el hallazgo 1 (importante). El arreglo es chico y no cambia el diseño:
- leer el host de la cabecera, como ya hacen `getRequestOrigin` y `extractSubdomain`;
- resolver la dirección relativa contra `NEXT_PUBLIC_APP_URL`;
- un test y el texto de A5.

El escritor lo puede aplicar junto con los menores. Como esta era la última vuelta, el coordinador puede verificar esos cuatro puntos sin otra revisión completa.

---

## Bloque de informe

**Resultado:** BLOQUEADO (un solo hallazgo importante, de arreglo localizado).

**Hallazgos:**
1. **importante**: `spec.md:77`, `:144`, `:472`; `tasks.md:124`. Con `next dev`/`next start`, `request.url` trae `localhost:3000` aunque se haya pedido `test.localhost:3000` (`next/dist/server/lib/router-utils/resolve-routes.js:117`, `adapters/next-request.js:86-98`). El traspaso no anda en local, en contra de la decisión ✅ de §3. **Propuesta:** host desde `x-forwarded-host ?? host`, la dirección relativa resuelta contra `NEXT_PUBLIC_APP_URL`, un test con `Host: test.localhost:3000` y A5 reescrito.
2. **menor**: `spec.md:124`, `:238`, `:405`; `tasks.md:98`. El paso 2 (`error`) puede borrar la cookie de otro traspaso (dos pestañas con 429). **Propuesta:** borrar solo cuando el `state` coincidió (9 y 11-14).
3. **menor**: `spec.md:206`; `tasks.md:97`. Una sesión revocada es `AuthSessionMissingError` (`auth-js/lib/fetch.js:50-54`) y va al login, no a `unavailable`. **Propuesta:** corregir el ejemplo y el caso del test.
4. **menor**: `spec.md:503`. Resto de la decisión anterior ("`local` en la raíz y en la tienda"). **Propuesta:** corregir la frase.
5. **menor**: `spec.md:291`, `:417`. Cerrar en el panel deja en el navegador cookies de tienda revocadas, pero con un JWT firmado válido hasta una hora. **Propuesta:** anotarlo y que Horacio confirme RLS / API de datos.

**Preguntas para el usuario:** ninguna nueva. T18 (cambiar la contraseña cierra las demás sesiones) sigue abierta como estaba en el plan; la recomendación es (a): medirlo en la prueba 6 y decidir después.

**Archivos tocados:** solo `agent-os/specs/2026-11-26-store-session-handoff/reviews/plan-review-3.md` (nuevo).
