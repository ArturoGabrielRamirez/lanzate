# M29 (resto) — Un producto digital revocado deja el pedido abierto para siempre

**Estado: implementado (2026-11-04).** Se siguió el plan tal cual, salvo lo anotado al final ("Lo que cambió al implementar").

Auditoría: `sales-full-audit-2026-10-28.md`, M29 (fila de "Qué queda: código", línea 101, y la nota "⏳ Hallazgo (de `sales-m29-fulfillment-transitions.md`, verificado 2026-10-31)" dentro del bloque M29, línea 959). Relacionados: `sales-m29-fulfillment-transitions.md` (donde se encontró el hallazgo A, "Fuera de alcance" al final), `sales-m29-undo-fulfillment.md` (la otra mitad de "M29 resto", ya implementada — `undoOrderHandoverService` es el precedente directo del servicio nuevo de este plan) y **`sales-d9-digital-unpaid-handover.md`** (✅ implementado y commiteado — `c2e3eb2a0` fix, `5680e77a9` test, `1e16b2176` docs — su sección "Todos los caminos revisados" encontró el Hallazgo B y lo dejó anotado como "Fuera de alcance... si se quiere arreglar, es un punto nuevo", vinculado a este archivo).

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos citados abajo (`fulfillment-transitions.ts`, `maybe-complete-order-lifecycle.data.ts`, `reopen-cancelled-order.service.ts`, `resolve-fulfillment-state.ts`, `order-creation.schema.ts`, `undo-order-handover.service.ts`, `get-handover-undo-blocker.data.ts`, `order-detail-fulfillment.tsx`, `fulfillment-action-buttons.tsx`). Otra sesión puede haber cambiado algo desde el 2026-11-04; si una cita ya no coincide, ajustá el plan y anotalo al final. **No reabrir ni duplicar lo que D9 ya resolvió** en `update-order-fulfillment.service.ts` (`handsOver` suma `'AVAILABLE'`), en la rama `digitalStatus === "PENDING"` de `fulfillment-action-buttons.tsx` (el `{handoverDialog}` de "Hacer disponible"), en `get-download-url.service.ts`, ni en los i18n de `detail.unpaidHandover.description` — este plan sí toca otras partes de `fulfillment-action-buttons.tsx` (ver "Cambio", punto 4), pero nunca esas.

---

## Decisión confirmada (2026-11-04)

**Hallazgo A — opción (b):** `AVAILABLE` pasa a ser el paso terminal real para `DIGITAL` — la transición `PENDING → AVAILABLE` deja `status: 'COMPLETED'`, no `'IN_PROGRESS'`. "Revocar acceso" se separa en su propio servicio (`revokeDigitalAccessService`, mismo molde que `undoOrderHandoverService`, M29 resto) que puede actuar sobre un fulfillment ya en ese estado terminal, en vez de pasar por `resolveFulfillmentTransition`/`OPEN_STATUSES`.

**Revocar NO reabre el pedido.** El pedido queda `COMPLETED` igual — revocar es una acción de control de acceso sobre el producto digital, no una reversión de la venta (eso ya lo cubre el flujo de reembolso A1-MP si la tienda además quiere devolver la plata). Consistente con `reopen-cancelled-order.service.ts:74-78`, que ya trata un fulfillment digital revocado/expirado como un estado terminal aparte que no se reabre con el resto del pedido.

**Hallazgo B — fix defensivo**, tal como se planteó: agregar la rama `DIGITAL` faltante en `resolve-fulfillment-state.ts` bajo `checkoutMode === 'PAID'`. Hoy es código inalcanzable por el schema de POS (ver abajo) — se corrige igual porque es una línea sin riesgo, y evita un estado inconsistente el día que algo habilite vender digitales por POS.

---

## Dos hallazgos, causas distintas

El coordinador pidió revisar si el hallazgo de D9 ("una venta POS de un digital pagado al instante marca el fulfillment `COMPLETED` directamente, sin pasar por `AVAILABLE`") es la misma causa raíz que el hallazgo ya identificado en este plan, o un bug distinto. **Son distintos:**

| | Hallazgo A (el de la auditoría) | Hallazgo B (el de D9) |
|---|---|---|
| Dónde vive | `fulfillment-transitions.ts` — la tabla `TRANSITIONS.DIGITAL`, usada por `resolveFulfillmentTransition` cuando alguien mueve un fulfillment **ya creado** | `resolve-fulfillment-state.ts` — usado una sola vez, al **crear** el fulfillment (`createOrderFulfillmentsData`) |
| Síntoma (antes del fix) | El pedido **nunca** llega a `COMPLETED` (revocado o no) | El fulfillment **nace** `status: 'COMPLETED'` de entrada, sin pasar por `AVAILABLE`, con `digitalStatus` en `'PENDING'` (combinación inconsistente) |
| Canal | Cualquiera — storefront y POS, para cualquier digital que llegue a `AVAILABLE` | Solo importa si POS pudiera vender un digital pagado al instante (ver más abajo: **hoy no puede**) |
| Quién lo encontró | La auditoría original (`sales-m29-fulfillment-transitions.md`) | `sales-d9-digital-unpaid-handover.md`, "Todos los caminos revisados" |

No se fusionan en un solo arreglo: tocan funciones distintas, se disparan en momentos distintos (crear vs. mover) y el arreglo de uno no reemplaza al del otro. Van como dos puntos del mismo plan, cada uno con su propio cambio.

**Hallazgo B, re-verificado — no es alcanzable hoy por el POS real.** La nota de D9 asume que una venta POS de un digital pagado al instante es posible. Revisando la capa de validación que D9 no citó en ese punto:

- `features/sales/schemas/order-creation.schema.ts:14`: `const FULFILLMENT_TYPES: PosFulfillmentType[] = ['PICKUP', 'DELIVERY']` — el schema que valida toda creación de pedido de POS (`posOrderSchema`, usado por `create-pos-order.action.ts`) **rechaza** `fulfillmentType: 'DIGITAL'` con `FULFILLMENT_TYPE_INVALID` antes de llegar a ningún service.
- `features/sales/types/order-creation.types.ts:27`: `export type PosFulfillmentType = 'PICKUP' | 'DELIVERY'` — el tipo mismo no incluye `'DIGITAL'`. Es `OrderFulfillmentType` (línea 251, comentario: *"Storefront also sells digital products"*) el que lo suma, y solo para el input compartido con la tienda (`OrderCreationInput`).
- `features/sales/schemas/pos-cart-preview.schema.ts:10`: mismo par `['PICKUP', 'DELIVERY']` para la previsualización del carrito.
- Ninguna pantalla del POS (`checkout-single-step.tsx`, `pos-checkout-form-content.tsx`) ofrece "Digital" como modalidad — solo retiro/envío.
- `create-pos-order.service.ts:137`: `fulfillmentType = 'PICKUP'` por default, tomado tal cual del input ya validado por el schema de arriba — no hay ningún lugar que lo calcule solo a partir de `product.isDigital`.

**Conclusión:** hoy, un cajero no puede generar un pedido de POS con `fulfillmentType: 'DIGITAL'` — la rama de `resolve-fulfillment-state.ts` que D9 señala existe en el código pero es inalcanzable desde el checkout real. No es una regresión de D9 ni algo que haya que corregir con urgencia; es un cabo suelto defensivo, no un bug en producción.

---

## Por qué la opción (b), y qué cambia respecto de la (a)

La tabla de pasos de `DIGITAL`, hoy:

```
DIGITAL: {
  PENDING: { AVAILABLE: 'IN_PROGRESS' },
  AVAILABLE: { REVOKED: 'CANCELLED' },
  DELIVERED: { REVOKED: 'CANCELLED' },
},
```

No hay ninguna fila que deje `status: 'COMPLETED'` — ni para el caso revocado (lo que nombra la auditoría) ni para el que nunca se revoca (`AVAILABLE` queda `IN_PROGRESS` para siempre, hallazgo propio de esta revisión, no nombrado por la auditoría ni por D9). Las dos tienen la misma consecuencia visible: el pedido nunca pasa a `COMPLETED`, así que nunca entra en los KPIs/analíticas que filtran por `lifecycleStatus: 'COMPLETED'` (`get-analytics-kpis.data.ts`, `get-analytics-top-products.data.ts`, `get-analytics-channel-breakdown.data.ts`, `get-product-sales-stats.data.ts`), el seguimiento de la tienda (`order-tracking-client.tsx`) nunca deja de sondear, y la tarjeta de acciones del pedido nunca lo trata como terminal (`order-detail-actions-card.tsx`).

La opción (a) (parche mínimo en `maybeCompleteOrderLifecycle`, tratar un `DIGITAL` `REVOKED`/`EXPIRED` como "no bloquea") solo cerraba el caso revocado — el caso "nunca revocado" seguía roto. La opción (b), confirmada, cierra los dos: `AVAILABLE` (y `DELIVERED`, si algún día algo lo escribe) pasan a ser el paso terminal (`status: 'COMPLETED'`), así que un digital pagado y disponible completa el pedido solo, igual que un retiro o un envío entregado. "Revocar acceso" deja de ser un paso de la tabla y se vuelve su propio servicio, que actúa sobre ese estado terminal sin reabrir nada — mismo molde que `undoOrderHandoverService` (M29 resto), que ya hace exactamente eso para retiros y envíos (aunque ahí sí reabre el pedido, por una decisión de negocio distinta: deshacer una entrega corrige un error de quien la marcó; revocar un digital es una decisión posterior, no un error).

**La opción (a) de `maybeCompleteOrderLifecycle` sigue siendo necesaria incluso con la (b)** — no la reemplaza. Un pedido mixto (una entrega física que todavía no se completó + un digital ya `AVAILABLE`/`COMPLETED`) donde se revoca el digital *antes* de que la física se complete necesita que `maybeCompleteOrderLifecycle` sepa, más adelante, que un `DIGITAL` `CANCELLED`/`REVOKED` tampoco bloquea — si no, el pedido vuelve a quedar atascado para siempre apenas se revoca antes de tiempo. Van los dos cambios juntos.

---

## Auditoría contra el código

| Lo que dice la auditoría / D9 | Hoy en el código | ¿Sigue? |
|---|---|---|
| (M29) "Revocar un producto digital deja su entrega `CANCELLED`" | `fulfillment-transitions.ts:49-53`, tabla `DIGITAL`: `AVAILABLE`/`DELIVERED` → `REVOKED` da `status: 'CANCELLED'` | Sí |
| (M29) "El pedido no se cierra nunca porque solo se completa con todas las entregas `COMPLETED`" | `maybe-complete-order-lifecycle.data.ts:37`: `if (order.fulfillments.some((f) => f.status !== 'COMPLETED')) return` — ninguna excepción | Sí |
| (D9) "Una venta POS de un digital pagado al instante marca el fulfillment `COMPLETED` directamente, sin pasar por `AVAILABLE`" | Confirmado en `resolve-fulfillment-state.ts:36-44` — pero inalcanzable hoy (`posOrderSchema` rechaza `fulfillmentType: 'DIGITAL'`, ver arriba) | El bug existe en el código, no en ningún pedido real todavía |

**Hallazgo propio de esta revisión (no en la auditoría ni en D9):** `AVAILABLE` sin revocar nunca tampoco completaba el pedido — se corrige con la opción (b), no quedando ya fuera de alcance.

---

### Todos los caminos revisados

**La tabla `TRANSITIONS.DIGITAL` y `OPEN_STATUSES`:**

- `resolveFulfillmentTransition` rechaza de entrada cualquier fulfillment que no esté en `PENDING`/`IN_PROGRESS` (`OPEN_STATUSES`, `fulfillment-transitions.ts:67`). Con `PENDING → AVAILABLE` dejando `COMPLETED`, ese mismo guardia **ya** impide volver a tocarlo por este camino — por eso "revocar" no puede seguir viviendo en esta tabla, necesita un camino que la ignore a propósito (igual que `undoOrderHandoverService` ignora `OPEN_STATUSES` para deshacer un retiro/entrega).
- Quitar las filas `AVAILABLE: { REVOKED: 'CANCELLED' }` y `DELIVERED: { REVOKED: 'CANCELLED' }`: nada más las usa (confirmado por grep — solo `fulfillment-action-buttons.tsx` manda `digitalStatus: 'REVOKED'`, y eso se rewirea al servicio nuevo).
- `DigitalStatus.DELIVERED` sigue sin ningún escritor en todo el código (mismo hallazgo ya anotado por D9) — queda como un valor del enum sin camino, el servicio nuevo lo acepta como origen por si algún día alguien lo escribe (descarga rastreada), sin que haga falta construir ese camino ahora.

**`revokeDigitalAccessService`, quién lo usa y qué toca:**

- Único caller: el botón "Revocar acceso" (`fulfillment-action-buttons.tsx`), vía una acción nueva con el **mismo permiso que hoy** (`can_update_orders`, el mismo que cualquier otro movimiento de fulfillment) — no se eleva ni se restringe el permiso, no fue parte de la decisión.
- No toca stock (los digitales no tienen stock, confirmado en `sales-d9-digital-unpaid-handover.md` y re-confirmado acá: `DigitalProduct` no tiene columnas de inventario).
- No toca pagos ni `paidTotal`/`paymentStatus`.
- **No llama a `maybeCompleteOrderLifecycle` ni toca `Order.lifecycleStatus`/`completedAt` — a propósito**, es la forma más literal de cumplir "no reabre el pedido". Como esa función solo mueve `OPEN → COMPLETED` (nunca al revés), llamarla sería inofensivo, pero no llamarla es más simple de razonar y no depende de esa garantía.
- Toma el mismo candado de orden que el resto de M29/D7 (`lockOrderForUpdateData`) — revocar puede competir con cancelar el pedido entero, o con otra revocación del mismo fulfillment (doble clic).

**Efecto colateral de que `DIGITAL` ahora llegue a `COMPLETED` por primera vez — 3 lugares que asumían que un fulfillment `COMPLETED` era siempre físico:**

1. **`undo-order-handover.service.ts` / `get-handover-undo-blocker.data.ts` (M29 resto, `undoOrderHandoverService`):** el servicio, después de pasar el blocker, hace `const isPickup = fulfillment.type === 'PICKUP'` y si no, **asume `DELIVERY`** (`toSubStatus = isPickup ? 'READY_FOR_PICKUP' : 'AWAITING_COURIER'`) — nunca contempló un tercer tipo porque antes de este cambio ningún `DIGITAL` llegaba a `COMPLETED`. Si alguien invocara esta acción con el `fulfillmentId` de un digital ya `AVAILABLE`/`COMPLETED` (hoy el botón no lo ofrece — el guardia de la pantalla ya excluye `type !== "DIGITAL"` — pero el *servidor* no repetía ese chequeo), le escribiría `deliveryStatus: 'AWAITING_COURIER'` a un fulfillment digital, un dato sin sentido. **Hace falta un chequeo defensivo en el servidor**, no solo en la pantalla — igual que D7/M29 nunca confían solo en que la pantalla no ofrezca un botón.
2. **`order-detail-fulfillment.tsx`:** el pie con los botones de acción (`FulfillmentActionButtons`) solo se renderiza si `mainFulfillment.status !== 'COMPLETED' || canUndoHandover` (línea 109) — escrito cuando la única forma de que un fulfillment `COMPLETED` todavía tuviera algo para hacer era el plazo de 48h para deshacerlo. Con un digital `AVAILABLE`/`COMPLETED`, `canUndoHandover` va a ser `false` (por el punto 1, `DIGITAL` queda afuera de "deshacer"), así que sin ajustar esta condición **el botón "Revocar acceso" nunca se vería** una vez hecho disponible. Necesita su propia condición.
3. **`fulfillment-action-buttons.tsx`, el guardia de "estados terminales sin acciones" del bloque `DIGITAL`:** hoy incluye `fulfillment.status === "COMPLETED"` como motivo para no mostrar nada — necesario antes (no había ningún digital `COMPLETED` que no fuera también algo peor), pero con la opción (b) es exactamente el estado en el que **sí** hay algo para hacer ("Revocar acceso"). Se saca esa condición del guardia (las únicas combinaciones donde de verdad no hay nada que hacer siguen cubiertas por `digitalStatus === "EXPIRED" || "REVOKED" || status === "CANCELLED"`).

**Qué NO cambia (ya funciona bien con la regla general "`COMPLETED` = entregado/liberado, no se toca"):**

- **`cancelOrderFulfillmentsData` (cancelar el pedido entero):** `where: { orderId, status: { not: 'COMPLETED' } }` — un digital ya `AVAILABLE`/`COMPLETED` queda afuera del cancelado masivo, igual que un retiro/envío ya entregado (D7: "cancelar nunca repone lo ya entregado"). Correcto sin tocar nada: el acceso ya se dio, cancelar el pedido no lo retira (para eso está "Revocar acceso").
- **`getOrderReopenBlockerData` (M23, reabrir un pedido cancelado):** cuenta cualquier `status: 'COMPLETED'` como `HANDED_OVER` y bloquea el reopen — con la opción (b) esto también cubre un digital ya disponible antes de cancelarse, correctamente (no se puede "reabrir" un pedido que ya entregó algo). Sin cambios, se generaliza solo.
- **`reopen-cancelled-order.service.ts:74-78`:** su filtro de `digitalStatus NOT IN (REVOKED, EXPIRED)` para decidir qué fulfillments sí vuelven a `PENDING`/`IN_PROGRESS` al reabrir sigue siendo correcto — ya no puede alcanzar nunca a un digital `AVAILABLE` (ese nunca llega a `CANCELLED` salvo por una revocación explícita, y ahí cae en el otro filtro). Sin cambios.
- **`cancel-order.service.ts` (`handedOverIds`, D7):** un digital `AVAILABLE`/`COMPLETED` entra en el mismo set que un retiro/envío entregado, y por lo tanto se excluye del restock — correcto y sin cambios (los digitales no tenían stock para reponer de todas formas, `isDigitalSnapshot` ya lo filtra en `get-order-refund-lines.ts`).
- **Analíticas/KPIs, seguimiento de la tienda:** se benefician igual que con la opción (a) — ahora un digital nunca revocado también entra a los KPIs apenas se hace disponible, no solo cuando se revoca.
- **D9 (`handsOver`, `payLaterEnabled`):** la condición que agrega D9 es por `transition.to === 'AVAILABLE'`, no por el `status` resultante — sigue disparando igual que antes, sin tocarla.

---

## Cambio

### 1. `features/sales/utils/fulfillment-transitions.ts` — AVAILABLE es terminal

```ts
DIGITAL: {
  PENDING: { AVAILABLE: 'COMPLETED' },
},
```

Se borran las dos filas `REVOKED` (pasan al servicio nuevo). Actualizar el comentario de cabecera de `TRANSITIONS` y el de `OPEN_STATUSES` para explicar por qué: "making a digital product available is itself the terminal step — there's nothing else to hand over — so revoking afterward can't be a step in this table; it has its own service (M29 resto, opción b)."

### 2. Nuevo: `features/sales/services/revoke-digital-access.service.ts`

Mismo armado que `undo-order-handover.service.ts` (candado + una transacción, sin pasar por `resolveFulfillmentTransition`):

```ts
export async function revokeDigitalAccessService(input: {
  orderId: string
  fulfillmentId: string
  actorUserId: string
}): Promise<void> {
  const { orderId, fulfillmentId, actorUserId } = input

  await prisma.$transaction(async (tx) => {
    await lockOrderForUpdateData(tx, orderId)

    const fulfillment = await tx.orderFulfillment.findFirst({
      where: { id: fulfillmentId, orderId },
      select: { type: true, status: true, digitalStatus: true },
    })
    if (!fulfillment) throw new PosOrderError(ORDER_ERROR_MESSAGES.NOT_FOUND)
    if (fulfillment.type !== 'DIGITAL' || (fulfillment.digitalStatus !== 'AVAILABLE' && fulfillment.digitalStatus !== 'DELIVERED')) {
      throw new PosOrderError(ORDER_ERROR_MESSAGES.FULFILLMENT_TRANSITION_NOT_ALLOWED)
    }

    const moved = await tx.orderFulfillment.updateMany({
      where: { id: fulfillmentId, orderId, digitalStatus: fulfillment.digitalStatus },
      data: { status: 'CANCELLED', digitalStatus: 'REVOKED', cancelledAt: new Date() },
    })
    if (moved.count === 0) throw new PosOrderError(ORDER_ERROR_MESSAGES.FULFILLMENT_CHANGED)

    await tx.orderEvent.create({
      data: createOrderEventData(orderId, actorUserId, {
        eventType: 'FULFILLMENT_UPDATED',
        from: { fulfillmentStatus: fulfillment.status, subStatus: fulfillment.digitalStatus },
        to: { fulfillmentStatus: 'CANCELLED', subStatus: 'REVOKED' },
      }),
    })
    // Deliberately not calling maybeCompleteOrderLifecycle / touching lifecycleStatus:
    // revoking doesn't reopen the order (business decision, 2026-11-04).
  }, STOCK_TRANSACTION_OPTIONS)
}
```

Reusa `ORDER_ERROR_MESSAGES.NOT_FOUND`, `FULFILLMENT_TRANSITION_NOT_ALLOWED` y `FULFILLMENT_CHANGED` — ya existen, ningún mensaje nuevo.

### 3. Nuevo: `features/sales/actions/revoke-digital-access.action.ts`

Mismo molde que `update-order-fulfillment.action.ts` (sin el try/catch extra de `undoOrderHandoverAction`, no hace falta — `actionWrapper` ya reenvía `PosOrderError.messageValues`):

```ts
export async function revokeDigitalAccessAction(
  orderId: string,
  input: RevokeDigitalAccessActionInput
): Promise<ServerResponse<null>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const storeId = await getOrderStoreIdData(orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_orders')

    await revokeDigitalAccessService({ orderId, fulfillmentId: input.fulfillmentId, actorUserId: dbUser.id })

    revalidatePath(`/[locale]/stores/[subdomain]/orders/${orderId}`, 'page')
    return formatSuccess(ORDER_SUCCESS_MESSAGES.UPDATED, null)
  })
}
```

### 4. Tipos — `features/sales/types/order-management.types.ts`

```ts
/** "Revocar acceso" on an AVAILABLE/DELIVERED digital fulfillment (M29 resto,
 * opción b) — doesn't go through resolveFulfillmentTransition, same reason
 * undoOrderHandoverService doesn't: making it available is itself the
 * terminal step. Doesn't reopen the order. */
export interface RevokeDigitalAccessActionInput {
  fulfillmentId: string
}

export interface RevokeDigitalAccessInput extends RevokeDigitalAccessActionInput {
  orderId: string
  actorUserId: string
}
```

### 5. `features/sales/components/order-detail/fulfillment-action-buttons.tsx`

- Import `revokeDigitalAccessAction` junto a `updateOrderFulfillmentAction`.
- Sacar `fulfillment.status === "COMPLETED"` del guardia de "estados terminales sin acciones" del bloque `DIGITAL` (línea ~260) — quedan `digitalStatus === "EXPIRED" || "REVOKED" || status === "CANCELLED"`.
- Nuevo `handleRevoke`, mismo patrón que `handleUpdate` pero llamando a la acción nueva:
  ```ts
  const handleRevoke = () => {
    setPendingAction('revokeAccess');
    const toastId = toast.loading(safeTranslate(tGlobal, 'global.loading', 'Cargando...'));
    startTransition(async () => {
      try {
        const result = await revokeDigitalAccessAction(orderId, { fulfillmentId: fulfillment.id });
        if (result.hasError) {
          toast.error(translateMessageKey(result.message, tGlobal, unexpectedError, result.messageValues), { id: toastId });
        } else {
          toast.success(t('detail.actions.revokeAccessSuccess'), { id: toastId });
        }
      } catch {
        toast.error(unexpectedError, { id: toastId });
      } finally {
        setPendingAction(null);
      }
    });
  };
  ```
- En el `ConfirmDialog` de "Revocar acceso" (línea ~301-316), cambiar `onConfirm={() => handleUpdate('revokeAccess', { digitalStatus: "REVOKED" }, 'detail.actions.revokeAccessSuccess')}` por `onConfirm={handleRevoke}`. `isActionPending('revokeAccess')` sigue funcionando igual (mismo `pendingAction`).
- **No se toca** la rama `digitalStatus === "PENDING"` ("Hacer disponible", con su `{handoverDialog}` de D9) ni ningún otro bloque (`PICKUP`, `DELIVERY`, `undoHandover`).

### 6. `features/sales/data/get-handover-undo-blocker.data.ts` — defensivo, necesario por la opción (b)

```ts
export async function getHandoverUndoBlockerData(
  tx: PrismaTransactionClient,
  orderId: string,
  fulfillmentId: string,
  now: Date = new Date(),
): Promise<HandoverUndoBlocker | null> {
  const fulfillment = await tx.orderFulfillment.findFirst({
    where: { id: fulfillmentId, orderId },
    select: { type: true, status: true, completedAt: true },
  })
  if (!fulfillment || fulfillment.type === 'DIGITAL' || fulfillment.status !== 'COMPLETED' || !fulfillment.completedAt) {
    return 'NOT_COMPLETED'
  }
  if (now.getTime() - fulfillment.completedAt.getTime() > UNDO_WINDOW_MS) return 'WINDOW_EXPIRED'
  return null
}
```

Un `DIGITAL` nunca pasa de `'NOT_COMPLETED'`, así que `undoOrderHandoverService` nunca llega a su `isPickup ? ... : ...` (que trataría cualquier no-pickup como delivery). Actualizar el JSDoc de la función para mencionar por qué.

### 7. `features/sales/components/order-detail/order-detail-fulfillment.tsx` — el pie tiene que seguir mostrándose

```ts
const digitalRevocable =
  mainFulfillment?.type === 'DIGITAL' &&
  (mainFulfillment.digitalStatus === 'AVAILABLE' || mainFulfillment.digitalStatus === 'DELIVERED');

// ...
{mainFulfillment && (mainFulfillment.status !== 'COMPLETED' || canUndoHandover || digitalRevocable) && (
  <BaseCardFooter align="end">
    <FulfillmentActionButtons ... />
  </BaseCardFooter>
)}
```

Sin esto, una vez que un digital pasa a `COMPLETED`/`AVAILABLE` el pie entero (y el botón "Revocar acceso") deja de renderizarse, porque `canUndoHandover` da `false` para `DIGITAL` (punto 6) y antes de este cambio esa era la única razón por la que un `COMPLETED` seguía mostrando algo.

### 8. `features/sales/data/maybe-complete-order-lifecycle.data.ts` — sigue haciendo falta

Igual que en la opción (a): un `DIGITAL` `CANCELLED` con `digitalStatus` `REVOKED`/`EXPIRED` no debe bloquear que el resto del pedido complete (caso: pedido mixto donde el digital se revoca antes de que la otra entrega se complete).

```ts
const DIGITAL_DONE_SUB_STATUSES: DigitalStatus[] = ['REVOKED', 'EXPIRED']

function isFulfillmentDone(f: { status: FulfillmentStatus; type: FulfillmentType; digitalStatus: DigitalStatus | null }): boolean {
  if (f.status === 'COMPLETED') return true
  return f.type === 'DIGITAL' && f.status === 'CANCELLED' && !!f.digitalStatus && DIGITAL_DONE_SUB_STATUSES.includes(f.digitalStatus)
}
```

y usar `order.fulfillments.some((f) => !isFulfillmentDone(f))` en vez de `f.status !== 'COMPLETED'`. Pedir también `type`/`digitalStatus` en el `select`. Importar `DigitalStatus`, `FulfillmentStatus`, `FulfillmentType` de `@prisma/client`.

### 9. `features/sales/utils/resolve-fulfillment-state.ts` — Hallazgo B

```ts
if (checkoutMode === 'PAID') {
  if (fulfillmentType === 'DELIVERY') {
    return { status: 'PENDING', pickupStatus: null, deliveryStatus: 'AWAITING_COURIER' }
  }
  if (fulfillmentType === 'DIGITAL') {
    // Unlike an instant pickup, a digital sale isn't handed over at checkout —
    // someone still has to flip it to "available" by hand (D9's payLaterEnabled
    // check runs there, and it's the terminal/COMPLETED step now, M29 resto
    // opción b). Same PENDING the storefront branch above already uses.
    return { status: 'PENDING', pickupStatus: null, deliveryStatus: null }
  }
  // PICKUP
  if (!scheduledFor && !pickupElsewhere) {
    return { status: 'COMPLETED', pickupStatus: 'PICKED_UP', deliveryStatus: null }
  }
  return { status: 'PENDING', pickupStatus: 'IN_PREPARATION', deliveryStatus: null }
}
```

Actualizar el comentario de cabecera del archivo. No hace falta tocar `create-order-fulfillments.data.ts` (ya pone `digitalStatus: 'PENDING'` aparte) ni `order-creation.schema.ts`/`PosFulfillmentType` (no se habilita vender digitales por POS, ver "Fuera de alcance").

---

### Tests

**1. `__tests__/features/sales/fulfillment-transitions.test.ts`** (existente, actualizar):
- `digital('PENDING', 'PENDING') → { digitalStatus: 'AVAILABLE' }` ahora da `'COMPLETED'` (era `'IN_PROGRESS'`).
- Las dos aserciones de `AVAILABLE → REVOKED` / `DELIVERED → REVOKED` dando `'CANCELLED'` se borran (ya no son un paso de esta tabla) y se reemplazan por: `statusOf(digital('COMPLETED', 'AVAILABLE'), { digitalStatus: 'REVOKED' })` da `null` (rechazado por `OPEN_STATUSES`, ni siquiera llega a mirar la tabla) — confirma que revocar no puede volver a vivir acá por accidente.
- El resto de los casos de `DIGITAL` (líneas de "rejected steps") no cambian.

**2. Nuevo: `__tests__/features/sales/revoke-digital-access.integration.test.ts`** (base real, mismo armado que `update-order-fulfillment-guards.integration.test.ts`: `orderWith`, `cleanup()` por dueño propio, `rejectionOf`):
1. **Flujo real completo:** pedido pagado con un solo fulfillment `DIGITAL`/`PENDING`/`digitalStatus: PENDING` → `updateOrderFulfillmentService({ digitalStatus: 'AVAILABLE' })` (hoy ya completa el pedido solo, confirma la opción (b)) → `revokeDigitalAccessService` → el fulfillment queda `CANCELLED`/`REVOKED`, `cancelledAt` seteado, **y el pedido sigue `COMPLETED`** (no se reabre, `completedAt` sin cambios) — el caso central de todo este plan.
2. **No se puede revocar un `PENDING`** (todavía no se hizo disponible): `FULFILLMENT_TRANSITION_NOT_ALLOWED`.
3. **No se puede revocar un fulfillment que no es `DIGITAL`:** `FULFILLMENT_TRANSITION_NOT_ALLOWED` (defensivo — hoy la pantalla nunca lo pediría, pero el servidor no confía solo en eso).
4. **Fulfillment de otra orden:** `NOT_FOUND` (scoping por `orderId`, mismo patrón que M29 original).
5. **Dos revocaciones del mismo fulfillment a la vez:** una pasa, la otra `FULFILLMENT_CHANGED`; un solo evento `FULFILLMENT_UPDATED` de la revocación.
6. **Mixto:** un `PICKUP` todavía `PENDING` + un `DIGITAL` ya `AVAILABLE`/`COMPLETED` (pedido sigue `OPEN` en conjunto) → revocar el digital no cambia `lifecycleStatus` (sigue `OPEN`, lo decide el `PICKUP` pendiente) — confirma que revocar no interfiere con la cuenta del resto.
7. **Revocar `DELIVERED`** (creado directo con Prisma, ya que nada lo escribe hoy) también funciona — mismo resultado que `AVAILABLE`.

**3. Extender `__tests__/features/sales/undo-order-handover.integration.test.ts`** (existente, D9/M29 resto) con un caso defensivo:
8. **Un fulfillment `DIGITAL` ya `COMPLETED`/`AVAILABLE` no se puede "deshacer" por `undoOrderHandoverService`:** da `HANDOVER_UNDO_NOT_COMPLETED`, y el fulfillment no se toca (ni `deliveryStatus` ni ningún campo de `DELIVERY` aparece escrito en un fulfillment `DIGITAL`) — el caso que motiva el punto 6 de "Cambio".

**4. `__tests__/features/sales/digital-fulfillment-completion.integration.test.ts`** (nuevo, para `maybeCompleteOrderLifecycle`, punto 8 de "Cambio" — ya no hace falta un caso "AVAILABLE sin revocar nunca → sigue sin cerrar" porque con la opción (b) eso ya no es cierto):
1. **Mixto: un `PICKUP` `COMPLETED` + un `DIGITAL` `CANCELLED`/`REVOKED` (creados ya así, sin pasar por los servicios) → el pedido cierra solo** al llamar `maybeCompleteOrderLifecycle` directo (vía cualquiera de sus 4 callers — usar `addOrderPaymentData`-style, o simplemente invocar la función exportada en el test con una transacción propia). Antes del fix, este mismo caso quedaba `OPEN` para siempre.
2. **No pagado:** mismo mixto pero `paymentStatus` no terminal → sigue `OPEN` (la regla de pago no se saltea).
3. **Otro fulfillment todavía `PENDING` (no `COMPLETED` ni `CANCELLED`/`REVOKED`) → sigue `OPEN`** (el arreglo no completa de más).

**5. Extender `__tests__/features/sales/resolve-fulfillment-state.test.ts`** (Hallazgo B):
4. `resolveFulfillmentState('PAID', 'DIGITAL', undefined, 'POS')` → `{ status: 'PENDING', pickupStatus: null, deliveryStatus: null }` (hoy da `COMPLETED`/`PICKED_UP` — el caso que se arregla).
5. `resolveFulfillmentState('PAID', 'DIGITAL', undefined, 'STOREFRONT')` sigue igual (`PENDING`) — confirma que no se tocó ese branch.
6. `resolveFulfillmentState('UNPAID', 'DIGITAL', undefined, 'POS')` sigue en `PENDING` (ya estaba bien).

### Tests existentes que tienen que seguir pasando

- `__tests__/features/sales/update-order-fulfillment-guards.integration.test.ts` (sin tipos digitales, comportamiento no cambia; confirma que `PICKUP`/`DELIVERY` siguen igual).
- `__tests__/features/sales/unpaid-handover.integration.test.ts` (D7, pedidos físicos).
- `__tests__/features/sales/reservation-expiry.integration.test.ts`, `expired-handover-and-closed-branch.integration.test.ts`.
- `__tests__/features/sales/digital-unpaid-handover.integration.test.ts` (D9, 5 casos — usa `PENDING → AVAILABLE`; revisar que sus asserts no dependan de que el resultado sea `IN_PROGRESS`, porque con este cambio pasa a `COMPLETED`) y `__tests__/features/products/get-download-url.integration.test.ts` (D9, 2 casos — no debería importarle el `status`, solo mira `digitalStatus`).
- `__tests__/features/sales/undo-order-handover.integration.test.ts` (los casos existentes de `PICKUP`/`DELIVERY` no cambian).
- `__tests__/features/sales/fulfillment-action-buttons.test.tsx`: ya no corre bajo `bun test` (nota preexistente, `vi.mock` de vitest) — no es nuevo de este cambio, no se investiga.

---

## Documentación (al terminar)

- **Este archivo:** `Estado` a `implementado (<fecha>)`, con "Lo que cambió al implementar" si algo difiere (muy probable, dado el tamaño del cambio).
- **`sales-full-audit-2026-10-28.md`:**
  - la nota "⏳ Hallazgo (de `sales-m29-fulfillment-transitions.md`...)" dentro del bloque M29 (línea 959) pasa a "✅ Hecho (`<fecha>`): ..." con el link a este archivo, resumiendo que `AVAILABLE` ahora es terminal y revocar tiene su propio servicio, sin reabrir el pedido;
  - la fila M29 de "Qué queda: código" (línea 101) se borra;
  - el renglón del roadmap ("Orden sugerido de arreglos", línea 1182) ya dice "M29 (resto, 2026-11-03)" por la otra mitad (undo-fulfillment) — agregar la fecha de este cambio.
- **`sales-m29-fulfillment-transitions.md`:** su "Fuera de alcance" ("Un digital revocado deja el envío CANCELLED y el pedido no se cierra nunca: pasaba antes también") pasa a resuelto, con el link.
- **`sales-d9-digital-unpaid-handover.md`:** su "Fuera de alcance" ("Una venta de POS de un digital pagado nunca puede 'hacerse disponible'... si se quiere arreglar, es un punto nuevo") pasa a resuelto (defensivo, sigue sin ser alcanzable), con el link — **sin reabrir ni tocar el resto de la sección D9**.
- **`pos-manual-test-plan.md`:** sección M29, casos nuevos: vender un digital desde la tienda, marcarlo disponible (confirmar que el pedido se ve como completado en el listado), revocar el acceso (confirmar que el pedido *sigue* completado, no vuelve a "pendiente").

---

## Fuera de alcance

- **Habilitar la venta de productos digitales por POS** (sumar `'DIGITAL'` a `PosFulfillmentType`/`FULFILLMENT_TYPES`, y una pantalla que lo ofrezca): no es un bug, es una funcionalidad nueva que nadie pidió. El arreglo del Hallazgo B es puramente defensivo para cuando (si) se decida construirla.
- **`validateFulfillmentSubStatus` sin uso:** punto de limpieza propio (M5/M21/M29 en "Qué queda: código") — no se toca acá.
- **Un motivo (`reason`) para "Revocar acceso":** no se pidió, y la pantalla hoy no lo captura (a diferencia de "Deshacer retiro/entrega", que sí lo exige). Si se quiere auditar *por qué* se revocó algo más allá del propio evento `FULFILLMENT_UPDATED`, es una mejora aparte.
- **`DigitalStatus.EXPIRED`/`DELIVERED` como estados alcanzables** (un cron de vencimiento de descargas, un tracking real de "ya se descargó"): ningún camino de código los escribe hoy; el servicio nuevo y `maybeCompleteOrderLifecycle` los tratan de forma consistente por si algún día aparecen, sin construir ese camino ahora.
- **Cualquier otro archivo o texto que tocó D9** (`update-order-fulfillment.service.ts`, la rama `PENDING` de `fulfillment-action-buttons.tsx`, `get-download-url.service.ts`, los i18n de `detail.unpaidHandover.description`): ya resueltos ahí, no se reabren ni se duplican acá.

---

## Lo que cambió al implementar (2026-11-04)

Se siguió el plan tal cual en su diseño, con dos ajustes encontrados recién al escribir el código (ninguno cambia la decisión de negocio, los dos son necesarios para que la opción (b) funcione sin romper nada):

- **Dos efectos colaterales más de que `DIGITAL` llegue a `COMPLETED` por primera vez, no anticipados al escribir "Decisión confirmada" pero sí cubiertos en "Todos los caminos revisados" una vez que se los buscó a propósito:**
  - `get-handover-undo-blocker.data.ts`: sin excluir `type === 'DIGITAL'`, `undoOrderHandoverService` habría podido escribirle `deliveryStatus: 'AWAITING_COURIER'` a un fulfillment digital (su `isPickup ? ... : delivery` nunca contempló un tercer tipo, porque antes ningún `DIGITAL` llegaba a `COMPLETED`). Se agregó el chequeo y un test defensivo en `undo-order-handover.integration.test.ts`.
  - `order-detail-fulfillment.tsx`: el pie con los botones de acción no se mostraba para un fulfillment `COMPLETED` salvo que `canUndoHandover` fuera `true` — y `canUndoHandover` da `false` para `DIGITAL` por el punto anterior. Se agregó `digitalRevocable` para que el pie (y el botón "Revocar acceso") sigan mostrándose.
- **`fulfillment-action-buttons.test.tsx` no se tocó ni se corrió**: ya fallaba antes de este cambio bajo `bun test` (usa `vi.mock` de vitest, que bun no tiene) — confirmado de nuevo, no es nuevo de este cambio.
- **Dos fallas preexistentes confirmadas con `git stash`, no tocadas** (ninguna tiene que ver con `DIGITAL`):
  - `unpaid-handover.integration.test.ts` → *"cancelling never puts back what was handed over > a delivery still on its way is put back, like before"* — `PosOrderError: errors.order.depositDecisionRequired` desde `cancel-order.service.ts:135`. Ya la había encontrado y reportado D9 (`sales-d9-digital-unpaid-handover.md`).
  - `pickup-branch-stock.integration.test.ts` → *"cancelling puts the units back at the pickup branch"* — mismo `depositDecisionRequired`, misma familia de falla (`cancel-order.service.ts`'s seña al cancelar, `sales-deposit-on-cancel.md`), no reportada hasta ahora en ningún doc de M29/D9 — se reporta ahora.
  - `activity-log-gaps.test.ts`: las 7 pruebas del archivo fallan bajo `bun test` por mocks de Prisma/vitest que no funcionan ahí — confirmado que es puramente de infraestructura del test (no de este cambio): ninguna usa un fulfillment `DIGITAL`.
- **Todo lo demás** (la tabla de `fulfillment-transitions.ts`, el servicio y la acción nuevos, el rewiring del botón "Revocar acceso", `maybeCompleteOrderLifecycle`, `resolve-fulfillment-state.ts`) se implementó igual que en el plan.
- **Tests:** además de los dos archivos nuevos (`revoke-digital-access.integration.test.ts`, 7 casos; `digital-fulfillment-completion.integration.test.ts`, 5 casos), se actualizaron `fulfillment-transitions.test.ts` (2 casos), `resolve-fulfillment-state.test.ts` (+3 casos), y los dos archivos de D9 que ya no podían seguir pasando sin ajustarse: `digital-unpaid-handover.integration.test.ts` (3 asserts de `IN_PROGRESS`→`COMPLETED`, y su bloque "revoking access" rewireado a `revokeDigitalAccessService`) y `undo-order-handover.integration.test.ts` (+1 caso defensivo). `bunx tsc --noEmit` y `eslint` sin errores nuevos; `bun test` en verde en los 8 archivos relevantes (63/63), corridos también junto a `update-order-fulfillment-guards`, `get-download-url`, `reservation-expiry` y `expired-handover-and-closed-branch` (sin digitales, confirmando que no cambiaron).
