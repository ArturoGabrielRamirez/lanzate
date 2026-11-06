# Bloque 2 — La tienda online cobra con Mercado Pago, sin formulario de tarjeta

Origen: `sales-full-audit-2026-10-28.md` (C1, A5, M24, M26 y, de paso, M18), orden acordado el 2026-10-29 · Estado: **implementado (2026-10-29)**, falta la prueba manual y en sandbox.

## Resultado

- **Link compartido (A):**
  - `createMpPaymentLinkService` y `expireMpPaymentLinkService` (`features/marketplace/services/`), con las constantes en `mp-payment-link.constants.ts`: exclusión de `ticket` y `atm`, link de 30 minutos y reuso si le quedan más de 2 minutos;
  - el QR del POS (`generatePosMpQrAction`, `expirePosMpQrAction`) los usa, así que también excluye efectivo y ya no cae en `sandbox_init_point`.
- **Link de la tienda (B):**
  - `getStorefrontMpPaymentLinkService` y la acción pública `getStorefrontMpPaymentLinkAction`;
  - `buildStorefrontOrderUrl` arma las `back_urls` (`https://{sub}.{ROOT_DOMAIN}/s/{sub}/orders/{id}?mp=…`);
  - **borrados:** el Brick (`mp-bricks-widget.tsx`), `create-mp-bricks-preference` (acción y esquema), `find-order-for-mp-bricks`, y la acción, el servicio, los datos y los tipos de `create-mercadopago-order-checkout`, que no usaba nadie (hallazgo 3);
  - **bloque 1:** `findOrderPaymentForMpPaymentData` deja las filas `CANCELLED` como último recurso, y al cobrar, las demás filas `PENDING` sin pago del pedido pasan a `CANCELLED`.
- **Checkout (C):** crea el pedido, pide el link y redirige con `window.location.assign`; si el link falla, lleva al seguimiento. Aviso de 30 minutos sobre el botón cuando el medio es Mercado Pago.
- **Seguimiento (D):**
  - `getStorefrontOrderTrackingData` suma `balanceDue` y `canPayWithMercadoPago`;
  - tarjeta `MpPayCard`, con el botón y el QR bajo pedido en pantallas anchas. El QR no se genera solo, así cada visita no crea una preferencia;
  - la página pasa `mp` y `payment_id` (o `collection_id`) a `OrderTrackingClient`, que llama una vez a `confirmStorefrontMpReturnAction` y muestra "listo", "se está procesando" o "no se completó" según el estado **que informa Mercado Pago**.
  - **M18:** las instrucciones salen del medio elegido, que se busca por id también en la sucursal principal. Los pedidos sin medio guardado reciben instrucciones solo si la sucursal tiene un único medio que no es Mercado Pago.
- **Cobro en el local o cancelación (E):** `retireOrderMpPaymentLinksService`, después de la transacción de `addOrderPaymentService` (cuando queda pagado) y de `cancelOrderService`. Nunca lanza error.
- **Dependencias (decisión 4):** sin `@mercadopago/sdk-react` en `package.json`, `bun.lock` y `package-lock.json`. De `package-lock.json` solo se sacaron sus dos entradas. `NEXT_PUBLIC_MP_PUBLIC_KEY` no estaba en `.env.example`.
- **Tests:**
  - `__tests__/features/storefront/storefront-mp-link.integration.test.ts`: 14, contra la base, con un Mercado Pago falso;
  - siguen pasando los del bloque 1, la verificación del POS, la tienda y suscripciones (96);
  - el test viejo del Brick en `features/storefront/__tests__/server-actions.test.ts` (vitest, no se corre) se borró.
  - Tres tests de `order-cancel-refund.service.test.ts` y `unified-order-creation.test.ts` fallan **igual en el commit anterior**: "CASH no habilitado" en el armado de la prueba, y el resolvedor de precios. No son de este bloque.
- **`tsc`:** 0 errores. **eslint:** sin errores; queda la advertencia de `watch()` en `checkout-form.tsx`, que ya estaba.

## Objetivo

Que pagar con Mercado Pago en la tienda online funcione **igual que el QR del POS**:
- el comprador toca "Pagar con Mercado Pago", va a la página o la app de Mercado Pago y elige ahí el medio: dinero en cuenta, débito o crédito;
- en Lanzate **no se escribe ninguna tarjeta**;
- el pago lo confirma el aviso de Mercado Pago (bloque 1) y, al volver a la tienda, una verificación en el servidor.

Además:
- el link solo se puede generar para un pedido que de verdad se cobra con Mercado Pago, por el saldo pendiente (A5);
- no ofrece pagos en efectivo (M24);
- si el comprador cerró Mercado Pago, puede volver a pagar desde el seguimiento (M26).

Decidido el 2026-10-29: la tienda no va a tener formulario de tarjeta. Esto reemplaza el arreglo original de C1 (crear el pago con tarjeta desde el servidor).

---

## Qué encontré

### 1. El checkout muestra un formulario de tarjeta que nunca cobra (C1)
- `mp-bricks-widget.tsx` monta el **Payment Brick** con `amount: 0`.
- Su `onSubmit` solo hace `router.push` al seguimiento: nunca manda el pago a ningún lado.
- Con el Payment Brick, el cobro con tarjeta lo tiene que hacer el servidor (`POST /v1/payments`), y eso no existe.
- **Ya está a mitad de camino:** la preferencia que crea `create-mp-bricks-preference.action.ts` es de Checkout Pro, y Mercado Pago devuelve su `init_point` (el link para redirigir). Hoy no se usa.

### 2. Cualquiera puede pedir un link de pago para cualquier pedido (A5)
`createMpBricksPreferenceAction` es pública y `findOrderForMpBricksData` busca solo por id. No controla:
- el canal, el estado ni el saldo del pedido;
- que el medio elegido sea Mercado Pago (así se puede saltar el recargo: se elige transferencia y después se pide el link);
- el monto: cobra `order.total`, no el saldo, así que una seña pagada en el local se vuelve a cobrar;
- la preferencia anterior: la reusa aunque el monto haya cambiado. No le pone vencimiento ni `back_urls`.

### 3. Hay dos formas de crear la preferencia de la tienda, y una no se usa (**nuevo**)
- `create-mercadopago-order-checkout.service.ts` (+ acción) también crea una preferencia y devuelve el link.
- Exige sesión, así que no sirve para invitados, y ningún componente la usa.
- Tiene los mismos huecos de A5.

### 4. Usa `sandbox_init_point` (**nuevo**)
- `generate-pos-mp-qr.action.ts` y `create-mercadopago-order-checkout.service.ts` caen en `sandbox_init_point` si no hay `init_point`.
- Mercado Pago **eliminó el entorno sandbox**: las cuentas de prueba usan la API de producción con credenciales de prueba. Un link de sandbox no funciona.
- La guía de `mp-integrate` lo marca como error (LOCK 3).

### 5. Efectivo (M24)
- Ninguna preferencia excluye `ticket` (Rapipago, Pago Fácil) ni `atm`.
- En la tienda, el cupón se paga días después y la mercadería queda apartada. En el QR del POS, la venta nunca se cierra.

### 6. Si el comprador cierra Mercado Pago, no puede volver (M26)
El carrito ya se vació y el seguimiento no ofrece pagar.

### 7. El seguimiento muestra instrucciones de un medio que no se eligió (M18)
`get-storefront-order-tracking.data.ts:55-76` toma **el primer** medio de la sucursal que no es Mercado Pago. Por ejemplo, el comprador eligió transferencia y ve las instrucciones de efectivo.

El pedido ya guarda el medio elegido, `Order.selectedPaymentMethod` (punto 14), pero el seguimiento no lo usa.

### Lo que ya sirve
- `resolveSellerCheckoutCredentialsService`: el token de la tienda y la comisión de Lanzate (`marketplace_fee`).
- `generate-pos-mp-qr.action.ts` arma la misma preferencia con vencimiento; `expire-pos-mp-qr.action.ts` la vence al momento.
- **Del bloque 1:** el aviso aplica el pago con todas las reglas; `reconcileOrderMpPaymentsService` lo busca si el aviso no llegó; `applyMpPaymentToOrderService` aplica un pago verificado.
- **`Order.selectedPaymentMethod`**: guarda qué medio eligió el comprador y su recargo.

---

## Decisiones (aprobadas 2026-10-29, las 4 como se proponen)

1. **¿Cuánto dura el link de pago?** Propuesta: **30 minutos**. Pasado ese plazo, el comprador genera uno nuevo desde el seguimiento con "Pagar con Mercado Pago", mientras el pedido siga abierto.
   - En el bloque 3 (C4) el link va a durar lo mismo que la reserva del pedido.
   - Hasta entonces, la reserva no vence: un link vencido no libera el stock.
2. **QR para pagar con el celular desde la computadora.** Propuesta: **sí**. En pantallas anchas, el seguimiento muestra el mismo QR que el POS (el link de pago dibujado), además del botón. Es poco código.
3. **Arreglar M18 en este bloque.** Propuesta: **sí**. Es la misma tarjeta del seguimiento que vamos a tocar, y el dato correcto (`selectedPaymentMethod`) ya existe.
4. **Sacar el paquete `@mercadopago/sdk-react` y `NEXT_PUBLIC_MP_PUBLIC_KEY`.** Solo los usa el Brick. Propuesta: **sí**, sacarlos del `package.json`, del lockfile y de `.env.example`. Es un cambio de dependencias, así que lo pregunto.

---

## Qué se hace

### A. Una sola forma de crear el link (POS y tienda)
**Servicio nuevo `createMpPaymentLinkService`** (`features/marketplace/services/`). Recibe: tienda, monto, título, `external_reference`, vencimiento y `back_urls` (opcional).
- Usa el token de la tienda y la comisión (`resolveSellerCheckoutCredentialsService`) y pone `notification_url = MP_WEBHOOK_URL`.
- Pone `expires: true`, `expiration_date_from` y `expiration_date_to`.
- Excluye efectivo: `payment_methods.excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }]` (M24).
- Lleva `auto_return: 'approved'` **solo** si la URL de vuelta es HTTPS pública. Mercado Pago rechaza `auto_return` con `localhost` (LOCK 6 de `mp-integrate`).
- Devuelve `{ preferenceId, initPoint, expiresAt }`, siempre con `init_point`, nunca `sandbox_init_point` (hallazgo 4).

**Servicio nuevo `expireMpPaymentLinkService(storeId, preferenceId)`**: el patrón de `expire-pos-mp-qr`, sin el chequeo de sesión. Lo llaman la acción del POS y la tienda.

**Lo usan:**
- `generatePosMpQrAction`: mismo comportamiento que hoy, más la exclusión de efectivo.
- la tienda (punto B).

### B. El link de la tienda, con todos los controles (C1, A5)
**Acción pública nueva `getStorefrontMpPaymentLinkAction({ orderId, subdomain })`**. Es pública porque el invitado no tiene sesión; como en el seguimiento, el id del pedido es la llave.

1. **El pedido tiene que ser:**
   - de la tienda de `subdomain`, canal `STOREFRONT` y `OPEN`;
   - con saldo pendiente (`total − pagado > 0`);
   - con **Mercado Pago como medio elegido** (`selectedPaymentMethod.method === 'MERCADOPAGO'`);
   - de una tienda con Mercado Pago conectado y sin cerrar.

   Si no, devuelve un error claro: "Este pedido ya está pagado", "Este pedido no se paga con Mercado Pago" o "Este pedido ya no está disponible".
2. **Monto:** el saldo, no el total.
3. **Reusar o crear.** Si ya hay una fila de Mercado Pago no cobrada de ese pedido con link guardado, mismo monto y más de 2 minutos de vigencia, se devuelve ese link. Si no:
   - se vence la preferencia anterior (best-effort);
   - esa fila pasa a `CANCELLED`;
   - se crea una nueva, con `metadata.checkoutUrl` y `metadata.expiresAt`.
4. **`back_urls`:** las tres vuelven al seguimiento del pedido en la tienda, con `?mp=success`, `?mp=pending` o `?mp=failure`. Mercado Pago agrega `payment_id`, `status` y `external_reference`.
   - Se arman con `ROOT_DOMAIN` y el subdominio, no con los headers del pedido.
   - En la implementación se confirma la ruta exacta: la que ya usa el checkout para ir al seguimiento.
5. **`external_reference`:** el id del pedido, como hoy. Así el aviso y la conciliación del bloque 1 lo encuentran.
6. Se borran `create-mp-bricks-preference.action.ts`, su esquema, `find-order-for-mp-bricks.data.ts`, y la acción y el servicio sin uso de `create-mercadopago-order-checkout` (hallazgo 3).

**Ajuste en `findOrderPaymentForMpPaymentData`** (bloque 1): entre las filas con la misma referencia, preferir `PENDING` sobre `CANCELLED`. Así un pago llega a la fila del link vigente.

### C. Checkout: botón en vez de formulario (C1)
- Al confirmar un pedido con Mercado Pago, `checkout-form.tsx`:
  - crea el pedido como hoy;
  - pide el link con `getStorefrontMpPaymentLinkAction`;
  - redirige con `window.location.assign(initPoint)`.
- Si el link falla (Mercado Pago caído), lleva al seguimiento, que muestra el botón para reintentar (punto D).
- El paso "Pagá" del checkout (la vista del Brick) desaparece.
- **El resumen del checkout avisa antes de confirmar:** "Vas a pagar en Mercado Pago. Tenés 30 minutos para completar el pago; si no, lo podés retomar desde tu pedido".
- Se borra `mp-bricks-widget.tsx` y `MpBricksWidgetProps`.

### D. Seguimiento: pagar, volver a pagar y la vuelta de Mercado Pago (M26)
1. **Botón "Pagar con Mercado Pago"** en `order-tracking-client.tsx` cuando:
   - el pedido está abierto;
   - tiene saldo;
   - y el medio elegido es Mercado Pago.

   Necesita `canPayWithMercadoPago` (y el saldo) en `getStorefrontOrderTrackingData`, sin datos internos (como en A6). El botón llama a `getStorefrontMpPaymentLinkAction` y redirige.
2. **QR (decisión 2):** en pantallas anchas, debajo del botón, el link dibujado como QR con `qrcode`, igual que el POS: "Escaneá con la app de Mercado Pago".
3. **La vuelta (`?mp=...&payment_id=...`):**
   - **Acción pública nueva `confirmStorefrontMpReturnAction({ orderId, subdomain, paymentId })`:**
     - busca el pago **por id** en Mercado Pago, con el token de la tienda;
     - exige `external_reference === orderId`;
     - lo aplica con `applyMpPaymentToOrderService`, que controla la cuenta que cobró, el monto, los duplicados, etc.;
     - **nunca** confía en el `status` de la URL.
   - **El cliente la llama una vez al cargar**, si hay `payment_id`, y después refresca. El sondeo de 30 s que ya existe sigue de respaldo.
   - **Mensajes:**
     - `success` + aprobado: "¡Listo! Recibimos tu pago";
     - `pending` o `in_process`: "Tu pago se está procesando";
     - `failure`: "El pago no se completó. Podés intentar de nuevo", con el botón.
4. **M18 (decisión 3):** las instrucciones de pago salen de `selectedPaymentMethod`. Si el comprador eligió Mercado Pago, no se muestran instrucciones de otro medio.

### E. Cuando el pedido se cobra en el local o se cancela (A5)
- **`addOrderPaymentService`:** si el pedido queda pagado, vence la preferencia de Mercado Pago pendiente (`expireMpPaymentLinkService`) y su fila pasa a `CANCELLED`. Así no se puede pagar dos veces.
- **`cancelOrderService`:** lo mismo.
- Las dos llamadas a Mercado Pago van **después** de la transacción y best-effort. Si fallan, el link vence solo a los 30 minutos. Si igual llega un pago, el bloque 1 lo registra con su nota.

### F. Textos (es/en)
Botón, mensajes de vuelta, aviso del checkout, errores del link y textos del QR.

### Sobre la regla de "no tocar la tienda pública"
`agent-os/refactor-log.md` excluye la tienda pública del refactor **de estilo**. Este bloque cambia cómo se paga: saca una pantalla (el Brick) y suma un botón y mensajes. Lo nuevo sigue los colores del tema de la tienda (`--sf-*`), como el resto de la tienda, sin componentes globales nuevos ahí.

---

## Tests

- **`createMpPaymentLinkService`** (con `mercadopago` falso):
  - la preferencia lleva `expires`, `expiration_date_to`, la exclusión de `ticket` y `atm`, `notification_url`, `external_reference` y `marketplace_fee`;
  - `auto_return` solo con URL HTTPS pública;
  - devuelve `init_point`, nunca `sandbox_init_point`.
- **`getStorefrontMpPaymentLinkAction`** (integración contra la base):
  - **se rechaza** para un pedido del POS, de otra tienda, cancelado, ya pagado o con otro medio elegido;
  - cobra **el saldo**, no el total;
  - reusa el link vigente con el mismo monto;
  - con otro monto o vencido, crea uno nuevo y pasa el anterior a `CANCELLED`.
- **`confirmStorefrontMpReturnAction`:**
  - un `payment_id` aprobado del pedido lo paga;
  - el de otro pedido (otra `external_reference`) no toca nada;
  - un `status=approved` en la URL con un pago rechazado en Mercado Pago no lo paga.
- **Cobrar en el local o cancelar** vence la preferencia: se llama a Mercado Pago y la fila pasa a `CANCELLED`.
- **QR del POS:** la preferencia excluye efectivo y ya no usa `sandbox_init_point`.
- **Seguimiento:**
  - `canPayWithMercadoPago` solo con pedido abierto, saldo y Mercado Pago elegido;
  - las instrucciones corresponden al medio elegido (M18).
- **Pruebas manuales en sandbox:** se suman a `pos-manual-test-plan.md`. Entre ellas: pagar, cerrar la ventana y volver a pagar, pagar desde el QR de la computadora, que no aparezcan Rapipago ni Pago Fácil, y cobrar en el local con el link abierto.

---

## Revisión con `mp-review` y las reglas de Checkout Pro de `mp-integrate` (local, sin MCP)

| Punto | Hoy | Con este plan |
|---|---|---|
| Token de la tienda (OAuth) y `marketplace_fee`, nunca el de Lanzate como reemplazo | ✅ `resolveSellerCheckoutCredentialsService` falla si la tienda no está conectada | Sin cambios, centralizado en `createMpPaymentLinkService` |
| Monto, comisión y cuenta, nunca desde el navegador | 🟡 El monto sale del servidor, pero es `order.total` sin controlar estado, saldo ni medio (A5) | B: saldo calculado en el servidor, con todos los controles del pedido |
| `init_point`, nunca `sandbox_init_point` | ❌ Dos lugares caen en `sandbox_init_point` | A: solo `init_point` |
| `external_reference` en cada preferencia | ✅ | Sin cambios (id del pedido; `pos:…` en el POS) |
| `auto_return` solo con URL pública HTTPS | — (sin `back_urls`) | A: condicional |
| `notification_url` a la ruta del webhook | ✅ `MP_WEBHOOK_URL` | Sin cambios; ya verificada en el bloque 1 |
| Verificar el pago en el servidor después de volver | ❌ El Brick redirige sin verificar nada | D.3: por `payment_id`, con `external_reference` y `applyMpPaymentToOrderService` |
| Moneda del país | ✅ `order.currency` | Sin cambios |
| Sin datos de tarjeta en Lanzate | ❌ El Payment Brick pide la tarjeta | C: se saca el Brick; el comprador paga en Mercado Pago |

**Pendiente, no lo cubre este bloque:** las dos acciones nuevas son públicas: sacar el link y confirmar la vuelta. Alguien podría llamarlas muchas veces y gastar consultas a Mercado Pago con el token de la tienda. Cada llamada se limita a un pedido de esa tienda y no cambia nada que Mercado Pago no confirme. El límite por IP va con el bloque 3, junto con el de pedidos de invitado. El checklist oficial (`quality_checklist`) necesita el MCP de Mercado Pago autorizado: queda para la prueba en sandbox.

---

## Fuera de alcance
- **Bloque 3 (C4):** que el link dure lo mismo que la reserva; vencimiento de reservas; límite de pedidos y captcha para invitados.
- **M22:** si el recargo cambia entre el resumen y la confirmación. Es otra parte del checkout.
- **Devoluciones parciales por Mercado Pago:** pendiente desde A1.
