# Entrega de productos digitales — el servidor decide, no el comprador

**Estado: diseño cerrado (2026-11-08), todas las preguntas respondidas (ver "Respuestas" y "Cierre de lo pendiente"). Implementado (2026-11-08) según [`sales-digital-delivery-plan.md`](sales-digital-delivery-plan.md); falta la prueba manual (sección DG).**

Origen: la conversación al cerrar el bajo "el esquema de compra con sesión es más flojo que el de invitado" (`sales-full-audit-2026-10-28.md`, sección de bajos; plan en [`sales-bajo-signed-in-checkout-schema.md`](sales-bajo-signed-in-checkout-schema.md)). Ese bajo sacó `DIGITAL` de lo que el comprador puede mandar (implementado el 2026-11-08). Este documento es lo que viene después: que la entrega digital exista de verdad, decidida por el servidor.

> Antes de planificar, volvé a leer los archivos citados: otras sesiones trabajan en este mismo checkout y los números de línea se mueven.

## El problema hoy (verificado 2026-11-08)

- **Los productos digitales se venden en la tienda y en el POS.** No hay ningún filtro por `Product.isDigital` (`prisma/schema.prisma`, modelo `Product`): ni el catálogo, ni el carrito, ni la búsqueda del POS lo miran. Solo se usa para guardar `OrderItem.isDigitalSnapshot` (`features/sales/data/create-order-items.data.ts`) y en `get-order-refund-lines.ts`.
- **La forma de entrega es una sola por pedido y la elige la pantalla.** El checkout de la tienda solo ofrece retiro o envío (`features/storefront/components/checkout-branch-section.tsx`, `checkout-form.tsx`). El POS también: `posOrderSchema` solo acepta `PICKUP`/`DELIVERY`.
- **Resultado:** un e-book comprado en la tienda o en el POS queda en una entrega de retiro o de envío, como si fuera físico. Nunca entra en el flujo digital.
- **Lo único que creaba una entrega `DIGITAL`** era el esquema de compra con sesión (`create-storefront-order.schema.ts`), que la aceptaba si el comprador la mandaba a mano. El bajo de arriba la sacó (2026-11-08).
- **El link de descarga no se muestra en ningún lado.** `getDownloadUrlService` (`features/products/services/get-download-url.service.ts`, con su acción `get-download-url.action.ts`) existe y desde D9 exige `digitalStatus` `AVAILABLE`/`DELIVERED`, pero no la llama ninguna pantalla. Tampoco hay email con el link.

## Decisión (2026-11-08)

**El comprador nunca elige "digital". El servidor mira qué productos del carrito son digitales (`Product.isDigital`) y arma las entregas solo.**

| Carrito | ¿La pantalla pregunta retiro/envío? | Qué arma el servidor |
|---|---|---|
| Solo físicos | Sí | Una entrega de retiro o envío, como hoy |
| Solo digitales | **No.** Se saltea el paso de entrega (sin sucursal de retiro, sin dirección) | Todo el pedido en una entrega `DIGITAL` |
| Físicos + uno o más digitales | Sí, y aplica **solo a los físicos** | Dos entregas: retiro/envío con los físicos, y una `DIGITAL` con los digitales |

- Vale para **la tienda (con sesión e invitado) y el POS**.
- **El link de cada producto digital** queda disponible en el **perfil del comprador** (sus pedidos, en `app/[locale]/s/[subdomain]/my-orders/` o `profile/`) y además **se manda por email**.
- La entrega digital sigue los pasos que ya tiene en el panel: "Hacer disponible" (`PENDING → AVAILABLE`, terminal, con la regla de D9 sobre cobrar antes) y "Revocar acceso" (`revoke-digital-access.service.ts`). El link solo funciona con `digitalStatus` `AVAILABLE`/`DELIVERED` (ya lo exige `getDownloadUrlService`).

## Lo que ya existe y sirve de base

- **Partir un pedido en varias entregas:** `createOrderFulfillmentsData` (`features/sales/data/create-order-fulfillments.data.ts`) con `useMixedFulfillment` + `fulfillmentGroup` por línea (`order-creation.schema.ts`, `order-creation.types.ts`), y `createOrderItemsData` asigna cada línea a su entrega.
  - ⚠️ **Hoy todas las entregas de un pedido mixto se crean con el mismo `type`** (el `baseData` usa el `fulfillmentType` del pedido para cada grupo). Para el caso mixto hay que poder crear un grupo `DIGITAL` (con `digitalStatus: 'PENDING'`, sin dirección ni sucursal de retiro) junto a uno de retiro/envío.
- **Estado inicial de la entrega digital:** `resolve-fulfillment-state.ts` ya tiene la rama `DIGITAL` (pagado → `PENDING`, no se entrega al cobrar).
- **Cierre del pedido:** `maybe-complete-order-lifecycle.data.ts` ya sabe que un digital revocado/vencido no bloquea un pedido mixto (M29).
- **Datos del archivo:** modelo `DigitalProduct` (`downloadUrl`, `fileName`, `downloadLimit`, `expirationDate`, `downloadCount`) y los campos `downloadUrl`/`downloadLimit`/`downloadCount`/`expiresAt` en `OrderFulfillment`.
- **Emails:** hay un servicio de envío (`features/global/services/email.service.ts`, Resend), usado hoy por auth, empleados, billing y el reclamo de pedidos.
  - ⚠️ *Corrección (2026-11-08):* `ORDER_RECEIVED` en `create-storefront-order.action.ts` / `create-guest-storefront-order.action.ts` **no es un email al comprador**: es una notificación interna a la tienda (`fireNotification`). Hoy el comprador no recibe ningún email de pedido; el del link digital es el primero y hay que armar su plantilla.
- **Detalle del pedido en la tienda:** `app/[locale]/s/[subdomain]/orders/[orderId]/page.tsx` es pública: el id del pedido en la URL es la llave, así que sirve igual para el comprador con cuenta y para el invitado (`get-storefront-order-tracking.data.ts`).

## Respuestas (2026-11-08)

1. **Dónde ve el link el comprador:** por **email** y en el **detalle de su pedido en la tienda** (`/orders/[orderId]`). Vale igual para invitado y con cuenta: esa página ya es pública por id, así que el invitado no necesita perfil.
2. **Cuándo se libera: decidido, se libera sola al cobrar (2026-11-08).** Cuando el pedido queda cobrado del todo, la entrega digital pasa sola a `AVAILABLE` y sale el email. "Hacer disponible" queda para el pedido sin cobrar del todo, con la confirmación de D9. Contexto: hoy "Hacer disponible" es un botón del **panel**, no de la tienda: en el detalle del pedido, tarjeta de la entrega (`features/sales/components/order-detail/fulfillment-action-buttons.tsx`, dentro de `order-detail-fulfillment.tsx`). Aparece solo si el pedido tiene una entrega `DIGITAL` en `PENDING`, cosa que hoy no pasa nunca (nada la crea). El comprador no lo ve. **Recomendación:** que la entrega digital se libere sola (`PENDING → AVAILABLE`, con el email) en el momento en que el pedido queda cobrado del todo — venta pagada en el POS, pago aprobado de Mercado Pago, o el último pago cargado a mano —, porque para un digital no hay nada que preparar. El botón queda para el caso "sin cobrar del todo", con la confirmación de D9.
3. **Stock y sucursal:** los digitales son **siempre ilimitados** (por ahora). **Toda sucursal** de la tienda puede hacer entrega digital: un pedido solo digital no exige `supportsPickup` ni `supportsDelivery`. La entrega `DIGITAL` usa `Order.branchId`. (Como son ilimitados no tienen filas de stock por sucursal, así que "la sucursal que lo cargó" es, en la práctica, cualquiera de la tienda.)
4. **Envío:** como se propuso: en un pedido mixto el envío sale solo de los físicos; en uno solo digital, envío 0.
5. **Qué se puede romper:** las promos no miran la forma de entrega (nada en `sale-events` la usa), ni tampoco el mínimo/máximo de compra ni los recargos. Lo que sí hay que tocar para no romper nada está en "Hallazgos al revisar".
6. **Pedidos viejos:** no hay digitales vendidos; no hace falta migrar nada.

## Hallazgos al revisar (2026-11-08)

Cosas que el plan técnico tiene que cubrir, encontradas al responder las preguntas. **Decidido (2026-11-08): todas entran en el plan.** Para limitar descargas: una ruta propia que valida cada descarga (pedido liberado, límite y vencimiento de esa compra) y recién ahí lleva al archivo con un link que vence a los pocos minutos.

- **Chequeo de sucursal al crear el pedido** (`create-order-transaction.service.ts`, `supportsDelivery`/`supportsPickup`): hoy un pedido de la tienda es retiro o envío y se valida contra eso. Un pedido solo digital tiene que saltear los dos chequeos; uno mixto, aplicarlos solo a la parte física.
- **Disponibilidad en la tienda** (`get-storefront-availability.data.ts`): solo cuenta sucursales con retiro o envío. Una tienda cuyas sucursales no hagan ninguno de los dos mostraría los digitales como no disponibles. Con la respuesta 3, un digital ilimitado está disponible con cualquier sucursal activa.
- **Página de seguimiento** (`get-storefront-order-tracking.data.ts`, `order-tracking-client.tsx`, `order-status-timeline.tsx`): lee **solo la primera entrega** (`fulfillments: { take: 1 }`) y la línea de tiempo solo conoce retiro y envío. Para un pedido mixto tiene que mostrar las dos entregas, y para la digital, el estado y el botón de descarga.
- **Descarga para invitados** (`get-download-url.service.ts`): exige `order.userId === userId`, así que un invitado no puede descargar. Tiene que aceptar el mismo acceso que la página del pedido (el id del pedido como llave), o un link firmado propio del email.
- **El límite de descargas es de todo el producto, no de cada compra:** `downloadCount`/`downloadLimit` se leen y se suman en `DigitalProduct` (`incrementDownloadCountData(digitalProduct.id)`). Con un límite de 5, entre todos los compradores se pueden bajar 5 veces en total. Los campos por compra ya existen en `OrderFulfillment` (`downloadUrl`, `downloadLimit`, `downloadCount`, `expiresAt`) y nadie los escribe: el límite y el vencimiento tienen que contarse ahí, copiando los valores del producto al hacer disponible la entrega.
- **El link que se entrega es la URL fija del archivo** (`DigitalProduct.downloadUrl`): quien la tenga la puede compartir para siempre, y el límite no la frena. Lo ideal es que la página y el email lleven a una ruta propia que valide y redirija a una URL firmada de corta duración.
- **POS:** `posOrderSchema` solo acepta `PICKUP`/`DELIVERY`; el carrito del POS tiene que armar el grupo digital igual que la tienda. En el POS el comprador puede no tener email: el link queda en el detalle (y en el ticket, si se decide).

## Antes de planificar: falta decidir (2026-11-08)

Preguntas que salieron al mirar cómo se carga el archivo. Cada una con la recomendación.

- **A. Dónde vive el archivo.** Hoy el vendedor **pega un link** (`downloadUrl` es un campo de texto con validación de URL: Drive, Dropbox, lo que sea); nada se sube. Con un link externo, la ruta que valida y el link que vence no protegen nada: después de la redirección el comprador ve la URL real y la puede compartir para siempre. Para limitar de verdad hay que **alojar el archivo nosotros**: un bucket privado de Supabase Storage y una URL firmada de pocos minutos en cada descarga. *Recomendación:* la subida del archivo como forma principal, y el link externo como opción con el aviso "con un link externo no podemos limitar las descargas". Revisar el tamaño máximo de archivo del plan de Supabase.
- **B. Archivo por producto o por variante.** Los datos del archivo están en dos lugares: `DigitalProduct` (uno por producto) y campos en `ProductVariant` (`downloadUrl`, `fileName`, `expirationDate`, `downloadLimit`; p. ej. PDF y EPUB como variantes). *Recomendación:* manda el de la variante si tiene archivo; si no, el del producto.
- **C. Vencimiento por compra.** Hoy `expirationDate` es una fecha fija del producto (después de ese día nadie descarga, aunque haya comprado ayer). *Recomendación:* pasar a "N días desde que se libera" y copiarlo a `OrderFulfillment.expiresAt`; el límite de descargas también se copia a la compra (por línea del pedido).
- **D. Cantidad mayor a 1.** Dos unidades del mismo e-book no tienen sentido. *Recomendación:* tope de 1 por línea para los digitales, en la tienda y en el POS.
- **E. Devolución y cancelación.** Hoy devolver la línea digital o cancelar el pedido no saca el acceso (`get-order-refund-lines.ts` solo excluye el digital de volver al stock); "Revocar acceso" es aparte y a mano. *Recomendación:* cancelar el pedido, o devolver la línea digital, revoca el acceso solo.
- **F. Venta digital en el POS.** La página del pedido de la tienda solo encuentra pedidos `STOREFRONT`, así que una venta del POS no tiene página para el comprador: el email es el único camino. *Recomendación:* si el carrito del POS tiene digitales, pedir el email del comprador para confirmar la venta.
- **G. Reenviar el email.** *Recomendación:* un botón "Reenviar link" en la entrega digital del panel, para el email que no llegó o el comprador que lo perdió (con la opción de corregir el email en el POS).

### Cierre de lo pendiente (2026-11-08)

- **Límite de descargas: se mantiene**, sobre la URL propia de Lanzate, con el texto para el vendedor al cargarlo: "Limita las veces que funciona el link que le mandamos al comprador. Si el comprador comparte la dirección real del archivo, no lo podemos controlar." Se cuenta por compra (línea del pedido), no por producto.
- **Vencimiento: se saca.** Sale del formulario del producto y de la variante y no se usa en ningún lado; las columnas (`DigitalProduct.expirationDate`, `ProductVariant.expirationDate`, `OrderFulfillment.expiresAt`) quedan en la base sin uso.
- **Compras del POS en la tienda: no entra en este plan.** Queda para el futuro feature de "clientes" (asociar un pedido a un cliente). En este plan, el POS solo **exige el email del comprador** cuando el carrito tiene digitales (en la tienda el invitado ya lo da siempre). El comprador del POS recibe la URL propia por email; la página del pedido de la tienda sigue mostrando solo pedidos online.

**Con esto el diseño queda cerrado y listo para el plan técnico.**

### Respuestas a A–G (2026-11-08)

- **A. El archivo sigue siendo un link externo** (Supabase no aguanta archivos grandes por ahora). Se cubre con una **URL propia de Lanzate** (p. ej. `/d/<token>`): el comprador nunca recibe el link real ni en el email ni en la página; esa ruta mira en la base si la compra está liberada, no revocada y con descargas disponibles, suma una y recién ahí redirige al link real. Lo que **sí** controla: cuántas veces funciona el link de Lanzate, y cortarlo al cancelar o devolver. Lo que **no**: después de la redirección el comprador ve la URL real en el navegador y la puede guardar o compartir; eso depende de cómo la configure el vendedor en su Drive/Dropbox. Pasar el archivo por nuestro servidor (sin redirigir) para esconderla no es viable con archivos grandes en funciones ni con links de Drive (pantalla de confirmación). **Pendiente de confirmar:** si el límite de descargas se mantiene con esa salvedad (el vendedor lo ve explicado al cargarlo) o se saca.
- **B.** Manda la variante.
- **C. Vencimiento:** pendiente. Ver la recomendación en la respuesta al usuario: sacarlo.
- **D.** Tope de 1 por línea para digitales, tienda y POS.
- **E.** Con la URL propia de A, cancelar el pedido o devolver la línea digital revoca el acceso y la URL deja de funcionar.
- **F.** El POS pide el email cuando el carrito tiene digitales. **Hallazgo:** las compras del POS no aparecen en la tienda porque el pedido del POS no está atado al comprador: `Order.userId` es **el cajero** (`create-order.data.ts`), y las consultas de "Mis pedidos" y de la página del pedido filtran `channel: 'STOREFRONT'` (`get-buyer-orders.data.ts`, `get-storefront-order-tracking.data.ts`). Ver la recomendación sobre separarlo.
- **G.** Botón "Reenviar link" en la entrega digital del panel.

## Preguntas abiertas (originales, respondidas arriba)

1. **Invitado:** no tiene perfil. ¿El link le llega solo por email? ¿Con un link firmado o con el número de pedido + email?
2. **Cuándo se manda el email del link:** ¿al pasar a `AVAILABLE` ("Hacer disponible")? ¿O se libera solo al cobrarse un pedido 100 % digital, sin que nadie toque el panel?
3. **Sucursal y stock de los digitales:** ¿la entrega `DIGITAL` usa `Order.branchId`? ¿Los digitales controlan stock o siempre son ilimitados? Revisar el chequeo de sucursal en `create-order-transaction.service.ts` (`supportsDelivery`/`supportsPickup`): un pedido solo digital no debería exigir ninguno.
4. **Envío:** en un pedido mixto con envío, el costo de envío sale solo de los físicos. En un pedido solo digital, envío 0 (`create-storefront-order.data.ts` ya devuelve 0 para lo que no es `DELIVERY`).
5. **Promos o reglas por forma de entrega** (si las hay): revisar que no se rompan con un pedido sin retiro/envío.
6. **Pedidos viejos:** los digitales ya vendidos quedaron en entregas de retiro/envío. ¿Se dejan así o se migran?

## Fuera de alcance de este documento

- Cerrar el bajo del esquema con sesión: lo hace [`sales-bajo-signed-in-checkout-schema.md`](sales-bajo-signed-in-checkout-schema.md).
- El bajo de la sesión vencida en el checkout (pasar a invitado): es aparte.
