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
2. Crea el usuario en **Supabase Auth** (`supabase.auth.signUp`), con link de confirmación hacia `/auth/callback`.
3. Crea la fila en `users` vía `createUserService` ([create-user.service.ts](../features/auth/services/create-user.service.ts)).
4. Fire-and-forget: email de bienvenida y log `USER_SIGNUP`.

**B) OAuth (Google / Facebook)** — [app/auth/callback/route.ts](../app/auth/callback/route.ts)
1. Intercambia el `code` por sesión.
2. Busca el usuario por `supabaseId`; si no existe, llama a `createUserService` (con `displayName` tomado de la metadata del proveedor).
3. Mismo email de bienvenida y log. Si ya existía y no tenía `displayName`, lo sincroniza desde el proveedor.
4. Redirige: a `/profile/my-orders/claim` si hay pedidos anónimos reclamables con ese email; a `/accept-terms` si `termsAcceptedVersion === 0`; si no, a `/dashboard`.

**Qué se crea en la DB:**

| Tabla | Qué pasa |
|---|---|
| `users` | **1 fila**: `email`, `supabaseId`, `username` (= parte del email antes de `@`), `displayName` (sólo OAuth), `termsAcceptedVersion = 0`. Todo lo demás con defaults (perfil público, flags de deleción en null/false) |
| `subscriptions` | **Nada.** No se crea suscripción al registrarse. La ausencia se interpreta como plan `FREE` (`subscription?.accountType ?? FREE`). La fila se crea recién al iniciar un checkout de suscripción ([create-subscription-checkout.service.ts](../features/billing/services/create-subscription-checkout.service.ts)) |
| `stores`, `branches` | Nada. La tienda se crea aparte |

**Esquinas:**
- **Email duplicado**: `createUserService` lanza `USER_ALREADY_EXISTS` si el email ya está en `users`. Ojo: en el signup por email, **el usuario de Supabase Auth ya fue creado antes** de este chequeo, y no hay rollback si falla `createUserService`. Quedaría un usuario en Auth sin fila en `users`.
- **`username` no es único por construcción**: se genera como `email.split('@')[0]` sin sufijo, y la columna es `@unique`. Dos emails con la misma parte local (`juan@gmail.com` y `juan@hotmail.com`) chocan en la constraint → el segundo registro falla con un error genérico de Prisma. No hay lógica de desambiguación.
- **Re-acceptance de términos**: el layout privado redirige a `/accept-terms` si la versión aceptada es menor a la publicada.

### 1.2 Borrar cuenta

El borrado es **diferido y reversible durante 30 días**. Tiene 6 etapas.

#### Etapa 1 — Solicitud ([request-deletion.action.ts](../features/profile/actions/request-deletion.action.ts))
- Requiere motivo (≥ 10 caracteres) y **re-autenticación**:
  - Usuarios con contraseña: se verifica con `signInWithPassword`.
  - Usuarios sólo-OAuth: tienen que pasar un OTP por email antes (el modal manda `OTP_VERIFIED_MARKER`).
- [`requestDeletionService`](../features/profile/services/deletion.service.ts), en **una transacción**:
  1. Setea en `users`: `deletionRequestedAt`, `deletionScheduledAt` (+30 días; **+2 min fuera de producción**), motivo, IP y user-agent. Resetea el estado de cancelación previo.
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
- `is_anonymized = true`, `anonymized_at = now()`, `account_locked_until = now() + 7 años`.
- Inserta `UserDeletionLog` con `action = 'EXECUTE'`.

#### Etapa 4 — Cierre de tiendas huérfanas
`POST /api/stores/close-abandoned` (cron de Vercel, 03:30 UTC, [vercel.json](../vercel.json), protegido con `x-internal-secret` / `STORE_CLOSURE_SECRET`) cierra **todas** las tiendas activas cuyo dueño ya está anonimizado ([force-close-abandoned-stores.service.ts](../features/stores/services/force-close-abandoned-stores.service.ts)). **A diferencia del cierre manual, no bloquea por pedidos abiertos** (ya no hay dueño que los resuelva).

#### Etapa 5 — Baja de suscripción y medios de perfil
Dos crons de Vercel independientes, mismo horario que la Etapa 4 (03:30 UTC, 30 min después de la anonimización) y cada uno con su propio secreto — separados a propósito para poder desplegarlos, protegerlos y observarlos sin acoplar billing con media:

- **Suscripción MercadoPago**: `POST /api/billing/cancel-anonymized-subscriptions` (`BILLING_SUBSCRIPTION_CLEANUP_SECRET`) busca toda `Subscription` en estado `AUTHORIZED`/`PAUSED` cuyo dueño ya esté anonimizado y cancela la preaprobación en MercadoPago (`PreApproval.update({ status: 'cancelled' })`), reflejando `status = CANCELLED` localmente recién si la cancelación en MP tuvo éxito ([cancel-anonymized-subscriptions.service.ts](../features/billing/services/cancel-anonymized-subscriptions.service.ts)). Corre al día 30 y no en la Etapa 1 a propósito: MercadoPago no permite "reactivar" una preaprobación cancelada, así que cancelar antes de tiempo rompería el arrepentimiento de la Etapa 2.
- **Avatar / banner**: `POST /api/profile/purge-anonymized-media` (`PROFILE_MEDIA_PURGE_SECRET`) busca usuarios anonimizados que todavía tengan `avatarUrl`/`bannerUrl`, borra el archivo del bucket correspondiente (`avatars`/`banners`) con el cliente admin de Supabase, y recién después nulea la columna en la fila ([purge-anonymized-profile-media.service.ts](../features/profile/services/purge-anonymized-profile-media.service.ts)). El orden (borrar archivo → limpiar columna) es a propósito: si falla el borrado en Storage, la columna no se limpia y el usuario queda candidato para el próximo run en vez de perder la referencia a un archivo huérfano.

Ambos siguen el mismo patrón que el cierre de tiendas: un fallo en un usuario no frena el resto del batch (se loguea y se reintenta al día siguiente).

#### Etapa 6 — Usuario de Supabase Auth
Lo borra `finalizeAccountDeletionAction` ([finalize-account-deletion.action.ts](../features/profile/actions/finalize-account-deletion.action.ts)), pero **sólo se dispara desde el navegador**: el hook `useDeletionPoll` detecta `isAnonymized` (poll cada 30 s) y la llama. Manda el email "tu cuenta fue eliminada". A diferencia de las etapas 4 y 5, ésta **no** es un cron server-to-server — ver huecos detectados más abajo.

#### Otro punto de entrada
`POST /api/auth/facebook/data-deletion` ([route.ts](../app/api/auth/facebook/data-deletion/route.ts)): el callback obligatorio de Facebook. Valida la firma HMAC y llama al mismo `requestDeletionService` **sin pedir contraseña/OTP** (es server-to-server). Devuelve una URL de estado (`/deletion-status`) con un código de confirmación.

#### ¿Qué pasa si la cuenta tiene tiendas con pedidos pendientes?
**La solicitud de borrado NO verifica pedidos abiertos** ni bloquea. Es deliberado: hay 30 días de gracia en los que el dueño puede resolverlos desde `/stores/*/orders`. Pero **al vencer el plazo**:
1. El cron anonimiza al usuario.
2. El cron de las 03:30 cierra las tiendas **aunque tengan pedidos `QUOTE`/`OPEN`**. Esos pedidos quedan en el estado en que estaban, en una tienda cerrada, sin nadie que los gestione (los mutations se rechazan en tiendas cerradas, ver 2.2). Si hubo pagos online cobrados, no hay reembolso automático.

#### Esquinas / huecos detectados en la cuenta
- **Borrado del usuario en Auth depende del navegador**: si la persona no vuelve a abrir la app después de que el cron anonimiza, su usuario de Supabase Auth sigue existiendo (Etapa 6). No encontré ningún chequeo de `isAnonymized` en el login que lo impida (sólo el layout lo usa para saber si hay deleción *pendiente*). A diferencia de las etapas 4 y 5, no hay versión server-to-server de esta etapa.
- **El cron del SQL está configurado en modo test** por defecto (cada minuto, Sección 4 activa y la de producción comentada). Hay que cambiarlo a mano en la DB de producción. Del mismo modo `GRACE_PERIOD` pasa a 2 min fuera de `NODE_ENV=production`.
- **Orden de crons**: las etapas 4 y 5 (cierre de tiendas, baja de suscripción, purga de medios) dependen de que la anonimización (03:00 UTC) ya haya corrido; si se atrasa, las tres corren recién al día siguiente.
- **Empleados**: una cuenta que es empleado de otra tienda no tiene cleanup específico en este flujo.
- **Reactivar tras anonimizar es imposible**: después de la Etapa 3, `cancelDeletion` ya no aplica (el email original se perdió).

---

## 2. Tienda

### 2.1 Crear tienda
[create-store.action.ts](../features/stores/actions/create-store.action.ts) → [create-store.service.ts](../features/stores/services/create-store.service.ts) → [create-store.data.ts](../features/stores/data/create-store.data.ts)

1. `requireAuth` + validación del wizard multi-paso (`createStoreMultiStepSchema`).
2. **Límite por plan**: lee la suscripción (default `FREE`) y cuenta las tiendas **activas** del usuario (`deletedAt = null`; las cerradas no cuentan). Si alcanzó el límite: `LIMIT_REACHED_FREE` / `LIMIT_REACHED_PRO`.

   | Plan | Tiendas | Sucursales por tienda |
   |---|---|---|
   | FREE | 1 | 2 |
   | PRO | 3 | 10 |
   | ENTERPRISE | 10 | 50 |

3. **Una transacción** crea:
   - `stores`: `name`, `description`, `subdomain` (en minúsculas), `logoUrl`, `coverImage`, `storefrontEnabled` (default `true`), `ownerId`. Defaults: `isEnabled = true`, `taxRate = 0`.
   - `branches`: **la sucursal principal** (`isMain = true`), con el **mismo nombre que la tienda** y los datos de contacto/horarios/envío del wizard. Si el wizard no trae valores, `supportsDelivery` y `supportsPickup` arrancan en `true` (distinto del default de la DB para delivery).
4. Fuera de la transacción: email `StoreCreatedEmail` y log `STORE_CREATED` (fire-and-forget).

**No se crean** filas de `StoreTheme`, `StoreCheckoutSettings`, `StorePosSettings`, `StoreAlertSettings`, `StoreLegalContent` ni `BranchPaymentMethod`: se crean on-demand (upsert) cuando el usuario las configura.

**Esquinas:**
- **Subdominio único globalmente**: es `@unique` en la tabla y la tienda cerrada **conserva su subdominio**, así que **un subdominio de tienda cerrada no se puede reutilizar** (ni por el mismo dueño). Si choca con uno existente, la constraint de Prisma falla. El schema valida formato (`a-z0-9-`, 3–63 caracteres) pero **no vi lista de subdominios reservados** (`www`, `admin`, `api`…).
- **Límite no atómico**: el conteo y el insert del límite no están en la misma transacción; dos creaciones simultáneas podrían superar el límite en 1.
- **Cuenta con borrado pendiente**: el gate de UI/proxy impide llegar al wizard, pero el servicio de creación en sí no revisa `deletionRequestedAt`.

### 2.2 Borrar (cerrar) tienda
[delete-store.action.ts](../features/stores/actions/delete-store.action.ts) → [delete-store.service.ts](../features/stores/services/delete-store.service.ts) → [delete-store.data.ts](../features/stores/data/delete-store.data.ts)

Quién puede: **sólo el dueño** (`getOwnedStoreByIdData` filtra por `ownerId`; un empleado, aunque tenga permisos, recibe `NOT_FOUND`). En la UI hay que escribir el nombre exacto de la tienda para confirmar ([delete-store-button.tsx](../features/stores/components/delete-store-button.tsx)).

Dentro de una **transacción** (re-lee todo con el `tx` para evitar race conditions):
1. Si la tienda no existe → `NOT_FOUND`.
2. Si ya tiene `deletedAt` → `ALREADY_CLOSED`.
3. Si tiene **algún pedido `QUOTE` u `OPEN` en cualquiera de sus sucursales** → `HAS_OPEN_ORDERS` (*"Esta tienda tiene pedidos en curso. Esperá a que se completen o cancelen antes de cerrarla."*).
4. Soft-close: `deletedAt = now()`, `isEnabled = false`, `storefrontEnabled = false`.

Después: log `STORE_DELETED` y `revalidatePath('/s/<subdomain>', 'layout')` para que la vitrina pública no siga sirviendo HTML viejo.

**Qué NO se toca**: productos, pedidos, sucursales (siguen con `deletedAt = null`), pagos, inventario, empleados, invitaciones, logo/portada. La tienda cerrada sigue siendo visible **en modo lectura/archivada** para quien ya tenía acceso.

**Efectos del estado "cerrada":**
- Vitrina pública: se comporta como inexistente (`NOT_FOUND`) — [get-store-public-data.service.ts](../features/stores/services/get-store-public-data.service.ts).
- Acciones de escritura que usan `requireStoreAccessForAction`: rechazadas con `CLOSED`, **incluso para el dueño** ([require-store-access.service.ts](../features/stores/services/require-store-access.service.ts)). Las páginas (`requireStoreAccess`) siguen abriendo.
- Listados del dashboard y conteo de límite: la excluyen (`deletedAt: null`).
- **Es terminal**: no hay "reabrir tienda".

**Esquinas:**
- **Pedido pagado pero sin entregar** cuenta como en curso → bloquea el cierre (ver definición arriba). Para destrabar hay que completar el fulfillment o cancelar/reembolsar el pedido.
- **Pedidos `QUOTE` (presupuestos)** también bloquean, aunque no comprometen stock ni pago. Un presupuesto olvidado impide cerrar la tienda hasta que se cancele o venza/convierta.
- **Sin chequeos de suscripción**: cerrar la tienda no cancela ni modifica la suscripción de pago.
- **Empleados e invitaciones pendientes** quedan intactos; siguen "pertenecen" a una tienda cerrada.
- **Sucursales/inventario de una tienda cerrada** quedan con `deletedAt = null`. Algunos servicios de sucursal **no validan que la tienda esté abierta** (ver 3.1/3.2), por lo que técnicamente son manipulables.
- **Cierre forzado (cuenta anonimizada)** sí ignora los pedidos abiertos (ver 1.2, etapa 4).
- **Un empleado sin ser dueño no puede cerrarla**, pero un dueño con borrado pendiente puede (el servicio no revisa el estado de la cuenta; sólo lo hace el gate de rutas).

---

## 3. Sucursal

### 3.1 Crear sucursal
[create-branch.action.ts](../features/stores/actions/create-branch.action.ts) → [create-branch.service.ts](../features/stores/services/create-branch.service.ts) → [create-branch.data.ts](../features/stores/data/create-branch.data.ts)

1. `requireAuth` + validación del form (`createBranchSchema`) + `storeId` obligatorio.
2. **Permiso**: dueño **o empleado activo con `can_manage_branches`** (`verifyStoreAccessByIdData`). Si no → `NOT_FOUND`.
3. **Límite por plan**: cuenta sucursales activas (`deletedAt = null`) de la tienda. El plan se toma de **la suscripción de quien ejecuta la acción** (`userId`), no de la del dueño. Mensajes distintos para FREE / PRO / ENTERPRISE.
4. Si se intenta crear como `isMain = true` y ya existe una principal → `MAIN_ALREADY_EXISTS`.
5. Inserta la fila en `branches`. Log `BRANCH_CREATED`.

Crea sólo la fila de `branches`: sin inventario inicial (`VariantInventory` se crea cuando se carga stock) ni métodos de pago.

**Esquinas:**
- **Plan del empleado**: si un empleado crea una sucursal, el límite se calcula con *su* plan (probablemente `FREE` por no tener suscripción), no el del dueño de la tienda. Puede bloquear cuando el dueño tiene PRO.
- **Tienda cerrada**: `verifyStoreAccessByIdData` no mira `deletedAt` de la tienda, así que **se podría crear una sucursal en una tienda cerrada** (a diferencia de los actions que usan `requireStoreAccessForAction`).
- **No hay edición de `isMain` en creación a través de la UI**: la principal sólo se crea junto con la tienda o se reasigna borrando la anterior (3.2).

### 3.2 Borrar (archivar) sucursal
Hay **dos servicios**, según la sucursal sea principal o no. Ambos con el mismo diálogo en la UI ([delete-branch-dialog.tsx](../features/stores/components/delete-branch-dialog.tsx)), que consulta el contexto fresco al abrirse y muestra el paso correspondiente: `lastBranch` / `hasOpenOrders` / `chooseMain` / `warning` / `stock`.

#### A) Sucursal NO principal — [delete-branch.service.ts](../features/stores/services/delete-branch.service.ts)
Permiso: dueño o empleado con `can_manage_branches`. Dentro de **una transacción**:
1. Si la tienda tiene **1 sola sucursal activa** → `CANNOT_DELETE_LAST`.
2. Si no se encuentra entre las activas → `NOT_FOUND`.
3. Si es la principal → `CANNOT_DELETE_MAIN` (hay que usar el flujo B).
4. Si tiene **pedidos `QUOTE`/`OPEN`** → `HAS_OPEN_ORDERS` (*"Esta sucursal tiene pedidos en curso (sin completar). Esperá a que se completen o cancelen antes de archivarla."*). Motivo: sus `InventoryReservation` apuntan a filas de `VariantInventory` que estamos por mover o borrar.
5. **Stock**: si existe alguna fila de inventario con `quantity > 0` y no vino `stockResolution` → `STOCK_RESOLUTION_REQUIRED`. Con resolución:
   - **`transfer`** a otra sucursal activa (si el destino no existe o es la misma → `INVALID_DESTINATION_BRANCH`): por cada variante hace `upsert` en el destino sumando cantidades (conserva `lowStockThreshold` si es fila nueva), borra las filas del origen, y **reasigna todos los `ProductBatch`** (lotes con vencimiento) al destino.
   - **`discard`**: borra todas las filas de `VariantInventory` de la sucursal.
6. Soft-archive: `deletedAt = now()`.

Después: log `BRANCH_DELETED` + revalidate.

#### B) Sucursal PRINCIPAL — [transfer-main-and-delete-branch.service.ts](../features/stores/services/transfer-main-and-delete-branch.service.ts)
Se elige otra sucursal para que sea la nueva principal. Mismas validaciones y mismo manejo de stock que A, con estas diferencias:
- Nueva principal igual a la actual → `NEW_MAIN_SAME_AS_CURRENT`.
- La sucursal a borrar **tiene que ser la principal** (si no → `CANNOT_DELETE_MAIN`, mensaje reutilizado), y la nueva principal debe estar entre las activas.
- Con todo validado, **primero** setea `isMain = true` en la nueva, y luego mueve el stock y archiva la vieja. Todo en una sola transacción: si algo falla, no queda la tienda sin principal.

**Qué sobrevive al archivado**: `Order`, `OrderPayment`, `OrderFulfillment`, `InventoryMovement` siguen apuntando a la sucursal archivada. Pero una sucursal archivada **ya no recibe operaciones nuevas**: POS, pedidos de la vitrina, ajustes de inventario y alta de lotes filtran por `deletedAt: null`.

**Esquinas:**
- **Pedido pagado/aprobado que no fue entregado** (`OPEN`) → bloquea (igual que en tienda).
- **Stock = 0 pero con filas de inventario en 0**: no cuentan como "hay stock", por lo que no se pide resolución ni se limpian; las filas de `VariantInventory` quedan huérfanas en la sucursal archivada (inofensivo, pero no se borran).
- **`discard` no toca `ProductBatch`**: sólo borra `VariantInventory`. Los lotes de la sucursal descartada permanecen en la DB asociados a la sucursal archivada. `transfer` sí los mueve. (Y los lotes sólo se mueven si `hasStock` es verdadero.)
- **Rol de "principal" tras borrar**: no hay promoción automática; en el flujo A la principal no cambia (no se puede borrar), y en el B el usuario elige explícitamente la nueva.
- **Tienda cerrada**: igual que en la creación, estos servicios sólo verifican acceso con `verifyStoreAccessByIdData` (sin chequear `store.deletedAt`).
- **Fulfillment de pedidos ya cobrados en otra sucursal de la misma tienda**: no se re-asigna nada; el pedido sigue en su sucursal original (archivada).
- **Concurrencia**: el chequeo de pedidos abiertos y el borrado están en la misma transacción, pero si entra un pedido nuevo **a la vez**, la única defensa de la creación es filtrar `deletedAt: null` — queda una ventana mínima.
- **Cuenta con borrado pendiente**: no hay validación en el servicio; sólo el gate de rutas impide llegar a la pantalla de sucursales.

---

## 4. Cómo se relacionan (cascadas)

```
Cuenta (users) ── solicita borrado ──► [30 días] ──► anonimizada (cron SQL, 03:00 UTC)
   │                                          (pisa email/username/perfil público)       │
   │ apaga storefrontEnabled al solicitar                                                ├──► cron 03:30: cierra tiendas huérfanas (SIN chequear pedidos abiertos)
   │                                                                                      ├──► cron 03:30: cancela suscripción MercadoPago
   ▼                                                                                      └──► cron 03:30: purga avatar/banner de Storage
Tienda (stores) ── cierre manual (dueño) ──► soft-close, bloqueado por QUOTE/OPEN
   │
   ▼
Sucursal (branches) ── archivado ──► soft-archive; bloqueado por última/principal/QUOTE/OPEN
```

Nota sobre FKs: en el schema, `Store → User`, `Branch → Store` y `Order → Store/Branch` tienen `onDelete: Cascade`. Como **nunca se hace `DELETE` físico** en estos flujos, esas cascadas hoy no se ejecutan; son una red de seguridad (un `DELETE` directo en la DB sí arrastraría todo).

## 5. Lista de puntos para revisar (por prioridad)

1. **Cierre forzado con pedidos abiertos**: pedidos `QUOTE`/`OPEN` (a veces ya cobrados) quedan sin dueño en una tienda cerrada, sin reembolso.
2. **Usuario de Supabase Auth** sólo se borra si el navegador hace el poll tras la anonimización (Etapa 6 no tiene versión server-to-server, a diferencia de las etapas 4 y 5).
3. **Cron de anonimización en modo test** por defecto en el SQL; hay que habilitar la sección de producción manualmente.
4. **Signup**: usuario de Auth queda huérfano si falla `createUserService`; `username` con colisión por parte local del email.
5. **Servicios de sucursal no validan tienda cerrada** (a diferencia de los actions que usan `requireStoreAccessForAction`).
6. **Límite de sucursales usa el plan de quien ejecuta**, no el del dueño de la tienda.
7. **`discard` deja `ProductBatch` huérfanos**.
8. **Subdominios de tiendas cerradas no se liberan**, y no hay lista de reservados.

---

## 6. Plan en pausa — Punto 1 (cierre forzado con pedidos abiertos)

**Estado: discutido y acordado, no implementado.** Se pausó para priorizar el marketplace con split payments (ver más abajo). Retomar desde acá.

### Diagnóstico
El problema no es "bloquear vs. permitir" el borrado de cuenta — es decidir qué pasa con los pedidos que quedan sin dueño cuando el cron de la Etapa 4 fuerza el cierre de una tienda que todavía tiene pedidos `QUOTE`/`OPEN`. Separar por riesgo real:
- **Sin plata en juego** (`QUOTE`, o `OPEN` sin pago acreditado): se puede auto-cancelar y avisar al comprador sin riesgo.
- **Pagado y no entregado**: acá hay un comprador perjudicado y nadie para resolverlo. Hoy el reembolso **no se puede automatizar de forma simple y duradera** porque el checkout de storefront usa la cuenta de MercadoPago de la plataforma como atajo temporal (ver sección 7) — construir algo sobre ese esquema transitorio se reescribe en cuanto exista el marketplace real.

### Decisión tomada: prevenir en vez de limpiar después
En vez de dejar que pasen los 30 días y recién ahí lidiar con pedidos huérfanos, **bloquear la solicitud de borrado desde el origen** si hay algo pendiente:
- Chequeo en el **server**, dentro de `requestDeletionService` (no sólo en la UI del botón), para cubrir también el segundo punto de entrada que no pasa por la UI: `POST /api/auth/facebook/data-deletion`.
- Misma definición que ya bloquea el cierre manual de tienda (`HAS_OPEN_ORDERS`: algún pedido `QUOTE`/`OPEN` en cualquier sucursal de cualquiera de sus tiendas) — reusar ese criterio, no inventar uno nuevo.
- Bloqueo a nivel **cuenta completa**: si cualquiera de sus tiendas tiene algo pendiente, no se puede iniciar el borrado (no hay borrado parcial).
- Mensaje al usuario: algo como *"No podés borrar tu cuenta mientras tengas pedidos en curso. Resolvelos desde /stores/*/orders primero."*

**Empleados con invitaciones pendientes**: no bloquean nada — se eliminan directamente al anonimizar (sin dinero involucrado, el invitado simplemente deja de ver la invitación). Pendiente: decidir en qué etapa del flujo de borrado se agrega ese borrado (probablemente Etapa 3, junto al resto de la limpieza SQL, o un nuevo data cleanup en Etapa 5).

**Sucursales**: sin chequeos identificados todavía más allá del de pedidos (que ya cubre todas las sucursales de la tienda). Sin pendientes abiertos acá salvo que surja algo al implementar.

### Qué pasa con el caso residual (pagado y no entregado) después del bloqueo preventivo
Deja de ser el camino esperado y pasa a ser un **caso raro**: sólo podría darse si entre el día 0 (sin pedidos pendientes, chequeo pasado) y el día 30 aparece un pedido nuevo — lo cual sólo puede pasar por POS de un **empleado** (la cuenta del dueño ya está restringida por el gate, pero la del empleado no, y `storefrontEnabled` sólo bloquea pedidos *online* nuevos). Dado que pasa a ser residual, no se justifica invertir en reembolso automático ahora: alcanza con cancelar + avisar al comprador, y si estaba pagado, dejarlo logueado para revisión manual de soporte. Guardar la automatización completa de reembolso para cuando exista split payments (ahí va a hacer falta de todas formas, con otra mecánica).

### Siguiente paso concreto al retomar
Implementar el chequeo server-side en `requestDeletionService` + el borrado de invitaciones pendientes de empleado, siguiendo el patrón ya usado en los crons de Etapa 5 (data query reutilizando la definición de `HAS_OPEN_ORDERS`, mensaje de error consistente con el de cierre manual de tienda).

---

## 7. Marketplace con split payments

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
- Reembolso automático vía token del vendedor (`createOrderRefundService` sigue siendo sólo contable) — ver sección 6, sigue siendo un caso residual raro gracias al chequeo preventivo que se va a sumar ahí.
- POS con MercadoPago programático (confirmado fuera de alcance — el vendedor no puede loguearse a MP desde la PC del local).
- `create-mercadopago-order-checkout.service.ts`/`.action.ts` (Checkout Pro redirect) — código muerto preexistente, no se tocó.
