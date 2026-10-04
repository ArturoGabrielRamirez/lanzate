# Ciclo de vida: Cuenta, Tienda y Sucursal

> Cómo funciona **hoy** el código al crear y borrar una cuenta, una tienda y una sucursal.
> Relevado sobre la rama `feature/restyle-storefront`. Cada sección cita los archivos donde vive la lógica.

**Cómo leer este documento**: las 6 operaciones centrales (crear/borrar cuenta, tienda, sucursal) siguen todas la misma estructura, para poder ir directo a lo que hace falta debuggear sin tener que leer el resto:

- **Puntos de entrada** — por cuántos lugares distintos del código se puede disparar esta operación.
- **Cambios en la DB** — qué tablas/columnas se escriben (y qué NO se toca).
- **Flujo / secuencia** — el orden exacto de lo que pasa, paso a paso, con archivos.
- **Decisiones de negocio** — el *por qué* de algo que el flujo no explica por sí solo.
- **Fixes aplicados** (sólo donde aplica) — bugs reales que existieron y ya se corrigieron, para reconocer el patrón si reaparece en otro lado.
- **Observaciones** (sólo donde aplica) — huecos conocidos, matices, o cosas evaluadas y descartadas.

Después de las 6 operaciones centrales hay tres secciones más: una feature grande que las atraviesa (Marketplace), una auditoría de control de acceso en features vecinas (`employees/`/`products/`) que surgió mientras se revisaba esto, y una lista de nice-to-haves de producto.

---

## Resumen rápido

| Entidad | Crear | Borrar |
|---|---|---|
| **Cuenta** (`users`) | Fila en `users`, sin suscripción ni tienda | **Diferido**: pedido → 30 días de gracia → anonimización (cron en la DB). La fila nunca se borra |
| **Tienda** (`stores`) | Tienda + sucursal principal en una transacción | **Soft-close** (`deletedAt`). Bloqueado si hay pedidos `QUOTE`/`OPEN` |
| **Sucursal** (`branches`) | Fila en `branches`, respetando el límite del plan | **Soft-archive** (`deletedAt`). Bloqueado si es la última, si es la principal, o si hay pedidos `QUOTE`/`OPEN` |

Principio común: **nada se borra físicamente**. Pedidos, pagos, movimientos de inventario y facturación siguen apuntando a un `storeId`/`branchId` válido (por facturación, reportes y retención legal).

**Qué significa "pedido en curso"** (en todo el código): `Order.lifecycleStatus IN ('QUOTE', 'OPEN')`.
Un pedido pasa a `COMPLETED` sólo cuando el pago está en estado terminal (`PAID`, `PARTIALLY_REFUNDED`, `REFUNDED`) **y** todos sus fulfillments están `COMPLETED` ([maybe-complete-order-lifecycle.data.ts](../features/sales/data/maybe-complete-order-lifecycle.data.ts)). Es decir: un pedido **pagado pero no entregado sigue siendo "en curso"** y bloquea el cierre. Un pedido `CANCELLED` o `COMPLETED` no bloquea nada.

---

## Cómo se relacionan (cascadas)

El diagrama de abajo muestra el efecto en cascada a nivel DB cuando una cuenta se abandona del todo. No muestra permisos ni puntos de entrada — eso está detallado en cada sección de abajo.

```
Cuenta (users) ── solicita borrado (bloqueado si hay pedidos QUOTE/OPEN) ──► [30 días] ──► anonimizada (cron SQL, 03:00 UTC)
   │                                          (pisa email/username/perfil público, borra invitaciones pendientes)         │
   │ apaga storefrontEnabled al solicitar                                                                                 ├──► cron 03:30: cierra tiendas huérfanas (SIN chequear pedidos abiertos)
   │                                                                                                                      ├──► cron 03:30: cancela suscripción MercadoPago
   │                                                                                                                      ├──► cron 03:30: purga avatar/banner de Storage
   ▼                                                                                                                      └──► cron 03:30: purga usuario de Supabase Auth
Tienda (stores) ── cierre manual (dueño) o forzado (cuenta abandonada) ──► soft-close, archiva sus sucursales
   │
   ▼
Sucursal (branches) ── archivado ──► soft-archive; bloqueado por última/principal/QUOTE/OPEN (salvo cierre forzado de tienda)
```

Nota sobre FKs: en el schema, `Store → User`, `Branch → Store` y `Order → Store/Branch` tienen `onDelete: Cascade`. Como **nunca se hace `DELETE` físico** en estos flujos, esas cascadas hoy no se ejecutan; son una red de seguridad (un `DELETE` directo en la DB sí arrastraría todo).

---

## 1. Cuenta

### 1.1 Crear cuenta

#### Puntos de entrada
- **A) Email + contraseña** — [handle-signup.action.ts](../features/auth/actions/handle-signup.action.ts) — sólo crea el usuario de **Supabase Auth** (sin sesión: el proyecto exige confirmar el email, ver `email_not_confirmed` en `handle-login.action.ts`).
- **B) OAuth (Google / Facebook)** — [app/auth/callback/route.ts](../app/auth/callback/route.ts) — Supabase ya crea el usuario de Auth y la sesión antes de que corra este código.

La fila de `users` **no** se crea en ninguno de los dos puntos de entrada de arriba — se crea de forma perezosa, una sola vez, la primera vez que la cuenta llega autenticada a alguno de estos dos lugares (vía `createUserService`, [create-user.service.ts](../features/auth/services/create-user.service.ts)):
- [app/auth/callback/route.ts](../app/auth/callback/route.ts) — primer login de OAuth, **o** el click en el link de confirmación del signup por contraseña (`emailRedirectTo` apunta a esta misma ruta en ambos casos, así que comparten el mismo código de creación).
- [handle-login.action.ts](../features/auth/actions/handle-login.action.ts) — red de seguridad: si por lo que sea nunca se creó (ver Fixes aplicados), se autocompleta en el primer login exitoso.

#### Cambios en la DB

| Tabla | Qué pasa |
|---|---|
| `users` | **1 fila**, creada en el primer login/confirmación exitosa (no en el signup): `email`, `supabaseId`, `username` (ver generación abajo), `displayName` (sólo OAuth), `termsAcceptedVersion = 0`. Todo lo demás con defaults (perfil público, flags de deleción en null/false) |
| `subscriptions` | **Nada.** No se crea suscripción al registrarse. La ausencia se interpreta como plan `FREE` (`subscription?.accountType ?? FREE`). La fila se crea recién al iniciar un checkout de suscripción ([create-subscription-checkout.service.ts](../features/billing/services/create-subscription-checkout.service.ts)) |
| `stores`, `branches` | Nada. La tienda se crea aparte (ver sección 2.1) |

**`username`** ([generateUsername.ts](../features/auth/utils/generateUsername.ts)): se genera a partir de la parte del email antes de `@`, saneada para cumplir las mismas reglas que la edición manual de username (3–30 caracteres, sólo `[a-zA-Z0-9_]`) — minúsculas, se sacan `.`/`+`/etc., y si queda muy corto se antepone `user`. Si ese username ya está tomado por otro email con la misma parte local (`juan@gmail.com` / `juan@hotmail.com`), `createUserService` reintenta agregando un sufijo random de 4 caracteres, hasta 5 intentos, en vez de fallar el signup.

#### Flujo / secuencia

**A) Email + contraseña**
1. Valida el input (`signupSchema`).
2. **Chequeo previo**: busca el email en `users` (`findUserByEmailData`) y corta con `USER_ALREADY_EXISTS` *antes* de tocar Supabase si ya hay una cuenta **confirmada** con ese email — evita crear un usuario de Auth para el caso más común de reintento.
3. Crea el usuario en **Supabase Auth** (`supabase.auth.signUp`), con link de confirmación hacia `/auth/callback`. No hay rollback que hacer acá porque no se creó nada más — sólo existe el usuario de Auth, todavía sin confirmar.
4. El cliente muestra la pantalla "revisá tu email" (`/signup/confirmation`) — no hay `dbUser` ni sesión todavía.
5. Cuando la persona clickea el link de confirmación, cae en `app/auth/callback/route.ts` (mismo `emailRedirectTo` que usa OAuth) — ahí se crea la fila de `users`, se manda el email de bienvenida y se loguea `USER_SIGNUP` (ver camino B, pasos 2-3, que son el mismo código).

**B) OAuth**
1. Intercambia el `code` por sesión. A diferencia del camino A, acá Supabase **ya creó el usuario de Auth y la sesión** antes de que corra este código — no hay forma de evitarlo de antemano.
2. Busca el usuario por `supabaseId`; si no existe, delega en [`ensureDbUserService`](../features/auth/services/ensure-db-user.service.ts) (con `displayName` tomado de la metadata del proveedor) — resuelve la carrera contra un login concurrente de la misma identidad antes de darse por vencido (ver Fixes aplicados). **Si aun así falla**, el callback hace su propio rollback adicional: borra el usuario de Auth recién creado (`deleteAuthUserData`) — `ensureDbUserService` ya cerró la sesión por su cuenta antes de propagar el error.
3. Email de bienvenida y log `USER_SIGNUP`. Si el usuario ya existía y no tenía `displayName`, lo sincroniza desde el proveedor.
4. Chequea pedidos de invitado reclamables con ese email (ver Decisiones de negocio) y redirige a `/profile/my-orders/claim` si hay alguno; si no, a `/accept-terms` si `termsAcceptedVersion === 0`, o a `/dashboard`.

#### Decisiones de negocio

**Re-acceptance de términos** (decisión deliberada, no un hueco): `LegalContent` guarda un `version` por documento (`TERMS`/`PRIVACY`/`COOKIES`), que sólo el equipo de Lanzate puede incrementar al republicar texto (`publishLegalContentAction`, gateado por `LANZATE_AGENTS`). El layout privado compara `dbUser.termsAcceptedVersion < termsContent.version` y redirige a `/accept-terms` si quedó atrás — re-consentimiento legal estándar, intencional. No genera loop (`/accept-terms` vive fuera de `(private)`) ni choca con el gate de borrado pendiente (ese chequeo corre primero en el layout). Contrapartida operativa a tener en cuenta: cada vez que el equipo republica los Términos, **todo** usuario activo tiene que re-aceptar en su próximo login, aunque el cambio sea menor — no es algo a resolver en código, es disciplina de cuándo bumpear la versión.

**Reclamar pedidos de invitado (`/profile/my-orders/claim`)**: cualquier pedido de la vitrina hecho sin cuenta (`Order.userId IS NULL`, `customerEmail` = el que escribió el comprador) se puede vincular a una cuenta después, si el email coincide. El chequeo (`countClaimableOrdersByEmailData`) corre en **dos** lugares, no sólo en el signup — y en ambos, en **cada** inicio de sesión, no una sola vez:
- [app/auth/callback/route.ts](../app/auth/callback/route.ts) — primer login de OAuth, o la confirmación del signup por contraseña.
- [handle-login.action.ts](../features/auth/actions/handle-login.action.ts) — cada login normal con contraseña.

Como corre en cada login, hacía falta una forma de que la persona pudiera decir "no son mis pedidos" sin que se le vuelva a preguntar en el próximo login — antes no existía (ver Fixes aplicados): el botón "No son mis pedidos" del panel de claim ([claim-orders-panel.tsx](../features/auth/components/claim-orders-panel.tsx)) sólo navegaba, sin marcar nada, así que la pregunta volvía a aparecer siempre que hubiera pedidos sin reclamar. Ahora ese botón llama a [dismiss-claim-prompt.action.ts](../features/auth/actions/dismiss-claim-prompt.action.ts), que setea `User.claimPromptDismissedAt = now()`. Los dos chequeos de arriba filtran por `createdAt > claimPromptDismissedAt` — así, rechazar la oferta no silencia para siempre pedidos de invitado genuinamente *nuevos* que aparezcan después con el mismo email, sólo los que ya existían en el momento del rechazo.

#### Fixes aplicados

- **Una cuenta nunca confirmada ya no bloquea su email para siempre.** Antes, `createUserService` corría dentro de `handleSignupAction`, inmediatamente después de `supabase.auth.signUp` — la fila de `users` (y el `email` único) quedaba reservada aunque la persona nunca confirmara. Si typeaba mal el email o abandonaba el signup, ese email quedaba bloqueado para siempre (`findUserByEmailData` seguía devolviendo `USER_ALREADY_EXISTS`), sin ningún cron ni TTL que lo liberara. Corregido moviendo la creación al primer login/confirmación exitosa (ver Puntos de entrada) — un signup nunca confirmado no deja ninguna fila en `users`.
- **Red de seguridad en `handle-login.action.ts` para el nuevo riesgo que introduce ese cambio.** Diferir la creación al callback abre una ventana nueva: si ese callback alguna vez no llega a completarse (ej. la persona confirma el email desde un navegador distinto al que inició el signup, lo que rompe el intercambio PKCE porque el `code_verifier` vive en una cookie del navegador original) pero Supabase sí marcó el email como confirmado, la persona podría loguearse con Supabase sin tener nunca una fila en `users` — y quedar sin ningún camino de recuperación. `handleLoginAction` ahora envuelve la búsqueda (`getUserBySupabaseId`) en un `try/catch` que, si no encuentra la fila, la crea ahí mismo con `createUserService` — mismo patrón de autocuración en el primer login exitoso, sin importar por qué el callback no llegó a crearla antes.
- **El self-heal de arriba podía dejar una sesión viva sin fila en `users` si él mismo fallaba — y resultó ser un patrón que se repetía en varios lugares, no uno solo.** `signInWithPassword` ya deja la sesión puesta (cookies) antes de que corra el self-heal; si `createUserService` tiraba ahí (ej. el caso de identidad duplicada entre OAuth/contraseña, o un error transitorio de DB), el error se propagaba pero la sesión de Supabase quedaba viva — a diferencia del callback de OAuth, que sí hace rollback completo en su branch de creación. Como `proxy.ts` decide "¿está autenticado?" sólo mirando el JWT de Supabase (`hasValidSession`, sin tocar la DB, por diseño de performance — ver [supabaseProxy.ts](../features/auth/utils/supabaseProxy.ts)), esa sesión-sin-`dbUser` quedaba atrapada en un loop: proxy la saca de `/login` por estar "autenticada", `requireAuth()` la devuelve a `/login` por no encontrar `dbUser`, proxy la manda de nuevo a `/dashboard`. Confirmado que esto no es sólo teórico: [`app/[locale]/(public)/invite/[token]/page.tsx:70`](../app/[locale]/(public)/invite/[token]/page.tsx) llama `getUserBySupabaseId(session.user.id)` sin `try/catch`, en un Server Component público — con este estado, tira sin atajar y rompe la página de aceptar invitación de empleado con un error 500.

  Auditando el resto de los lugares que pueden dejar una sesión de Supabase puesta aparecieron **dos más con el mismo problema**: [`PasswordResetHandler.tsx`](../features/auth/components/PasswordResetHandler.tsx) establece una sesión de recuperación 100% client-side (`setSession`) apenas parsea el link de reset, sin ningún chequeo — y `handleResetPasswordAction` sólo hacía `getUserBySupabaseId(...).catch(() => null)`, silenciando el caso en vez de resolverlo. Y `handleSignupAction` nunca contempló que `supabase.auth.signUp()` pueda devolver una sesión activa de entrada si el proyecto de Supabase tuviera la confirmación de email desactivada (un ajuste del dashboard que el código no puede verificar) — en ese escenario nada más creaba la fila nunca, ni el callback (no hay link que confirmar) ni un login futuro (ya estaría "adentro").

  En vez de seguir parchando cada lugar nuevo que aparecía, se extrajo **[`ensureDbUserService`](../features/auth/services/ensure-db-user.service.ts)** — resuelve `dbUser` (self-heal si falta) y, si ni el self-heal funciona, hace `supabase.auth.signOut()` antes de propagar el error, garantizando que ninguna sesión sobreviva a una fila de `users` irresoluble. Usado en `handleLoginAction` (reemplaza el self-heal manual), `handleResetPasswordAction` (reemplaza el `.catch(() => null)` silencioso — sin fallar la action entera, porque la contraseña ya se cambió con éxito del lado de Supabase antes de llegar a este paso) y `handleSignupAction` (chequeo defensivo sólo si `authData.session` viene poblado).

  **Corrección posterior — el propio helper podía desloguear al "perdedor" de una carrera entre dos requests que resuelven el mismo `dbUser` por primera vez** (ej. confirmar el email desde el celular justo cuando la pestaña original todavía está reintentando el login). `createUserService` sólo reintenta colisiones de `username`, no de `email`/`supabaseId` — así que el que pierde la carrera de creación pega contra un unique constraint que `ensureDbUserService` interpretaba como una falla real, y lo desloguea aunque su cuenta ya exista (la creó el que ganó la carrera un instante antes). Mitigado en parte porque el componente `Form` compartido deshabilita el botón de submit mientras hay un request pendiente (cubre el doble-click en el mismo botón), pero no una pestaña/dispositivo distinto actuando en simultáneo. Corregido: antes de desloguear, `ensureDbUserService` vuelve a intentar `getUserBySupabaseId` una vez más — si la fila ya existe (la creó la otra request mientras tanto), la devuelve en vez de cerrar la sesión.

  **Corrección posterior — el callback de OAuth tenía la misma carrera, pero peor: en vez de desloguear, borraba la identidad del ganador.** El callback (`app/auth/callback/route.ts`) se dejó a propósito con su propia versión inline en la primera pasada ("ya era correcta, necesita distinguir el email duplicado para el mensaje de error") — pero esa versión no tenía el fix de la carrera de arriba, porque vivía aparte del helper. En dos logins de OAuth para la misma identidad resolviendo su primer ingreso casi en simultáneo (ej. doble click en "Continuar con Google"), ambos comparten el mismo `user.id` de Supabase — el que pierde la carrera de creación entraba al mismo `catch` que ya hacía `deleteAuthUserData(user.id)` como parte de su rollback, **borrando el usuario de Auth que el ganador acababa de asociar exitosamente a su `dbUser` recién creado**. A diferencia del caso del helper (donde el perdedor sólo quedaba deslogueado, podía reintentar), acá el que se rompía era el **ganador**, de forma irreversible — su `dbUser.supabaseId` quedaba apuntando a una identidad de Auth borrada, sin ningún self-heal posible porque ya no hay `authUser.id` válido con el que arrancar. Corregido reemplazando la versión inline del callback por una llamada a `ensureDbUserService` (que ya incluye el chequeo de carrera) — el callback ahora sólo le agrega lo que le es propio: el `deleteAuthUserData` adicional (seguro acá porque, una vez que `ensureDbUserService` descartó la carrera, es un login de OAuth nuevo, no una cuenta existente) y la distinción de `isDuplicateEmail` para el mensaje de redirect. De paso, `ensureDbUserService` se extendió para aceptar un `displayName` opcional (sólo lo usa el callback, viene de la metadata del proveedor) — los otros tres llamadores lo omiten sin cambios.
- **El botón "No son mis pedidos" no marcaba nada.** Ver "Reclamar pedidos de invitado" arriba — corregido con `User.claimPromptDismissedAt` + [dismiss-claim-prompt.action.ts](../features/auth/actions/dismiss-claim-prompt.action.ts).
- **Normalización de email inconsistente entre los dos caminos de signup.** El path de contraseña normaliza el email (`.lowercase().trim()`, vía `emailField` de Yup) antes de que toque cualquier cosa; el path OAuth tomaba `user.email` tal como lo devuelve Supabase/Google, sin pasar por ningún schema — y `email String @unique` en Postgres es case-sensitive (sin `citext`), así que una diferencia de mayúsculas podía hacer que `findUserByEmailData`/`countClaimableOrdersByEmailData` no encontraran algo que en la práctica es el mismo email. Corregido con [normalizeEmail.ts](../features/auth/utils/normalizeEmail.ts) (mismo `.trim().toLowerCase()` que ya aplicaba Yup), usado en `app/auth/callback/route.ts` en el único lugar donde un email OAuth entra al sistema — para la creación del usuario, el chequeo de pedidos reclamables y el email de bienvenida. **Fuera de alcance de este fix**: el email que un comprador invitado escribe en el checkout (`Order.customerEmail`) no pasa por esta normalización tampoco — es un input completamente distinto, no parte de los dos caminos de signup: si alguna vez se quiere que el match de "pedidos reclamables" sea insensible a mayúsculas de punta a punta, ahí hay un segundo lugar a tocar.
- **No había lista de `username` reservados.** A diferencia de `RESERVED_SUBDOMAINS` para tiendas, nada impedía que alguien terminara con un perfil público (`profileIsPublic` default `true`) en `/u/admin`, `/u/soporte`, `/u/lanzate`, etc. — ni en la auto-generación al signup (`generateUsername`) ni en el cambio manual (`usernameSchema`). Corregido con [`RESERVED_USERNAMES`](../features/user-profile/constants/reserved-usernames.ts), mismo espíritu que la lista de subdominios reservados: `usernameSchema` lo rechaza vía `.test()` (cubre tanto `updateUsernameAction` como `checkUsernameAvailabilityAction`, porque ambas validan con ese schema primero); y `createUserService` lo trata igual que una colisión real de `username` — si el candidato generado desde el email es una palabra reservada, salta directo a la variante con sufijo random, sin intentar el insert.

---

### 1.2 Borrar cuenta

El borrado es **diferido y reversible durante 30 días**.

#### Puntos de entrada
- **Solicitar el borrado** (arranca el proceso):
  - UI → [request-deletion.action.ts](../features/profile/actions/request-deletion.action.ts) — requiere motivo (≥10 caracteres) y re-autenticación (password o un OTP por email para cuentas sólo-OAuth).
  - Webhook obligatorio de Facebook → `POST /api/auth/facebook/data-deletion` ([route.ts](../app/api/auth/facebook/data-deletion/route.ts)) — server-to-server, validado por firma HMAC, sin password/OTP.
  - Ambos terminan en el mismo [`requestDeletionService`](../features/profile/services/deletion.service.ts).
- **Cancelar el borrado** (opcional, durante los 30 días): UI → [cancel-deletion.action.ts](../features/profile/actions/cancel-deletion.action.ts). No pide contraseña.
- **Finalizar — purgar el usuario de Supabase Auth** (el último paso, día 30):
  - Browser → [finalize-account-deletion.action.ts](../features/profile/actions/finalize-account-deletion.action.ts), llamado por el hook `useDeletionPoll` cuando detecta `isAnonymized` (poll cada 30s).
  - Cron server-to-server (fallback) → `POST /api/profile/purge-anonymized-auth-users`.
- El resto de las etapas (anonimización, cierre de tiendas huérfanas, baja de suscripción/medios) son **100% automáticas por cron** — no tienen punto de entrada humano.

#### Cambios en la DB

| Etapa | Tabla(s) | Qué pasa |
|---|---|---|
| 1. Solicitud | `users` | `deletionRequestedAt`, `deletionScheduledAt` (+30 días; +2 min fuera de prod), motivo, IP, user-agent |
| 1. Solicitud | `stores` | `storefrontEnabled = false` en las tiendas activas que lo tenían prendido |
| 1. Solicitud | `UserDeletionLog` | Inserta `action = 'REQUEST'` |
| 2. Cancelación | `users` | Limpia todos los campos de deleción, `isDeletionCancelled = true` |
| 2. Cancelación | `stores` | Reactiva `storefrontEnabled` sólo en las tiendas que la Etapa 1 había apagado |
| 2. Cancelación | `UserDeletionLog` | Inserta `action = 'CANCEL'` |
| 3. Anonimización | `users` | `email`→`deleted-<id>@deleted.local`, `username`→`deleted_<id>`, borra `deletion_reason`/`ip`/`user_agent`, borra perfil público (`display_name`, `profile_bio`, `location`, flags `show_*`), `is_anonymized = true`, `anonymized_at`, `account_locked_until = +7 años` |
| 3. Anonimización | `store_invitations` | Borra las `PENDING` cuyo email coincide con el de la cuenta |
| 3. Anonimización | `store_employees` | `is_active = false`, `fired_at = now()` en las tiendas ajenas donde era empleado activo |
| 3. Anonimización | `UserDeletionLog` | Inserta `action = 'EXECUTE'` |
| 4. Cierre de tiendas huérfanas | `stores`, `branches`, `store_employees`, `store_invitations`, `StoreMercadoPagoConnection` | Igual que un cierre manual de tienda (ver 2.2) + desconecta MercadoPago si estaba conectado (ver sección 4) |
| 5. Suscripción | `subscriptions` | `status = CANCELLED` (sólo si la cancelación en MercadoPago tuvo éxito) |
| 5. Medios | `users` | `avatarUrl`/`bannerUrl` → `null` (después de borrar el archivo real en Storage) |
| 6. Auth | *(Supabase Auth, no `users`)* | Se borra el usuario de Supabase Auth |

`avatar_url`/`banner_url` **no** se tocan en la Etapa 3: son URLs a archivos reales en Supabase Storage y el SQL de esa etapa no puede llamar a su API — pisar la columna sin borrar el archivo lo dejaría huérfano pero igual de público. Por eso se manejan recién en la Etapa 5.

#### Flujo / secuencia

**Principio de diseño** (decisión de negocio, no sugerencia — aplica a todo lo que sigue): todo lo **reversible** se aplica el **día 0**, al pedir el borrado (apagar `storefrontEnabled`, congelar POS — ver Decisiones de negocio). Todo lo **irreversible** se difiere al **día 30**, recién cuando ya no se puede dar marcha atrás (cancelar la suscripción de MercadoPago, borrar avatar/banner, borrar el usuario de Auth, cerrar la tienda). La razón es siempre la misma: nada de eso puede deshacerse limpiamente si el dueño cancela el borrado a mitad de camino. Cualquier paso nuevo que se agregue a este flujo debería clasificarse con este mismo criterio antes de decidir en qué etapa va.

**Etapa 1 — Solicitud**
0. `requestDeletionService` **bloquea antes que nada** si cualquiera de las tiendas del usuario tiene algún pedido `QUOTE`/`OPEN` en cualquier sucursal (`hasOpenOrdersAcrossOwnedStoresData`, misma definición que bloquea el cierre manual de tienda). Alcanza con que una sola tienda tenga algo pendiente para frenar todo. Cubre los dos puntos de entrada (botón y webhook de Facebook) porque ambos pasan por este mismo service.
1. En una transacción: setea los campos de deleción en `users`, resetea el estado de cancelación previo.
2. Apaga `storefrontEnabled` en las tiendas activas que lo tenían prendido, y guarda los IDs apagados en `UserDeletionLog.additionalData.storefrontDisabledStoreIds` (para poder reactivar sólo esas en la Etapa 2).
3. Inserta el log.
4. Fuera de la transacción: cookie `deletion_pending=1` (31 días) y email de confirmación.

**Durante los 30 días**: el gate de rutas ([proxy.ts](../proxy.ts) + layout privado, lógica común en [deletionGate.ts](../features/auth/utils/deletionGate.ts)) sólo deja entrar a `/profile/danger` y a `/stores/[subdomain]/orders/**`. El usuario puede seguir cumpliendo, reembolsando o cancelando pedidos existentes, pero no tocar configuración, productos, sucursales, empleados ni hacer ventas nuevas.

**Etapa 2 — Cancelación** (opcional): en una transacción, limpia los campos de deleción, marca `isDeletionCancelled = true`, reactiva `storefrontEnabled` sólo donde la Etapa 1 lo había apagado, y borra la cookie.

**Etapa 3 — Anonimización** (cron en Postgres, [add_deletion_cron.sql](../supabase/migrations/add_deletion_cron.sql)): la función SQL `anonymize_pending_deletions()` corre por `pg_cron` y, para cada usuario con `deletion_scheduled_at <= now()` y `is_anonymized = false`, hace todo en una sola `UPDATE` (ver Cambios en la DB arriba). El borrado de invitaciones pendientes tiene que correr **antes** de pisar el email, porque `StoreInvitation` no tiene FK al invitado, lo matchea por email — si no se borrara, quedaría una invitación colgando apuntando a un email que queda libre para que lo registre otra persona. La desactivación de membresías de empleado sí matchea por FK (`user_id`), así que no depende del orden.

**Etapa 4 — Cierre de tiendas huérfanas**: `POST /api/stores/close-abandoned` (cron de Vercel, 03:30 UTC, [vercel.json](../vercel.json), protegido con `x-internal-secret`/`STORE_CLOSURE_SECRET`) cierra **todas** las tiendas activas cuyo dueño ya está anonimizado ([force-close-abandoned-stores.service.ts](../features/stores/services/force-close-abandoned-stores.service.ts)). Es el segundo punto de entrada al mecanismo de cierre de tienda — ver sección 2.2 para el detalle completo de qué hace.

**Etapa 5 — Baja de suscripción y medios de perfil**: dos crons de Vercel independientes, mismo horario que la Etapa 4 (03:30 UTC, 30 min después de la anonimización) y cada uno con su propio secreto — separados a propósito para poder desplegarlos, protegerlos y observarlos sin acoplar billing con media.
- **Suscripción MercadoPago**: `POST /api/billing/cancel-anonymized-subscriptions` (`BILLING_SUBSCRIPTION_CLEANUP_SECRET`) busca toda `Subscription` en estado `AUTHORIZED`/`PAUSED` cuyo dueño ya esté anonimizado y cancela la preaprobación en MercadoPago, reflejando `status = CANCELLED` localmente recién si la cancelación en MP tuvo éxito ([cancel-anonymized-subscriptions.service.ts](../features/billing/services/cancel-anonymized-subscriptions.service.ts)).
- **Avatar/banner**: `POST /api/profile/purge-anonymized-media` (`PROFILE_MEDIA_PURGE_SECRET`) borra el archivo del bucket (`avatars`/`banners`) con el cliente admin de Supabase, y recién después nulea la columna — si falla el borrado en Storage, la columna no se limpia y el usuario queda candidato para el próximo run en vez de perder la referencia a un archivo huérfano ([purge-anonymized-profile-media.service.ts](../features/profile/services/purge-anonymized-profile-media.service.ts)).

Ambos siguen el mismo patrón que el cierre de tiendas: un fallo en un usuario no frena el resto del batch (se loguea y se reintenta al día siguiente).

**Etapa 6 — Usuario de Supabase Auth**: ambos caminos (navegador y cron) usan `deleteAuthUserData` (`supabaseAdmin.auth.admin.deleteUser`, idempotente: si el usuario ya no existe en Auth, lo trata como éxito). El cron (`PROST /api/profile/purge-anonymized-auth-users`, `AUTH_USER_PURGE_SECRET`) busca cuentas anonimizadas sin un `UserDeletionLog` con `action = 'AUTH_USER_PURGED'` — ese log es lo que evita reprocesar cuentas ya purgadas por el navegador (el navegador no lo escribe, así que en el caso normal el cron todavía las reintenta una vez más, sin hacer daño, hasta que el propio cron lo deja registrado).

**Webhook de Facebook — comportamiento del 200 siempre**: el bloqueo por pedidos abiertos de la Etapa 1 también aplica a este punto de entrada (mismo service) — pero la ruta atrapa cualquier error y **igual responde 200 con `confirmation_code`**, porque el protocolo de Facebook exige confirmar siempre. Si la cuenta tiene pedidos pendientes, el borrado no se agenda, pero Facebook (y el usuario, del otro lado) reciben una confirmación como si sí se hubiera agendado. Es el mismo comportamiento que ya tenía si el usuario no existía en la DB — no es nuevo, es una limitación del protocolo.

#### Decisiones de negocio

**Reactivar la cuenta vieja tras anonimizar es imposible**: después de la Etapa 3, `cancelDeletion` ya no aplica (el email original se perdió, pisado por `deleted-<id>@deleted.local`). Esto es sobre *recuperar la cuenta vieja* (su historial, tiendas, username) — **no** sobre si alguien puede volver a registrarse de cero con ese mismo email más adelante, que sí es posible, con un matiz de timing: la Etapa 3 (SQL puro) sólo pisa `email` en `users`, nunca toca Supabase Auth, así que el usuario de Auth original sigue existiendo con el email real hasta que corre la Etapa 6. Entre la Etapa 3 y la Etapa 6, un registro nuevo con ese email fallaría del lado de Supabase (nuestro propio chequeo, `findUserByEmailData`, no lo detectaría — busca en `users.email`, que ya tiene el valor falso). Recién libre de los dos lados después de la Etapa 6, un registro nuevo crea una fila de `users` totalmente nueva (cuid distinto), sin heredar nada de la cuenta vieja (que sigue en la DB, anonimizada, bloqueada 7 años) — ni tiendas, ni pedidos, ni reviews. El flujo de "reclamar pedidos" (`/profile/my-orders/claim`) tampoco mezcla las dos cosas: sólo matchea pedidos de invitado (`userId IS NULL`), nunca el historial de una cuenta autenticada.

**Orden de los crons día 30**: las Etapas 4, 5 y 6 dependen de que la anonimización (03:00 UTC) ya haya corrido; si se atrasa, las tres corren recién al día siguiente. Se evaluó acortar esto (correr los crons varias veces al día) y se decidió **no hacerlo a propósito**: es puramente cosmético, nada queda operativamente expuesto durante esa demora, porque el bloqueo de POS (ver abajo) no depende de `isAnonymized`. Lo único que se retrasa un día es que la suscripción, el avatar/banner y el usuario de Auth tarden un poco más en limpiarse.

**Alcance del bloqueo por "borrado de cuenta pendiente" — un único helper reusado en todas las entidades**: la solicitud de borrado (Etapa 1) evita que haya pedidos sin resolver *al momento de pedir el borrado*, pero no evita que aparezca uno nuevo durante los 30 días de gracia — el gate de rutas de arriba sólo restringe la *navegación* del dueño, nunca la de un empleado (que puede seguir vendiendo por POS sin que nada se lo impida, porque `storefrontEnabled` sólo bloquea pedidos *online* nuevos) ni una llamada directa a una Server Action. Por eso existe [`isStoreOwnerPendingDeletionData`](../features/stores/data/is-store-owner-pending-deletion.data.ts) — true cuando el **dueño de la tienda** (no necesariamente quien ejecuta la acción) tiene un borrado pendiente sin cancelar — y se usa como chequeo selectivo, caso por caso, en cada operación donde tiene sentido:

| Operación | ¿Bloqueada mientras el dueño tiene un borrado pendiente? |
|---|---|
| Crear pedido por POS ([create-pos-order.action.ts](../features/sales/actions/create-pos-order.action.ts)) | ✅ Sí — dueño y empleados |
| Acciones sobre pedidos **existentes** (pago, fulfillment, cancelación, reembolso) | ❌ No — es justamente lo que el gate de rutas deja hacer durante la gracia |
| Crear tienda (2.1) | ❌ No — evaluado, decisión explícita (sin actor alternativo) |
| Cerrar tienda (2.2) | ✅ Sí |
| Crear / archivar sucursal (3.1 / 3.2) | ✅ Sí |
| Editar sucursal / promover principal | ❌ No — no crea ni borra nada |
| Crear/duplicar producto, crear bundle; borrar producto, variante o bundle (sección 5) | ✅ Sí |
| Editar producto/variante/bundle, actualizar o transferir inventario | ❌ No — no crea ni borra nada |
| Invitar empleado, reenviar invitación, aceptar invitación (sección 5) | ✅ Sí |
| Editar empleado, remover empleado, cancelar o rechazar invitación | ❌ No — sólo revocan o editan, nunca crean una relación nueva |

El criterio para decidir "sí" o "no" en esta tabla combina dos preguntas, no una sola heurística: **¿la acción crea o borra algo** (a diferencia de sólo editar)? y **¿admite un empleado como actor**, además del dueño? Cuando ambas son sí (POS, sucursales, productos, invitaciones), el riesgo es que el dueño queda "ciego" (bloqueado por el gate de rutas de *su propia* navegación) mientras un empleado puede seguir actuando sin supervisión — por eso se bloquea incluso cuando la acción en sí sería trivialmente corregible (ej. crear una sucursal de más). Cuando sólo una tienda (no hay otro actor posible, como en "crear tienda") se evalúa caso por caso si la razón para bloquear es otra (ej. "cerrar tienda" se bloquea porque es terminal, no por riesgo de actor — ver 2.2).

**Por qué no está en `requireAuth`**: no se puede agregar este chequeo a [`requireAuth`](../features/auth/utils/require-auth.ts) sin más, porque lo usa literalmente toda action del código, y **tiene que seguir permitiendo** las acciones de `/stores/*/orders` — esas están permitidas a propósito durante los 30 días. Por eso es un chequeo selectivo en cada service/action listada arriba, no un bloqueo ciego centralizado.

**Por qué el chequeo no excluye cuentas ya anonimizadas** (a diferencia del gate de navegación): el gate de rutas usa `isPendingDeletion` ([deletion-calculator.ts](../features/profile/utils/deletion-calculator.ts)), que excluye cuentas ya anonimizadas — correcto para esa pantalla, porque después de la Etapa 3 ya no hay nada que cancelar. `isStoreOwnerPendingDeletionData` **no** hace esa exclusión a propósito: si la excluyera, el bloqueo de POS/sucursales/productos se apagaría solo apenas corre la Etapa 3, reabriendo exactamente la ventana que se quiere cerrar durante cualquier demora de la Etapa 4. La condición es sólo `deletionRequestedAt` seteado y `isDeletionCancelled = false`, sin mirar `isAnonymized` — sigue bloqueado hasta que se cancele el borrado o la tienda termine cerrándose de verdad (ahí `requireStoreAccessForAction` ya corta por `CLOSED` de todas formas).

#### Observaciones

- **Cron de anonimización en modo test por defecto**: el SQL ([add_deletion_cron.sql](../supabase/migrations/add_deletion_cron.sql)) tiene la Sección 4 (test, cada minuto) activa y la Sección 3 (producción) comentada. Del mismo modo, `GRACE_PERIOD` pasa a 2 minutos fuera de `NODE_ENV=production`. **Acción pendiente**: correr el bloque de producción a mano en el SQL Editor de Supabase y des-programar el de test (`SELECT cron.unschedule('anonymize-deletions-test');`) antes de ir a producción.
- **Caché de `/u/[username]` — revisado y descartado**: la página no tiene `revalidate`/ISR, usa el cliente de Supabase con cookies, así que Next.js la renderiza dinámica en cada request. La anonimización no deja HTML viejo cacheado con el nombre/foto real.
- **Reintentos del webhook de Facebook — revisado y descartado**: si Facebook reintenta la llamada, `requestDeletionService` vuelve a correr y empuja `deletionScheduledAt` otros 30 días — no rompe nada (sigue siendo la misma cuenta, mismo flujo), como mucho retrasa la ejecución si hay reintentos reales.

---

## 2. Tienda

### 2.1 Crear tienda

#### Puntos de entrada
- Wizard multi-paso → [create-store.action.ts](../features/stores/actions/create-store.action.ts). Único punto de entrada — siempre lo ejecuta el dueño-a-ser, no hay un actor alternativo (no existe "crear tienda para otro").

#### Cambios en la DB

| Tabla | Qué pasa |
|---|---|
| `stores` | `name`, `description`, `subdomain` (minúsculas), `logoUrl`, `coverImage`, `storefrontEnabled` (default `true`), `ownerId`. Defaults: `isEnabled = true`, `taxRate = 0` |
| `branches` | La sucursal **principal** (`isMain = true`), con el mismo nombre que la tienda y los datos de contacto/horarios/envío del wizard. Si el wizard no trae valores, `supportsDelivery`/`supportsPickup` arrancan en `true` (distinto del default de la DB) |

**No se crean** filas de `StoreTheme`, `StoreCheckoutSettings`, `StorePosSettings`, `StoreAlertSettings`, `StoreLegalContent` ni `BranchPaymentMethod`: se crean on-demand (upsert) cuando el usuario las configura.

#### Flujo / secuencia
[create-store.action.ts](../features/stores/actions/create-store.action.ts) → [create-store.service.ts](../features/stores/services/create-store.service.ts) → [create-store.data.ts](../features/stores/data/create-store.data.ts)

1. `requireAuth` + validación del wizard (`createStoreMultiStepSchema`).
2. **Una sola transacción** hace todo lo siguiente, atómicamente:
   - **Lockea la fila del usuario** (`SELECT ... FOR UPDATE` sobre `users`, mismo patrón que `computeAvailableQuantity` para no vender de más) — así, si dos creaciones del mismo usuario llegan casi juntas, la segunda espera a que la primera termine antes de leer el conteo.
   - **Límite por plan**: lee la suscripción (default `FREE`) y cuenta las tiendas **activas** del usuario (`deletedAt = null`), ya con el lock tomado. Si alcanzó el límite: `LIMIT_REACHED_FREE`/`LIMIT_REACHED_PRO`.

     | Plan | Tiendas | Sucursales por tienda |
     |---|---|---|
     | FREE | 1 | 2 |
     | PRO | 3 | 10 |
     | ENTERPRISE | 10 | 50 |

   - Crea la fila de `stores` y la sucursal principal en `branches` (ver Cambios en la DB).
3. Fuera de la transacción: email `StoreCreatedEmail` y log `STORE_CREATED` (fire-and-forget).

#### Decisiones de negocio

**Subdominio** (`createStoreSchema`/`createStoreMultiStepSchema`, [schemaFactory.ts](../features/stores/schemas/schemaFactory.ts)): formato `a-z0-9-`, 3–63 caracteres, y rechaza contra una lista de reservados ([reserved-subdomains.ts](../features/subdomain/constants/reserved-subdomains.ts) — `www`, `admin`, `api`, `soporte`, `pagos`, etc.) para evitar que una tienda se registre con un nombre que suene oficial, o que choque con una ruta propia de la plataforma a futuro. No hay chequeo de disponibilidad en vivo mientras se escribe (sí existe para `username`) — si choca con una tienda activa, se entera recién al enviar el wizard, con la constraint `@unique` de Prisma.

**Cuenta con borrado pendiente — evaluado, decisión deliberada de no agregar un chequeo**: `createStoreService` no revisa `deletionRequestedAt`, sólo lo hace el gate de `proxy.ts` (ver 1.2, tabla de alcance). A diferencia de otros casos (POS, sucursales) acá no hay otro actor posible — `createStoreAction` siempre usa a quien está logueado como dueño de la tienda nueva, así que el único camino para saltear esto es que el propio dueño tenga una pestaña del wizard ya abierta desde antes de pedir el borrado. Y a diferencia del gate de tienda cerrada (`requireStoreAccess`, un chequeo que corre al *renderizar* una página anidada, por lo que una Server Action puede no pasar por ahí), el gate de borrado pendiente vive en `proxy.ts`, un middleware que intercepta por *pathname* antes de llegar a cualquier handler — una Server Action le pega al mismo pathname que la página, así que en principio también la intercepta. Sumado a que el peor caso (una tienda de más, sin plata ni comprador de por medio) es trivialmente corregible, no se justifica el chequeo extra.

#### Observaciones

**La lista de subdominios reservados no tiene respaldo a nivel data**: `createStoreData` ([create-store.data.ts](../features/stores/data/create-store.data.ts)) inserta lo que le pasen, sin validar nada — el chequeo contra `RESERVED_SUBDOMAINS` vive únicamente en el schema de Yup. Hoy no hay otro call site que cree tiendas, así que no es explotable — pero un script de seed, una herramienta de admin, o una futura feature de "transferir subdominio" que no pase por esos schemas lo saltearía sin darse cuenta.

---

### 2.2 Borrar (cerrar) tienda

#### Puntos de entrada
- **Manual** (el dueño, desde `/stores/[subdomain]/settings/danger`, escribiendo el nombre exacto para confirmar) → [delete-store.action.ts](../features/stores/actions/delete-store.action.ts). Quién puede: **sólo el dueño** (`getOwnedStoreByIdData` filtra por `ownerId`; un empleado, aunque tenga permisos, recibe `NOT_FOUND`).
- **Forzado por abandono de cuenta** (cron, ver 1.2 Etapa 4) → [force-close-abandoned-stores.service.ts](../features/stores/services/force-close-abandoned-stores.service.ts). Mismo efecto final que el cierre manual, con dos diferencias: no chequea pedidos abiertos (ver Decisiones de negocio) y no corre resolución de stock al archivar las sucursales (ver 3.2).

#### Cambios en la DB

| Tabla | Qué pasa |
|---|---|
| `stores` | `deletedAt = now()`, `isEnabled = false`, `storefrontEnabled = false`, `subdomain` renombrado a `{subdomain}-x-{storeId}` |
| `branches` | Todas las activas de la tienda → `deletedAt = now()` ([archive-store-branches.data.ts](../features/stores/data/archive-store-branches.data.ts)) |
| `store_employees` | Todos los activos → `is_active = false`, `fired_at = now()` ([deactivate-store-employees.data.ts](../features/employees/data/deactivate-store-employees.data.ts)) |
| `store_invitations` | Todas las `PENDING` → `CANCELLED` ([cancel-store-invitations.data.ts](../features/employees/data/cancel-store-invitations.data.ts)) |
| `StoreMercadoPagoConnection` | Sólo en el cierre **forzado**: se desconecta si había una conexión activa (ver sección 4) |

El renombre de `subdomain` libera el nombre original para que se pueda volver a registrar (ni siquiera el storefront de una tienda cerrada resuelve nunca, así que no hay nada que dependa de conservar el subdominio original en la fila) — mismo patrón que la anonimización de cuenta (`email`/`username`).

**Qué NO se toca**: productos, pedidos, pagos, inventario (las filas de `VariantInventory`/`ProductBatch` en sí, más allá de que ahora cuelguen de una sucursal archivada), logo/portada. Sigue existiendo para fines contables/legales, **no** porque la tienda se pueda seguir viendo (ver decisión de negocio abajo — no se puede).

#### Flujo / secuencia
[delete-store.action.ts](../features/stores/actions/delete-store.action.ts) → [delete-store.service.ts](../features/stores/services/delete-store.service.ts) → [delete-store.data.ts](../features/stores/data/delete-store.data.ts)

Dentro de una **transacción** (re-lee todo con el `tx` para evitar race conditions):
1. Si la tienda no existe → `NOT_FOUND`.
2. Si ya tiene `deletedAt` → `ALREADY_CLOSED`.
3. Si tiene algún pedido `QUOTE`/`OPEN` en cualquiera de sus sucursales → `HAS_OPEN_ORDERS` (ver Decisiones de negocio). *(Sólo en el path manual — el forzado se salta este paso.)*
4. Si el dueño tiene un borrado de cuenta pendiente sin cancelar → `OWNER_PENDING_DELETION` (ver 1.2, tabla de alcance).
5. Soft-close de la tienda (ver Cambios en la DB).
6. En la misma transacción: archiva sucursales, desactiva empleados, cancela invitaciones.

Después: log `STORE_DELETED` y `revalidatePath('/s/<subdomain>', 'layout')` (con el subdominio **original**, capturado antes del renombre) para que la vitrina pública no siga sirviendo HTML viejo.

#### Decisiones de negocio

**Bloqueo por pedidos abiertos, sin escape hatch (sólo en el cierre manual)**: `HAS_OPEN_ORDERS` incluye tanto un pedido pagado pero sin entregar (sigue siendo "en curso" por la definición de la sección Resumen — para destrabar hay que completar el fulfillment o cancelar/reembolsar) como un `QUOTE`/presupuesto sin comprometer stock ni pago (hay que cancelarlo o dejarlo vencer/convertir). A diferencia del cierre forzado por cuenta anonimizada, que sí ignora los pedidos abiertos porque ya no hay dueño que pueda resolverlos, acá el dueño sigue presente y con su cuenta funcionando con normalidad — no hay ninguna urgencia que justifique dejarlo saltearse la obligación, así que queda bloqueado indefinidamente hasta que lo resuelva, sin ningún timer que fuerce el cierre igual. El cierre forzado se mantiene sin este chequeo a propósito, como red de seguridad — aunque con el freeze de POS y storefront desde el día 0 del borrado de cuenta, en la práctica no debería llegar ningún pedido `QUOTE`/`OPEN` nuevo hasta ahí.

**Una tienda cerrada es inaccesible, ni siquiera en modo lectura**: al cerrar, el dashboard completo pasa a dar `NOT_FOUND` para cualquiera que intente entrar — dueño incluido, sin excepción. No existe una vista "archivada" de sólo lectura. Se aplica en dos puntos, ambos necesarios porque cubren rutas distintas: [get-store-layout-data.action.ts](../features/stores/actions/get-store-layout-data.action.ts) (el layout que envuelve **todas** las páginas bajo `/stores/[subdomain]`, primer punto de corte) y [`requireStoreAccess`](../features/stores/services/require-store-access.service.ts) (el guard que usan las páginas individualmente, por las dudas se invoque fuera de ese layout en el futuro). Por qué: una tienda sólo puede cerrarse si no tiene ningún pedido abierto, así que para cuando llega a estar cerrada no queda nada operativo pendiente de gestionar ahí — el único valor de una vista de sólo lectura sería mirar historial, y no justifica mantener viva una ruta de acceso completa a una entidad terminal. A diferencia de `isEnabled: false` (deshabilitada — reversible, el dueño sí sigue entrando para reactivarla), el cierre (`deletedAt`) no tiene vuelta atrás.

> *Nota histórica*: esta regla reemplaza un diseño anterior donde la intención *era* dejar la tienda visible en modo lectura (de hecho `assertNotClosed`, usado por las acciones de escritura, tenía ese comentario explícito) — pero nunca se implementó realmente a nivel de páginas, y el renombre de `subdomain` (buscado por su nombre original en cada página) lo rompía por accidente de cualquier forma. Se decidió no arreglar el mecanismo para sostener esa vista, sino dar de baja la regla de negocio directamente y hacer explícito lo que ya pasaba en la práctica.

**Cerrar tienda no toca la suscripción**: a propósito — la suscripción es un recurso de **cuenta**, no de **tienda** (un plan PRO permite hasta 3 tiendas, ver tabla en 2.1). Si cerrar una tienda cancelara la suscripción, un dueño con varias tiendas que cierra sólo una se quedaría sin plan pagado para las que le siguen funcionando. La suscripción sólo cambia de estado por dos vías, ninguna disparada por el cierre de una tienda: (1) el usuario la cancela directo en el panel de MercadoPago (webhook `subscription_preapproval.updated` → `handleSubscriptionPreapprovalUpdated`), o (2) el cron de la Etapa 5 de borrado de cuenta (ver 1.2). No existe una action de "cancelar suscripción" dentro de la app.

**El dueño no puede cerrar la tienda mientras tenga un borrado de cuenta pendiente** (ver 1.2, tabla de alcance): cerrar tienda es terminal, y el principio de diferir a día 30 todo lo irreversible (1.2) existe justamente para que un arrepentimiento a mitad del período de gracia (Etapa 2) no deje nada roto. Si se permitiera cerrar en el día 10 y el dueño cancelara el borrado en el día 20, la tienda quedaría cerrada para siempre con la cuenta activa. El caso de uso que motivaría permitirlo ("quiero cerrar ya, no esperar 30 días") tampoco pierde nada real: la tienda ya está con `storefrontEnabled=false` y POS congelado desde el día 0, así que de cara al público y a las ventas ya está inerte — si llega al día 30 sin cancelar, se cierra sola (Etapa 4). Implementado reusando `isStoreOwnerPendingDeletionData` dentro de la misma transacción que las demás validaciones, cerrando la misma ventana de TOCTOU que ya evitan `ALREADY_CLOSED`/`HAS_OPEN_ORDERS`.

#### Fixes aplicados

- **El asistente de IA podía leer y escribir sobre una tienda cerrada**: [`app/api/ai/chat/route.ts`](../app/api/ai/chat/route.ts) verificaba acceso con `getOwnedStoreByIdData` — la misma función que usa `deleteStoreService` para distinguir `NOT_FOUND` de `ALREADY_CLOSED`, que **no filtra `deletedAt`** a propósito — y nunca volvía a chequear el estado de la tienda. El dueño podía seguir chateando con Lanzatito sobre una tienda cerrada — leer stats/productos/sucursales y, más grave, crear y editar productos ahí, saltando por completo el gate `CLOSED` del resto del dashboard. Corregido agregando un chequeo de `store.deletedAt` en la ruta, justo después de la verificación de ownership (antes de construir las tools) — devuelve `STORE_CLOSED` (404) en vez de armar el `streamText`.
- **Cerrar tienda ahora archiva sus sucursales (fix estructural)**: el fix anterior tapaba un síntoma, no la causa — cualquier código nuevo que consultara `Branch`/`VariantInventory` por `storeId` sin pasar por `requireStoreAccessForAction` iba a pisar la misma trampa, porque `Branch.deletedAt` seguía en `null` para una tienda muerta igual que para una activa. Se resolvió de raíz: `deleteStoreService` y `forceCloseAbandonedStoresService` ahora archivan todas las sucursales todavía activas en la misma transacción que cierra la tienda (ver Cambios en la DB). Con esto, `deletedAt = null` en una sucursal vuelve a significar únicamente "sucursal activa de verdad". A diferencia del archivado manual de sucursal (3.2), **no** corre resolución de stock antes de archivar: no hay otra sucursal activa en la misma tienda a la que transferir llegado este punto, y la tienda queda completamente inaccesible después, así que no hay ningún flujo que necesite ese stock resuelto — las filas de `VariantInventory`/`ProductBatch` con cantidad > 0 quedan huérfanas en la sucursal archivada (mismo estado "inofensivo, no vale la pena limpiar" que se acepta para filas en 0 en 3.2, sólo que acá también aplica a stock real). Aplica a los dos paths de cierre porque ambos comparten el mismo riesgo — de hecho el forzado es el caso más delicado: una tienda abandonada no tiene dueño que note o le importe una sucursal colgada.

#### Observaciones

**Efectos del estado "cerrada"**:
- Vitrina pública: se comporta como inexistente (`NOT_FOUND`) — [get-store-public-data.service.ts](../features/stores/services/get-store-public-data.service.ts).
- Acciones de escritura que usan `requireStoreAccessForAction`: rechazadas con `CLOSED`, incluso para el dueño ([require-store-access.service.ts](../features/stores/services/require-store-access.service.ts)).
- Dashboard privado: `NOT_FOUND` para cualquiera, dueño incluido.
- Listados del dashboard y conteo de límite: la excluyen (`deletedAt: null`).
- **Es terminal**: no hay "reabrir tienda" (ver nice-to-haves).

---

## 3. Sucursal

### 3.1 Crear sucursal

#### Puntos de entrada
- **Automático**: la sucursal **principal** se crea dentro de la misma transacción que crea la tienda — ver 2.1. Hardcodeada `isMain = true` en [create-store.service.ts:94](../features/stores/services/create-store.service.ts), no es opcional ni viene del wizard.
- **Manual**: formulario "agregar sucursal" → [create-branch.action.ts](../features/stores/actions/create-branch.action.ts) → siempre `isMain: false` ([create-branch-form.ts:53](../features/stores/constants/create-branch-form.ts); el campo `isMain` sólo se muestra en modo edición, de sólo lectura).

#### Cambios en la DB

Crea sólo la fila de `branches`: sin inventario inicial (`VariantInventory` se crea cuando se carga stock) ni métodos de pago.

#### Flujo / secuencia
[create-branch.action.ts](../features/stores/actions/create-branch.action.ts) → [create-branch.service.ts](../features/stores/services/create-branch.service.ts) → [create-branch.data.ts](../features/stores/data/create-branch.data.ts)

1. `requireAuth` + validación del form (`createBranchSchema`) + `storeId` obligatorio.
2. **Permiso y estado de la tienda**: `requireStoreAccessForAction(storeId, userId, 'can_manage_branches')` — dueño o empleado activo con `can_manage_branches`, y además rechaza con `CLOSED` si la tienda está cerrada. Si no hay acceso → `NOT_FOUND`/`CLOSED`. Esto devuelve el `Store` completo, de donde sale el `ownerId` del punto siguiente.
3. **Una sola transacción**, con `SELECT ... FOR UPDATE` sobre la fila de la tienda primero (mismo patrón que `createStoreService`) para que dos creaciones simultáneas en la misma tienda se serialicen:
   - Si el dueño de la tienda tiene un borrado de cuenta pendiente sin cancelar → `OWNER_PENDING_DELETION` (ver Decisiones de negocio).
   - **Límite por plan**: cuenta sucursales activas de la tienda. El plan se toma de **la suscripción del dueño** (`accessContext.store.ownerId`), nunca de quien ejecuta la acción — así un empleado sin suscripción propia no hace que se evalúe como `FREE` una tienda PRO, ni al revés.
   - Si se intenta crear como `isMain = true` y ya existe una principal → `MAIN_ALREADY_EXISTS`.
   - Inserta la fila.
4. Log `BRANCH_CREATED`.

#### Decisiones de negocio

**La primera sucursal siempre es la principal, las siguientes nunca se crean como principal, y reasignar es un toggle aparte, no un borrado** — tres piezas separadas que juntas cubren el ciclo completo sin ningún hueco:
1. La primera sucursal (creada junto con la tienda) es `isMain = true` siempre (ver Puntos de entrada). Como tienda y sucursal principal se crean atómicamente en la misma transacción, es imposible que una tienda exista sin principal.
2. El formulario de "crear sucursal" nunca expone `isMain`. Esto es correcto, no un hueco: para cuando alguien llega a esta pantalla, la tienda **ya tiene** una principal por el punto 1, así que `createBranchService` sólo necesita poder *rechazar* un segundo intento de `isMain: true` (`MAIN_ALREADY_EXISTS`) — nunca necesita auto-asignarlo, porque el caso "esta es la primera sucursal" es estructuralmente inalcanzable por este camino. Dos invariantes lo garantizan: una tienda nunca se crea sin su principal, y nunca puede volver a 0 sucursales activas una vez creada (`CANNOT_DELETE_LAST`, 3.2).
3. Reasignar cuál es la principal es un toggle de un click, no requiere borrar nada: `setMainBranchService` ([set-main-branch.service.ts](../features/stores/services/set-main-branch.service.ts)) promueve cualquier sucursal activa a principal y degrada la anterior atómicamente, expuesto en la UI como "★ Marcar como principal" ([branch-set-main-button.tsx](../features/stores/components/branch-set-main-button.tsx)). El borrado (3.2, flujo B) es un camino *alternativo* para cuando además de reasignar querés archivar la vieja — no el único camino para reasignar.

**No se pueden crear sucursales mientras el dueño tenga un borrado de cuenta pendiente** (ver 1.2, tabla de alcance): a diferencia de "crear tienda" (2.1, sólo el dueño puede ejecutarlo, peor caso trivialmente corregible), crear sucursal admite a un **empleado** con `can_manage_branches` como actor — el mismo patrón de riesgo que motivó el bloqueo de POS. El empleado nunca estuvo restringido por el gate de rutas del dueño, y mientras tanto el dueño ni siquiera puede entrar a la pantalla de sucursales para darse cuenta — queda "ciego" justo cuando alguien más puede seguir actuando. Se bloqueó igual que crear una sucursal de más sería trivialmente corregible por sí sola, porque el riesgo real acá es el actor (empleado sin supervisión), no la reversibilidad de la acción en sí.

#### Fixes aplicados

- Antes, `create-branch.action.ts` no pasaba por `requireStoreAccessForAction` — el service hacía sólo un chequeo de permiso más débil por su cuenta. Corregido: hoy la action gatea con `requireStoreAccessForAction('can_manage_branches')` antes de llamar al service, mismo patrón que el resto de `products/`/`employees/` (ver sección 5).

---

### 3.2 Borrar (archivar) sucursal

#### Puntos de entrada
- **Sucursal no principal** → [delete-branch.service.ts](../features/stores/services/delete-branch.service.ts).
- **Sucursal principal** → [transfer-main-and-delete-branch.service.ts](../features/stores/services/transfer-main-and-delete-branch.service.ts) (elige otra sucursal activa como nueva principal primero).
- Ambos comparten el mismo diálogo en la UI ([delete-branch-dialog.tsx](../features/stores/components/delete-branch-dialog.tsx)), que consulta el contexto fresco al abrirse y muestra el paso correspondiente: `lastBranch`/`hasOpenOrders`/`chooseMain`/`warning`/`stock`.
- **Automático (side-effect)**: cuando se cierra la tienda completa — manual o forzado (ver 2.2) — todas sus sucursales activas se archivan igual, sin pasar por estos dos services (`archive-store-branches.data.ts`, bulk, sin resolución de stock).

#### Cambios en la DB

| Tabla | Qué pasa |
|---|---|
| `branches` | `deletedAt = now()` (y, en el flujo B, `isMain = true` en la nueva principal **antes** de archivar la vieja) |
| `VariantInventory` | Según `stockResolution`: `transfer` → upsert en destino sumando cantidades, borra filas del origen; `discard` → borra todas las filas de la sucursal |
| `ProductBatch` | `transfer` → reasigna todos los lotes al destino; `discard` → `quantity = 0` (no se borran, para no perder fecha de vencimiento/código del lote) |

**Qué sobrevive al archivado**: `Order`, `OrderPayment`, `OrderFulfillment`, `InventoryMovement` siguen apuntando a la sucursal archivada. Pero una sucursal archivada **ya no recibe operaciones nuevas**: POS, pedidos de la vitrina, ajustes de inventario y alta de lotes filtran por `deletedAt: null`.

#### Flujo / secuencia

**A) Sucursal no principal** — permiso y estado de la tienda gateados en la action (`requireStoreAccessForAction`, dueño o empleado con `can_manage_branches`, rechaza `CLOSED`). Dentro de una transacción:
1. Si la tienda tiene 1 sola sucursal activa → `CANNOT_DELETE_LAST`.
2. Si no se encuentra entre las activas → `NOT_FOUND`.
3. Si es la principal → `CANNOT_DELETE_MAIN` (hay que usar el flujo B).
4. Si tiene pedidos `QUOTE`/`OPEN` → `HAS_OPEN_ORDERS` (sus `InventoryReservation` apuntan a filas de `VariantInventory` que se están por mover o borrar).
5. Si el dueño tiene un borrado de cuenta pendiente sin cancelar → `OWNER_PENDING_DELETION` (ver 1.2).
6. **Stock**: si existe alguna fila con `quantity > 0` y no vino `stockResolution` → `STOCK_RESOLUTION_REQUIRED` (ver Cambios en la DB para `transfer`/`discard`). Si el destino de un `transfer` no existe o es el mismo → `INVALID_DESTINATION_BRANCH`.
7. Soft-archive: `deletedAt = now()`.

Después: log `BRANCH_DELETED` + revalidate.

**B) Sucursal principal** — mismas validaciones y mismo manejo de stock que A, con estas diferencias:
- Nueva principal igual a la actual → `NEW_MAIN_SAME_AS_CURRENT`.
- La sucursal a borrar tiene que ser la principal (si no → `CANNOT_DELETE_MAIN`), y la nueva principal debe estar entre las activas.
- Con todo validado, **primero** setea `isMain = true` en la nueva, y luego mueve el stock y archiva la vieja — todo en una sola transacción, así si algo falla no queda la tienda sin principal.

#### Decisiones de negocio

**No se pueden archivar sucursales mientras el dueño tenga un borrado de cuenta pendiente** (ver 1.2, tabla de alcance): mismo razonamiento de actor-riesgo que crear sucursal (3.1) — admite empleado con `can_manage_branches`. Archivar además es el caso más claro de irreversibilidad en la práctica (stock transferido/descartado, sin "reabrir sucursal" — mismo razonamiento que bloquear el cierre de tienda, 2.2). Reusa `isStoreOwnerPendingDeletionData`. **No** se tocó `updateBranchService` (editar nombre/horarios/contacto) ni `setMainBranchService` (promover/degradar principal) — ninguno de los dos borra ni crea nada.

#### Fixes aplicados

- **Filas de inventario en 0 quedaban huérfanas en la sucursal archivada**: `deleteBranchService` decidía si pedir resolución de stock con `stockRows.some((row) => row.quantity > 0)` — una sucursal con filas de `VariantInventory` pero todas en `quantity = 0` (normal: un producto vendido hasta agotarse no borra la fila) daba `hasStock = false`, igual que una sucursal sin inventario cargado nunca. No pedía `stockResolution`, así que esas filas quedaban colgando para siempre. Era inofensivo hoy, pero por coincidencia aritmética, no por diseño: `getStoreInventoryData` ([get-store-inventory.data.ts](../features/products/data/get-store-inventory.data.ts)) traía **todas** las filas de `VariantInventory` sin filtrar por `branch.deletedAt`, y aunque la UI sólo pinta columnas por sucursal activa (una fila huérfana nunca encuentra dónde mostrarse), el total de stock sí sumaba todas las filas devueltas, huérfanas incluidas — daba el número correcto sólo porque lo huérfano siempre era cero. Corregido agregando `where: { branch: { deletedAt: null } }` al include de `inventory` — ahora el total queda correcto por filtro explícito, no por casualidad.
- **Se podía archivar la sucursal donde un pedido todavía tenía el retiro pendiente**: `OrderFulfillment.branchId` puede ser distinto de `Order.branchId` (pasa en un pedido `PICKUP` con `pickupBranchId` explícito — el stock se descuenta/reserva en `Order.branchId`, pero el retiro pendiente vive en `OrderFulfillment.branchId`, [create-order-fulfillments.data.ts:34-35](../features/sales/data/create-order-fulfillments.data.ts)). El chequeo que bloquea archivar una sucursal con pedidos en curso (`hasOpenOrdersAtBranchData`) filtraba **sólo** por `Order.branchId` — así que archivar la sucursal de *retiro* nunca se bloqueaba. Corregido agregando el chequeo por la relación `fulfillments` además de `branchId` directo ([has-open-orders-at-branch.data.ts](../features/stores/data/has-open-orders-at-branch.data.ts)) — cubre los dos flujos (A y B) porque ambos llaman a esta misma función.
- **Ventana de carrera entre archivar una sucursal y crear una venta nueva ahí**: `deleteBranchService`/`transferMainAndDeleteBranchService` leían `hasOpenOrdersAtBranchData` y recién después escribían `deletedAt`, sin lock sobre la fila de la sucursal. Del otro lado, `createPosOrderTransaction` leía la sucursal con un `SELECT` plano, en su propia transacción separada — bajo MVCC de Postgres, un `SELECT` sin lock nunca espera el lock de otra transacción, lee directo el último estado comiteado. Secuencia real posible: el archivado lee "0 pedidos abiertos"; *antes de que comitee*, llega una venta por POS, lee `deletedAt: null` (todavía cierto), crea el pedido `OPEN`, comitea; el archivado comitea — la sucursal queda archivada con un pedido `OPEN` flamante apuntándole. No sólo teórico: una tienda con empleados vendiendo por POS mientras el dueño gestiona sucursales desde otro lado hace esta ventana alcanzable. Corregido con el mismo patrón de lock que el límite de plan: `deleteBranchService`/`transferMainAndDeleteBranchService` ahora toman `SELECT ... FOR UPDATE` sobre la fila de la sucursal **antes** del chequeo de pedidos abiertos, y `createPosOrderTransaction` cambió su lectura a `SELECT ... FOR SHARE` sobre la misma fila — `FOR SHARE` y `FOR UPDATE` sí se bloquean mutuamente en Postgres, así que quien llegue segundo espera a que el primero comitee en vez de leer un estado ya obsoleto.

---

## 4. Marketplace con split payments

**Estado: implementado** (plan en `C:\Users\spame\.claude\plans\swirling-wibbling-cherny.md`). Cada tienda conecta su propia cuenta de MercadoPago por OAuth; los pedidos pagados por MercadoPago en el checkout online se cobran directo a esa cuenta (menos la comisión de la plataforma), no a la cuenta única de la app. `BranchPaymentMethod.aliasMp`/`qrImageUrl` (alias/QR manual, sólo POS) no se tocó — es un mecanismo aparte que sigue igual.

### Dónde vive
- **Schema**: `StoreMercadoPagoConnection` (1:1 con `Store`, mismo patrón que `StoreCheckoutSettings`) + enum `MpConnectionStatus` (`PENDING`/`CONNECTED`/`NEEDS_REAUTH`/`DISCONNECTED`).
- **Feature nueva `features/marketplace/`**: cifrado de tokens (`utils/token-encryption.ts`, AES-256-GCM), `state` de OAuth firmado por HMAC (`utils/connect-state.ts`), config de MP por token de vendedor (`utils/get-mercadopago-config-for-token.ts`, sin singleton), comisión por plan (`constants/commission.constants.ts` — **porcentajes placeholder**, ajustar con el negocio), servicios de connect/disconnect/refresh/status.
- **Rutas nuevas**: `GET /api/marketplace/mercadopago/callback` (destino del redirect OAuth) y `POST /api/marketplace/mercadopago/refresh-tokens` (cron diario 04:00 UTC, `x-internal-secret`/`MP_TOKEN_REFRESH_SECRET`, renueva tokens antes de que venzan).
- **UI**: tarjeta "MercadoPago" en `/stores/[subdomain]/settings/payments` (`features/marketplace/components/mercadopago-connect-card.tsx`) — conectar/desconectar/estado de verificación.
- **Checkout** (`create-mp-bricks-preference.action.ts`): la `Preference` se crea con el token del vendedor + `marketplace_fee` calculado del plan del dueño (`resolveSellerCheckoutCredentialsService`). Si la tienda no está conectada, MercadoPago directamente no aparece como opción (`get-storefront-payment-methods.data.ts` lo filtra) — no hay fallback a la cuenta única.
- **Webhook de pedidos** (`app/api/mercadopago/webhooks/orders/route.ts` → `process-mp-order-payment-webhook.service.ts`): resuelve la tienda por el `user_id` (collector) que MercadoPago agrega como query param en la notificación, y usa el token de esa tienda para pedir el detalle del pago. Si no hay `user_id` o no matchea ninguna conexión, cae al token de plataforma (sólo pensado para pedidos en vuelo de antes del corte) y lo loguea.
- **Borrado de cuenta / cierre de tienda**: ver sección 2.2 — al cerrar una tienda huérfana (cierre **forzado**), `forceCloseAbandonedStoresService` también desconecta su `StoreMercadoPagoConnection` si tenía una activa. El cierre **manual** (dueño activo, 2.2) no dispara esta desconexión hoy.

### Punto de mayor incertidumbre
Que MercadoPago efectivamente mande `?user_id=<collector_id>` en la query string de la URL de notificación para apps marketplace (no confirmado contra sandbox real, sólo contra el comportamiento documentado/esperado del SDK). **Verificar esto apenas haya credenciales de test** — si el comportamiento real difiere, el routing del webhook es el lugar a ajustar.

### Pendiente del usuario (fuera de código)
Generar y cargar en Vercel: `MP_MARKETPLACE_CLIENT_ID`, `MP_MARKETPLACE_CLIENT_SECRET` (dashboard de MercadoPago, confirmar Marketplace habilitado), `MP_TOKEN_ENCRYPTION_KEY` (`openssl rand -base64 32`), `MP_TOKEN_REFRESH_SECRET`. Sin esto el flujo de conexión no funciona (falla con error claro, no silenciosamente).

### Explícitamente fuera de esta primera versión
- Reembolso automático vía token del vendedor (`createOrderRefundService` sigue siendo sólo contable) — ya no hace falta para el caso de borrado de cuenta: con el bloqueo de POS durante la gracia (ver sección 1.2), no puede aparecer un pedido nuevo sin resolver en ese escenario. Seguiría haciendo falta si en el futuro se quiere automatizar reembolsos por otros motivos (ej. disputas, cancelaciones masivas).
- POS con MercadoPago programático (confirmado fuera de alcance — el vendedor no puede loguearse a MP desde la PC del local).
- `create-mercadopago-order-checkout.service.ts`/`.action.ts` (Checkout Pro redirect) — código muerto preexistente, no se tocó.

---

## 5. Auditoría de control de acceso en `employees/` y `products/`

Mientras se evaluaba si había que extender el bloqueo por "borrado de cuenta pendiente" (ver 1.2) a `employees/`/`products/`, hizo falta primero establecer **quién puede ejecutar cada action hoy** — y ahí apareció un problema de control de acceso mucho más serio y completamente independiente del borrado de cuenta. Se auditó el 100% de `features/employees/actions/` (8 archivos) y `features/products/actions/` (34 archivos). Cinco categorías distintas, todas **resueltas**:

### C) Lecturas sin autenticación en absoluto
Seis actions tenían cero chequeo, cualquiera (ni siquiera logueado) podía llamarlas: [`get-inventory.action.ts`](../features/products/actions/get-inventory.action.ts), [`get-inventory-status.action.ts`](../features/products/actions/get-inventory-status.action.ts), [`get-product-by-id.action.ts`](../features/products/actions/get-product-by-id.action.ts) (las tres, dead code sin callers hoy, pero igual quedaban expuestas como server action callable), [`get-products.action.ts`](../features/products/actions/get-products.action.ts), [`get-store-inventory.action.ts`](../features/products/actions/get-store-inventory.action.ts) (incluye stock exacto) y [`get-variant-by-barcode.action.ts`](../features/products/actions/get-variant-by-barcode.action.ts) (incluye `cost`, costo mayorista).

**Caso especial — `get-products.action.ts`**: es dual-use, la vitrina pública también la llama (siempre con `status: 'ACTIVE'`, sin auth, a propósito — misma política que `get-product-by-slug.action.ts`). Fix: sólo exige `requireAuth`+`requireStoreAccessForAction` cuando `filters.status !== 'ACTIVE'`.

**Fix** (los 6): `requireAuth` + `requireStoreAccessForAction`, resolviendo `storeId` desde `branchId`/producto según el caso. Ninguno pide un permiso granular específico (eso es tema de A/B abajo) — acá sólo se exige pertenecer a la tienda. Ningún caller existente se rompe: los 2 dead-code no tenían callers, y los demás ya corrían siempre desde un contexto autenticado y dueño/empleado de la tienda correspondiente.

*Legítimamente públicas, no son bug*: `get-product-by-slug.action.ts`/`get-product-reviews.action.ts` — storefront, ya filtran por `ACTIVE`/aprobado. (Nota aparte, fuera de alcance: `get-product-by-slug.action.ts` no chequea `storefrontEnabled` como sí hace `get-store-public-data.service.ts` — un producto sigue siendo alcanzable por URL directa aunque el dueño haya ocultado la vitrina. Pre-existente, no introducido por este fix.)

### D) Autenticado, pero sin verificar relación usuario↔tienda — fuga cross-tenant
[`get-product-for-edit.action.ts`](../features/products/actions/get-product-for-edit.action.ts) y [`get-variant-for-edit.action.ts`](../features/products/actions/get-variant-for-edit.action.ts) llamaban a `checkProductOwnershipData`/`checkVariantOwnershipData`, que sólo verifican que el producto/variante pertenezca al `storeId` dado — **nunca reciben `userId`**. Con `requireAuth()` sólo confirmando "hay alguien logueado" (cualquier usuario de toda la plataforma), cualquiera podía pedir el formulario de edición completo (costo, precios, atributos) de un producto de una tienda ajena, con un `productId`+`storeId` cualesquiera.

**Fix**: agregado `requireStoreAccessForAction(storeId, dbUser.id)` antes del chequeo de ownership en las dos actions — mismo patrón que ya usaba correctamente `update-variant.action.ts`. Se revisaron los otros 3 callers de esas funciones de datos: `delete-product.action.ts` y `duplicate-product.action.ts` ya llamaban `requireStoreAccessForAction` antes — nunca estuvieron expuestos.

### A) Demasiado permisivo — cualquier empleado activo, sin mirar su permiso específico (escalación de privilegios real)
`invite-employee`, `edit-employee`, `remove-employee`, `cancel-invitation`, `resend-invitation` (en `employees/`) y `update-product`, `delete-product`, `bulk-update-products`, `duplicate-product`, `update-variant` (en `products/`) llamaban a `requireStoreAccessForAction(storeId, dbUser.id)` **sin pasar el tercer parámetro** (`requiredPermission`) — sin eso, `assertActionAccess` no filtra por permiso, pasa cualquier empleado activo. Esto era escalación de privilegios real: un empleado con `can_manage_employees: false` podía invitar a alguien marcando `can_manage_employees: true`/`can_manage_store: true` en el formulario — otorgándose de hecho acceso de nivel dueño (vía un cómplice o una segunda cuenta propia).

**Por qué era un bug y no una decisión de negocio**: (1) la UI ya trataba estos permisos como el gate real, ocultando botones/secciones sin el permiso correspondiente; (2) la contradicción ya existía en producción — la página de lista de productos ya exigía `can_create_products` para *entrar*, pero la action de crear rechazaba igual; (3) el patrón correcto ya existía al lado, en `features/product-expiry/` (`create-batch.action.ts` sí chequea `can_manage_stock` correctamente).

**Fix**: se agregó el tercer parámetro a los 10 — `can_manage_employees` en los 5 de `employees/`; `can_update_products` en `update-product`/`delete-product`/`bulk-update-products`/`update-variant`; `can_create_products` en `duplicate-product`. El dueño nunca se ve afectado (`assertActionAccess` siempre deja pasar `isOwner`).

**Inconsistencia de UX pendiente (nice-to-have), no una regresión**: la página de detalle/edición de un producto individual **no tiene gate de permiso propio** — cualquier empleado miembro de la tienda puede navegar ahí (sólo la página de *lista* exige `can_create_products`), y los botones de editar/borrar/duplicar tampoco están gateados a nivel componente. Un empleado con `can_create_products: true` pero `can_update_products: false` ahora **ve el botón de guardar pero falla al hacer click** — antes no fallaba porque nada lo chequeaba. No es una regresión de un flujo que debía funcionar, pero este fix la hace más visible en vez de resolverla.

### B) Demasiado restrictivo — sólo el dueño, ignorando el permiso que el propio dueño le otorgó al empleado
`createProductService`, `updateInventoryService`, `transferInventoryService`, `deleteVariantService`, `delete-product-by-subdomain.action.ts`, `update-bundle.service.ts`, `delete-bundle.service.ts` y seis lecturas admin (`get-product-admin-detail`/`-info`/`-variants`/`-images`, `get-variant-admin-detail`, `get-product-sales-stats`) chequeaban `ownerId` directo (vía `getOwnedStoreByIdData`/`getOwnedStoreBySubdomainData`) — un empleado con el permiso correspondiente (`can_create_products`, `can_manage_stock`, etc.) simplemente no podía ejecutar la acción, sin importar lo que el dueño le hubiera otorgado.

**Fix — migración uniforme a `requireStoreAccessForAction`/`requireStoreAccessForActionBySubdomain`**: en los 13 archivos, el chequeo se movió de dentro del service a la action, pasando `accessContext.store.id`/`.ownerId` según corresponda. `createProductAction` quedó con `can_create_products`; `updateInventoryAction`/`transferInventoryAction` (resolviendo `storeId` desde la variante con el nuevo `getVariantStoreIdData`) y `deleteVariantAction` con `can_manage_stock`/`can_update_products`; `deleteProductBySubdomainAction`, `updateBundleAction` y `deleteBundleAction` (resolviendo `storeId` desde el bundle con el nuevo `getBundleStoreIdData`) con `can_update_products`. Las 6 lecturas admin quedaron con `can_update_products`, salvo `get-product-sales-stats` con `can_view_reports`.

**La misma trampa de billing que ya se había resuelto para sucursales**: `createProductService` usaba `getUserSubscriptionData(userId)` con `userId` = quien ejecuta la acción, para el límite de productos por plan — corregido pasando `accessContext.store.ownerId`. Misma trampa en `products/page.tsx` (`getSubscriptionByUserEmailData(dbUser.email)`), corregida con `getSubscriptionByUserIdData(accessContext.store.ownerId)`.

**Dos bugs nuevos descubiertos al implementar, no anticipados en el audit original**:
1. **`update-bundle`/`delete-bundle` estaban rotos para TODOS, no sólo para empleados**: las actions pasaban `authUser.id` (UUID de Supabase) al chequeo `bundle.store.ownerId !== userId` — pero `Store.ownerId` referencia `User.id` (cuid propio), un valor completamente distinto. Esa comparación nunca podía ser verdadera, ni para el dueño real. Se corrigió como efecto colateral del fix de (B), al migrar el chequeo de acceso a la action (que ya maneja `dbUser.id` correctamente).
2. **`updateInventoryService`/`transferInventoryService` no verificaban que variante y sucursal fueran de la misma tienda** — sólo que cada una perteneciera a *algún* dueño, el mismo `userId`. Un dueño con dos tiendas podía (en teoría) mezclar una variante de la Tienda A con una sucursal de la Tienda B. Corregido: ambos services ahora reciben un único `storeId` y verifican que variante **y** sucursal(es) pertenezcan exactamente a ese mismo `storeId`.

**Verificación antes de aplicar**: `tsc --noEmit` reporta exactamente los mismos errores antes y después del fix (todos pre-existentes, en archivos de test no relacionados) — cero errores nuevos.

### E) Bug funcional, no de seguridad — fallaba cerrado, pero la feature estaba muerta
`createBundleService` comparaba `Store.id` contra `userId` (`prisma.store.findFirst({ where: { id: userId } })`, debería ser `ownerId: userId`), y además recibía `authUser.id` en vez de `dbUser.id` desde la action. Crear un bundle tiraba `STORE_NOT_FOUND` siempre, para cualquier usuario — no explotable (fallaba cerrado), pero la feature nunca funcionó (sin ningún caller/formulario real todavía).

**Fix**: `storeId` ahora es un campo explícito del input (`CreateBundleInput`/`bundleSchema`, nuevo mensaje `BUNDLE_STORE_ID_REQUIRED`). `createBundleAction` valida el schema, llama a `requireStoreAccessForAction(input.storeId, dbUser.id, 'can_create_products')`, y recién después llama al service — que ya no intenta "adivinar" la tienda del usuario.

### Extensión del bloqueo por borrado de cuenta pendiente
Con (A)-(E) resueltas, se extendió el chequeo de `isStoreOwnerPendingDeletionData` a `employees/`/`products/` — ver la tabla completa de alcance en 1.2. En resumen: se bloquearon las actions que **crean o borran algo** y **admiten un empleado como actor** (`create-product`, `duplicate-product`, `create-bundle`, `delete-product`/`delete-product-by-subdomain`, `delete-variant`, `delete-bundle`, la rama `delete` de `bulk-update-products`, `invite-employee`, `resend-invitation`, y `acceptInvitationService` — este último chequeado dentro del service y no en la action, porque el invitado todavía no es miembro de la tienda y no hay `accessContext` previo del que resolver `storeId`). Las actions que sólo editan o revocan (`update-*`, `edit-employee`, `remove-employee`, `cancel-invitation`, `decline-invitation`) quedaron deliberadamente afuera. `ai-create-product` y `scan-product` también quedaron afuera: no persisten nada, sólo generan datos para prellenar el formulario.

**Fuera de alcance de esta auditoría** (actor distinto — comprador, o generación sin persistencia, no "empleado vs. tienda"): `create-review`, `get-download-url`, `scan-product`, `ai-create-product`.

---

## 6. Nice-to-haves (producto, no bugs)

- **Chequeo de disponibilidad de subdominio en vivo** mientras se escribe en el wizard — ya existe para `username` (`checkUsernameAvailabilityAction`), no para `subdomain`. Hoy el error llega recién al final del wizard.
- **"Reabrir tienda"** es terminal por diseño hoy — vale la pena una decisión de producto explícita sobre si eso es realmente lo deseado a largo plazo (negocios de temporada, cierres por error) o si en algún momento conviene permitir reabrir.
- `RESERVED_SUBDOMAINS` y `MARKETPLACE_COMMISSION_BY_PLAN` son listas/constantes hardcodeadas en código — si estos valores van a cambiar con frecuencia, una tabla en DB + UI de admin evitaría un deploy por cada ajuste.
- **Gatear por `can_update_products`** la página de detalle de producto y sus botones de editar/borrar/duplicar, igual que ya hace la página de lista con `can_create_products` (ver sección 5, hallazgo A).

---

## 7. Pendientes detectados en revisión (sin implementar)

Hallazgos de auditorías manuales de este documento contra el código (sesión de revisión general + auditoría puntual de "crear cuenta"). A diferencia de la sección 5, **nada de esto se implementó todavía** — quedan para decidir y resolver uno por uno. Marcados por severidad aproximada: 🔴 bug/contradicción confirmada en código, 🟡 gap real pero de menor impacto, ⚪ cosa a verificar o decisión de producto pendiente.

### Cuenta — Crear cuenta

1. ✅ **(Resuelto, diagnóstico original corregido) "Reclamar pedidos de invitado" para email+contraseña.** El hallazgo original decía que este flujo sólo existía para OAuth — **era incorrecto**: no se había revisado [handle-login.action.ts](../features/auth/actions/handle-login.action.ts), que ya tiene su propio chequeo de `countClaimableOrdersByEmailData`, independiente del de `app/auth/callback/route.ts`, y corre en **cada login con contraseña**. El problema real no era "falta en password" — era que, como el chequeo corre en cada login (ambos paths) y el botón "No son mis pedidos" no marcaba nada, cualquiera con pedidos sin reclamar quedaba re-preguntado para siempre. Resuelto con `User.claimPromptDismissedAt` (ver 1.1, Decisiones de negocio y Fixes aplicados).
2. ✅ **(Resuelto) Una cuenta nunca confirmada bloqueaba su email para siempre, sin salida.** `createUserService` reservaba el `email` único en `users` inmediatamente después de `supabase.auth.signUp`, antes de la confirmación — un signup abandonado o con un typo en el email dejaba ese email bloqueado para siempre, sin ningún cron/TTL que lo liberara. Resuelto moviendo la creación de la fila al primer login/confirmación exitosa, igual que ya funcionaba OAuth (ver 1.1, Puntos de entrada y Fixes aplicados) — de paso esto es lo que hizo que la corrección del punto 1 fuera posible sin tocar el signup en sí.
3. ✅ **(Resuelto) El mensaje de "email duplicado" en el callback de OAuth era código muerto.** `app/auth/callback/route.ts` detectaba el caso con `createError.message.includes('already exists')`, pero `createUserService` lanza la clave de traducción `"auth.errors.userAlreadyExists"` — nunca contenía ese substring, así que un usuario que ya tenía cuenta por contraseña y probaba "Continuar con Google" con el mismo email siempre veía el mensaje genérico. Además, el `message` que el callback pasaba por query string era un string hardcodeado en inglés, y la página de login (`LoginPageMessage.tsx`) sólo sabía interpretar el código `'account_deleted'` — ni siquiera leía el query param `error` — así que ese texto nunca se mostraba igual. Fix: la comparación ahora matchea `AUTH_ERROR_MESSAGES.USER_ALREADY_EXISTS` exacto; el callback pasa códigos estables (`email_already_exists` / `account_creation_failed`) en vez de texto; y `LoginPageMessage.tsx` los traduce con nuevas claves en `messages/*.json` (`auth.login.form.messages.emailAlreadyExists` / `.accountCreationFailed`).
4. ✅ **(Resuelto) Normalización de email inconsistente entre los dos caminos de signup.** Corregido con `normalizeEmail` aplicado al único punto de entrada OAuth (`app/auth/callback/route.ts`) — ver 1.1, Fixes aplicados. Queda fuera de alcance el email que escribe un comprador invitado en el checkout (`Order.customerEmail`), que es un input distinto a los dos caminos de signup. *(Ver hallazgo 8: ese fix quedó incompleto — normalizaba el chequeo de pedidos reclamables, pero no la creación real del usuario.)*
5. ✅ **(Resuelto) No había lista de `username` reservados.** Corregido con `RESERVED_USERNAMES`, aplicado tanto en la auto-generación (`createUserService`) como en el cambio manual (`usernameSchema`) — ver 1.1, Fixes aplicados.
6. ⚪ **Race condition (TOCTOU) en el email, severidad baja.** `createUserService` sólo reintenta ante colisión de `username`, no de `email` — un P2002 de email cae al handler genérico de `actionWrapper` (mensaje algo menos pulido, pero no crashea ni deja nada huérfano; el rollback de Auth corre igual).
7. ⚪ **Sin CAPTCHA ni rate-limit propio en signup** — la única protección es el 429 nativo de Supabase.
8. ✅ **(Resuelto, auditoría posterior) `normalizeEmail` no llegaba a crear el usuario de OAuth — el fix del punto 4 quedó a medias.** El punto 4 de arriba (y el comentario que seguía habiendo en `app/auth/callback/route.ts:123-129`) afirmaba que `normalizeEmail` se aplicaba "para la creación del usuario, el chequeo de pedidos reclamables y el email de bienvenida". Revisando la llamada real: `dbUser = await ensureDbUserService(supabase, user, { displayName: oauthDisplayName })` le pasaba `user`, el objeto crudo de `supabase.auth.getUser()`, **no** `normalizedEmail` — `ensureDbUserService` (y `createUserService` adentro) usaba `authUser.email!` tal cual llegaba, así que el email que terminaba en `users.email` para una cuenta de Google/Facebook era el que devolvía el proveedor, sin pasar por `.trim().toLowerCase()`. Confirmado grepeando los 4 call-sites de `ensureDbUserService` (`app/auth/callback/route.ts`, `handle-login.action.ts`, `handle-reset-password.action.ts`, `handle-signup.action.ts`): ninguno normalizaba antes de llamar. En los tres últimos no importaba (el email ya venía normalizado por `emailField` de Yup antes de tocar Supabase), pero en el callback OAuth era exactamente el único lugar que el propio comentario decía que había que cubrir — `normalizedEmail` sólo se usaba en `countClaimableOrdersByEmailData`, un chequeo de lectura, nunca en la escritura que crea la fila. Riesgo real: una cuenta de Google Workspace/dominio propio que preserve mayúsculas en el email dejaba `users.email` con un valor que `findUserByEmailData` (comparación exacta, `email String @unique` sin `citext`) ya no matcheaba contra la versión normalizada que el resto del sistema asume. **Corregido**: la normalización se movió adentro de [`ensureDbUserService`](../features/auth/services/ensure-db-user.service.ts) mismo (`email: normalizeEmail(authUser.email!)` al llamar a `createUserService`) — el único choke point por el que pasan las 4 llamadas — en vez de depender de que cada call site nuevo se acuerde de normalizar antes de invocarlo.
9. ✅ **(Resuelto, auditoría posterior) La mayoría de los errores del callback de OAuth eran silenciosos para el usuario.** `app/auth/callback/route.ts` define 6 ramas de error distintas, cada una redirige a `/login` seteando `error`/`info` + `message` en la query string: cancelación (`info=oauth_cancelled`), error genérico del proveedor (`error=oauth_error`), `missing_code`, `exchange_failed`, `user_fetch_failed`, `user_creation_failed` (con `message=email_already_exists` o `account_creation_failed`) y `unexpected_error`. Pero `app/[locale]/(public)/login/page.tsx` sólo desestructuraba `{ message, redirect }` de `searchParams` — **nunca leía `error` ni `info`** — y se lo pasaba a `LoginPageMessage.tsx`, que sólo reconocía tres valores exactos (`'account_deleted'`, `'email_already_exists'`, `'account_creation_failed'`), sin rama `else`. De las 6 ramas de error del callback, sólo las 2 de `user_creation_failed` (el fix del punto 3) realmente se veían — las otras 4 (cancelar el login de Google/Facebook, falla al canjear el code por sesión, falla al leer el usuario tras el canje, error inesperado) dejaban a la persona de vuelta en `/login` con la URL llena de parámetros pero **ningún toast, ningún mensaje**. `info=oauth_cancelled` en particular no lo leía nada en el código vivo (sólo quedaba una referencia en `backup/`, código archivado). **Corregido**: [`LoginPageProps`/`LoginPageMessageProps`](../features/auth/types/components.ts) ahora incluyen `error`/`info`; [`login/page.tsx`](../app/[locale]/(public)/login/page.tsx) los lee y se los pasa a [`LoginPageMessage.tsx`](../features/auth/components/LoginPageMessage.tsx), que agrega una rama para `info === 'oauth_cancelled'` (nueva clave `oauthCancelled`) y una rama `else` por defecto (`oauthError`) para cualquier `error`/`message` no reconocido — ninguna de las 6 ramas del callback queda muda ahora.
10. ✅ **(Resuelto) Aceptar una invitación de empleado podía pasar antes que `/accept-terms` — a diferencia de reclamar pedidos, que pasaba por el mismo lugar.** En `app/auth/callback/route.ts`, el orden era: primero `safeRedirect` (si vino `?redirect=`, ver hallazgo 17 en "Preguntas abiertas"), después el chequeo de pedidos reclamables, y **al final** `needsTerms`/`accept-terms` — así que si una persona nueva se registraba específicamente para aceptar una invitación (`redirect=/invite/[token]`), el callback la mandaba derecho a `/invite/[token]` sin pasar por `needsTerms` para nada. Como `/invite/[token]` vive en `(public)`, fuera del layout `(private)` que es el único lugar que vuelve a chequear `termsAcceptedVersion` (ver 1.1, Decisiones de negocio), la persona podía apretar "Aceptar" ahí mismo — `acceptInvitationAction` sólo exige `requireAuth()`, sin chequeo de términos — y terminar como `StoreEmployee` activo de la tienda de otra persona sin haber pasado nunca por el consentimiento de Términos y Condiciones. Por contraste, el flujo de pedidos reclamables no tenía este problema sólo por una coincidencia de carpetas: `/profile/my-orders/claim` vive dentro de `(private)`. **Corregido**: en `app/auth/callback/route.ts` se invirtió el orden — ahora primero se calcula a dónde iría la persona (`destinationPath`: la URL de pedidos reclamables, el `safeRedirect`, o `/dashboard`) y recién después se evalúa `needsTerms`; si hace falta aceptar términos, redirige a `/accept-terms?redirect=<destinationPath>` en vez de ir directo al destino, así que **ningún** destino post-signup puede saltarse el gate por accidente de carpeta. [`AcceptTermsButton`](../features/legal/components/accept-terms-button.tsx) ahora acepta un `redirectTo` opcional (sanitizado server-side en `accept-terms/page.tsx`, mismo chequeo `startsWith('/')` que ya usa el resto del código) y navega ahí en vez de a `/dashboard` fijo. De paso, [`app/[locale]/(private)/layout.tsx`](../app/[locale]/(private)/layout.tsx) aplica el mismo mecanismo para usuarios existentes con términos desactualizados: ahora preserva la página que estaban por visitar (`?redirect=<currentPath>`) en vez de mandarlos siempre a `/dashboard` después de aceptar.
11. ✅ **(Resuelto) `schemaFactory.ts` duplicaba a mano las reglas de `auth.schema.ts`.** [`features/auth/schemas/schemaFactory.ts`](../features/auth/schemas/schemaFactory.ts) redefinía `createSignupSchema`/`createLoginSchema`/`createResetPasswordRequestSchema`/`createResetPasswordSchema`/`createChangePasswordSchema`/`createUpdateProfileSchema`/`createEmailChangeSchema` con exactamente las mismas reglas que sus equivalentes en [`auth.schema.ts`](../features/auth/schemas/auth.schema.ts) — no uno envolvía al otro, eran dos definiciones Yup independientes que había que mantener sincronizadas a mano. Los formularios cliente (`SignupForm`, `LoginForm`, `PasswordResetRequestForm`, `PasswordResetForm`, `SetupPasswordForm`) usan la versión de `schemaFactory.ts`; las server actions (`handleSignupAction`, `handleLoginAction`, etc.) usan la de `auth.schema.ts` directamente. Era una trampa de mantenimiento: cambiar una regla de password en un solo lugar (p. ej. subir `PASSWORD_MIN_LENGTH` o agregar un símbolo especial) sin tocar el otro archivo desincronizaba silenciosamente la validación del cliente de la del servidor. **Corregido**: cada `create*Schema()` ahora devuelve directamente el singleton correspondiente de `auth.schema.ts` en vez de redefinir las reglas — queda una sola fuente de verdad, y los formularios cliente no necesitaron ningún cambio porque la firma de las funciones exportadas se mantuvo igual.
12. ✅ **(Resuelto) El texto de consentimiento de `/accept-terms` estaba hardcodeado en español, pese a que la app soporta inglés en el resto del mismo flujo.** [`app/[locale]/(legal)/accept-terms/page.tsx`](../app/[locale]/(legal)/accept-terms/page.tsx) no usaba `getTranslations` para nada del cuerpo — ni el título ("Bienvenido a Lanzate" / "Términos y condiciones actualizados"), ni la bajada, ni el párrafo de fallback cuando no hay `LegalContent` cargado, ni la frase "Al hacer clic en 'Acepto los términos y condiciones' confirmás que leíste...". Sólo el botón (`legal.acceptTerms` en `messages/en.json`/`es.json`) y la página de signup que lleva hasta acá estaban traducidos. Para una persona navegando en `/en/...`, la pantalla de aceptación legal (el único punto de consentimiento explícito de todo el signup) aparecía íntegramente en español. **Corregido**: se agregó el namespace `legal.acceptTerms.page` en `messages/es.json`/`en.json` (título, bajada, versión, encabezado de la sección, los tres párrafos de fallback y el aviso de consentimiento) y la página ahora usa `getTranslations('legal.acceptTerms')` + `t.rich(...)` para el párrafo con el link a `/terms-and-conditions`. El aviso de consentimiento interpola el label real del botón (`t('page.consentNotice', { button: t('acceptButton') })`) en vez de repetir el texto a mano, para que no se puedan desincronizar entre sí si el botón cambia de texto más adelante.
13. ⚪ **`PROTECTED_ROUTES` no es realmente la fuente de verdad de qué rutas requieren sesión — lo es el layout `(private)`.** [`features/auth/constants/routes.ts`](../features/auth/constants/routes.ts) define `PROTECTED_ROUTES = ['/dashboard', '/profile']`, usado por `proxy.ts` tanto para el redirect a `/login` de usuarios sin sesión como para el gate de borrado pendiente (hallazgo 14, más abajo). Pero el grupo de rutas `(private)` en `app/[locale]/(private)/` incluye también `/stores`, `/new-sale`, `/legal` y `/reply` — ninguna de las cuatro está en `PROTECTED_ROUTES`, así que para esos paths las dos ramas de `proxy.ts` que dependen de `isProtectedRoute` nunca se disparan. No es un agujero de seguridad: [`app/[locale]/(private)/layout.tsx`](../app/[locale]/(private)/layout.tsx) hace su propio `requireAuth().catch(() => redirect('/login'))` y su propio chequeo de borrado pendiente para **todas** las rutas del grupo, sin depender de `routes.ts` — cubre exactamente lo que al proxy se le escapa. Pero sí es un riesgo latente de mantenimiento: si algún día se simplifica el layout privado asumiendo (incorrectamente) que el proxy ya cubrió la autenticación de esas rutas, quedarían expuestas sin que nada lo marque como error obvio, porque `routes.ts` nunca dijo que las cubría.
21. ✅ **(Resuelto, auditoría posterior) Los botones de Google/Facebook nunca propagaban `?redirect=` — a diferencia de absolutamente todo lo demás en el flujo de auth.** [`GoogleAuthButton`](../features/auth/components/GoogleAuthButton.tsx)/[`FacebookAuthButton`](../features/auth/components/FacebookAuthButton.tsx) sólo recibían `locale`; sus actions ([`handle-google-login.action.ts`](../features/auth/actions/handle-google-login.action.ts), [`handle-facebook-login.action.ts`](../features/auth/actions/handle-facebook-login.action.ts)) armaban el `redirectUrl` de OAuth con `?locale=` únicamente, sin `?redirect=` — a diferencia del formulario de password (`handleSignupAction`/`handleLoginAction`), del callback de OAuth y del layout privado, que sí respetan ese contrato de punta a punta (el mismo que el hallazgo 10 reparó, pero sólo para ese camino). Grepeando todos los productores de `?redirect=` en la app, el radio de impacto era real: `/invite/[token]` (`?redirect=/invite/<token>`), el botón "Seguir" en el perfil público (`?redirect=/u/<username>`), las páginas de pedidos/perfil de comprador en la vitrina (`?redirect=/s/<subdomain>/my-orders`) y el banner post-checkout que invita al comprador invitado a crear cuenta (`?redirect=` + `?email=`). Caso concreto: alguien recibe una invitación de empleado, cae en `/signup?redirect=/invite/abc123&email=...`, y en vez de llenar el formulario hace clic en "Continuar con Google" (la opción más prominente, arriba del formulario) — terminaba en `/dashboard` sin ser empleado de nada, con que volver a buscar el mail de invitación. **Corregido**: `handleGoogleLoginAction`/`handleFacebookLoginAction` ahora aceptan un `redirectTo` opcional (mismo saneamiento `startsWith('/')` que el resto del código) y lo embeben en el `redirectUrl` como `&redirect=`; `GoogleAuthButton`/`FacebookAuthButton` lo reciben como prop y lo reenvían; y [`login/page.tsx`](../app/[locale]/(public)/login/page.tsx)/[`signup/page.tsx`](../app/[locale]/(public)/signup/page.tsx) les pasan el mismo `redirect`/`redirectTo` que ya le pasaban a `LoginForm`/`SignupForm`.
22. ✅ **(Resuelto, auditoría posterior) Mismo bug, segunda instancia: "reenviar confirmación" también perdía el `redirect`.** En [`LoginForm.tsx`](../features/auth/components/LoginForm.tsx), el botón "¿No te llegó el mail?" (mostrado tras un `email_not_confirmed`) llamaba a `handleResendSignupConfirmationAction({ email: pendingEmail })` sin pasar ningún redirect — el nuevo email de confirmación apuntaba a `/auth/callback?locale=es` sin `?redirect=`. Mismo escenario que el hallazgo 21 (alguien que llegó desde una invitación, pero esta vez tipea mal la contraseña antes de confirmar el mail y usa "reenviar" en vez de OAuth). **Corregido**: [`handleResendSignupConfirmationAction`](../features/auth/actions/handle-resend-signup-confirmation.action.ts) ahora acepta un `redirectTo` opcional (mismo patrón que `handleSignupAction`) y lo embebe en el `emailRedirectTo`; `LoginForm` le pasa su propio prop `redirectTo` (el mismo que ya usa para el `successRedirect` del formulario de password).
23. 🟡 **El fix del hallazgo 10 quedó incompleto para un segundo disparador: alguien ya logueado con términos desactualizados que entra directo a un link de invitación.** [`app/[locale]/(public)/invite/[token]/page.tsx`](../app/[locale]/(public)/invite/[token]/page.tsx) nunca chequea `termsAcceptedVersion` por sí mismo — depende por completo de que todo el que llega ahí haya pasado antes por el callback de OAuth (que el hallazgo 10 corrigió) o por el layout `(private)`. Pero si `session` ya existe (usuario con sesión vieja, términos desactualizados, que hace clic en una invitación *nueva* sin pasar por signup/login), el `if (!session)` se saltea entero y cae derecho en `InvitationAcceptForm` — la página vive en `(public)`, el mismo hueco estructural que motivó el hallazgo 10 original, sólo que con un disparador distinto. `acceptInvitationAction` sigue exigiendo únicamente `requireAuth()`, sin chequeo de términos. Sin resolver todavía.
24. ✅ **(Resuelto, auditoría posterior) Inconsistencia de case-sensitivity en `username`, mismo patrón que ya se corrigió para `email` (hallazgo 8).** `generateUsername` siempre produce minúsculas al signup, pero `usernameSchema` (edición manual, `updateUsernameAction`) permitía mayúsculas — y `User.username` es `@unique` case-sensitive en Postgres (sin `citext`, igual que `email`). Dos cuentas podían terminar con `/u/JohnDoe` y `/u/johndoe` coexistiendo — el tipo de confusión que `RESERVED_USERNAMES` se introdujo para evitar (hallazgo 5), sólo que entre dos usernames legítimos en vez de uno reservado. No era un agujero de seguridad (el chequeo de reservados ya era case-insensitive, `.toLowerCase()`), pero sí una inconsistencia real. **Corregido**: [`usernameSchema`](../features/user-profile/schemas/user-profile.schema.ts) ahora aplica `.lowercase()` como transform antes de `.matches()`/`.test('not-reserved')` — mismo lugar único por el que pasan tanto `checkUsernameAvailabilityAction` como `updateUsernameAction`, así que el candidato que se chequea y el que se guarda son siempre el mismo valor normalizado (el `.toLowerCase()` manual dentro del test de reservados ya no hace falta, el valor llega lowercased). No reescribe usernames mixed-case que ya existan en la DB de antes de este fix — sólo normaliza ediciones nuevas, igual alcance que tuvo `normalizeEmail` en su momento.
25. ✅ **(Resuelto) Tres variables de entorno distintas para el mismo concepto ("URL pública de la app"), usadas para construir los links de confirmación de cuenta — con fallback silencioso a `localhost` si falta la que corresponda, en vez de fallar fuerte.** Dentro de `features/auth/actions/` convivían tres estrategias para lo mismo:
    - `handleSignupAction`/`handleResendSignupConfirmationAction` usaban `process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'` para el `emailRedirectTo` del link de confirmación de signup.
    - `handleGoogleLoginAction`/`handleFacebookLoginAction` usaban `process.env.NEXT_PUBLIC_BASE_URL || DEV_BASE_URL` (`DEV_BASE_URL` = `'http://localhost:3000'`, [`oauth.constants.ts`](../features/auth/constants/oauth.constants.ts)) para el `redirectTo` de OAuth.
    - `handleResetPasswordRequestAction`/`handleRequestEmailChangeAction` ni siquiera usan una env var — derivan el host del header `host` de la request en tiempo real, con dos lógicas de protocolo ligeramente distintas entre sí (`NODE_ENV === 'development'` en una, `host.includes('localhost')` en la otra). Estos dos quedan fuera de este fix (no construyen el link de *creación* de cuenta, y no dependen de ninguna de las dos env vars retiradas), pero quedan anotados acá como evidencia de que el patrón "cada action inventa su propia forma de resolver la URL del sitio" estaba más extendido que sólo estas cuatro actions.

    Ninguna de las dos primeras (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_BASE_URL`) existía en `.env`/`.env.example` — la única variable de "URL pública de la app" que sí está documentada y configurada ahí, y que además es la que ya usa el resto de la aplicación (`features/global/components/email-templates/constants.ts` para los links de los emails, el webhook de borrado de datos de Facebook, el checkout de MercadoPago, y el OAuth de marketplace de MercadoPago — este último literalmente *tira* si falta, ver [`mercadopago-oauth.constants.ts`](../features/marketplace/constants/mercadopago-oauth.constants.ts)), es `NEXT_PUBLIC_APP_URL`. En este repo, ninguna de las dos aparecía seteada ni en `.env` ni en `.env.local` — sólo `NEXT_PUBLIC_APP_URL` lo estaba. Si en algún ambiente real (producción, un ambiente de staging nuevo, una migración de proyecto de Vercel) sólo `NEXT_PUBLIC_APP_URL` estuviera seteada — que es exactamente lo que pasaba en este repo — el link del mail de confirmación de signup y la URL de retorno de Google/Facebook OAuth habrían apuntado silenciosamente a `http://localhost:3000/auth/callback`, rompiendo por completo la confirmación de cuenta por mail y el login social en ese ambiente, sin ningún error visible que lo delate. **Corregido**: las cuatro actions (`handleSignupAction`, `handleResendSignupConfirmationAction`, `handleGoogleLoginAction`, `handleFacebookLoginAction`) ahora leen `process.env.NEXT_PUBLIC_APP_URL ?? 'https://lanzate.app'` — mismo patrón (variable + fallback al dominio real, no a `localhost`) que ya usaban `email-templates/constants.ts` y el webhook de borrado de datos de Facebook. Se retiró `DEV_BASE_URL` de [`oauth.constants.ts`](../features/auth/constants/oauth.constants.ts) (quedó sin ningún otro caller) y se actualizó su mirror en [`facebook-login.test.ts`](../features/auth/__tests__/facebook-login.test.ts). Las dos actions de "derivar del header `host`" (`handleResetPasswordRequestAction`/`handleRequestEmailChangeAction`) quedan tal como estaban — no construyen un link de creación de cuenta y no dependían de ninguna de las dos env vars retiradas, así que no eran parte de este fix puntual; quedan anotadas arriba como la misma clase de inconsistencia, por si alguna vez se decide unificar las cinco actions sobre un único mecanismo.

### Cuenta — Alcance del borrado pendiente (afecta también Tienda/Sucursal)

14. 🔴 **Contradicción real entre el gate de navegación y los chequeos de servicio.** [`deletionGate.ts`](../features/auth/utils/deletionGate.ts) (`isAllowedDuringPendingDeletion`) bloquea por **pathname**, sin mirar si el usuario logueado es dueño o empleado de esa tienda — se activa con la cookie `deletion_pending=1` del usuario, es decir, **por persona**. Todos los chequeos de servicio documentados en 1.2 (`isStoreOwnerPendingDeletionData`) son **por tienda** — miran si el *dueño de esa tienda* tiene un borrado pendiente, no si el actor logueado lo tiene. Consecuencia: un **empleado** (no dueño) que pide borrar su cuenta personal queda bloqueado de `/stores/*` (salvo `*/orders`) en **cualquier tienda donde trabaje**, incluida la de un dueño que no está borrando nada — ese dueño pierde operatividad de su empleado sin que nada lo prevenga, lo notifique, ni lo explique.

### Tienda — Cerrar tienda / Marketplace

15. 🔴 **Cerrar tienda manualmente no desconecta MercadoPago — asimetría con el cierre forzado.** Confirmado en código: `force-close-abandoned-stores.service.ts` llama a `disconnectMercadoPagoService(store.id)`; `delete-store.service.ts` (cierre manual, dueño activo) no tiene ninguna referencia a MercadoPago. Además, `findConnectionsDueForRefreshData` (el cron diario de refresh de tokens) sólo filtra por `status: 'CONNECTED'` y vencimiento — **no excluye tiendas con `deletedAt` seteado**. Resultado: una tienda cerrada a mano mantiene su conexión OAuth con la cuenta real de MercadoPago del vendedor viva y refrescándose todos los días, para siempre — superficie de seguridad innecesaria sobre una tienda inalcanzable.
16. 🟡 **Downgrade de plan no revalida los recursos existentes contra el nuevo límite.** `handle-subscription-preapproval-updated.service.ts` sólo actualiza `accountType`/`status` — si un dueño PRO con 3 tiendas baja a FREE (límite 1), las 3 siguen activas para siempre; el límite sólo se evalúa al crear un recurso nuevo. Puede ser "grandfathering" deliberado, pero no está declarado como decisión en ningún lado.

### Preguntas abiertas (no confirmadas en código, a verificar cuando se revisen Tienda/Sucursal en detalle)

17. ✅ **(Resuelto) Flujo de aceptar invitación para alguien sin cuenta todavía.** Sí están conectados: [`app/[locale]/(public)/invite/[token]/page.tsx`](../app/[locale]/(public)/invite/[token]/page.tsx) resuelve esto server-side en cada carga — si no hay sesión, busca el email de la invitación con `findUserByEmailData`; si existe cuenta, redirige a `/login?redirect=/invite/[token]`, si no, a `/signup?redirect=/invite/[token]&email=<email de la invitación>` (el signup pre-completa el campo vía `?email=`, ver 1.1 Flujo). `handleSignupAction`/el callback OAuth propagan ese `redirect` de punta a punta, así que la persona vuelve exactamente a `/invite/[token]` apenas confirma el mail o termina el login de Google — sin tener que ir a buscar el link de la invitación de nuevo. Pero este mismo mecanismo abre el hallazgo 10 de arriba (aceptar la invitación puede pasar antes que `/accept-terms`).
18. **Pedidos pagados o disputas tardías después de un force-close por abandono.** El request de borrado bloquea si hay `QUOTE`/`OPEN`, y durante los 30 días no entran pedidos nuevos — pero ¿qué pasa si llega un chargeback de MercadoPago sobre un pedido ya `COMPLETED` *después* de que la tienda se cerró por abandono? El dashboard es `NOT_FOUND` total, sin modo lectura — no está claro si el webhook de pagos maneja ese caso con gracia.
19. **Tablas de configuración no mencionadas en "qué NO se toca" al cerrar tienda** (2.2): `StoreCheckoutSettings`, `StorePosSettings`, `StoreAlertSettings`, `StoreLegalContent` no aparecen en esa lista. Probablemente inofensivo (nada las lee para una tienda cerrada), pero la lista no es exhaustiva como parece querer ser.
20. **Verificar si el patrón de bug "`branch.deletedAt` sin filtrar"** (ya corregido una vez en `get-store-inventory.data.ts`, sección 3.2) existe en un tercer lugar — vale un grep de otros `reduce`/`sum` sobre relaciones de `inventory`/`branch`.
