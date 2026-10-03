# Ciclo de vida: Cuenta, Tienda y Sucursal

> Cómo funciona **hoy** el código al crear y borrar una cuenta, una tienda y una sucursal.
> Relevado sobre la rama `feature/restyle-storefront`. Cada sección cita los archivos donde vive la lógica.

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

## 1. Cuenta

### 1.1 Crear cuenta

Hay dos caminos y ambos terminan en `createUserService`.

**A) Email + contraseña** — [handle-signup.action.ts](../features/auth/actions/handle-signup.action.ts)
1. Valida el input (`signupSchema`).
2. **Chequeo previo**: busca el email en `users` (`findUserByEmailData`) y corta con `USER_ALREADY_EXISTS` *antes* de tocar Supabase — evita crear un usuario de Auth para el caso más común de reintento (alguien que ya tiene cuenta).
3. Crea el usuario en **Supabase Auth** (`supabase.auth.signUp`), con link de confirmación hacia `/auth/callback`.
4. Crea la fila en `users` vía `createUserService` ([create-user.service.ts](../features/auth/services/create-user.service.ts)). **Si falla**, hace rollback: borra el usuario de Auth recién creado (`deleteAuthUserData`) antes de propagar el error, para que un reintento con el mismo email no quede huérfano.
5. Fire-and-forget: email de bienvenida y log `USER_SIGNUP`.

**B) OAuth (Google / Facebook)** — [app/auth/callback/route.ts](../app/auth/callback/route.ts)
1. Intercambia el `code` por sesión. A diferencia del camino A, acá Supabase **ya creó el usuario de Auth y la sesión** antes de que corra este código — no hay forma de evitarlo de antemano.
2. Busca el usuario por `supabaseId`; si no existe, llama a `createUserService` (con `displayName` tomado de la metadata del proveedor). **Si falla**, hace el mismo rollback que el camino A (`deleteAuthUserData`) y además cierra la sesión (`supabase.auth.signOut()`) — si no, quedaría una sesión activa sin cuenta detrás.
3. Mismo email de bienvenida y log. Si ya existía y no tenía `displayName`, lo sincroniza desde el proveedor.
4. Redirige: a `/profile/my-orders/claim` si hay pedidos anónimos reclamables con ese email; a `/accept-terms` si `termsAcceptedVersion === 0`; si no, a `/dashboard`.

**Qué se crea en la DB:**

| Tabla | Qué pasa |
|---|---|
| `users` | **1 fila**: `email`, `supabaseId`, `username` (ver `generateUsername` abajo), `displayName` (sólo OAuth), `termsAcceptedVersion = 0`. Todo lo demás con defaults (perfil público, flags de deleción en null/false) |
| `subscriptions` | **Nada.** No se crea suscripción al registrarse. La ausencia se interpreta como plan `FREE` (`subscription?.accountType ?? FREE`). La fila se crea recién al iniciar un checkout de suscripción ([create-subscription-checkout.service.ts](../features/billing/services/create-subscription-checkout.service.ts)) |
| `stores`, `branches` | Nada. La tienda se crea aparte |

**`username`** ([generateUsername.ts](../features/auth/utils/generateUsername.ts)): se genera a partir de la parte del email antes de `@`, saneada para cumplir las mismas reglas que la edición manual de username (3–30 caracteres, sólo `[a-zA-Z0-9_]`) — minúsculas, se sacan `.`/`+`/etc., y si queda muy corto se antepone `user`. Si ese username ya está tomado por otro email con la misma parte local (`juan@gmail.com` / `juan@hotmail.com`), `createUserService` reintenta agregando un sufijo random de 4 caracteres, hasta 5 intentos, en vez de fallar el signup.

**Re-acceptance de términos** (decisión deliberada, no un hueco): `LegalContent` guarda un `version` por documento (`TERMS`/`PRIVACY`/`COOKIES`), que sólo el equipo de Lanzate puede incrementar al republicar texto (`publishLegalContentAction`, gateado por `LANZATE_AGENTS`). El layout privado compara `dbUser.termsAcceptedVersion < termsContent.version` y redirige a `/accept-terms` si quedó atrás — re-consentimiento legal estándar, intencional. No genera loop (`/accept-terms` vive fuera de `(private)`) ni choca con el gate de borrado pendiente (ese chequeo corre primero en el layout). Contrapartida operativa a tener en cuenta: cada vez que el equipo republica los Términos, **todo** usuario activo tiene que re-aceptar en su próximo login, aunque el cambio sea menor — no es algo a resolver en código, es disciplina de cuándo bumpear la versión.

### 1.2 Borrar cuenta

El borrado es **diferido y reversible durante 30 días**. Tiene 6 etapas.

**Principio de diseño (decisión de negocio, no sugerencia)**: todo lo **reversible** se aplica el **día 0**, al pedir el borrado — apagar `storefrontEnabled`, congelar POS. Todo lo **irreversible** se difiere al **día 30**, recién cuando ya no se puede dar marcha atrás — cancelar la suscripción de MercadoPago, borrar avatar/banner, borrar el usuario de Auth, cerrar la tienda. La razón es siempre la misma: nada de eso puede deshacerse limpiamente si el dueño cancela el borrado a mitad de camino (ver Etapa 5, por qué cancelar la suscripción antes de tiempo rompería el arrepentimiento de la Etapa 2). Cualquier paso nuevo que se agregue a este flujo debería clasificarse con este mismo criterio antes de decidir en qué etapa va.

#### Etapa 1 — Solicitud ([request-deletion.action.ts](../features/profile/actions/request-deletion.action.ts))
- Requiere motivo (≥ 10 caracteres) y **re-autenticación**:
  - Usuarios con contraseña: se verifica con `signInWithPassword`.
  - Usuarios sólo-OAuth: tienen que pasar un OTP por email antes (el modal manda `OTP_VERIFIED_MARKER`).
- [`requestDeletionService`](../features/profile/services/deletion.service.ts):
  0. **Bloquea antes que nada** si cualquiera de las tiendas del usuario tiene algún pedido `QUOTE`/`OPEN` en cualquier sucursal (`hasOpenOrdersAcrossOwnedStoresData`, misma definición que bloquea el cierre manual de tienda). Cuenta completa: alcanza con que una sola tienda tenga algo pendiente para frenar todo. Cubre los dos puntos de entrada (el botón y el webhook de Facebook de abajo) porque ambos pasan por este mismo service.
  1. En **una transacción**: setea en `users` `deletionRequestedAt`, `deletionScheduledAt` (+30 días; **+2 min fuera de producción**), motivo, IP y user-agent. Resetea el estado de cancelación previo.
  2. **Apaga `storefrontEnabled`** en todas las tiendas activas del usuario que lo tuvieran prendido (para que no entren pedidos online nuevos sin dueño). Guarda los IDs de las que apagó en `UserDeletionLog.additionalData.storefrontDisabledStoreIds`.
  3. Inserta un `UserDeletionLog` con `action = 'REQUEST'`.
- Fuera de la transacción: setea cookie `deletion_pending=1` (31 días) y manda email de confirmación.

**Durante los 30 días** (gate en [proxy.ts](../proxy.ts) y en el layout privado, lógica común en [deletionGate.ts](../features/auth/utils/deletionGate.ts)): el usuario sólo puede entrar a `/profile/danger` y a `/stores/[subdomain]/orders/**`. O sea, **puede seguir cumpliendo, reembolsando o cancelando pedidos existentes**, pero no tocar configuración, productos, sucursales, empleados ni hacer ventas nuevas.

#### Etapa 2 — Cancelación (opcional) ([cancel-deletion.action.ts](../features/profile/actions/cancel-deletion.action.ts))
No pide contraseña. En una transacción: limpia todos los campos de deleción, marca `isDeletionCancelled = true`, **reactiva `storefrontEnabled` sólo en las tiendas que la solicitud había apagado** (si el dueño ya la tenía oculta por su cuenta, sigue oculta), y registra `UserDeletionLog` `CANCEL`. Borra la cookie.

#### Etapa 3 — Anonimización (cron en Postgres) ([add_deletion_cron.sql](../supabase/migrations/add_deletion_cron.sql))
La función SQL `anonymize_pending_deletions()` corre por `pg_cron` y, para cada usuario con `deletion_scheduled_at <= now()` y `is_anonymized = false`, en una sola `UPDATE`:
- `email` → `deleted-<id>@deleted.local`, `username` → `deleted_<id>`.
- Borra `deletion_reason`, `deletion_ip_address`, `deletion_user_agent`.
- **Borra el perfil público**: `display_name`, `profile_bio`, `location` → `NULL`, y apaga `profile_is_public`, `show_activity`, `show_location`, `show_liked_products`, `show_comments`. Esto es lo que evita que `/u/[username]` (que no chequea `isAnonymized`) siga mostrando nombre, bio y ubicación reales en `/u/deleted_<id>` después de anonimizar — sólo cambia la URL, no el contenido, así que hay que vaciarlo explícitamente.
- `avatar_url` / `banner_url` **no** se tocan acá: son URLs a archivos reales en Supabase Storage y el SQL no puede llamar a su API — pisar la columna sin borrar el archivo lo dejaría huérfano pero igual de público. Los maneja la Etapa 5.
- **Borra las invitaciones de empleado pendientes** (`store_invitations` con `status = 'PENDING'` y `email` igual al email actual de la cuenta) — tiene que correr **antes** de pisar el email, porque `StoreInvitation` no tiene FK al invitado, lo matchea por email. Si no se borrara, quedaría una invitación colgando apuntando a un email que queda libre para que lo registre otra persona.
- **Desactiva su membresía de empleado en tiendas ajenas** (`store_employees` con `user_id` igual al de la cuenta y `is_active = true` → `is_active = false`, `fired_at = now()`) — mismo criterio que usa `softDeleteStoreEmployeeData` cuando un dueño remueve manualmente a un empleado. Acá sí matchea por FK (`user_id`), así que no depende de correr antes o después de pisar el email.
- `is_anonymized = true`, `anonymized_at = now()`, `account_locked_until = now() + 7 años`.
- Inserta `UserDeletionLog` con `action = 'EXECUTE'`.

**Decisión de negocio — reactivar la cuenta vieja tras anonimizar es imposible:** después de la Etapa 3, `cancelDeletion` ya no aplica (el email original se perdió, pisado por `deleted-<id>@deleted.local`). Esto es sobre *recuperar la cuenta vieja* (su historial, tiendas, username) — **no** sobre si alguien puede volver a registrarse de cero con ese mismo email más adelante, que sí es posible, con un matiz de timing: la Etapa 3 (SQL puro) sólo pisa `email` en nuestra tabla `users`, nunca toca Supabase Auth, así que el usuario de Auth original sigue existiendo con el email real hasta que corre la Etapa 6. Entre la Etapa 3 y la Etapa 6, un registro nuevo con ese email fallaría del lado de Supabase (nuestro propio chequeo, `findUserByEmailData`, no lo detectaría — busca en `users.email`, que ya tiene el valor falso). Recién libre de los dos lados después de la Etapa 6, un registro nuevo crea una fila de `users` totalmente nueva (cuid distinto), sin heredar nada de la cuenta vieja (que sigue en la DB, anonimizada, bloqueada 7 años) — ni tiendas, ni pedidos, ni reviews. El flujo de "reclamar pedidos" (`/profile/my-orders/claim`) tampoco mezcla las dos cosas: sólo matchea pedidos de invitado (`userId IS NULL`), nunca el historial de una cuenta autenticada.

#### Etapa 4 — Cierre de tiendas huérfanas
`POST /api/stores/close-abandoned` (cron de Vercel, 03:30 UTC, [vercel.json](../vercel.json), protegido con `x-internal-secret` / `STORE_CLOSURE_SECRET`) cierra **todas** las tiendas activas cuyo dueño ya está anonimizado ([force-close-abandoned-stores.service.ts](../features/stores/services/force-close-abandoned-stores.service.ts)). **A diferencia del cierre manual, no bloquea por pedidos abiertos** (ya no hay dueño que los resuelva) — se mantiene así a propósito, como red de seguridad, aunque con el freeze de POS y storefront desde el día 0 (ver más abajo) en la práctica no debería llegar ningún pedido `QUOTE`/`OPEN` nuevo hasta acá.

#### Etapa 5 — Baja de suscripción y medios de perfil
Dos crons de Vercel independientes, mismo horario que la Etapa 4 (03:30 UTC, 30 min después de la anonimización) y cada uno con su propio secreto — separados a propósito para poder desplegarlos, protegerlos y observarlos sin acoplar billing con media:

- **Suscripción MercadoPago**: `POST /api/billing/cancel-anonymized-subscriptions` (`BILLING_SUBSCRIPTION_CLEANUP_SECRET`) busca toda `Subscription` en estado `AUTHORIZED`/`PAUSED` cuyo dueño ya esté anonimizado y cancela la preaprobación en MercadoPago (`PreApproval.update({ status: 'cancelled' })`), reflejando `status = CANCELLED` localmente recién si la cancelación en MP tuvo éxito ([cancel-anonymized-subscriptions.service.ts](../features/billing/services/cancel-anonymized-subscriptions.service.ts)). Corre al día 30 y no en la Etapa 1 a propósito: MercadoPago no permite "reactivar" una preaprobación cancelada, así que cancelar antes de tiempo rompería el arrepentimiento de la Etapa 2.
- **Avatar / banner**: `POST /api/profile/purge-anonymized-media` (`PROFILE_MEDIA_PURGE_SECRET`) busca usuarios anonimizados que todavía tengan `avatarUrl`/`bannerUrl`, borra el archivo del bucket correspondiente (`avatars`/`banners`) con el cliente admin de Supabase, y recién después nulea la columna en la fila ([purge-anonymized-profile-media.service.ts](../features/profile/services/purge-anonymized-profile-media.service.ts)). El orden (borrar archivo → limpiar columna) es a propósito: si falla el borrado en Storage, la columna no se limpia y el usuario queda candidato para el próximo run en vez de perder la referencia a un archivo huérfano.

Ambos siguen el mismo patrón que el cierre de tiendas: un fallo en un usuario no frena el resto del batch (se loguea y se reintenta al día siguiente).

#### Etapa 6 — Usuario de Supabase Auth
Dos caminos al mismo resultado, ambos usan `deleteAuthUserData` (`supabaseAdmin.auth.admin.deleteUser`, idempotente: si el usuario ya no existe en Auth, lo trata como éxito en vez de reintentar para siempre):
- **Navegador** (el camino rápido): `finalizeAccountDeletionAction` ([finalize-account-deletion.action.ts](../features/profile/actions/finalize-account-deletion.action.ts)) — el hook `useDeletionPoll` detecta `isAnonymized` (poll cada 30 s) y la llama. Manda el email "tu cuenta fue eliminada".
- **Cron server-to-server** (el fallback, para cuando el dueño no vuelve a abrir la app): `POST /api/profile/purge-anonymized-auth-users` (03:30 UTC, mismo horario que la Etapa 5, `AUTH_USER_PURGE_SECRET`) busca cuentas anonimizadas sin un `UserDeletionLog` con `action = 'AUTH_USER_PURGED'` y las borra ([purge-anonymized-auth-users.service.ts](../features/profile/services/purge-anonymized-auth-users.service.ts)). Ese log es lo que evita reprocesar cuentas ya purgadas por el camino del navegador — el navegador no lo escribe, así que en el caso normal el cron todavía las reintenta una vez más (no hace daño, `deleteAuthUserData` ya es idempotente) hasta que el propio cron lo deja registrado.

#### Otro punto de entrada
`POST /api/auth/facebook/data-deletion` ([route.ts](../app/api/auth/facebook/data-deletion/route.ts)): el callback obligatorio de Facebook. Valida la firma HMAC y llama al mismo `requestDeletionService` **sin pedir contraseña/OTP** (es server-to-server). Devuelve una URL de estado (`/deletion-status`) con un código de confirmación. El bloqueo por pedidos abiertos de la Etapa 1 también aplica acá (mismo service) — pero la ruta atrapa cualquier error y **igual responde 200 con `confirmation_code`**, porque el protocolo de Facebook exige confirmar siempre. O sea: si la cuenta tiene pedidos pendientes, el borrado no se agenda, pero Facebook (y el usuario, del otro lado) reciben una confirmación como si sí se hubiera agendado. Es el mismo comportamiento que ya tenía si el usuario no existía en la DB — no es nuevo, es una limitación del protocolo.

#### ¿Qué pasa si la cuenta tiene tiendas con pedidos pendientes?
**La solicitud de borrado bloquea** si cualquiera de las tiendas del usuario tiene un pedido `QUOTE`/`OPEN` (ver Etapa 1, punto 0). Eso evita que haya pedidos sin resolver al momento de pedir el borrado, pero **no evita que aparezca uno nuevo durante los 30 días de gracia**: el gate de rutas sólo restringe la navegación del *dueño*, no la de un empleado, que puede seguir vendiendo por POS sin que nada se lo impida (`storefrontEnabled` sólo bloquea pedidos *online* nuevos).

**Por eso, además del chequeo de la Etapa 1, se bloquea la creación de pedidos nuevos por POS mientras la cuenta del dueño tenga un borrado sin cancelar** — para dueño y empleados, en cualquier sucursal de esa tienda (`isStoreOwnerPendingDeletionData`, chequeado en [create-pos-order.action.ts](../features/sales/actions/create-pos-order.action.ts), justo después de `requireStoreAccessForAction`). Es una decisión deliberada: se prefirió congelar toda venta nueva durante toda la vida del borrado antes que dejar abierta la posibilidad de que un pedido quede sin dueño y sin comprador resuelto. Las acciones sobre pedidos **existentes** (pago, fulfillment, cancelación, reembolso) no tienen este chequeo y siguen funcionando con normalidad — tanto para el dueño (ya lo permitía el gate de rutas) como para los empleados (nunca estuvieron restringidos).

**Importante**: este chequeo **no** usa el mismo predicado que el gate de navegación del dueño (`isPendingDeletion` en [deletion-calculator.ts](../features/profile/utils/deletion-calculator.ts), que excluye cuentas ya anonimizadas — correcto para esa pantalla, porque después de la Etapa 3 ya no hay nada que cancelar). Si `isStoreOwnerPendingDeletionData` excluyera anonimizados de la misma forma, el bloqueo de POS **se apagaría solo** apenas corre la Etapa 3 — reabriendo exactamente la ventana que se quiere cerrar durante cualquier demora de la Etapa 4 (ver "Orden de crons" más abajo). Por eso acá la condición es sólo `deletionRequestedAt` seteado y `isDeletionCancelled = false`, sin mirar `isAnonymized`: sigue bloqueado hasta que se cancele el borrado o la tienda termine cerrándose de verdad (ahí `requireStoreAccessForAction` ya corta por `CLOSED` de todas formas).

Con esto, el caso "pedido nuevo entre el día 0 y el día 30 que queda sin resolver al cerrar" queda cerrado del todo — no sólo mitigado.

**Decisión de negocio — orden de crons:** las etapas 4, 5 y 6 (cierre de tiendas, baja de suscripción, purga de medios, purga de Auth) dependen de que la anonimización (03:00 UTC) ya haya corrido; si se atrasa, las cuatro corren recién al día siguiente. Se evaluó acortar esto (correr los 4 crons varias veces al día en vez de una sola) y se decidió **no hacerlo a propósito**: es puramente cosmético — nada queda operativamente expuesto durante esa demora. El bloqueo de POS (ver más arriba) no depende de `isAnonymized`, así que sigue activo aunque la Etapa 4 se atrase; lo único que se retrasa un día es que la suscripción, el avatar/banner y el usuario de Auth tarden un poco más en limpiarse.

#### Esquinas / huecos detectados en la cuenta
- **El cron del SQL está configurado en modo test** por defecto (cada minuto, Sección 4 activa y la de producción comentada). Hay que cambiarlo a mano en la DB de producción. Del mismo modo `GRACE_PERIOD` pasa a 2 min fuera de `NODE_ENV=production`.

---

## 2. Tienda

### 2.1 Crear tienda
[create-store.action.ts](../features/stores/actions/create-store.action.ts) → [create-store.service.ts](../features/stores/services/create-store.service.ts) → [create-store.data.ts](../features/stores/data/create-store.data.ts)

1. `requireAuth` + validación del wizard multi-paso (`createStoreMultiStepSchema`).
2. **Una sola transacción** ([create-store.service.ts](../features/stores/services/create-store.service.ts)) hace todo lo siguiente, atómicamente:
   - **Lockea la fila del usuario** (`SELECT ... FOR UPDATE` sobre `users`, mismo patrón que ya usa `computeAvailableQuantity` para no vender de más) — así, si dos creaciones del mismo usuario llegan casi juntas, la segunda espera a que la primera termine antes de leer el conteo, en vez de las dos leer "todavía no llegué al límite" al mismo tiempo.
   - **Límite por plan**: lee la suscripción (default `FREE`) y cuenta las tiendas **activas** del usuario (`deletedAt = null`; las cerradas no cuentan), ya con el lock tomado. Si alcanzó el límite: `LIMIT_REACHED_FREE` / `LIMIT_REACHED_PRO`.

     | Plan | Tiendas | Sucursales por tienda |
     |---|---|---|
     | FREE | 1 | 2 |
     | PRO | 3 | 10 |
     | ENTERPRISE | 10 | 50 |

   - Crea `stores`: `name`, `description`, `subdomain` (en minúsculas), `logoUrl`, `coverImage`, `storefrontEnabled` (default `true`), `ownerId`. Defaults: `isEnabled = true`, `taxRate = 0`.
   - Crea `branches`: **la sucursal principal** (`isMain = true`), con el **mismo nombre que la tienda** y los datos de contacto/horarios/envío del wizard. Si el wizard no trae valores, `supportsDelivery` y `supportsPickup` arrancan en `true` (distinto del default de la DB para delivery).
3. Fuera de la transacción: email `StoreCreatedEmail` y log `STORE_CREATED` (fire-and-forget).

**No se crean** filas de `StoreTheme`, `StoreCheckoutSettings`, `StorePosSettings`, `StoreAlertSettings`, `StoreLegalContent` ni `BranchPaymentMethod`: se crean on-demand (upsert) cuando el usuario las configura.

**Subdominio** (`createStoreSchema`/`createStoreMultiStepSchema`, [schemaFactory.ts](../features/stores/schemas/schemaFactory.ts)): formato `a-z0-9-`, 3–63 caracteres, y además rechaza contra una lista de reservados ([reserved-subdomains.ts](../features/subdomain/constants/reserved-subdomains.ts) — `www`, `admin`, `api`, `soporte`, `pagos`, etc.; evita que una tienda se registre con un nombre que suene oficial, o que choque con una ruta propia de la plataforma a futuro). No hay chequeo de disponibilidad en vivo mientras se escribe (sí existe para `username`) — si choca con una tienda activa, se entera recién al enviar el wizard, con la constraint `@unique` de Prisma.

**Cuenta con borrado pendiente** (evaluado, decisión deliberada de no agregar un chequeo a nivel service): `createStoreService` no revisa `deletionRequestedAt`, sólo lo hace el gate de `proxy.ts`. A diferencia del caso de POS (donde un *empleado*, nunca restringido por el gate del dueño, podía seguir vendiendo sin que nada lo impidiera) acá no hay otro actor posible — `createStoreAction` siempre usa a quien está logueado como dueño de la tienda nueva, así que el único camino para saltear esto es que el propio dueño tenga una pestaña del wizard ya abierta desde antes de pedir el borrado. Y a diferencia del gate de tienda cerrada (`requireStoreAccess`, un chequeo que corre al *renderizar* una página anidada, por lo que una Server Action puede no pasar por ahí — de ahí que sí haya hecho falta reforzarlo a nivel service), el gate de borrado pendiente vive en `proxy.ts`, un middleware que intercepta por *pathname* antes de llegar a cualquier handler — una Server Action le pega al mismo pathname que la página, así que en principio también la intercepta. Sumado a que el peor caso (una tienda de más, sin plata ni comprador de por medio) es trivialmente corregible, no se justifica el chequeo extra.

### 2.2 Borrar (cerrar) tienda
[delete-store.action.ts](../features/stores/actions/delete-store.action.ts) → [delete-store.service.ts](../features/stores/services/delete-store.service.ts) → [delete-store.data.ts](../features/stores/data/delete-store.data.ts)

Quién puede: **sólo el dueño** (`getOwnedStoreByIdData` filtra por `ownerId`; un empleado, aunque tenga permisos, recibe `NOT_FOUND`). En la UI hay que escribir el nombre exacto de la tienda para confirmar ([delete-store-button.tsx](../features/stores/components/delete-store-button.tsx)).

Dentro de una **transacción** (re-lee todo con el `tx` para evitar race conditions):
1. Si la tienda no existe → `NOT_FOUND`.
2. Si ya tiene `deletedAt` → `ALREADY_CLOSED`.
3. Si tiene **algún pedido `QUOTE` u `OPEN` en cualquiera de sus sucursales** → `HAS_OPEN_ORDERS` (*"Esta tienda tiene pedidos en curso. Esperá a que se completen o cancelen antes de cerrarla."*). Esto incluye tanto un **pedido pagado pero sin entregar** (sigue siendo "en curso" por la definición de arriba — para destrabar hay que completar el fulfillment o cancelar/reembolsar) como un **`QUOTE`/presupuesto** sin comprometer stock ni pago (hay que cancelarlo o dejarlo vencer/convertir). Es una decisión deliberada, sin escape hatch: a diferencia del cierre forzado por cuenta anonimizada (Etapa 4, 1.2), que sí ignora los pedidos abiertos porque ya no hay dueño que pueda resolverlos, acá el dueño sigue presente y con su cuenta funcionando con normalidad — no hay ninguna urgencia que justifique dejarlo saltearse la obligación, así que queda bloqueado indefinidamente hasta que lo resuelva, sin ningún timer que fuerce el cierre igual.
4. Soft-close: `deletedAt = now()`, `isEnabled = false`, `storefrontEnabled = false`, y **`subdomain` se renombra** a `{subdomain}-x-{storeId}` — libera el nombre original para que se pueda volver a registrar (ni siquiera el storefront de una tienda cerrada resuelve nunca, así que no hay nada que dependa de conservar el subdominio original en la fila). Mismo patrón que la anonimización de cuenta (`email`/`username`).
5. En la misma transacción: todas las `Branch` activas de la tienda pasan a `deletedAt = now()` ([archive-store-branches.data.ts](../features/stores/data/archive-store-branches.data.ts)); todos los `StoreEmployee` activos pasan a `is_active = false` con `fired_at = now()`; y todas las `StoreInvitation` en estado `PENDING` pasan a `CANCELLED` — [deactivate-store-employees.data.ts](../features/employees/data/deactivate-store-employees.data.ts) / [cancel-store-invitations.data.ts](../features/employees/data/cancel-store-invitations.data.ts). Mismo tratamiento que ya aplica la Etapa 4 (cierre forzado por cuenta anonimizada) — una tienda cerrada no debería dejar sucursales "activas" sueltas, ni seguir "empleando" a nadie, ni tener invitaciones que alguien pueda aceptar hacia un lugar que ya no existe.

Después: log `STORE_DELETED` y `revalidatePath('/s/<subdomain>', 'layout')` (con el subdominio **original**, capturado antes del renombre) para que la vitrina pública no siga sirviendo HTML viejo.

**Qué NO se toca**: productos, pedidos, pagos, inventario (las filas de `VariantInventory`/`ProductBatch` en sí, más allá de que ahora cuelguen de una sucursal archivada), logo/portada. Sucursales **sí** se tocan desde este fix (ver abajo) — dejaron de estar en esta lista. Lo que queda acá no se toca porque sigue existiendo para fines contables/legales, **no** porque la tienda se pueda seguir viendo (ver decisión de negocio abajo — no se puede).

**Efectos del estado "cerrada":**
- Vitrina pública: se comporta como inexistente (`NOT_FOUND`) — [get-store-public-data.service.ts](../features/stores/services/get-store-public-data.service.ts).
- Acciones de escritura que usan `requireStoreAccessForAction`: rechazadas con `CLOSED`, **incluso para el dueño** ([require-store-access.service.ts](../features/stores/services/require-store-access.service.ts)).
- Dashboard privado (`/stores/[subdomain]/*`): `NOT_FOUND` para **cualquiera**, dueño incluido — ver decisión de negocio abajo.
- Listados del dashboard y conteo de límite: la excluyen (`deletedAt: null`).
- **Es terminal**: no hay "reabrir tienda".

**Decisión de negocio — una tienda cerrada es inaccesible, ni siquiera en modo lectura:** al cerrar, el dashboard completo de esa tienda pasa a dar `NOT_FOUND` para cualquiera que intente entrar — dueño incluido, sin excepción. No existe una vista "archivada" de sólo lectura. Se aplica en dos puntos, ambos necesarios porque cubren rutas distintas: [get-store-layout-data.action.ts](../features/stores/actions/get-store-layout-data.action.ts) (el layout que envuelve **todas** las páginas bajo `/stores/[subdomain]`, primer punto de corte — ninguna página hija individual llega a ejecutarse) y [requireStoreAccess](../features/stores/services/require-store-access.service.ts) (el guard que usan las páginas individualmente, por las dudas se invoque fuera de ese layout en el futuro).

Por qué: una tienda sólo puede cerrarse si **no tiene ningún pedido abierto** (regla del punto 3 de arriba) — para cuando llega a estar cerrada, no queda nada operativo pendiente de gestionar ahí. El único valor de una vista de sólo lectura sería mirar historial (ventas pasadas, configuración vieja), y no justifica mantener viva una ruta de acceso completa a una entidad terminal. A diferencia de `isEnabled: false` (deshabilitada — reversible, el dueño **sí** sigue entrando para poder reactivarla), el cierre (`deletedAt`) no tiene vuelta atrás, así que no hay motivo para dejar una puerta entreabierta.

Nota histórica: esta regla reemplaza un diseño anterior donde la intención *era* dejar la tienda visible en modo lectura (de hecho `assertNotClosed`, usado por las acciones de escritura, tenía ese comentario explícito) — pero nunca se implementó realmente a nivel de páginas, y el renombre de `subdomain` del punto 4 (buscado por su nombre original en cada página) lo rompía por accidente de cualquier forma. Se decidió no arreglar el mecanismo para sostener esa vista, sino dar de baja la regla de negocio directamente y hacer explícito lo que ya pasaba en la práctica.

**Decisión de negocio — cerrar tienda no toca la suscripción:** cerrar una tienda no cancela ni modifica la suscripción de pago del dueño, a propósito. La suscripción es un recurso de **cuenta**, no de **tienda** — un plan PRO permite hasta 3 tiendas, ENTERPRISE hasta 10 (ver tabla en 2.1). Si cerrar una tienda cancelara la suscripción, un dueño con varias tiendas que cierra sólo una se quedaría sin plan pagado para las que le siguen funcionando. La suscripción sólo cambia de estado por dos vías, ninguna disparada por el cierre de una tienda: (1) el usuario la cancela directo en el panel de MercadoPago, reflejado acá vía el webhook `subscription_preapproval.updated` → `handleSubscriptionPreapprovalUpdated`; o (2) el usuario pide el borrado de su cuenta, y el cron de la Etapa 5 (`cancel-anonymized-subscriptions.service.ts`) la cancela al día 30. No existe una action de "cancelar suscripción" dentro de la app — sólo existe la vía MercadoPago.

**Decisión de negocio — el dueño no puede cerrar la tienda mientras tenga un borrado de cuenta pendiente:** antes era posible porque `deleteStoreService` nunca revisaba `deletionRequestedAt`/`isDeletionCancelled` del dueño, sólo el gate de rutas (`proxy.ts` + [deletionGate.ts](../features/auth/utils/deletionGate.ts)) lo frenaba, y sólo en la navegación normal — el botón vive en `/stores/[subdomain]/settings/danger`, fuera del allowlist (`/profile/danger`, `/stores/*/orders`), pero una pestaña abierta desde antes de pedir el borrado podía saltearlo igual. Se evaluó a propósito y se decidió bloquearlo: cerrar tienda es **terminal** (no hay "reabrir"), y el principio de la Etapa 1 (1.2) es diferir a día 30 todo lo irreversible, justamente para que un arrepentimiento a mitad del período de gracia (Etapa 2, cancelar el borrado) no deje nada roto. Si se permitiera cerrar en el día 10 y el dueño cancelara el borrado en el día 20, la tienda quedaría cerrada para siempre con la cuenta activa — el mismo tipo de estado inconsistente que la Etapa 2 existe para evitar. El caso de uso que motivaría permitirlo ("quiero cerrar ya, no esperar 30 días") tampoco pierde nada real: la tienda ya está con `storefrontEnabled=false` y POS congelado desde el día 0, así que de cara al público y a las ventas ya está inerte: si llega al día 30 sin cancelar, se cierra sola (Etapa 4). Si el dueño realmente quiere cerrar *esa* tienda sin tocar el resto de la cuenta, el camino es cancelar el borrado primero y cerrar después — son decisiones distintas, no hace falta mezclarlas en una sola ventana de tiempo.

Implementado reutilizando `isStoreOwnerPendingDeletionData` (antes sólo usado por POS, 1.2) — ahora acepta un `tx` opcional para leerse dentro de la misma transacción que las demás validaciones de `deleteStoreService`, cerrando la misma ventana de TOCTOU que ya evitan `ALREADY_CLOSED`/`HAS_OPEN_ORDERS`. A diferencia de ese chequeo de POS, acá no excluye ningún actor alternativo — como ya establece 2.2 arriba, `getOwnedStoreByIdData` filtra por `ownerId`, así que sólo el dueño llega a este punto; no hay empleado al que eximir.

**Fix de seguridad — `resendInvitationAction` no verificaba ownership/permiso:** [resend-invitation.action.ts](../features/employees/actions/resend-invitation.action.ts) llamaba a `requireAuth()` y después iba directo a `getStoreInvitationByIdData(invitationId)` (que no filtra por usuario, sólo por id) y ejecutaba el reenvío — sin pasar por `requireStoreAccessForAction` como sí hacen `invite-employee`, `edit-employee`, `remove-employee` y `cancel-invitation`. Cualquier usuario autenticado de la plataforma que tuviera (o adivinara) un `invitationId` ajeno podía resetear su `expiresAt` otros 7 días y disparar el reenvío del email de invitación, sin importar si pertenecía a su tienda, si tenía permisos, o si la tienda estaba cerrada — un vector de escritura no autorizada y de abuso de email (el envío queda a nombre del invitador real, no de quien ejecuta la acción). Era un descuido, no una decisión: ya corregido agregando `await requireStoreAccessForAction(invitation.storeId, dbUser.id)` antes de llamar al service, mismo patrón que `cancelInvitationAction`.

**Fix puntual — el asistente de IA podía leer y escribir sobre una tienda cerrada:** [`app/api/ai/chat/route.ts`](../app/api/ai/chat/route.ts) verificaba acceso con `getOwnedStoreByIdData(storeId, dbUserId)` — la misma función que usa `deleteStoreService` para el chequeo de ownership, que **no filtra `deletedAt`** a propósito (ese service necesita la fila sin filtrar para distinguir `NOT_FOUND` de `ALREADY_CLOSED`) — y nunca volvía a chequear el estado de la tienda. Como ninguna de las 4 funciones de datos del asistente (`listBranchesForAiData`, `listProductsForAiData`, `getStatsForAiData`, `createProductFromAiData`, `updateProductFromAiData`) pasa por `requireStoreAccessForAction`, y como en ese momento las sucursales de una tienda cerrada seguían con `deletedAt = null` (ver el fix estructural debajo), `createProductFromAiData` las encontraba vía `branch.findFirst({ where: { storeId } })` como si la tienda siguiera activa. El dueño podía seguir chateando con Lanzatito sobre una tienda cerrada — leer stats/productos/sucursales y, más grave, **crear y editar productos** ahí, saltando por completo el gate `CLOSED` que cubre el resto del dashboard. Corregido agregando un chequeo de `store.deletedAt` en la ruta, justo después de la verificación de ownership (antes de construir las tools) — devuelve `STORE_CLOSED` (404) en vez de armar el `streamText`.

**Fix estructural — cerrar tienda ahora archiva sus sucursales:** el fix puntual de arriba tapó un síntoma, no la causa — cualquier código nuevo que consultara `Branch`/`VariantInventory` por `storeId` sin pasar por `requireStoreAccessForAction` iba a pisar la misma trampa, porque `Branch.deletedAt` seguía en `null` para una tienda muerta igual que para una activa. Se resolvió de raíz: `deleteStoreService` y `forceCloseAbandonedStoresService` (Etapa 4, 1.2) ahora archivan (`deletedAt = now()`) todas las sucursales todavía activas de la tienda en la misma transacción que cierra la tienda — [archive-store-branches.data.ts](../features/stores/data/archive-store-branches.data.ts), bulk-variant de `deleteBranchData` igual que `deactivateStoreEmployeesByStoreData` lo es de `softDeleteStoreEmployeeData`. Con esto, `deletedAt = null` en una sucursal vuelve a significar únicamente "sucursal activa de verdad" — cualquier filtro futuro que se olvide de chequear la tienda padre queda protegido igual.

A diferencia del archivado manual de sucursal (3.2), **no corre resolución de stock** (transfer/discard) antes de archivar: no hay otra sucursal activa en la misma tienda a la que transferir llegado este punto, y la tienda queda completamente inaccesible después (sin vista de sólo lectura, ver decisión de negocio arriba), así que no hay ningún flujo que necesite ese stock resuelto. Las filas de `VariantInventory`/`ProductBatch` con cantidad > 0 quedan huérfanas en la sucursal archivada — mismo estado "inofensivo, no vale la pena limpiar" que ya se acepta para filas en 0 en la esquina de 3.2, sólo que ahora también aplica a stock real. Aplica a los dos paths de cierre (self-service y forzado) porque ambos comparten el mismo riesgo — de hecho el force-close es el caso más delicado: una tienda abandonada no tiene dueño que note o le importe una sucursal colgada.

---

## 3. Sucursal

### 3.1 Crear sucursal
[create-branch.action.ts](../features/stores/actions/create-branch.action.ts) → [create-branch.service.ts](../features/stores/services/create-branch.service.ts) → [create-branch.data.ts](../features/stores/data/create-branch.data.ts)

1. `requireAuth` + validación del form (`createBranchSchema`) + `storeId` obligatorio.
2. **Permiso y estado de la tienda**: `requireStoreAccessForAction(storeId, userId, 'can_manage_branches')` — dueño o empleado activo con `can_manage_branches`, **y además** rechaza con `CLOSED` si la tienda está cerrada (mismo helper que usan `products/`, `employees/`, `sales/`; antes la action no llamaba a esto, sólo el service hacía un chequeo de permiso más débil — ver huecos resueltos, sección 5). Si no hay acceso → `NOT_FOUND`/`CLOSED`. Esto además devuelve el `Store` completo, de donde sale el `ownerId` del punto siguiente.
3. **Una sola transacción** ([create-branch.service.ts](../features/stores/services/create-branch.service.ts)), con `SELECT ... FOR UPDATE` sobre la fila de la tienda primero (mismo patrón que `createStoreService`) para que dos creaciones simultáneas en la misma tienda se serialicen en vez de leer el conteo o el "¿hay principal?" al mismo tiempo:
   - Si el dueño de la tienda tiene un borrado de cuenta pendiente (sin cancelar) → `OWNER_PENDING_DELETION` (`isStoreOwnerPendingDeletionData`, ver decisión de negocio abajo).
   - **Límite por plan**: cuenta sucursales activas (`deletedAt = null`) de la tienda. El plan se toma de **la suscripción del dueño de la tienda** (`accessContext.store.ownerId`), nunca de quien ejecuta la acción — así un empleado sin suscripción propia no hace que se evalúe como `FREE` una tienda PRO, ni al revés. Mensajes distintos para FREE / PRO / ENTERPRISE.
   - Si se intenta crear como `isMain = true` y ya existe una principal → `MAIN_ALREADY_EXISTS`.
   - Inserta la fila en `branches`.
4. Log `BRANCH_CREATED`.

Crea sólo la fila de `branches`: sin inventario inicial (`VariantInventory` se crea cuando se carga stock) ni métodos de pago.

**Decisión de negocio — la primera sucursal siempre es la principal, las siguientes nunca se crean como principal, y reasignar es un toggle aparte, no un borrado:** son tres piezas separadas que juntas cubren el ciclo completo sin ningún hueco:

1. **La primera sucursal (creada junto con la tienda) es `isMain = true` siempre** — hardcodeado en `createStoreService` ([create-store.service.ts:94](../features/stores/services/create-store.service.ts)), no es opcional ni viene del wizard. Como la tienda y su sucursal principal se crean atómicamente en la misma transacción, es imposible que una tienda exista sin principal.
2. **El formulario de "crear sucursal" (adicionales) nunca expone `isMain`** — el form manda `isMain: false` siempre ([create-branch-form.ts:53](../features/stores/constants/create-branch-form.ts)), y el único lugar donde se muestra el campo (`basic-info-step.tsx`) es en modo edición, de sólo lectura. Esto es correcto, no un hueco: para cuando alguien llega a esta pantalla, la tienda **ya tiene** una principal por el punto 1, así que `createBranchService` sólo necesita poder *rechazar* un segundo intento de `isMain: true` (`MAIN_ALREADY_EXISTS`, [create-branch.service.ts:71-78](../features/stores/services/create-branch.service.ts)) — nunca necesita auto-asignarlo, porque el caso "esta es la primera sucursal" es estructuralmente inalcanzable por este camino. Dos invariantes lo garantizan: una tienda nunca se crea sin su principal (punto 1), y nunca puede volver a 0 sucursales activas una vez creada (`CANNOT_DELETE_LAST`, 3.2).
3. **Reasignar cuál es la principal es un toggle de un click, no requiere borrar nada**: `setMainBranchService` ([set-main-branch.service.ts](../features/stores/services/set-main-branch.service.ts)) promueve cualquier sucursal activa a principal y degrada la anterior atómicamente, expuesto en la UI como el botón "★ Marcar como principal" ([branch-set-main-button.tsx](../features/stores/components/branch-set-main-button.tsx)) en cada tarjeta de sucursal no-principal. El borrado (3.2, flujo B) es un camino *alternativo* para cuando además de reasignar querés archivar la vieja — no el único camino para reasignar.

### 3.2 Borrar (archivar) sucursal
Hay **dos servicios**, según la sucursal sea principal o no. Ambos con el mismo diálogo en la UI ([delete-branch-dialog.tsx](../features/stores/components/delete-branch-dialog.tsx)), que consulta el contexto fresco al abrirse y muestra el paso correspondiente: `lastBranch` / `hasOpenOrders` / `chooseMain` / `warning` / `stock`.

#### A) Sucursal NO principal — [delete-branch.service.ts](../features/stores/services/delete-branch.service.ts)
Permiso y estado de la tienda: `requireStoreAccessForAction` (dueño o empleado con `can_manage_branches`, rechaza `CLOSED` si la tienda está cerrada) — gatea en la action, el service ya no verifica acceso por su cuenta. Dentro de **una transacción**:
1. Si la tienda tiene **1 sola sucursal activa** → `CANNOT_DELETE_LAST`.
2. Si no se encuentra entre las activas → `NOT_FOUND`.
3. Si es la principal → `CANNOT_DELETE_MAIN` (hay que usar el flujo B).
4. Si tiene **pedidos `QUOTE`/`OPEN`** → `HAS_OPEN_ORDERS` (*"Esta sucursal tiene pedidos en curso (sin completar). Esperá a que se completen o cancelen antes de archivarla."*). Motivo: sus `InventoryReservation` apuntan a filas de `VariantInventory` que estamos por mover o borrar.
5. Si el dueño de la tienda tiene un borrado de cuenta pendiente (sin cancelar) → `OWNER_PENDING_DELETION` (ver decisión de negocio abajo).
6. **Stock**: si existe alguna fila de inventario con `quantity > 0` y no vino `stockResolution` → `STOCK_RESOLUTION_REQUIRED`. Con resolución:
   - **`transfer`** a otra sucursal activa (si el destino no existe o es la misma → `INVALID_DESTINATION_BRANCH`): por cada variante hace `upsert` en el destino sumando cantidades (conserva `lowStockThreshold` si es fila nueva), borra las filas del origen, y **reasigna todos los `ProductBatch`** (lotes con vencimiento) al destino.
   - **`discard`**: borra todas las filas de `VariantInventory` de la sucursal, y pone `quantity = 0` en sus `ProductBatch` (mismo criterio que ya usa el schema para "lote agotado, se mantiene por auditoría" — no se borran, para no perder fecha de vencimiento/código del lote).
7. Soft-archive: `deletedAt = now()`.

Después: log `BRANCH_DELETED` + revalidate.

#### B) Sucursal PRINCIPAL — [transfer-main-and-delete-branch.service.ts](../features/stores/services/transfer-main-and-delete-branch.service.ts)
Se elige otra sucursal para que sea la nueva principal. Mismas validaciones y mismo manejo de stock que A, con estas diferencias:
- Nueva principal igual a la actual → `NEW_MAIN_SAME_AS_CURRENT`.
- La sucursal a borrar **tiene que ser la principal** (si no → `CANNOT_DELETE_MAIN`, mensaje reutilizado), y la nueva principal debe estar entre las activas.
- Con todo validado, **primero** setea `isMain = true` en la nueva, y luego mueve el stock y archiva la vieja. Todo en una sola transacción: si algo falla, no queda la tienda sin principal.

**Qué sobrevive al archivado**: `Order`, `OrderPayment`, `OrderFulfillment`, `InventoryMovement` siguen apuntando a la sucursal archivada. Pero una sucursal archivada **ya no recibe operaciones nuevas**: POS, pedidos de la vitrina, ajustes de inventario y alta de lotes filtran por `deletedAt: null`.

**Fix de consistencia — filas de inventario en 0 quedan huérfanas en la sucursal archivada:** `deleteBranchService` decide si pedir resolución de stock con `stockRows.some((row) => row.quantity > 0)` ([delete-branch.service.ts:52](../features/stores/services/delete-branch.service.ts)) — una sucursal con filas de `VariantInventory` pero todas en `quantity = 0` (normal: un producto que se vendió hasta agotarse, la fila no se borra sólo por llegar a cero) da `hasStock = false`, igual que una sucursal que nunca tuvo inventario cargado. No pide `stockResolution`, y por lo tanto nunca llama a `transferBranchInventoryData` ni a `discardBranchInventoryData` — esas filas en 0 quedan colgando de la sucursal archivada para siempre.

Era inofensivo hoy, pero por coincidencia aritmética, no por diseño: `getStoreInventoryData` ([get-store-inventory.data.ts](../features/products/data/get-store-inventory.data.ts)) traía **todas** las filas de `VariantInventory` de cada variante sin filtrar por `branch.deletedAt`, y aunque la UI (`inventory-list-container.tsx`) sólo pinta columnas por sucursal a partir de la lista ya filtrada de sucursales activas (así que una fila huérfana nunca encuentra dónde mostrarse), el total de stock sí suma `variant.inventory.reduce((sum, inv) => sum + inv.quantity, 0)` sobre **todas** las filas devueltas, huérfanas incluidas. Daba el número correcto sólo porque lo huérfano siempre era cero — exactamente el mismo patrón de "parece seguro por una invariante externa, no porque el código la verifique" que ya se resolvió de raíz para el cierre de tienda (más abajo, y 2.2). Corregido agregando `where: { branch: { deletedAt: null } }` al include de `inventory` en `getStoreInventoryData` — ahora el total queda correcto por filtro explícito, no por casualidad, y sigue correcto aunque alguna vez quede stock real (no cero) huérfano en una sucursal archivada.

**Fix de seguridad — se podía archivar la sucursal donde un pedido todavía tenía el retiro pendiente:** `OrderFulfillment.branchId` puede ser distinto de `Order.branchId` — pasa en un pedido `PICKUP` con `pickupBranchId` explícito distinto de la sucursal donde se registró la venta ([create-order-fulfillments.data.ts:34-35](../features/sales/data/create-order-fulfillments.data.ts)): el stock se descuenta/reserva en `Order.branchId`, pero el retiro pendiente vive en `OrderFulfillment.branchId`. El chequeo que bloquea archivar una sucursal con pedidos en curso, `hasOpenOrdersAtBranchData`, filtraba **sólo** por `Order.branchId` — así que archivar la sucursal de **retiro** (la de `OrderFulfillment.branchId`) nunca se bloqueaba, porque para ese chequeo esa sucursal tenía cero pedidos abiertos (el pedido "pertenecía" a la otra). Resultado: se podía archivar justo la sucursal donde un cliente todavía tenía que ir a buscar algo ya pagado, sin ningún aviso — el `OrderFulfillment` quedaba apuntando para siempre a una sucursal que ya no existe operativamente. Corregido agregando el chequeo por la relación `fulfillments` además de `branchId` directo ([has-open-orders-at-branch.data.ts](../features/stores/data/has-open-orders-at-branch.data.ts)) — cubre los dos flujos de archivado (A y B, 3.2) porque ambos llaman a esta misma función.

**Fix de seguridad — ventana de carrera entre archivar una sucursal y crear una venta nueva ahí:** `deleteBranchService`/`transferMainAndDeleteBranchService` leen `hasOpenOrdersAtBranchData` y recién después escriben `deletedAt` — ambos pasos en la misma transacción, pero sin ningún lock sobre la fila de la sucursal. Del otro lado, `createPosOrderTransaction` (`pos-order-transaction.service.ts:85`) leía la sucursal con un `SELECT` plano (`branch.findUnique({ where: { id: branchId, deletedAt: null } })`), en su propia transacción separada. Bajo MVCC de Postgres, un `SELECT` sin lock **nunca espera** por el lock de otra transacción — lee directo el último estado comiteado. Secuencia real posible: (1) el archivado lee "0 pedidos abiertos" (cierto en ese instante); (2) *antes de que comitee*, llega una venta por POS a esa misma sucursal, lee `deletedAt: null` (todavía cierto), crea el pedido `OPEN`, comitea; (3) el archivado comitea — la sucursal queda archivada con un pedido `OPEN` flamante apuntándole, el mismo problema que el bug de `OrderFulfillment.branchId` de arriba, pero por timing en vez de por campo mal chequeado. No es sólo teórico: una tienda con empleados vendiendo por POS mientras el dueño gestiona sucursales desde otro lado hace que esta ventana, aunque corta, sea alcanzable.

Corregido con el mismo patrón de lock que ya usan `createStoreService`/`createBranchService` para el límite de plan: `deleteBranchService` y `transferMainAndDeleteBranchService` ahora toman `SELECT ... FOR UPDATE` sobre la fila de la sucursal **antes** del chequeo de pedidos abiertos, y `createPosOrderTransaction` cambió su lectura a `SELECT ... FOR SHARE` sobre la misma fila — `FOR SHARE` y `FOR UPDATE` sí se bloquean mutuamente en Postgres, así que ahora quien llegue segundo espera a que el primero comitee en vez de leer un estado ya obsoleto.

**Decisión de negocio — no se pueden crear ni archivar sucursales mientras el dueño tenga un borrado de cuenta pendiente:** antes no había ninguna validación a nivel service; sólo el gate de rutas (`proxy.ts` + `deletionGate.ts`) impedía llegar a la pantalla de sucursales — y sólo para el dueño. Esto es justo el caso que la sección 7 (Hallazgo principal) dejó marcado sin resolver: a diferencia de "crear tienda" (sólo el dueño puede ejecutarlo, autolimitado, peor caso trivial), crear/archivar sucursal admite a un **empleado** con `can_manage_branches` como actor — el mismo patrón de riesgo que ya motivó el fix de POS (1.2). El empleado nunca estuvo restringido por el gate de rutas del dueño, y mientras tanto el dueño ni siquiera puede entrar a la pantalla de sucursales para darse cuenta — queda "ciego" justo cuando alguien más puede seguir actuando.

Se bloquearon **crear** (`createBranchService`) y **archivar**, ambos flujos (`deleteBranchService` / `transferMainAndDeleteBranchService`) — reusando `isStoreOwnerPendingDeletionData`, el mismo helper de POS y de cierre de tienda. Archivar es el caso más claro (irreversible en la práctica: stock transferido/descartado, sin "reabrir sucursal" — mismo razonamiento que bloquear el cierre de tienda, 2.2); crear una sucursal de más sería trivialmente corregible por sí sola, pero se bloqueó igual porque el riesgo real acá es el actor (empleado sin supervisión), no la reversibilidad de la acción en sí. **No** se tocó `updateBranchService` (editar nombre/horarios/contacto) ni `setMainBranchService` (promover/degradar principal) — ninguno de los dos borra ni crea nada, mismo criterio que deja abiertas las acciones sobre pedidos existentes durante la gracia.

---

## 4. Cómo se relacionan (cascadas)

```
Cuenta (users) ── solicita borrado (bloqueado si hay pedidos QUOTE/OPEN) ──► [30 días] ──► anonimizada (cron SQL, 03:00 UTC)
   │                                          (pisa email/username/perfil público, borra invitaciones pendientes)         │
   │ apaga storefrontEnabled al solicitar                                                                                 ├──► cron 03:30: cierra tiendas huérfanas (SIN chequear pedidos abiertos)
   │                                                                                                                      ├──► cron 03:30: cancela suscripción MercadoPago
   │                                                                                                                      ├──► cron 03:30: purga avatar/banner de Storage
   ▼                                                                                                                      └──► cron 03:30: purga usuario de Supabase Auth
Tienda (stores) ── cierre manual (dueño) ──► soft-close, bloqueado por QUOTE/OPEN
   │
   ▼
Sucursal (branches) ── archivado ──► soft-archive; bloqueado por última/principal/QUOTE/OPEN
```

Nota sobre FKs: en el schema, `Store → User`, `Branch → Store` y `Order → Store/Branch` tienen `onDelete: Cascade`. Como **nunca se hace `DELETE` físico** en estos flujos, esas cascadas hoy no se ejecutan; son una red de seguridad (un `DELETE` directo en la DB sí arrastraría todo).

## 5. Tareas operativas pendientes (no es código — acciones tuyas)

1. **Cron de anonimización en modo test** por defecto en el SQL ([add_deletion_cron.sql](../supabase/migrations/add_deletion_cron.sql), Sección 4 activa, Sección 3 de producción comentada) — correr el bloque de producción a mano en el SQL Editor de Supabase y des-programar el de test (`SELECT cron.unschedule('anonymize-deletions-test');`) antes de ir a producción.

---

## 6. Marketplace con split payments

**Estado: implementado (plan en `C:\Users\spame\.claude\plans\swirling-wibbling-cherny.md`).** Cada tienda conecta su propia cuenta de MercadoPago por OAuth; los pedidos pagados por MercadoPago en el checkout online se cobran directo a esa cuenta (menos la comisión de la plataforma), no a la cuenta única de la app. `BranchPaymentMethod.aliasMp`/`qrImageUrl` (alias/QR manual, sólo POS) no se tocó — es un mecanismo aparte que sigue igual.

### Dónde vive
- **Schema**: `StoreMercadoPagoConnection` (1:1 con `Store`, mismo patrón que `StoreCheckoutSettings`) + enum `MpConnectionStatus` (`PENDING`/`CONNECTED`/`NEEDS_REAUTH`/`DISCONNECTED`).
- **Feature nueva `features/marketplace/`**: cifrado de tokens (`utils/token-encryption.ts`, AES-256-GCM), `state` de OAuth firmado por HMAC (`utils/connect-state.ts`), config de MP por token de vendedor (`utils/get-mercadopago-config-for-token.ts`, sin singleton — a diferencia de `getMercadoPagoConfig()` de billing), comisión por plan (`constants/commission.constants.ts` — **porcentajes placeholder**, ajustar con el negocio), servicios de connect/disconnect/refresh/status.
- **Rutas nuevas**: `GET /api/marketplace/mercadopago/callback` (destino del redirect OAuth) y `POST /api/marketplace/mercadopago/refresh-tokens` (cron diario 04:00 UTC, `x-internal-secret`/`MP_TOKEN_REFRESH_SECRET`, renueva tokens antes de que venzan).
- **UI**: tarjeta "MercadoPago" en `/stores/[subdomain]/settings/payments` (`features/marketplace/components/mercadopago-connect-card.tsx`) — conectar/desconectar/estado de verificación.
- **Checkout** (`create-mp-bricks-preference.action.ts`): la `Preference` se crea con el token del vendedor (`getMercadoPagoConfigForToken`) + `marketplace_fee` calculado del plan del dueño (`resolveSellerCheckoutCredentialsService`). Si la tienda no está conectada, MercadoPago directamente no aparece como opción (`get-storefront-payment-methods.data.ts` lo filtra) — no hay fallback a la cuenta única.
- **Webhook de pedidos** (`app/api/mercadopago/webhooks/orders/route.ts` → `process-mp-order-payment-webhook.service.ts`): resuelve la tienda por el `user_id` (collector) que MercadoPago agrega como query param en la notificación, y usa el token de esa tienda para pedir el detalle del pago. Si no hay `user_id` o no matchea ninguna conexión, cae al token de plataforma (sólo pensado para pedidos en vuelo de antes del corte) y lo loguea.
- **Borrado de cuenta**: al cerrar una tienda huérfana (Etapa 4), `forceCloseAbandonedStoresService` también desconecta su `StoreMercadoPagoConnection` si tenía una activa.

### Punto de mayor incertidumbre
Que MercadoPago efectivamente mande `?user_id=<collector_id>` en la query string de la URL de notificación para apps marketplace (no confirmado contra sandbox real, sólo contra el comportamiento documentado/esperado del SDK). **Verificar esto apenas haya credenciales de test** — si el comportamiento real difiere, el routing del webhook (`handleMpOrderPaymentWebhookService`/`processMpOrderPaymentWebhookService`) es el lugar a ajustar.

### Pendiente del usuario (fuera de código)
Generar y cargar en Vercel: `MP_MARKETPLACE_CLIENT_ID`, `MP_MARKETPLACE_CLIENT_SECRET` (dashboard de MercadoPago, confirmar Marketplace habilitado), `MP_TOKEN_ENCRYPTION_KEY` (`openssl rand -base64 32`), `MP_TOKEN_REFRESH_SECRET`. Sin esto el flujo de conexión no funciona (falla con error claro, no silenciosamente).

### Explícitamente fuera de esta primera versión
- Reembolso automático vía token del vendedor (`createOrderRefundService` sigue siendo sólo contable) — ya no hace falta para el caso de borrado de cuenta: con el bloqueo de POS durante la gracia (ver sección 1.2, Etapa 1), no puede aparecer un pedido nuevo sin resolver en ese escenario. Seguiría haciendo falta si en el futuro se quiere automatizar reembolsos por otros motivos (ej. disputas, cancelaciones masivas).
- POS con MercadoPago programático (confirmado fuera de alcance — el vendedor no puede loguearse a MP desde la PC del local).
- `create-mercadopago-order-checkout.service.ts`/`.action.ts` (Checkout Pro redirect) — código muerto preexistente, no se tocó.

---

## 7. Hallazgos de una relectura completa (detectados, sin implementar)

Pasada de auditoría sobre todo el documento + el código actual, buscando específicamente lo que quedó disperso en vez de resuelto, y cosas no detectadas antes.

### Hallazgo principal: "cuenta con borrado pendiente" sólo se frenaba en el gate de rutas, nunca en el service/action — en gran parte resuelto

**Estado por caso** (detalle de cada uno más abajo):

| Caso | Estado |
|---|---|
| POS (crear pedido) | ✅ Resuelto — ya estaba resuelto antes de esta sesión, fue el caso que motivó este hallazgo |
| Crear tienda | ✅ Evaluado, decisión explícita: no bloquear |
| Cerrar tienda | ✅ Resuelto |
| Crear/archivar sucursal | ✅ Resuelto |
| Editar sucursal / promover principal | ✅ Evaluado, decisión explícita: no bloquear |
| `employees/` / `products/` | ✅ Resuelto |

Esto aparecía mencionado suelto en **al menos 3 lugares** del documento (crear tienda 2.1, cerrar tienda 2.2, borrar sucursal 3.2) como "no hay validación en el servicio, sólo el gate de rutas" — nunca se había consolidado en un único hallazgo. Causa raíz: `requireAuth` ([require-auth.ts](../features/auth/utils/require-auth.ts)) — el punto de entrada que usa prácticamente **toda** action del código — no chequea `deletionRequestedAt`/`isDeletionCancelled` en ningún punto. Lo único que existe es el gate de `proxy.ts` + el layout privado ([deletionGate.ts](../features/auth/utils/deletionGate.ts)), que bloquea **navegación** a cualquier página fuera de `/profile/danger` y `/stores/*/orders`.

Por qué esto importa: el propio código ya reconoce que un gate de página **no alcanza** para parar una mutación — es literalmente la razón que da el comentario de `assertNotClosed`/`DISABLED` en [require-store-access.service.ts](../features/stores/services/require-store-access.service.ts): *"mirrors the dashboard layout gate so a disabled store can't be mutated via a stale tab or a direct action call, even though its UI is locked out"*. Para tiendas deshabilitadas/cerradas, ese razonamiento sí se tradujo en un chequeo a nivel service. Para "mi cuenta tiene un borrado pendiente", `requireAuth` nunca lo aplicó — y sigue sin aplicarlo hoy, a propósito (ver "por qué no es un fix de una línea" abajo). Lo que sí cambió en esta sesión es que los services puntuales donde correspondía (POS, cerrar tienda, sucursal) ahora agregan su propio chequeo selectivo, caso por caso — ver el detalle debajo.

**Por qué no es un fix de una línea**: no se puede agregar sin más a `requireAuth` (que usa literalmente toda action), porque **tiene que seguir permitiendo** las acciones de `/stores/*/orders` (reembolsar, cancelar, completar fulfillment) — ésas están permitidas a propósito durante los 30 días. Hace falta un chequeo selectivo, no un bloqueo ciego en `requireAuth`.

**Ya se resolvió un primer caso concreto** (el que motivó este hallazgo): la creación de pedidos nuevos por POS ahora bloquea para dueño y empleados si el dueño de la tienda tiene un borrado pendiente (`isStoreOwnerPendingDeletionData`, en `create-pos-order.action.ts` — ver 1.2).

**Se evaluó explícitamente "crear tienda" y se decidió no agregarle el mismo chequeo** (ver 2.1): a diferencia de POS, ahí no hay actor alternativo (siempre crea el dueño, nunca un empleado en su nombre), y el gate que lo cubre (`proxy.ts`, a nivel pathname) es más robusto que el gate anidado de tienda cerrada — no el mismo caso.

**Se evaluó explícitamente "cerrar tienda" y, a diferencia de "crear tienda", sí se decidió agregarle el chequeo** (ver 2.2): tampoco hay actor alternativo acá (sólo el dueño llega a `deleteStoreService`), pero el motivo para bloquear no es el riesgo de actor — es que cerrar tienda es terminal, y permitirlo en plena ventana de gracia contradice el principio de la Etapa 1 de diferir lo irreversible a día 30. `deleteStoreService` ahora reusa `isStoreOwnerPendingDeletionData` dentro de su transacción.

**Se evaluó "crear/archivar sucursal" y, como con POS, se decidió agregarle el chequeo** (ver 3.1/3.2): admite un empleado como actor (`can_manage_branches`) — el mismo patrón de riesgo que POS, no el de "crear tienda" — así que se bloqueó tanto crear como archivar, reusando `isStoreOwnerPendingDeletionData`. Editar sucursal y promover/degradar principal quedaron deliberadamente afuera: no crean ni borran nada.

Quedan sin evaluar de la misma forma las actions de `employees/`/`products/` — pero yendo a evaluarlas aparece un problema previo, más grave, que hay que resolver antes de que el chequeo de borrado pendiente tenga sentido ahí. Ver el hallazgo siguiente.

### Hallazgo nuevo: en `employees/` y `products/`, el control de acceso está roto en varias direcciones distintas

Al ir a extender el chequeo de borrado pendiente a `employees/`/`products/` (mismo criterio que POS/sucursales: ¿admite un empleado como actor?), hizo falta primero establecer **quién puede ejecutar cada action hoy** — y ahí aparece un problema de control de acceso mucho más serio y completamente independiente del borrado de cuenta. Se auditaron los 24 archivos de `features/employees/actions/` + `features/products/actions/` (100% de ambas carpetas). Cinco categorías distintas, por severidad:

**C) Lecturas sin autenticación en absoluto — RESUELTO.** Las 6 actions tenían cero chequeo, cualquiera (ni siquiera logueado) podía llamarlas:
- [`get-inventory.action.ts`](../features/products/actions/get-inventory.action.ts) `(variantId, branchId)` — fila de inventario cruda. Fix: `requireAuth` + resuelve `storeId` desde `branchId` vía `getBranchWithStoreData` + `requireStoreAccessForAction`.
- [`get-inventory-status.action.ts`](../features/products/actions/get-inventory-status.action.ts) `(variantId, branchId)` — estado + cantidad + umbral. Mismo fix (es dead code, sin ningún caller hoy, pero igual quedaba expuesta como server action callable).
- [`get-product-by-id.action.ts`](../features/products/actions/get-product-by-id.action.ts) `(productId)` — producto completo con **todas** las relaciones admin (`ProductWithAllRelations`), sin filtro de `status` (incluiría borradores). Fix: `requireAuth` + `requireStoreAccessForAction(product.storeId, ...)` después de traer el producto (también dead code hoy, sin callers).
- [`get-products.action.ts`](../features/products/actions/get-products.action.ts) `(filters)` — `filters.storeId` es parámetro del caller. **Caso especial**: esta action es dual-use — la vitrina pública (`storefront-home.tsx`, `featured-products-section.tsx`, `app/.../s/[subdomain]/products/page.tsx`) también la llama, siempre con `status: 'ACTIVE'`, sin auth, a propósito (misma política que `get-product-by-slug.action.ts`). Fix: sólo exige `requireAuth`+`requireStoreAccessForAction` cuando `filters.status !== 'ACTIVE'` — cualquier otro valor (sin filtro, `DRAFT`, `ARCHIVED`) requiere pertenecer a la tienda; `status: 'ACTIVE'` sigue siendo público, sin cambiar el comportamiento de la vitrina ni de la búsqueda de POS (que también pide sólo `ACTIVE`).
- [`get-store-inventory.action.ts`](../features/products/actions/get-store-inventory.action.ts) `(storeId)` — stock exacto por sucursal y variante de cualquier tienda (el mismo que se tocó para el fix de `branch.deletedAt` más arriba — ese fix no incluía autenticación, porque no había ninguna que preservar). Fix: `requireAuth` + `requireStoreAccessForAction`.
- [`get-variant-by-barcode.action.ts`](../features/products/actions/get-variant-by-barcode.action.ts) `(barcode, storeId)` — incluye `cost` (costo mayorista). Fix: `requireAuth` + `requireStoreAccessForAction`.

Ninguno de los 6 fixes pide un permiso granular específico (`can_manage_stock`, etc.) — eso es tema de (A)/(B); acá sólo se exige pertenecer a la tienda, igual que el resto de las lecturas ya bien protegidas. Ningún caller existente se rompe: los 2 dead-code no tenían callers, y los demás ya corrían siempre desde un contexto autenticado y dueño/empleado de la tienda correspondiente (confirmado revisando cada call site antes del fix).

*Legítimamente públicas, no son bug:* `get-product-by-slug.action.ts`/`get-product-reviews.action.ts` — storefront, ya filtran por `ACTIVE`/aprobado. (Nota aparte, fuera de alcance: `get-product-by-slug.action.ts` no chequea `storefrontEnabled` como sí lo hace `get-store-public-data.service.ts` — un producto sigue siendo alcanzable por URL directa aunque el dueño haya ocultado la vitrina. Pre-existente, no introducido por este fix.)

**D) Autenticado, pero sin verificar relación usuario↔tienda — fuga cross-tenant entre cualquier par de usuarios de la plataforma — RESUELTO.**
[`get-product-for-edit.action.ts`](../features/products/actions/get-product-for-edit.action.ts) y [`get-variant-for-edit.action.ts`](../features/products/actions/get-variant-for-edit.action.ts) llamaban a `checkProductOwnershipData(productId, storeId)` / `checkVariantOwnershipData(variantId, storeId)` ([product-queries.data.ts](../features/products/data/product-queries.data.ts)) — estas sólo verifican que el producto/variante pertenezca al `storeId` dado, **nunca reciben `userId`**. Con `requireAuth()` sólo confirmando "hay alguien logueado" (cualquier usuario de toda la plataforma, no necesariamente relacionado con esa tienda), cualquiera podía pedir el formulario de edición completo (costo, precios, atributos) de un producto de una tienda ajena, con un `productId`+`storeId` coincidentes cualesquiera.

Fix: agregado `requireStoreAccessForAction(storeId, dbUser.id)` antes del chequeo de ownership, en las dos actions — mismo patrón que ya usaba correctamente [`update-variant.action.ts`](../features/products/actions/update-variant.action.ts) (que llama a `requireStoreAccessForAction` **antes** de su propio `checkVariantOwnershipData`, línea 31-34). `checkProductOwnershipData`/`checkVariantOwnershipData` en sí no se tocaron — siguen sirviendo para lo que ya hacían bien (confirmar que el producto/variante pertenece a esa tienda), ahora detrás de un gate que primero confirma que el usuario pertenece a esa tienda.

Se revisaron los otros 3 callers de estas dos funciones de datos antes de tocar nada: `delete-product.action.ts` y `duplicate-product.action.ts` ya llaman `requireStoreAccessForAction` antes de sus respectivos services (que a su vez llaman `checkProductOwnershipData`) — nunca estuvieron expuestos. Sólo las 2 actions de arriba carecían del chequeo.

**A) Demasiado permisivo — cualquier empleado activo, sin mirar su permiso específico (riesgo de escalación de privilegios) — RESUELTO.**
[`invite-employee.action.ts`](../features/employees/actions/invite-employee.action.ts), [`edit-employee.action.ts`](../features/employees/actions/edit-employee.action.ts), [`remove-employee.action.ts`](../features/employees/actions/remove-employee.action.ts), [`cancel-invitation.action.ts`](../features/employees/actions/cancel-invitation.action.ts) y [`resend-invitation.action.ts`](../features/employees/actions/resend-invitation.action.ts) llamaban todos a `requireStoreAccessForAction(storeId, dbUser.id)` **sin pasar el tercer parámetro** (`requiredPermission`). Sin ese parámetro, `assertActionAccess` no filtra por permiso — pasaba cualquier empleado activo, sin importar sus flags. Esto era **escalación de privilegios real, no hipotética**: un empleado con `can_manage_employees: false` podía invitar a alguien nuevo marcando `can_manage_employees: true` / `can_manage_store: true` en el formulario de invitación — otorgándose de hecho (a través de un cómplice, o de una segunda cuenta propia) acceso de nivel dueño.

Mismo patrón en `products/`: [`update-product.action.ts`](../features/products/actions/update-product.action.ts), [`delete-product.action.ts`](../features/products/actions/delete-product.action.ts), [`bulk-update-products.action.ts`](../features/products/actions/bulk-update-products.action.ts), [`duplicate-product.action.ts`](../features/products/actions/duplicate-product.action.ts) y [`update-variant.action.ts`](../features/products/actions/update-variant.action.ts) — mismo `requireStoreAccessForAction` sin permiso. Cualquier empleado activo podía editar, borrar o duplicar productos sin tener `can_update_products`/`can_create_products`.

**Fix**: se agregó el tercer parámetro a los 10 — `'can_manage_employees'` en los 5 de `employees/`; `'can_update_products'` en `update-product`/`delete-product`/`bulk-update-products`/`update-variant`; `'can_create_products'` en `duplicate-product` (duplicar crea un producto nuevo). El dueño nunca se ve afectado (`assertActionAccess` siempre deja pasar `isOwner`, el permiso sólo se evalúa para empleados) — ningún flujo de dueño cambia.

Verificación de impacto antes de aplicar: en `employees/`, la página entera (`app/.../operations/employees/page.tsx:40-45`) ya hacía `notFound()` para cualquier empleado sin `can_manage_employees` — este fix sólo cierra el mismo gap "pestaña vieja / llamada directa" ya resuelto para tienda cerrada, ningún flujo legítimo se ve afectado porque esos empleados nunca podían llegar a la pantalla de todos modos.

En `products/` el caso es distinto y vale la pena dejarlo explícito: la página de detalle/edición de un producto individual (`app/.../products/[productId]/page.tsx`) **no tiene gate de permiso propio** — cualquier empleado miembro de la tienda puede navegar ahí (sólo la página de *lista* exige `can_create_products` para entrar, ver 2.1/hallazgo B). Los botones de editar/borrar/duplicar tampoco están gateados a nivel componente. Esto significa que un empleado con, por ejemplo, `can_create_products: true` pero `can_update_products: false` **va a seguir viendo el botón de guardar, pero ahora va a fallar al hacer click** — antes no fallaba porque nada lo chequeaba. No es una regresión de un flujo que debía funcionar (el permiso dice explícitamente que no debería poder editar), pero es una inconsistencia de UX pre-existente que este fix hace más visible en vez de resolverla. Pendiente como nice-to-have: gatear también esos botones/la página de detalle por `can_update_products`, igual que ya hace la página de lista con `can_create_products`.

**B) Demasiado restrictivo — sólo el dueño, ignorando el permiso que el propio dueño le otorgó al empleado — RESUELTO.**
- `createProductService` usaba `getOwnedStoreByIdData(input.storeId, userId)` — filtraba por `ownerId`. Un empleado con `can_create_products: true` no podía crear productos.
- `updateInventoryService` chequeaba `variant.product.store.ownerId !== userId` y `branch.store.ownerId !== userId` (dos veces) — ignoraba `can_manage_stock`.
- `transferInventoryService` — mismo chequeo `ownerId`, tres veces (variante, sucursal origen, sucursal destino) — ignoraba `can_manage_stock`.
- `deleteVariantService` usaba `getOwnedStoreBySubdomainData(subdomain, userId)` — mismo patrón.
- `delete-product-by-subdomain.action.ts` — mismo patrón directo en la action.
- `update-bundle.service.ts` y `delete-bundle.service.ts` — chequeaban `bundle.store.ownerId !== userId`.
- Seis lecturas admin — `get-product-admin-detail`/`-info`/`-variants`/`-images`, `get-variant-admin-detail`, `get-product-sales-stats` — todas usaban `getOwnedStoreBySubdomainData`.

**Por qué (A)/(B) no eran una decisión de negocio, eran un bug — evidencia concreta:**
1. La UI **ya trataba estos permisos como el gate real**, en ambas direcciones: `store-admin-sidebar.tsx` oculta "Agregar empleado" y la sub-nav de empleados sin `can_manage_employees` (líneas 131, 208, 227), y oculta las secciones de productos/stock sin `can_create_products`/`can_update_products`/`can_manage_stock` (líneas 121-123, 213) — mismo criterio en `store-side-nav.tsx`.
2. **La contradicción ya existía en producción**: la página de lista de productos (`products/page.tsx:46`) llamaba a `requireStoreAccess(subdomain, dbUser.id, 'can_create_products')` — un empleado con ese permiso **ya podía entrar** a la pantalla y ver el botón de crear, pero `createProductAction` lo rechazaba igual.
3. **El patrón correcto ya existía en el código, al lado**: [`create-batch.action.ts`](../features/product-expiry/actions/create-batch.action.ts) y [`report-batch-for-review.action.ts`](../features/product-expiry/actions/report-batch-for-review.action.ts) (feature `product-expiry/`, vecina de `products/`) sí chequean `accessContext.permissions?.can_manage_stock` correctamente.

**Fix aplicado — migración uniforme a `requireStoreAccessForAction`/`requireStoreAccessForActionBySubdomain`:** en los 13 archivos de arriba, el chequeo de acceso se movió de dentro del service a la action (mismo patrón ya usado por `update-product.action.ts`/`create-branch.service.ts`), pasando `accessContext.store.id` o `accessContext.store.ownerId` según corresponda. `createProductAction` quedó con `can_create_products`; `updateInventoryAction`/`transferInventoryAction` (resolviendo `storeId` desde la variante con el nuevo `getVariantStoreIdData`) y `deleteVariantAction` con `can_manage_stock`/`can_update_products`; `deleteProductBySubdomainAction`, `updateBundleAction` y `deleteBundleAction` (resolviendo `storeId` desde el bundle con el nuevo `getBundleStoreIdData`) con `can_update_products`. Las 6 lecturas admin quedaron con `can_update_products` (alimentan la pantalla de edición) salvo `get-product-sales-stats`, que quedó con `can_view_reports` (coincide con el nombre del permiso).

**La trampa que el fix tuvo que evitar — mismo bug de billing que ya se resolvió para sucursales:** `createProductService` usaba `getUserSubscriptionData(userId)` con `userId` = quien ejecuta la acción, para calcular el límite de productos por plan. Corregido pasando `accessContext.store.ownerId` en vez de `dbUser.id` desde `createProductAction` — mismo patrón que `create-branch.service.ts` (3.1). La misma trampa estaba también en `products/page.tsx:50` (`getSubscriptionByUserEmailData(dbUser.email)`) — corregida reemplazando por `getSubscriptionByUserIdData(accessContext.store.ownerId)`.

**Dos hallazgos nuevos que aparecieron al implementar, no anticipados en el audit original:**

1. **`update-bundle`/`delete-bundle` estaban rotos para TODOS, no sólo para empleados.** Las actions pasaban `authUser.id` (el UUID de Supabase Auth) al chequeo `bundle.store.ownerId !== userId` — pero `Store.ownerId` referencia `User.id` (nuestro propio cuid, un valor completamente distinto). Esa comparación **nunca podía ser verdadera**, ni para el dueño real. Actualizar o borrar un bundle no funcionaba para nadie, en ningún caso — mismo tipo de bug que ya se había diagnosticado en `createBundleService` (hallazgo E, `Store.id` comparado contra `userId`). Al migrar el chequeo de acceso a la action (que ya maneja `dbUser.id` correctamente para el `fireLog`), este bug se corrigió como efecto colateral del fix de (B).
2. **`updateInventoryService`/`transferInventoryService` no verificaban que variante y sucursal fueran de la misma tienda** — sólo que cada una perteneciera a *algún* dueño, el mismo `userId`. Un dueño con dos tiendas podía (en teoría) mezclar una variante de la Tienda A con una sucursal de la Tienda B, porque ambos chequeos de `ownerId` pasaban independientemente. `transferInventoryService` sí comparaba `sourceBranch.storeId === destinationBranch.storeId`, pero nunca comparaba la variante contra ninguna de las dos. Corregido: ambos services ahora reciben un único `storeId` (resuelto en la action a partir de la variante) y verifican que variante **y** sucursal(es) pertenezcan exactamente a ese mismo `storeId` — no sólo al mismo dueño.

**Verificación antes de aplicar:** `tsc --noEmit` reporta exactamente los mismos 271 errores antes y después del fix (todos pre-existentes, en archivos de test no relacionados) — cero errores nuevos. No hay tests existentes para ninguno de los 13 archivos tocados ni para los 2 data helpers nuevos (`get-variant-store-id.data.ts`, `get-bundle-store-id.data.ts`).

**E) Bug funcional, no de seguridad — falla cerrado, pero la feature estaba muerta — RESUELTO.** `createBundleService` tenía:
```ts
const store = await prisma.store.findFirst({ where: { id: userId } });
```
Comparaba `Store.id` contra `userId` (debería ser `ownerId: userId`), y además recibía `authUser.id` (UUID de Supabase) en vez de `dbUser.id` (cuid propio) desde `create-bundle.action.ts`. `Store.id` nunca iba a coincidir con un id de usuario — **crear un bundle tiraba `STORE_NOT_FOUND` siempre, para cualquier usuario**. No explotable (fallaba cerrado), pero la feature nunca funcionó — ni `createBundleAction` ni `CreateBundleInput`/`bundleSchema` tienen ningún caller/formulario real todavía (confirmado), así que no había ningún flujo en uso que este fix pudiera romper.

**Fix**: se alineó con el patrón del resto de `products/` (`create-product`, `create-branch`): `storeId` ahora es un campo explícito del input, agregado a `CreateBundleInput` y a `bundleSchema` (nuevo mensaje `BUNDLE_STORE_ID_REQUIRED`). `createBundleAction` valida el schema, llama a `requireStoreAccessForAction(input.storeId, dbUser.id, 'can_create_products')`, y recién después llama al service — que ya no intenta "adivinar" la tienda del usuario, sólo usa el `storeId` ya autorizado. Mismo criterio de permiso que `createProductAction`.

**Fuera de alcance de esta auditoría** (actor distinto — comprador, o generación sin persistencia, no "empleado vs. tienda"): `create-review`, `get-download-url`, `scan-product`, `ai-create-product`.

**Qué falta, en orden:**
1. ~~**(C)**~~ — ✅ **Resuelto**: `requireAuth` + `requireStoreAccessForAction` agregado a las 6 lecturas sin autenticación (detalle arriba).
2. ~~**(D)**~~ — ✅ **Resuelto**: `requireStoreAccessForAction` agregado en `get-product-for-edit.action.ts`/`get-variant-for-edit.action.ts` (detalle arriba).
3. ~~**(A)**~~ — ✅ **Resuelto**: `requiredPermission` agregado a los 10 `requireStoreAccessForAction` listados arriba (detalle arriba, incluida la inconsistencia de UX pendiente en `products/`).
4. ~~**(B)**~~ — ✅ **Resuelto**: los 13 services/actions migrados, lookups de suscripción corregidos, y 2 bugs nuevos descubiertos en el camino (bundles rotos para todos, mezcla cross-store en inventario) también resueltos (detalle arriba).
5. ~~**(E)**~~ — ✅ **Resuelto**: `createBundleService`/`createBundleAction` arreglados, `storeId` explícito (detalle arriba).
6. ✅ **Resuelto**: con (A)-(E) ya resueltas, se evaluó — con el mismo criterio ya aplicado a POS/tienda/sucursal (¿admite empleado como actor?, ¿crea o borra algo, no sólo edita?) — si las actions de `employees/`/`products/` necesitan también el chequeo de `isStoreOwnerPendingDeletionData`.

   **`products/`**: se bloquearon las 7 actions que crean o borran algo — `create-product`, `duplicate-product`, `create-bundle` (crean, admiten empleado con `can_create_products`); `delete-product`/`delete-product-by-subdomain`, `delete-variant`, `delete-bundle` (borran, admiten empleado con `can_update_products`) — más la rama `delete` de `bulk-update-products` (las otras ramas — archive/activate/draft/status — son cambios de estado reversibles, no se tocaron). El resto de las actions de `products/` sólo editan (`update-product`, `update-variant`, `update-bundle`, `update-inventory`, `transfer-inventory`) y quedaron deliberadamente afuera, mismo criterio que `updateBranchService`/`setMainBranchService` en 3.1. `ai-create-product` y `scan-product` también quedaron afuera: no persisten nada, sólo generan datos para prellenar el formulario — la creación real pasa después por `create-product`, que sí está cubierto.

   **`employees/`**: se bloquearon `invite-employee` (crea una `StoreInvitation`, admite empleado con `can_manage_employees`), `resend-invitation` (resetea `expiresAt` 7 días más — mismo efecto práctico que invitar de nuevo) y `acceptInvitationService` (el paso que efectivamente crea la fila `StoreEmployee` — chequeado ahí y no en `acceptInvitationAction` porque el invitado todavía no es miembro de la tienda, no hay `accessContext` previo del que resolver `storeId`). `edit-employee`, `remove-employee`, `cancel-invitation` y `decline-invitation` quedaron afuera: ninguno crea una relación nueva, sólo editan permisos o revocan acceso ya otorgado — revocar durante la ventana de gracia no deja nada huérfano, al contrario de lo que se busca evitar.

   Con esto, el hallazgo principal de esta sección queda completo: los 6 casos de la tabla de arriba están todos evaluados y, donde correspondía, resueltos.

Auditoría al 100% de `features/employees/actions/` (8 archivos) y `features/products/actions/` (34 archivos) completa.

### Hallazgo secundario: la lista de subdominios reservados no tiene respaldo a nivel data

`createStoreData` ([create-store.data.ts](../features/stores/data/create-store.data.ts)) inserta lo que le pasen, sin validar nada — el chequeo contra `RESERVED_SUBDOMAINS` vive únicamente en el schema de Yup (`createStoreSchema`/`createStoreMultiStepSchema`). Hoy no hay otro call site que cree tiendas, así que no es explotable — pero un script de seed, una herramienta de admin, o una futura feature de "transferir subdominio" que no pase por esos schemas lo saltearía sin darse cuenta.

### Nice-to-haves (producto, no bugs)
- **Chequeo de disponibilidad de subdominio en vivo** mientras se escribe en el wizard — ya existe para `username` (`checkUsernameAvailabilityAction`), no para `subdomain`. Hoy el error llega recién al final del wizard.
- **"Reabrir tienda"** es terminal por diseño hoy — vale la pena una decisión de producto explícita sobre si eso es realmente lo deseado a largo plazo (negocios de temporada, cierres por error) o si en algún momento conviene permitir reabrir.
- `RESERVED_SUBDOMAINS` y `MARKETPLACE_COMMISSION_BY_PLAN` son listas/constantes hardcodeadas en código — si estos valores van a cambiar con frecuencia, una tabla en DB + UI de admin evitaría un deploy por cada ajuste.

### Revisado y descartado (no son un problema)
- **Caché de `/u/[username]`**: la página no tiene `revalidate`/ISR — usa el cliente de Supabase con cookies, así que Next.js la renderiza dinámica en cada request. La anonimización no deja HTML viejo cacheado con el nombre/foto real.
- **Reintentos del webhook de Facebook** (`POST /api/auth/facebook/data-deletion`): si Facebook reintenta la llamada, `requestDeletionService` vuelve a correr y empuja `deletionScheduledAt` otros 30 días — no rompe nada (sigue siendo la misma cuenta, mismo flujo), como mucho retrasa la ejecución si hay reintentos reales.
