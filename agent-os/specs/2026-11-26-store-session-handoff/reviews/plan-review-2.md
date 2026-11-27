# Revisión del plan, vuelta 2 (2026-11-26)

Revisé `spec.md` y `tasks.md` corregidos contra `reviews/plan-review-1.md`, `planning/requirements.md` y el código de `feature/store-session-handoff` (= `main`, v0.111.5), incluido `node_modules/@supabase/auth-js` y `@supabase/supabase-js`.

Resumen: los 22 hallazgos de la vuelta 1 están resueltos en el texto del plan y no solo en la tabla de respuesta. La tabla de `complete` (4.3) resiste los caminos de ataque que probé: no encontré ninguno que deje un token vivo y utilizable por otra persona. Quedan seis hallazgos menores. El más útil es que "gana el último" no siempre se cumple con dos pestañas, porque `complete` borra la cookie `state` incluso cuando no es la suya.

## 1. Tabla de cobertura

| Requisito | Sección del spec | Etapa | Estado |
|---|---|---|---|
| §3 Opción B, sesión propia por tienda | §1, T1, 4.1-4.3 | 1, 2a, 2b | OK |
| §3 Traspaso solo al tocar "Iniciar sesión" | §1, §6, §12 | 3 | OK |
| §3 Cada sitio cierra la suya; cerrar en la raíz no toca las tiendas | 4.4, T15 | 3 (completa, ya no condicional) | OK (antes parcial) |
| §3 Modo ruta no cambia | §5 (`storefront-auth-url.ts`, mismo host) | 3 | OK |
| §3 Prisma congelado, sin migración | §3, T11 | todas | OK |
| §3 Sesión independiente, sin copiar tokens | T1, T2 | 2a | OK (depende de A2, P-A/P-B) |
| §3 Funciona en `localhost:3000` / `test.localhost:3000` | 4.0.2, pruebas a mano | 1, 2b, 3 | OK |
| RF-1 Vuelve a la misma página con sesión | 4.1-4.3 | 2a, 2b, 3 | OK |
| RF-2 Ya logueada: vuelve sin contraseña | 4.2 pasos 6-12 | 2a, 2b, 3 | OK (hallazgo 16 de la vuelta 1 aplicado) |
| RF-3 Email, Google, Facebook | §2 "Cómo termina cada login", 4.2 paso 9 | 3 (prueba 7) | OK |
| RF-4 Pedido asociado a la cuenta | §2 "Quién lee la sesión", prueba 3 | 3 | OK |
| RF-5 Cerrar sesión en la tienda cierra solo la tienda | 4.4 | 3 | OK |
| RF-6 Falla → tienda sin sesión y con aviso | 4.3, §6 | 2a, 3 | OK (tienda inexistente → 404, aceptado en la vuelta 1) |
| RF-7 Modo ruta y flujos de la raíz sin cambios | §5 "No cambian", A4/P-E | 2a, 3 | OK |
| Seg. 1 Solo tienda que existe, host exacto | 4.0.2, 4.0.9 (`isStorefrontPublic`) | 1, 2a | OK (antes parcial) |
| Seg. 2 Firmado, 60 s, host, `state` | 4.0.3, 4.0.4 | 1, 2a | OK |
| Seg. 3 Sin tokens de sesión en la URL | 4.0.3 (cifrado, aclarado) | 1 | OK |
| Seg. 4 Sin reuso | §3, 4.3 regla de oro, A2/P-B | 2a | OK |
| Seg. 5 `AUTH_HANDOFF_SECRET` fuera del navegador y de los logs | 4.0.3, reglas de `tasks.md` | 1 | OK |
| Seg. 6 `next` validado | 4.0.5 | 1 | OK |
| Seg. 7 Falla segura | 4.0, 4.1-4.3, T8 (ningún 400) | 2a | OK |
| Seg. 8 Límite de frecuencia | 4.0.6, T13, T14 | 2a | OK (hallazgo 3 de esta vuelta: simplificación) |
| §7 Pruebas a mano locales 1-6 y de producción | "Pruebas a mano" 1-10 y producción | 2b, 3 | OK |
| §8 Avisar a Horacio, zonas compartidas | §11, reglas de `tasks.md` | 2a, 3 | OK |
| §9 Preguntas de diseño | T1, T2/T4, 4.2 paso 6, T5, T12 | — | OK |

## 2. Verificación de los hallazgos de la vuelta 1

| # | ¿Resuelto de verdad? | Dónde lo verifiqué |
|---|---|---|
| 1 | Sí. `scope: 'local'` en la etapa 3 y sin etapa condicional | `spec.md` 4.4, T15; `tasks.md:13`, `:157`, `:162`. P1 respondida (a) según T15 |
| 2 | Sí. La condición coincide con el código (`get-store-public-data.service.ts:27`: `!data.store.storefrontEnabled \|\| data.store.deletedAt`). `findStoreBySubdomainData` devuelve `Store` completo (`find-store-by-subdomain.data.ts:20-28`), así que `Pick<Store,…>` tipa bien | 4.0.9; 4.1 paso 5; 4.2 paso 4; 4.3 paso 7; `tasks.md:37-38` |
| 3 | Sí. La quema está en los pasos 6 a 11, y el atajo "misma sesión" va después de la quema | 4.3 (tabla y "caminos repasados"); `tasks.md:97` |
| 4 | Sí. La firma `needsTermsAcceptance(user, publishedVersion)` (`features/legal/utils/needs-terms-acceptance.ts:9-15`) cuadra con `getUserBySupabaseId` y con `getLegalContentService('TERMS')?.version`, igual que `private-shell.tsx:84-86` | 4.2 paso 7, T16; `tasks.md:86` |
| 5 | Sí, salvo la frecuencia mínima, que no se adoptó (juicio en la sección 4) | 4.2 (tabla), A4, `tasks.md:72-82`, `:101-107` |
| 6 | Sí. Ningún 400: `start` vuelve al enlace de hoy, `issue` va a la portada y `buildStorefrontAuthUrl` filtra con `parseStoreHost`. Ver el hallazgo 2 de esta vuelta (dirección relativa) | 4.0, 4.1 paso 1, 4.2 paso 1, 4.0.8, §5 |
| 7 | Sí | 10.1 A1; `tasks.md:16`, `:163`, `:166` |
| 8 | Sí: `instrumentation-client.ts:14-25` es exacto | §2 |
| 9, 10 | Sí | 4.0.6, 4.0.1, T14 |
| 11 | Sí | §5; `tasks.md:160` |
| 12, 13 | Sí | prueba 8; 4.3 (párrafo "Sobre sesiones previas") |
| 14 | **Sí, no aplica.** `handleLogoutAction()` no tiene parámetros (`features/auth/actions/handle-logout.action.ts:43`) y sus cuatro llamadores lo invocan sin argumentos | — |
| 15-20 | Sí. `isAuthSessionMissingError` está exportado desde `@supabase/supabase-js` (`dist/index.d.mts:7` reexporta `@supabase/auth-js`). `withQueryParam` acepta caminos (`resolve-auth-redirect.ts:79-87`) | 4.1 paso 2, 4.2 pasos 2/6/7/11, 4.0.2/4.0.3 |
| 21 | Sí: etapa 2a con punto de control y etapa 2b separada | `tasks.md` |
| 22 | Sí | §8 |

## 3. La tabla de `complete` con mentalidad de atacante

Repasé cada camino. "Vivo" quiere decir que el token sigue sin consumir en Supabase.

| Camino | Resultado | ¿Token vivo y utilizable por otro? | ¿Token vivo e inutilizable para su dueño? |
|---|---|---|---|
| Intercambio de `state` (la víctima tiene o no tiene sesión) | Paso 8: se quema y la víctima sigue con lo que tenía | No. El atacante solo podría ganarle al navegador de la víctima si consigue la dirección en los milisegundos de la redirección. `issue` responde al navegador de la víctima y `fetch` entre sitios no manda cookies `Lax` | No |
| Atacante con tienda propia (`host=evil`) | El navegador de la víctima llega a `evil/complete`, que es código de Lanzate. Sin el `state` del atacante, se quema | No. La tienda del dueño no ejecuta código (§8, sin HTML de los dueños) y el código nunca llega a un documento | No |
| Otro navegador | Paso 8, se quema | No | No |
| Otro host (tienda, raíz o `noexiste`) | Paso 6, se quema | No | No |
| Vencido | Paso 9, se quema | No | No |
| Límite pasado | Paso 10, se quema | No | No |
| Tienda no visible | Paso 7, se quema | No | No |
| Sesión previa de otra persona | Paso 11b, solo con `state` válido: un tercero no puede usarlo para desloguear a nadie | — | — |
| Sesión previa de la misma persona | Paso 11, se quema y va a `next` | No | No |
| Sin claves en `complete` o firma inválida (rotación en vuelo) | Pasos 3 y 4, sin quema | No: el `th` no se puede leer sin el secreto | Sí, hasta la vida del OTP, pero es inofensivo: nadie lo puede canjear y el próximo `generateLink` lo pisa si hay un solo lugar por usuario |
| Falla la quema | Queda vivo hasta la vida del OTP | No: para volver a canjearlo hace falta el `state` del navegador legítimo, que es justamente su dueño | No |
| Doble clic en la misma pestaña | El navegador aborta la primera navegación; la segunda cadena termina bien | No | No |
| Dos pestañas | **Ver el hallazgo 1:** según cómo se crucen las peticiones, fallan **las dos** (los tokens se queman y hay aviso) | No | No |
| Dos pestañas canjean el mismo código a la vez | Una inicia sesión. La otra muestra "venció o ya se usó" aunque la tienda ya tenga sesión (cosmético, rarísimo) | No | No |

Conclusión: la regla de oro se cumple. No hay ningún camino con un token vivo y utilizable por otra persona.

## 4. Las dos decisiones del escritor

**Sin frecuencia mínima propia entre traspasos: se sostiene.**
- Cupo de Supabase: cada traspaso cuesta un `generate_link` y un `/verify` (canje o quema).
  - El abuso de una sola cuenta ya queda acotado por los 30 por hora.
  - Un atacante con varias cuentas no se frena con una frecuencia por cuenta: se frena con A1, que ya es condición para mergear.
  - Un mínimo de, por ejemplo, 60 s solo bajaría el techo de 30 a 60 por hora en el mejor caso, y le daría `wait` a una persona real que vuelve a tocar el botón.
- Enlace de restablecer pisado: solo pasa con una víctima **logueada** en la raíz (sin sesión, `issue` no genera nada), que es quien menos necesita restablecer la contraseña. Ya está anotado como riesgo aceptado y P-E lo mide.
- El argumento de "gana el último" no es del todo exacto (hallazgo 1), pero eso no cambia la decisión: un mínimo propio empeoraría ese mismo caso.

**Hallazgo 14 "no aplica": confirmado.** Ver la sección 2.

## 5. Cierre de sesión `local`: lugares verificados

Hay solo cuatro llamadores de `handleLogoutAction`, y lo invocan sin argumentos: `user-avatar-menu.tsx:69`, `logout-button.tsx:30`, `storefront-account-menu.tsx:37` y `storefront-mobile-menu.tsx:34`. Además, `__tests__/features/auth/actions.dbtest.ts:134` solo mira la forma de la respuesta.

Los únicos otros `signOut` del código son los tres que el plan deja globales:
- `danger-zone-container.tsx:65`;
- `AccountRemovedHandler.tsx:38`;
- `ensure-db-user.service.ts:103`.

`delete-auth-user.data.ts:16` (`admin.deleteUser`) borra la cuenta y con ella todas sus sesiones. No hay rutas `/auth/signout` ni otros componentes del panel que cierren sesión. Busqué en `features/`, `app/` y `lib/`, y el resto de las coincidencias son textos o íconos.

Que con `'local'` se revoque la sesión en el servidor se confirma en `GoTrueClient.js:1569-1590`: llama `admin.signOut(accessToken, scope)` y después borra la sesión. Lo que puede sorprender está en el hallazgo 6.

## 6. Hallazgos

1. **menor**. `spec.md:122` (4.0.4), `:236` ("Siempre devuelve `clearStateCookie`"), `:392` (§8, dos pestañas); `tasks.md:97` ("la cookie `state` se borra en todos los casos").
   - **Qué pasa:** el plan dice que con dos traspasos a la vez en la misma tienda "gana el último", pero `complete` borra la cookie **siempre**, también cuando no corresponde a su código. Un cruce posible:
     1. A `start` (cookie `sA`);
     2. B `start` (pisa con `sB`);
     3. A `complete`: `sB` no coincide con `sh(A)`, quema y **borra `sB`**;
     4. B `complete`: no encuentra cookie, quema y la tienda sigue sin sesión de ese `uid`. Aviso `failed`.

     Fallan las dos. Se da cuando la segunda pestaña arranca antes de que termine la primera. Es fácil que pase cuando las dos tienen que iniciar sesión: las dos quedan esperando en el login, y la que termina primero borra la cookie de la otra. Por el mismo motivo, un `complete` forzado desde otro sitio (intercambio de `state`) corta el traspaso en curso de la víctima. Es falla segura y reintentar funciona, pero el texto del plan promete otra cosa, y el test de la etapa 2a lo dejaría escrito así.
   - **Propuesta:** borrar la cookie solo cuando ya no sirve:
     - cuando coincidió con el código (pasos 9 a 14);
     - en el paso 2 (`error` que llega desde `issue` al final de la cadena legítima);
     - cuando no hay código legible.

     En el paso 8 con una cookie presente que **no** coincide, dejarla (pertenece a otro traspaso en curso). No resta seguridad: una cookie `state` no sirve sin un código atado a su hash. Ajustar 4.0.4, 4.3, la fila de §8 y el test.

2. **menor**. `spec.md:74` (4.0, `StoreSessionDecision.location`), `:167` (4.1 paso 1); `tasks.md:122`.
   - **Qué pasa:** cuando `start` corre en el host de la app (prueba manual 2b.5: `localhost:3000/auth/store-session/start`, y lo mismo en `lanzate.app`), `buildLegacyStorefrontAuthUrl` toma la rama "mismo host" y devuelve una dirección **relativa** (`/es/login?redirect=…`, `storefront-auth-url.ts:35-38`). `NextResponse.redirect` exige una dirección absoluta y lanza con una relativa: sería un 500, justo lo que el plan quiere evitar.
   - **Propuesta:** escribir en 4.0 que las rutas aplican `NextResponse.redirect(new URL(decision.location, request.url))`. Sumar a `store-session-routes.test.ts` un caso de `start` en el host de la app que espere un `Location` absoluto.

3. **menor** (simplicidad). `spec.md:88` (`MAX_STORE_SESSION_COMPLETES_PER_IP`), `:257` (4.3 paso 10), 4.0.6.
   - **Qué pasa:** el límite por IP de `complete` está después de abrir el código y de comprobar el `state`. A ese punto solo llegan códigos válidos de este navegador, y cada uno ya pasó por el límite por IP de `start` y por el límite por cuenta de `issue`. No frena nada que no esté frenado. En cambio, suma una escritura en la base por traspaso, una constante, un test y una quema más (un `/verify`, que gasta el cupo de A1 que quería proteger).
   - **Propuesta:** sacar el paso 10 y la constante. Si se prefiere conservarlo, anotar que es redundante a propósito.

4. **menor**. `tasks.md:72`, `:78`, `:87-90`; `spec.md:335`.
   - **Qué pasa:** la ruta temporal está bien acotada:
     - responde 404 salvo con `NODE_ENV === 'development'` y `NEXT_PUBLIC_APP_URL` local. Es más estricto que el precedente `app/api/test-only/set-session/route.ts`, que solo rechaza `'production'`;
     - exige sesión y actúa sobre esa cuenta, sin recibir el email por parámetro;
     - responde solo booleanos y códigos;
     - se borra antes de la revisión, y el revisor lo verifica.

     Le falta un control explícito contra el commit. La etapa 2a **se detiene a mitad de camino** (punto de control) con la ruta presente, y el coordinador es quien commitea: nada impide un commit en esa pausa. Una vez en el historial, "nunca se mergea" depende de acordarse.
   - **Propuesta:**
     - en la tarea del punto de control: "No commitear mientras exista `app/api/dev/store-session-probe/`";
     - en el criterio de terminado de la 2a y en las condiciones para mergear la 3: "`app/api/dev/` no existe y `git log --oneline -- app/api/dev/store-session-probe` sale vacío".

     Opcional: anotar la carpeta en `.git/info/exclude` (local, no toca archivos compartidos) mientras dure la prueba.

5. **menor**. `tasks.md:74-75`, `:104-106`; `spec.md:452` (A4).
   - **Qué pasa:**
     - (a) Si Supabase rechaza el segundo `generateLink` (lo que mide P-D), en P-C el segundo enlace nunca se creó y `firstStillValid: true` engaña: parece que hay dos tokens independientes. P-C corre **antes** que P-D.
     - (b) P-E mide si un traspaso invalida un enlace de restablecer **pendiente**, pero no el caso inverso cercano: pedir "Olvidé mi contraseña" justo después de un traspaso. Si el enlace mágico y el de recuperación comparten lugar y frecuencia, `/recover` podría responder "esperá N segundos".
   - **Propuesta:**
     - (a) que `step=c` devuelva también el estado del segundo `generateLink`, y que P-C se tome como válido solo si fue 200;
     - (b) agregar un paso P-F: abrir `step=gen` y enseguida pedir "Olvidé mi contraseña" en incógnito, y anotar si la app muestra un error de espera. No cambia el código: si pasa, solo se documenta en 4.2 y §8, igual que P-E.

6. **menor**. `spec.md` 4.4 (`:282-289`), T15.
   - **Qué pasa:** con `'local'` deja de existir, hasta el botón futuro, una forma de cortar las sesiones de otros dispositivos: hoy cerrar sesión en el panel lo hacía, y quien sospecha que le robaron la cuenta suele hacer eso. El plan lo dice ("deja de cerrar los otros dispositivos"), pero no dice qué le queda a esa persona. GoTrue suele revocar las demás sesiones al cambiar la contraseña, pero no se puede leer en `node_modules`.
   - **Propuesta:** en 4.4, una línea con la salida que queda: "cambiar la contraseña". Y un paso opcional en la prueba manual 6: cambiar la contraseña en la raíz, recargar la tienda y anotar si la sesión de la tienda se cerró. Si no se cierra, anotarlo para Horacio y para la prioridad del botón "Cerrar sesión en todos los dispositivos". No contradice §3: cambiar la contraseña no es cerrar sesión.

### Cosas que revisé y están bien

- **Rutas y proxy:** `/auth/store-session/*` en un subdominio ya pasa sin reescribirse (`shouldExcludeFromSubdomainRouting.ts:21`). Con la exclusión del `matcher`, el proxy no corre. `{origin}/{locale}` en el subdominio se reescribe al inicio de la tienda (`proxy.ts:45-59`). `/{locale}/s/{subdomain}` en Mis pedidos y Perfil también funciona en el subdominio, porque `/^\/[a-z]{2}\/s\//` lo deja pasar.
- **Cookies en las rutas:** escribir la sesión con `createClient()` y devolver `NextResponse.redirect` es exactamente lo que hace `app/auth/confirm/route.ts:32-42`.
- **`getStorefrontLoginUrlForRequest`:** arma `currentUrl` con `x-forwarded-host` y `x-forwarded-proto` (`get-request-origin.ts:15-21`), así que `parseStoreHost` ve el host real en Vercel. El enlace del servidor (Mis pedidos, Perfil) también va a `start`.
- **Ruta temporal:** está bajo `app/api/`, que el proxy excluye, y `getUser()` funciona en un manejador de ruta.
- **Etapas y beta:**
  - 1, 2a y 2b no cambian nada visible. La 1 extrae una condición sin cambiarla. La 2a agrega `buildLegacyStorefrontAuthUrl` sin tocar `buildStorefrontAuthUrl`. La 2b agrega rutas que nadie enlaza y sin el secreto no hacen nada.
  - La 3 junta el traspaso y el cierre `local`, sin una versión intermedia que contradiga §3.
  - La estimación (2,5 a 3,25 días más la revisión de Horacio) es razonable con el punto de control temprano.
  - La beta del ~30/11 puede salir sin este trabajo: nada llega a `main` hasta mergear, y sin `AUTH_HANDOFF_SECRET` las rutas quedan inertes.

## 7. Conclusión

**CON OBSERVACIONES.** No quedan bloqueantes ni importantes. Los seis hallazgos son menores. Conviene aplicar el 1 y el 2 antes de la etapa 2a, porque cambian un test y la forma de aplicar la redirección. El 4 conviene aplicarlo antes del punto de control. El resto se puede aplicar al pasar.

---

## Bloque de informe

**Resultado:** CON OBSERVACIONES.

**Hallazgos:** los seis de la sección 6, todos menores:
1. `complete` borra una cookie `state` ajena: con dos pestañas pueden fallar las dos.
2. Redirección relativa desde `start` en el host de la app: `NextResponse.redirect` lanza.
3. El límite por IP de `complete` es redundante.
4. Falta un control contra commitear la ruta temporal durante el punto de control.
5. P-C es ambiguo si P-D da 429, y falta P-F (restablecer pedido justo después de un traspaso).
6. Documentar qué le queda a quien quiere cortar las otras sesiones (cambiar la contraseña).

**Preguntas para el usuario:** ninguna. Todo lo que queda se resuelve en el plan.

**Archivos tocados:** solo `agent-os/specs/2026-11-26-store-session-handoff/reviews/plan-review-2.md` (nuevo).
