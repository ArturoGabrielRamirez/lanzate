# D9 — ¿Se puede liberar la descarga de un producto digital sin cobrar?

**Estado: implementado (2026-11-04).** Lo que sigue es el plan original (2026-11-04); se implementó tal cual, con las tres preguntas de "Decisiones" confirmadas por Horacio antes de escribir código. Al final, "Lo que cambió al implementar".

Auditoría: `sales-full-audit-2026-10-28.md`, la nota "⏳ Hallazgo (2026-11-01), fuera de D7 — productos digitales" dentro de D7 (línea ~1152). No es un punto de la auditoría original del 2026-10-28 (no tenía letra); se abre como **D9** porque D8 (moneda) ya está decidido.

Relacionados:
- `sales-d7-unpaid-handover.md` — el mismo problema, ya resuelto para retiros y envíos. D9 es la misma decisión extendida a `DIGITAL`, no una nueva.
- `sales-m29-digital-revoke-completion.md` — plan sin implementar sobre otro bug de los digitales (el pedido nunca cierra solo); no lo toca D9, pero las dos cosas conviven en el mismo archivo (`fulfillment-transitions.ts`, `update-order-fulfillment.service.ts`), así que conviene mirar ese plan para no pisarlo si ambos se implementan cerca en el tiempo.

> **Para quien implemente:** volvé a leer `update-order-fulfillment.service.ts`, `fulfillment-transitions.ts`, `fulfillment-action-buttons.tsx` y `get-download-url.service.ts` antes de tocar nada — otra sesión puede haber cambiado algo desde el 2026-11-04 (en particular si M29 resto digital ya se implementó, `maybeCompleteOrderLifecycle` habrá cambiado).

---

## Lo que cambió al verificar (importante para la decisión)

La nota de D7 asume que pasar a `AVAILABLE` "habilita la descarga del archivo digital al comprador". Verificado en el código: **hoy no existe ningún camino que conecte esa transición con una descarga real.**

- `fulfillment-action-buttons.tsx` (botón "Hacer disponible") solo manda `digitalStatus: 'AVAILABLE'` a `updateOrderFulfillmentService`. No copia `downloadUrl` del `DigitalProduct` al `OrderFulfillment` (los campos `OrderFulfillment.downloadUrl/downloadLimit/downloadCount/expiresAt` del schema quedan siempre en su valor por default — nada los escribe).
- `getDownloadUrlAction` / `getDownloadUrlService` (`features/products/actions/get-download-url.action.ts`, `features/products/services/get-download-url.service.ts`) es la única pieza de código que devuelve una URL de descarga real (la del `DigitalProduct`, no la del fulfillment). **No la llama ninguna pantalla** (`grep` de `getDownloadUrlAction` en todo el repo: solo se define, se exporta y aparece en un doc de tareas viejo). No hay página de "mis compras / descargar" en el storefront ni en ningún lado.
- Ese servicio, además, **no mira `digitalStatus` ni `paymentStatus` del pedido** — solo que el usuario sea dueño del `orderItem`, que el producto coincida, que no esté vencido y que no se pasó el límite de descargas. Si algún día se lo conecta a una pantalla tal cual está, cualquier comprador con una orden (pagada o no, "disponible" o no) podría descargar.

**Conclusión:** hoy, marcar "disponible" sin cobrar no le da nada a nadie en la práctica — es un bug de permisos en un camino administrativo (el cajero/dueño marca el pedido como lo que no es) que todavía no tiene su otra mitad (la descarga real). Pero:
1. Es la misma clase de error que D7 ya cerró para retiros y envíos — dejarlo así es inconsistente y, en cuanto se conecte la descarga real (parece la pieza que falta para que "vender productos digitales" funcione de punta a punta), el agujero se vuelve real de inmediato.
2. El `getDownloadUrlService` sin usar **también** tiene el mismo agujero, más grave: ni siquiera mira `digitalStatus`. Si el día que se conecte a una pantalla nadie se acuerda de este hallazgo, un comprador con cualquier orden (pagada o no) descarga.

---

## Decisiones (confirmadas por Horacio, 2026-11-04)

**Pregunta 1 (la que pide la auditoría): ¿se aplica a `DIGITAL` la misma regla de `payLaterEnabled` que D7 usa para retiros y envíos?**

- (a) Sí, igual que D7: con el ajuste prendido, pasar a "disponible" sin cobrar pide confirmar y queda anotado; con el ajuste apagado, se rechaza hasta cobrar del todo.
- (b) Tratar los digitales distinto (más estricto: nunca liberar sin cobrar, sin importar el ajuste — un archivo, a diferencia de un envío, se puede volver a descargar infinitas veces una vez liberado, así que "entregarlo y cobrar después" es más arriesgado que un envío en camino).
- (c) No tocarlo: dejarlo como está, total hoy no hace nada (ver el hallazgo de arriba).

**Decidido: (a).** Misma regla que D7, sin inventar nada nuevo: el ajuste `payLaterEnabled` sigue siendo el único lugar donde la tienda decide qué tan estricta es con "entregar sin cobrar", para los tres tipos de fulfillment por igual.

**Pregunta 2 (nueva, no estaba en la nota de D7): ¿se corrige también el agujero de `getDownloadUrlService`, hoy código sin usar?**

- (a) Sí: agregarle el mismo control (`digitalStatus` del fulfillment de esa orden) aunque hoy nadie lo llame.
- (b) No: código muerto, fuera de alcance, se arregla cuando se construya la pantalla de descarga.

**Decidido: (a).** Se cierra también el agujero del servicio sin usar, para que quede protegido desde ya y nadie tenga que acordarse de este hallazgo el día que se conecte a una pantalla.

**Pregunta 3 (texto del diálogo de confirmación): ¿se agrega una redacción específica para digital, o se usa el texto genérico ya existente?**

- (a) Específica: un caso `AVAILABLE` en el `select` de `detail.unpaidHandover.description`, sin mencionar stock (no aplica a un archivo).
- (b) Genérica: reusar el caso `other` ya existente ("¿Lo entregás igual? El stock se descuenta ahora."), sin texto nuevo.

**Decidido: (a).** Texto específico, con el mismo tono que los casos `IN_TRANSIT`/`DELIVERED` ya existentes de D7.

---

## Auditoría contra el código (revisado 2026-11-04)

| Lo que dice la nota de D7 | Hoy en el código | ¿Sigue? |
|---|---|---|
| "D7 solo mira retiros y envíos" | `update-order-fulfillment.service.ts:84`: `handsOver = transition.to === 'IN_TRANSIT' \|\| transition.to === 'PICKED_UP' \|\| transition.to === 'DELIVERED'` — no incluye `'AVAILABLE'` | Sí |
| "Pasar un producto digital a 'disponible' no mira si el pedido está cobrado" | Confirmado: el único control de pago (paso 3a del service) está condicionado a `handsOver`, que hoy es `false` para la transición `PENDING → AVAILABLE` (`fulfillment-transitions.ts:50`) | Sí |
| "Falta decidir si se aplica la misma regla cuando se use la venta de digitales" | La venta de digitales ya se usa hoy: `isDigital` es un campo real del form de producto, `create-order-fulfillments.data.ts:67` crea el `OrderFulfillment` tipo `DIGITAL`, y `create-storefront-order.schema.ts` acepta `fulfillmentType: 'DIGITAL'` en el checkout real (ya no desde 2026-11-08, [`sales-bajo-signed-in-checkout-schema.md`](sales-bajo-signed-in-checkout-schema.md): ninguna puerta de venta acepta `DIGITAL`; los digitales se venden y caen en retiro o envío. La entrega digital armada por el servidor es lo que sigue: [`sales-digital-delivery-design.md`](sales-digital-delivery-design.md)) | No — ya no es "cuando se use", es hoy |

---

### Todos los caminos revisados

- **Quién mueve un fulfillment digital:** solo `updateOrderFulfillmentAction` → `updateOrderFulfillmentService`, igual que D7. Desde la pantalla, el único botón que hace `PENDING → AVAILABLE` es "Hacer disponible" (`fulfillment-action-buttons.tsx:269-286`). "Revocar acceso" (`AVAILABLE`/`DELIVERED → REVOKED`) no entrega nada — al contrario, saca acceso — así que no necesita el control de pago; `handsOver` no debe incluirlo.
- **`DigitalStatus.DELIVERED` como destino de una transición:** la tabla de `fulfillment-transitions.ts` nunca produce `to: 'DELIVERED'` para `DIGITAL` (solo aparece como estado de *origen*, con transición a `REVOKED`). Hoy ningún camino de código pone `digitalStatus: 'DELIVERED'` — es un valor del enum sin escritor (mismo hallazgo que ya anotó `sales-m29-digital-revoke-completion.md` sobre `EXPIRED`). No hay entonces un segundo paso "entregado" para digital que D9 deba cubrir además de `AVAILABLE`: hoy solo existe ese uno.
- **`handsOver` ya incluye el string `'DELIVERED'`** (para `DeliveryStatus.DELIVERED`, envíos). Como `DigitalStatus` también tiene un valor `'DELIVERED'`, agregar `'AVAILABLE'` a la lista es seguro y no pisa nada: son los dos únicos valores de `DigitalStatus` que podrían coincidir por nombre con otro enum (`'DELIVERED'`), y ese ya está cubierto sin problema porque hoy nunca se alcanza para `DIGITAL`.
- **Stock:** el paso 3a de D7 llama a `deductOrderStockData({ offlineReplay: true })` si el pedido no descontó todavía. Para un fulfillment `DIGITAL`, el pedido no tiene `variantInventory`/lotes que descontar en la práctica (mismo hallazgo que confirmó `sales-m29-digital-revoke-completion.md`: "los fulfillments DIGITAL no tienen renglón de stock que tocar"). Si el producto digital tuviera `trackInventory: true` por error de configuración (el form no lo fuerza a `false`), la llamada simplemente intentaría descontar como cualquier venta "pay later" — mismo comportamiento que ya existe para pickup/delivery, no es un caso nuevo que D9 invente.
- **M10 (lotes vencidos) en el mismo paso:** el paso 3b de D7 corre siempre que `handsOver` es verdadero, sin mirar el tipo. Para una orden solo con un fulfillment `DIGITAL`, `getUnacknowledgedExpiredUnitsData` no va a encontrar nada (no hay lotes). Si algún día se usa `useMixedFulfillment` con una entrega física y una digital en la misma orden (hoy ninguna pantalla lo manda, ver la nota ya existente en D7 sobre esto), marcar "disponible" el digital podría preguntar por lotes vencidos de la *otra* entrega — mismo límite ya aceptado y documentado en D7, no es nuevo de D9.
- **Reservas de stock (`InventoryReservation`) y su vencimiento (`expire-reservations.service.ts`):** un pedido solo con items digitales no reserva stock de variantes (no hay `variantId` con inventario que reservar). El vencimiento de reservas de C4/D7 no tiene nada que mirar para estos pedidos. No se toca `expire-reservations.service.ts`.
- **Cancelar (`cancel-order.service.ts`):** D7 hizo que cancelar nunca reponga lo que ya se entregó (líneas con fulfillment `COMPLETED`). Un fulfillment `DIGITAL` en `AVAILABLE` queda en `status: 'IN_PROGRESS'`, no `COMPLETED` (hallazgo ya documentado en `sales-m29-digital-revoke-completion.md`, fuera de D9) — así que el filtro de D7 por `status === 'COMPLETED'` no lo alcanza hoy. Como de todas formas no hay stock que reponer para un item digital (`get-order-refund-lines.ts:19`: `canReturnToStock` ya es `false` si `isDigitalSnapshot`), no hace falta tocar `cancel-order.service.ts` para D9: no hay nada que "no reponer de más".
- **`maybeCompleteOrderLifecycle`:** no cambia con D9. Sigue exigiendo todos los fulfillments en `COMPLETED`, y `AVAILABLE` deja `IN_PROGRESS` — el pedido queda abierto igual que hoy, pagado o no. Ese comportamiento es el tema de `sales-m29-digital-revoke-completion.md`, no de D9.
- **`getDownloadUrlService` / `getDownloadUrlAction`:** sin pantalla que los llame hoy (ver "Lo que cambió al verificar"). Si la Pregunta 2 se responde que sí, el cambio va ahí, sin tocar ninguna pantalla (no existe pantalla a tocar).
- **POS vendiendo un digital pagado al instante:** `resolve-fulfillment-state.ts` no tiene un caso especial para `fulfillmentType === 'DIGITAL'` — con `checkoutMode: 'PAID'` y sin `scheduledFor`/`pickupElsewhere` cae en la rama de "pickup instantáneo" y pone `status: 'COMPLETED'` de entrada (mientras `digitalStatus` queda en `'PENDING'`, seteado aparte en `create-order-fulfillments.data.ts:67`). Un fulfillment con `status: 'COMPLETED'` nunca pasa el filtro `OPEN_STATUSES` de `resolveFulfillmentTransition`, así que ese pedido no puede nunca pasar a `AVAILABLE` — la pantalla (`fulfillment-action-buttons.tsx:260-267`) ya lo trata como terminal sin acciones. Esto es un hallazgo aparte (una venta POS de un digital pagado nunca puede "hacerse disponible", porque nace ya "completada" sin haberlo hecho) — no lo toca D9, que es sobre pagar *antes* de liberar, no sobre este otro bug. Se anota en "Fuera de alcance" — **resuelto defensivamente el 2026-11-04**, ver ahí.

---

## Cambio

### 1. `features/sales/services/update-order-fulfillment.service.ts`

Una sola línea, el mismo patrón que ya existe:

```ts
const handsOver =
  transition.to === 'IN_TRANSIT' ||
  transition.to === 'PICKED_UP' ||
  transition.to === 'DELIVERED' ||
  transition.to === 'AVAILABLE';
```

El resto del paso 3a (ajuste `payLaterEnabled`, `confirmUnpaidHandover`, `UNPAID_HANDOVER_NOT_ALLOWED`/`UNPAID_HANDOVER_CONFIRMATION_REQUIRED`, el `NOTE_ADDED` con `metadata.unpaidHandover`) no cambia: ya es genérico por `transition.to`, no por tipo de fulfillment. No hace falta ninguna clave de error nueva.

### 2. `features/sales/components/order-detail/fulfillment-action-buttons.tsx`

La rama `digitalStatus === "PENDING"` (botón "Hacer disponible", líneas 269-286) hoy no renderiza `{handoverDialog}` — a diferencia de las ramas de pickup/delivery, que sí lo hacen. Sin esto, el error `UNPAID_HANDOVER_CONFIRMATION_REQUIRED` no tendría diálogo que lo capture (`getHandoverPrompt` lo reconocería igual, pero no hay `<ConfirmDialog>` montado para mostrarlo). Agregar `{handoverDialog}` al fragmento que devuelve esa rama, igual que en PICKUP/DELIVERY.

No hace falta tocar `handover-prompt.ts` (`getHandoverPrompt`/`confirmHandoverPrompt` ya son genéricos por código de error, no por tipo).

### 3. Mensajes (`messages/es.json`, `messages/en.json`)

`detail.unpaidHandover.description` es un `select` por `step` con casos para `IN_TRANSIT` y `DELIVERED`, y un `other` genérico ("¿Lo entregás igual? El stock se descuenta ahora."). Agregar un caso `AVAILABLE` para no decir "se descuenta el stock" de un archivo:

- es: `AVAILABLE {Este pedido no está cobrado: faltan {amount}. ¿Liberás la descarga igual?}`
- en: `AVAILABLE {This order isn’t charged: {amount} is still due. Unlock the download anyway?}`

`unpaidHandoverNotAllowed` y `unpaidHandoverConfirmationRequired` (las claves de `ORDER_ERROR_MESSAGES`, usadas fuera del diálogo si hiciera falta mostrarlas directo) no varían por paso hoy — se dejan igual, sin texto específico de "descarga".

### 4. `features/products/services/get-download-url.service.ts` (Pregunta 2)

- `getOrderItemWithOrderData` (`features/products/data/product-queries.data.ts`) suma `fulfillment: true` al include — el `OrderItem` ya tiene `fulfillmentId` obligatorio (`prisma/schema.prisma:1298`), así que no hace falta una consulta aparte.
- En el servicio, después de validar dueño y producto, rechazar si `orderItem.fulfillment.digitalStatus` no es `'AVAILABLE'` ni `'DELIVERED'`.
- **No hace falta una clave de error nueva:** `PRODUCT_ERROR_MESSAGES.DOWNLOAD_NOT_AVAILABLE` (`products.errors.downloadNotAvailable`) ya existe en el código y en los dos idiomas (`messages/es.json`/`en.json`), sin ningún caller — es exactamente este caso, reusarla.
- No hace falta mirar `payLaterEnabled` acá de nuevo: si `digitalStatus` ya es `AVAILABLE`, es porque `updateOrderFulfillmentService` (con el cambio del punto 1) ya aplicó esa regla para llegar hasta ahí. Mirar `digitalStatus` alcanza.

### 5. Tests

**Archivo:** extender `__tests__/features/sales/unpaid-handover.integration.test.ts` (mismo armado, mismo dueño `unpaid-handover-test@example.com`, mismas utilidades `rejectionOf`/`sell`/`move`) con un bloque "digital products", o un archivo nuevo `__tests__/features/sales/digital-unpaid-handover.integration.test.ts` si se prefiere no alargar más ese archivo — a decidir al implementar, siguiendo el estilo de la sección "Tests" de `sales-m29-digital-revoke-completion.md` (archivo nuevo, mismo armado).

Casos (contra la base real):
1. **Ajuste apagado, "Pagar después", producto digital:** `PENDING → AVAILABLE` se rechaza con `UNPAID_HANDOVER_NOT_ALLOWED`.
2. **Ajuste prendido, sin `confirmUnpaidHandover`:** pide `UNPAID_HANDOVER_CONFIRMATION_REQUIRED` con el monto.
3. **Ajuste prendido, con `confirmUnpaidHandover: true`:** pasa, deja el `NOTE_ADDED` con `metadata.unpaidHandover`, y `digitalStatus` queda en `AVAILABLE`.
4. **Pedido cobrado del todo:** `PENDING → AVAILABLE` pasa directo, sin pedir nada.
5. **Revocar acceso (`AVAILABLE → REVOKED`) nunca pide nada sobre el pago**, cobrado o no — confirma que `handsOver` no incluye `REVOKED`.
6. **`getDownloadUrlService` rechaza con `digitalStatus: 'PENDING'`** (`DOWNLOAD_NOT_AVAILABLE`) y **acepta con `'AVAILABLE'`** — primer test de integración de este servicio (no había ninguno).

**Tests existentes que tienen que seguir pasando:**
- `__tests__/features/sales/unpaid-handover.integration.test.ts` (los 14 casos de D7 para pickup/delivery no cambian: `handsOver` sigue siendo verdadero para los mismos tres valores de antes, solo se le suma uno).
- `__tests__/features/sales/update-order-fulfillment-guards.integration.test.ts`.
- `__tests__/features/sales/fulfillment-transitions.test.ts` (no se toca `fulfillment-transitions.ts`, pero correrlo para confirmar).
- `__tests__/features/sales/fulfillment-action-buttons.test.tsx` (si hay snapshot/render del botón "Hacer disponible", confirmar que `{handoverDialog}` agregado no rompe nada).

---

## Documentación (al terminar)

- **Este archivo:** `Estado` a `implementado (<fecha>)`, con "Lo que cambió al implementar" si algo difiere.
- **`sales-full-audit-2026-10-28.md`:**
  - la nota "⏳ Hallazgo (2026-11-01), fuera de D7 — productos digitales" (dentro del bloque D7, línea ~1152) pasa a "✅ Resuelto como D9 (`<fecha>`, `sales-d9-digital-unpaid-handover.md`): ..." con un resumen de una línea;
  - agregar la sección `### D9 — ¿Se puede liberar la descarga de un producto digital sin cobrar? — ✅ Resuelto (<fecha>)` en "Decisiones de producto", mismo formato que D1-D8 (bloque `> **Decidido...** / **Hecho...**`, notas, y abajo el texto original de la pregunta tal como queda documentada arriba);
  - la fila `Decisiones (D1-D7)` del "Tablero de estado" (línea 93) pasa a `(D1-D9)` con el conteo actualizado;
  - el renglón del roadmap ("Orden sugerido de arreglos", línea 1182, "Ya hechos: ... D7 y M29 (resto...)") suma D9.
- **`pos-manual-test-plan.md`:** nueva sección (letra libre, revisar que no choque con una ya usada por otra sesión en paralelo — ver nota del header) con los casos manuales: vender un producto digital "pagar después", intentar "Hacer disponible" con el ajuste apagado y prendido, confirmar, cobrar después y revisar que no se vuelve a preguntar nada al revocar.
- Nota en la misma sección de D9 aclarando que `getDownloadUrlService` también quedó protegido (`digitalStatus`), aunque hoy no tenga pantalla.

---

## Fuera de alcance

- **`sales-m29-digital-revoke-completion.md`:** que un pedido digital nunca complete solo (ni revocado, ni disponible para siempre) era otro bug, con su propio plan — **resuelto (2026-11-04)**, de raíz (opción b): "Hacer disponible" pasa a ser el paso terminal (`status: COMPLETED`), y "Revocar acceso" se separó en su propio servicio que no reabre el pedido. D9 no lo tocó ni dependía de él (las dos cosas convivían bien: D9 decide *cuándo* se puede pasar a `AVAILABLE`; esa otra decidió qué hace que el *pedido* se considere terminado una vez ahí).
- **Una venta de POS de un digital pagado nunca puede "hacerse disponible":** hallazgo de esta revisión (`resolve-fulfillment-state.ts` no tenía caso para `DIGITAL`, lo trataba como pickup instantáneo y lo dejaba `COMPLETED` de entrada) — **resuelto defensivamente (2026-11-04, `sales-m29-digital-revoke-completion.md`)**: se agregó el caso, pero sigue sin ser alcanzable desde el POS real (el schema solo acepta retiro/envío). Habilitar esa venta por POS en sí sigue sin existir — eso sí sería un punto nuevo.
- **Construir la pantalla real de descarga** (lista de compras digitales del comprador, botón "descargar", servir el archivo con una URL firmada en vez de la pública guardada en `DigitalProduct.downloadUrl`): no existe hoy, es trabajo de producto nuevo, no un arreglo de un bug. D9 solo deja `getDownloadUrlService` protegido para cuando se construya esa pantalla; no construye la pantalla.
- **`pickup/delivery` en `fulfillment-transitions.ts`:** no se toca nada de esas tablas, solo `update-order-fulfillment.service.ts` (`handsOver`).
- **Pedidos con varias entregas (`useMixedFulfillment`):** sigue sin pantalla que lo use (confirmado de nuevo en esta revisión); el límite que D7 ya documentó aplica igual si algún día se usa junto con digitales.

---

## Lo que cambió al implementar (2026-11-04)

Se siguió el plan tal cual está escrito arriba, sin ajustes de fondo. Contra el código de esa fecha:

- **`update-order-fulfillment.service.ts`:** una línea (`handsOver` suma `transition.to === 'AVAILABLE'`), más el comentario del módulo actualizado para mencionar D9.
- **`fulfillment-action-buttons.tsx`:** `{handoverDialog}` agregado a la rama `digitalStatus === "PENDING"` ("Hacer disponible").
- **`messages/es.json`/`en.json`:** caso `AVAILABLE` sumado al `select` de `detail.unpaidHandover.description`, con el texto propuesto en el plan ("¿Liberás la descarga igual?" / "Unlock the download anyway?").
- **`get-download-url.service.ts` y `product-queries.data.ts`:** tal cual el plan — `getOrderItemWithOrderData` suma `fulfillment: true` al include (sin tocar los otros dos callers, que no leen ese campo), y el servicio rechaza con la clave **ya existente y sin uso** `PRODUCT_ERROR_MESSAGES.DOWNLOAD_NOT_AVAILABLE` (`products.errors.downloadNotAvailable`, ya traducida en los dos idiomas) si `digitalStatus` no es `AVAILABLE` ni `DELIVERED`. No hizo falta ninguna clave de error nueva.
- **Tests:** `__tests__/features/sales/digital-unpaid-handover.integration.test.ts` (5 casos, usando el patrón `orderWith`/`prisma.order.create` directo de `update-order-fulfillment-guards.integration.test.ts` — más simple que el de `unpaid-handover.integration.test.ts`, porque un pedido digital no necesita producto/stock/variante) y `__tests__/features/products/get-download-url.integration.test.ts` (2 casos, primer test de integración de este servicio).
- **`tsc --noEmit` y `eslint`** limpios sobre los archivos tocados. `bun test` corrido sobre los dos archivos nuevos (7/7) y sobre los existentes que tenían que seguir pasando: `unpaid-handover.integration.test.ts` (12/14 — ver abajo), `update-order-fulfillment-guards.integration.test.ts` (12/12), `fulfillment-transitions.test.ts` (14/14, incluye los casos de `DIGITAL` ya existentes). No se tocó `fulfillment-transitions.ts`.
- **Dos fallas preexistentes, confirmadas con `git stash` (no las causó este cambio, no se tocaron):**
  - `fulfillment-action-buttons.test.tsx` falla siempre bajo `bun test` (usa `vi.mock` de vitest, que bun no tiene — mismo motivo ya anotado en la auditoría para `features/storefront/__tests__`).
  - `unpaid-handover.integration.test.ts` → *"cancelling never puts back what was handed over > a delivery still on its way is put back, like before"* falla con `PosOrderError: errors.order.depositDecisionRequired` desde `cancel-order.service.ts:135`, también sin mis cambios (confirmado corriendo el mismo archivo con `git stash`, antes de D9). No se investigó la causa — no es de D9 — se reporta sin tocar. `cancel-order.service.ts` ya pide una decisión sobre la seña al cancelar (`sales-deposit-on-cancel.md`); puede estar relacionado, a confirmar por quien lo investigue.
