# Bloque 1 — Que los avisos de Mercado Pago sean confiables

Origen: `sales-full-audit-2026-10-28.md` (C2, A4, C3, M19 y las tareas programadas de "Fuera de alcance" de `pos-pending-reservation-expiry.md`), orden acordado el 2026-10-29 · Estado: **implementado (2026-10-29)**, falta la prueba manual y en sandbox.

## Resultado

- **Tareas programadas (A):**
  - `isAuthorizedCronRequest` (`features/global/utils/verify-cron-request.ts`) acepta `Bearer CRON_SECRET` o el `x-internal-secret` de cada ruta;
  - las 5 rutas de `vercel.json` y `ai/evict` exportan `GET` y `POST`;
  - `.env.example` suma `CRON_SECRET` y `MP_RECONCILE_SECRET`;
  - `ai/evict` sigue sin programarse en `vercel.json`: no estaba y no es parte de este bloque.
- **Firma y ruteo (B):**
  - la firma usa el formato de Mercado Pago, con `x-request-id`; sin secreto, fuera de desarrollo y tests, la ruta responde **503** para que Mercado Pago reintente hasta que se cargue;
  - `user_id` se lee de la URL o del cuerpo; un pago que no es de ningún pedido de la tienda sigue al camino de suscripciones;
  - suscripciones se procesa con `await`, y un error pasajero responde 500.
- **Aplicar el pago (C y G):** `applyMpPaymentToOrderService` reemplaza a `processMpOrderPaymentWebhookService` (borrado) y `findOrderPaymentForMpPaymentData` a `findOrderPaymentByMpIdData` (borrado). `getMercadoPagoPayment` trae `collector_id` y `transaction_amount_refunded` (mapper compartido `toMpPaymentData`).
- **Errores (D):**
  - `isTransientError` considera pasajeros: 5xx, 429, red y base caída;
  - una respuesta de error de la API de Mercado Pago sin 5xx (por ejemplo, "resource not found") es definitiva;
  - `markWebhookEventFailedData` anota el error sin marcar procesado.
- **Conciliación (E):**
  - `reconcilePendingMpPaymentsService` y la ruta `app/api/sales/reconcile-mp-payments`;
  - en `vercel.json`, una vez por día a las 05:00 UTC, como respaldo (decisión 1: Hobby);
  - cada 10 minutos, con Supabase (ver "Supabase pg_cron" abajo).
- **Botón (F):** `VerifyMpPaymentButton` en el pie de la tarjeta de pagos, cuando hay un pago de Mercado Pago pendiente, el pedido no está cancelado y hay permiso `can_update_orders`. Acción: `verifyOrderMpPaymentAction`.
- **Avisos (H):**
  - tipo de notificación nuevo `ORDER_PAYMENT_ISSUE`, con la migración `20261029211808_order_payment_issue_notification`;
  - nota `NOTE_ADDED` con `metadata.paymentIssues`, una sola vez por pago;
  - tarjeta `OrderMpPaymentIssuesAlert` en el detalle del pedido, y la etiqueta "Aviso de pago" en el historial;
  - textos en es/en.
- **Tests:**
  - `__tests__/features/sales/mp-payments-block1.integration.test.ts`: 20, contra la base, con un Mercado Pago falso en memoria;
  - `mp-webhook-signature.test.ts`: 12, puros;
  - `order-payment-webhook-refund.test.ts`: pasado al servicio nuevo, 6;
  - `webhook-handler.test.ts` de suscripciones: el test "responde 200 al instante" pasó a "200 cuando Mercado Pago no tiene el recurso";
  - también pasan los de verificación del POS, devoluciones y tienda.
  - Fallan 6 tests de componentes de `__tests__/features/marketplace`: `MpDynamicQrBlock` y `MpRecentPaymentsTable`. Ya fallaban y no se tocó nada de esa carpeta.
- **`tsc`:** 0 errores. **eslint:** sin errores en lo tocado.

### Supabase pg_cron (cada 10 minutos)
Se corre **una vez**, en el editor SQL de Supabase **del proyecto de producción**. Reemplazá `<dominio>` y `<secreto>`; el secreto es el mismo valor de `MP_RECONCILE_SECRET` cargado en Vercel.

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('<secreto>', 'mp_reconcile_secret');

select cron.schedule(
  'reconcile-mp-payments',
  '*/10 * * * *',
  $$
  select net.http_get(
    url := 'https://<dominio>/api/sales/reconcile-mp-payments',
    headers := jsonb_build_object(
      'x-internal-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'mp_reconcile_secret')
    )
  );
  $$
);

-- Bloque 3: cancela los pedidos online vencidos sin pago (5 minutos después
-- de la conciliación, así un pago que llegó tarde se cobra antes)
select cron.schedule(
  'expire-reservations',
  '5-59/10 * * * *',
  $$
  select net.http_get(
    url := 'https://<dominio>/api/sales/expire-reservations',
    headers := jsonb_build_object(
      'x-internal-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'mp_reconcile_secret')
    )
  );
  $$
);
```

Para revisarlo:
- `select * from cron.job_run_details order by start_time desc limit 5;`
- en los logs de Vercel, buscar `[reconcile-mp]` y `[expire-reservations]`.

Para sacarlas: `select cron.unschedule('reconcile-mp-payments');` y `select cron.unschedule('expire-reservations');`.

## Objetivo

Cuando alguien paga con Mercado Pago, Mercado Pago le avisa a Lanzate (webhook). Ese aviso tiene que:
- **llegar:** que nada lo rechace por error y que se rutee al lugar correcto;
- **ser verdadero:** que un aviso inventado no marque nada como pagado;
- **aplicarse bien:** el pago correcto, en el pedido correcto, de la tienda correcta, por el monto que de verdad entró;
- **no perderse:** si algo falla en el momento, Mercado Pago reintenta, y además hay una tarea que concilia lo pendiente.

Y las tareas programadas de Vercel tienen que correr de verdad. Hoy ninguna corre, y una de ellas es la que renueva los tokens de Mercado Pago de las tiendas.

Este bloque es la base del bloque 2: la tienda online va a redirigir al link de Mercado Pago, y el pago se confirma por este aviso.

---

## Qué encontré

### 1. Las tareas programadas no corren en Vercel
- Las 5 rutas de `vercel.json` exportan solo `POST` y comparan un header propio, `x-internal-secret`, cada una contra su propia variable:
  - `close-abandoned` → `STORE_CLOSURE_SECRET`;
  - `refresh-tokens` → `MP_TOKEN_REFRESH_SECRET`;
  - etc.
- Vercel Cron llama con **`GET`** y manda `Authorization: Bearer $CRON_SECRET`. En producción responden 405 (método no permitido).
- **La más grave es `refresh-tokens`:** sin ella, los tokens OAuth de Mercado Pago de las tiendas vencen y se corta el cobro: QR del POS, verificación de pagos y tienda.
- `app/api/ai/evict` tiene el mismo formato, pero no está en `vercel.json`.

### 2. La firma del aviso está mal armada (C2.1)
- `verify-mp-webhook-signature.service.ts` arma `id:<id>;request-date:<ts>;`. Mercado Pago firma **`id:<data.id>;request-id:<x-request-id>;ts:<ts>;`**. El header `x-request-id` no se lee en ningún lado.
- Con `MP_WEBHOOK_SECRET` cargado, **todos** los avisos reales se rechazan con 400. Sin la variable, **no se verifica nada**: `route.ts` saltea la verificación en cualquier entorno, no solo en desarrollo.

### 3. Los avisos de las tiendas no llegan a su camino (C2.4), y quizás nunca llegaron
- `route.ts` manda un aviso al camino de pedidos solo si trae `user_id` **en la URL**.
- Mercado Pago agrega a la URL `data.id` y `type`. El `user_id` (la cuenta que cobró) viene **en el cuerpo**. Las preferencias que crea Lanzate ponen `notification_url = MP_WEBHOOK_URL`, sin `user_id`.
- Resultado probable: todos los avisos de pagos de tiendas caen en el camino de **suscripciones de Lanzate**. Ahí se buscan con el token de Lanzate, que no ve pagos de otra cuenta, y se pierden.
- En el POS no se nota, porque el POS verifica el pago por su cuenta (`check-pos-mp-payment` + `verify-pos-mp-payments`). En la tienda online, nada marcaría el pedido como pagado.
- *A confirmar en sandbox*, junto con si Mercado Pago firma estos avisos con el secreto de la app de Lanzate.

### 4. El pago se aplica sin controlar tienda ni monto (C2.2, C2.3)
- `findOrderPaymentByMpIdData` busca por `mpPaymentId` **o** por `external_reference`, en **todas** las tiendas.
- `processMpOrderPaymentWebhookService` no compara:
  - la tienda del pedido con la cuenta que cobró;
  - `transaction_amount` y la moneda con lo que se debía.
- Ataque posible: una tienda A crea un pago real de $1 con `external_reference` = id de un pedido de la tienda B. El aviso es auténtico (lo manda Mercado Pago) y el pedido de B queda pagado completo.

### 5. Se toma el pago equivocado entre varios intentos (A4)
- El intento 1 se rechaza: la fila queda `FAILED` con el id 111. El intento 2 se aprueba: se encuentra la misma fila por la referencia, pasa a `CAPTURED`, y **conserva el id 111** (`orderPayment.mpPaymentId ?? nuevo`).
- Un aviso tardío del 111 la vuelve a `FAILED`, y un reembolso posterior del pago 2 se ignora.

### 6. Dos avisos del mismo pago al mismo tiempo (**nuevo**)
- Mercado Pago suele mandar `payment.created` y `payment.updated` casi juntos.
- El servicio lee `wasCaptured` **sin candado**. Los dos procesos pueden ver "no cobrado" y los dos:
  - descontar stock (`deductOrderStockData`);
  - recalcular;
  - escribir el evento "pagado".

  Es parecido a M2 (Mercado Pago + cobro en el local), pero ya pasa con dos avisos de Mercado Pago solos.

### 7. Los avisos que fallan se pierden (C3)
- `handle-mp-order-payment-webhook.service.ts` atrapa cualquier error, lo anota en `processing_error` y responde 200, así que Mercado Pago no reintenta.
- Si Mercado Pago reenvía el mismo cuerpo, `payloadHash @unique` lo descarta como repetido, **aunque el primero haya fallado**.
- No hay nada que vuelva a mirar los pagos pendientes, ni un botón para verificar a mano.

### 8. El camino de suscripciones procesa después de responder (**nuevo**)
- `processBillingAsync(body).catch(...)` corre **después** del `return` del 200. En Vercel, la función puede congelarse apenas responde, así que el cobro de la suscripción de Lanzate puede no registrarse nunca.
- Como ya se respondió 200, Mercado Pago no reintenta.

### 9. Devoluciones desde el panel de Mercado Pago (M19, y algo más)
- El camino de devolución busca **cualquier** `OrderRefund` del pago, sin filtrar por estado. Un intento fallido previo hace que se ignore la devolución real.
- **Nuevo:** solo mira `status = refunded | charged_back`, es decir, devolución total. Una devolución **parcial** hecha desde el panel de Mercado Pago deja el pago `approved` (con `status_detail: partially_refunded`), y Lanzate nunca se entera.
- Cuando registra la devolución total, usa `orderPayment.amount`, sin descontar lo que ya se devolvió desde Lanzate (A1 permite devoluciones parciales).

### 10. Avisos de pagos del POS (**nuevo**, menor)
- Los QR del POS también avisan a esta ruta (`external_reference = pos:...`). La venta se crea después, desde la caja, así que el aviso no encuentra el pago, se anota como error y se responde 200.
- Con el cambio de C3 (reintentar si falla) esto **tiene** que tratarse aparte. Si no, Mercado Pago reintentaría durante 24 horas cada pago del POS.

### Lo que ya está bien
- **La devolución por webhook** no cuenta dos veces lo que ya registró "Reembolsar" (candado de la orden, A2), y marca su origen (`metadata.source = 'mp_webhook'`).
- **La verificación del POS** (`verify-pos-mp-payments.service.ts`) ya hace lo que falta acá: la cuenta de la tienda, aprobado, monto exacto y que no se haya usado. Se toma como modelo.
- **`check-pos-mp-payment`** ya sabe buscar pagos por `external_reference` con el token de la tienda. Se reusa para conciliar.

---

## Decisiones (aprobadas 2026-10-29: plan Hobby → Supabase pg_cron cada 10 minutos; 2, 3 y 4 como se proponen)

1. **¿Cada cuánto se concilia?** La tarea que busca pagos que el aviso no confirmó necesita correr seguido, cada 10 minutos por ejemplo. **En el plan gratis de Vercel (Hobby), las tareas programadas corren como máximo una vez por día.** No pude ver en qué plan está el proyecto de producción: con tu cuenta solo veo `lanzate-ui`.
   - **Si es Pro:** cada 10 minutos en `vercel.json`. Recomendado.
   - **Si es Hobby:** que Supabase (`pg_cron` + `pg_net`, ya están en el stack) llame a la misma ruta cada 10 minutos con el secreto. La alternativa es una vez por día más el botón "verificar pago", pero un pago sin confirmar podría quedar así hasta el día siguiente.
2. **Pago duplicado** (el comprador pagó dos veces el mismo pedido, por ejemplo con dos pestañas abiertas). Propuesta: **registrar los dos pagos** (la plata entró) con una nota visible: "Pago duplicado: devolvé uno". El dueño puede devolverlo con "Reembolsar". La alternativa es no registrar el segundo y solo avisar, pero entonces no se puede devolver desde Lanzate.
3. **Monto distinto al que se debía.** Propuesta:
   - se registra **lo que de verdad entró** (`transaction_amount`);
   - si alcanza, el pedido queda pagado; si no, queda "pago parcial", con una nota visible;
   - si **la moneda** es distinta, no se registra: solo la nota.

   En los tres casos se avisa al dueño. Hoy no debería pasar nunca, porque la preferencia lleva el monto, salvo con A5 (preferencia vieja con otro total), que se arregla en el bloque 2.
4. **¿A quién se avisa de lo raro?** (pago duplicado, monto distinto, pago sobre pedido cancelado). Propuesta: al dueño y a quien tenga `can_update_orders`, con la notificación de la campanita. Es lo mismo que propone C4.

---

## Qué se hace

### A. Tareas programadas que corren en Vercel
- **Helper nuevo `verifyCronRequest(request, legacySecretEnv)`** (`features/global/utils/verify-cron-request.ts`). Acepta:
  - `Authorization: Bearer ${CRON_SECRET}`, que es lo que manda Vercel Cron;
  - o el `x-internal-secret` de siempre, para llamarla a mano o desde otro programador.

  Compara en tiempo constante. Sin ningún secreto configurado, rechaza.
- **Las 5 rutas de `vercel.json`, y `ai/evict`:** exportan `GET` (Vercel) y siguen aceptando `POST`. Las dos llaman al mismo cuerpo.
- **`.env.example`:** se suma `CRON_SECRET`, con la nota de que hay que cargarlo en Vercel.
- **Nueva entrada en `vercel.json`** para la conciliación del punto E, con la frecuencia de la decisión 1.
- **Al desplegar:** cargar `CRON_SECRET` en Vercel. Revisar en el panel de Vercel ("Cron Jobs") que las 6 corran y respondan 200.

### B. Firma y ruteo del aviso (C2.1, C2.4)
- **`verifyMpWebhookSignature({ xSignature, xRequestId, dataId, secret })`:**
  - arma `id:<dataId>;request-id:<xRequestId>;ts:<ts>;`;
  - `dataId` sale del parámetro `data.id` de la URL (como dice Mercado Pago) o, si no está, de `data.id` del cuerpo; si es alfanumérico, va en minúsculas;
  - compara en tiempo constante.
- **Sin `MP_WEBHOOK_SECRET`:** se rechaza todo aviso, salvo con `NODE_ENV === 'development'`. Hoy se acepta todo en cualquier entorno.
- **Sin ventana de tiempo.** No se rechazan avisos "viejos" por su `ts`, por dos razones:
  - los reintentos de Mercado Pago pueden llegar horas después;
  - procesar es idempotente y siempre se lee el estado real desde Mercado Pago, así que repetir un aviso verdadero no hace daño.

  Se anota la antigüedad en el log.
- **Ruteo:**
  - se lee `user_id` de la URL **o del cuerpo**;
  - si corresponde a una tienda conectada (`findStoreByMpSellerUserIdData`), va al camino de pedidos;
  - si no, al de suscripciones de Lanzate;
  - si en el camino de pedidos el pago no es de ningún pedido ni del POS (por ejemplo, el dueño usa la misma cuenta de Mercado Pago que Lanzate), se pasa al de suscripciones.
- **Suscripciones (hallazgo 8):** se hace `await` del proceso. Si falla de forma pasajera, se responde 500 para que Mercado Pago reintente. Los manejadores ya revisan si el pago existe antes de crearlo.

### C. Aplicar el pago bien (C2.2, C2.3, A4, hallazgo 6)
Se separa la lógica en **`applyMpPaymentToOrderService(storeConnection, mpPayment)`**. La usan tres caminos: el aviso, la conciliación (E) y el botón "verificar pago" (F). Así los tres aplican exactamente las mismas reglas.

1. **El pago tiene que ser de esa tienda:**
   - `mpPayment.collector_id` (se agrega a `getMercadoPagoPayment`) tiene que coincidir con la cuenta conectada;
   - el pedido encontrado tiene que ser de `storeConnection.storeId`.

   Si no, se ignora y queda anotado, sin tocar nada.
2. **Pagos del POS:** con `external_reference` que empieza con `pos:`, se marca "procesado: lo verifica la caja" y termina. El aviso de un pago huérfano del POS es la pregunta 3 de `pos-pending-mp-verification.md`, decidida e implementada (2026-11-04) por fuera de este webhook, en la conciliación — ver `sales-c3-orphan-pos-payment-notice.md`.
3. **Búsqueda del pago** (`findOrderPaymentForMpPaymentData`, reemplaza a la de hoy):
   - primero, por `mpPaymentId` exacto;
   - si no, por `mpExternalReference` **dentro de la tienda**, prefiriendo la fila sin `mpPaymentId` o no cobrada.
4. **Candado:** dentro de la transacción, `lockOrderForUpdateData(orderId)`, y recién después se relee el pago. Dos avisos simultáneos se ordenan, y el segundo ve "ya cobrado".
5. **Reglas de estado:**
   - un pago `CAPTURED` **nunca** baja a `FAILED` ni a `PENDING` por un aviso de **otro** `mpPaymentId`. Se anota y no se toca;
   - al aprobarse, se guarda **el id del pago aprobado**, no el viejo;
   - si la fila ya está `CAPTURED` con otro id y llega otro pago aprobado, es un **pago duplicado** (decisión 2).
6. **Monto y moneda** (decisión 3): al cobrar, `amount` de la fila pasa a ser `transaction_amount`. `recalculateOrderPaymentStatus` hace el resto.
7. **Lo demás sigue como está:** descuento de stock (`reservedOnly`, `tolerateShortStock`), evento `PAYMENT_UPDATED`, cierre del ciclo y la nota de tienda cerrada.

### D. Que nada se pierda (C3)
- **`handleMpOrderPaymentWebhookService`** separa los errores:
  - **pasajeros** (Mercado Pago responde 5xx o hay timeout, error de base de datos o de red): se anota el error y la ruta responde **500**, así que Mercado Pago reintenta;
  - **definitivos** (tienda desconocida, pago de otra tienda, sin id): se anota y se responde 200.
- **Repetidos:** si `payloadHash` ya existe y el evento **ya se procesó**, se responde 200 como repetido. Si existe pero **no** se procesó, se vuelve a procesar. Es seguro, por el candado y porque se lee el estado real.
- **Procesar antes de responder.** La guía de Mercado Pago recomienda responder 200 y procesar después. En Vercel eso pierde el reintento de Mercado Pago si el proceso falla. Como acá se procesa rápido (una consulta a Mercado Pago y una transacción), se procesa antes de responder, y la conciliación (E) cubre lo que quede.

### E. Conciliación programada (C3)
- **Ruta nueva** `app/api/sales/reconcile-mp-payments/route.ts`, con `GET`, `verifyCronRequest` y la frecuencia de la decisión 1.
- **Busca** filas `OrderPayment` de Mercado Pago `PENDING` de pedidos online abiertos, creadas hace más de 10 minutos y hace menos de 7 días.
- **Para cada tienda:**
  - con su token, busca los pagos por `external_reference`, igual que `check-pos-mp-payment`;
  - los aplica con `applyMpPaymentToOrderService`.
- **Va de a lotes** (por ejemplo, 50 filas por corrida), cada pedido en su propia transacción. Uno que falla no frena al resto.
- **Devuelve** cuántos revisó, cuántos cobró y cuántos fallaron, para verlo en el log de Vercel.
- La reserva de stock de esos pedidos no se toca. Su vencimiento es C4 (bloque 3).

### F. Botón "Verificar pago" en el pedido (C3)
- **En el detalle del pedido** del panel, en la tarjeta de pagos, cuando hay un pago de Mercado Pago pendiente. Necesita el permiso `can_update_orders`.
- **Hace** la misma búsqueda que E, solo para ese pedido, y muestra el resultado: "Cobrado", "Todavía no hay pago aprobado" o "Mercado Pago no respondió, probá de nuevo".
- Usa el `Button` global (ver `agent-os/refactor-log.md`).

### G. Devoluciones desde el panel de Mercado Pago (M19)
- La devolución se calcula con el **total devuelto** según Mercado Pago (`transaction_amount_refunded`, que se agrega a `getMercadoPagoPayment`), no con el estado:
  - **ya registrado** = suma de los `OrderRefund` `SUCCEEDED` de ese pago;
  - si Mercado Pago devolvió más que lo registrado, se registra **la diferencia** como `OrderRefund` con `source: 'mp_webhook'`.
- Esto cubre las devoluciones totales y parciales hechas desde el panel, no se confunde con intentos fallidos y no cuenta dos veces lo que se devolvió desde Lanzate.
- **Contracargo** (`charged_back`): igual, por el total del pago menos lo ya devuelto, y sigue avisando como hoy.
- Las devoluciones desde el panel no reponen stock, porque no se sabe qué productos volvieron. El evento lo dice: "Devolución hecha desde Mercado Pago: si volvió mercadería, cargala con 'Ajustar stock'".

### H. Avisos al dueño (decisión 4)
- Para pago duplicado, monto o moneda distintos y pago de otra tienda (este último solo al log, no a la tienda).
- Notificación de la campanita al dueño y a quien tenga `can_update_orders`, más una nota visible en la orden.
- Textos en es/en.

---

## Tests

- **Firma:**
  - el texto que se firma es el de Mercado Pago, con `x-request-id`;
  - firma mala → rechazo;
  - sin secreto fuera de desarrollo → rechazo;
  - `data.id` alfanumérico en minúsculas;
  - `data.id` del cuerpo cuando la URL no lo trae.
- **Ruteo:** `user_id` en el cuerpo de una tienda conectada → pedidos. Sin tienda → suscripciones. Pago sin pedido en una cuenta conectada → suscripciones.
- **Tareas programadas:** `GET` con el `Bearer` correcto → 200. Sin él → 401. `POST` con `x-internal-secret` sigue funcionando.
- **Aplicar el pago** (integración contra la base):
  - un pago de la tienda A con referencia a un pedido de la tienda B no toca el pedido de B;
  - intento rechazado y después aprobado: queda `CAPTURED` con el id aprobado, y un aviso tardío del rechazado no lo baja;
  - dos avisos del mismo pago a la vez: un solo descuento de stock y un solo evento "pagado";
  - monto menor: queda "pago parcial" con nota. Moneda distinta: no se registra y queda la nota;
  - pago duplicado: según la decisión 2;
  - `pos:...` → procesado sin error.
- **Errores:** si Mercado Pago falla (5xx), la ruta responde 500 y el evento queda sin procesar. Un reenvío del mismo cuerpo se procesa. Uno ya procesado responde "repetido".
- **Conciliación:** un `PENDING` con pago aprobado en Mercado Pago queda cobrado. Uno sin pago sigue igual. Una tienda que falla no frena a las otras.
- **Devoluciones:**
  - parcial desde el panel → se registra la diferencia;
  - total después de una parcial de Lanzate → solo el resto;
  - con un intento fallido previo → igual se registra;
  - repetida → no se duplica.
- **Suscripciones:** el proceso se espera y un error pasajero responde 500.

### En sandbox (con la cuenta de prueba, skill `mp-test-setup`)
Para cerrar las preguntas abiertas de la auditoría:
1. ¿El aviso de un pago de una tienda conectada llega con `user_id` en el cuerpo, en la URL o en los dos?
2. ¿Llega firmado con el secreto de la app de Lanzate?
3. ¿El `ts` de los reintentos es el del reintento o el del aviso original? Es solo para el log.
4. Con el MCP de Mercado Pago autorizado: registrar la URL con `save_webhook` y revisar las entregas con `notifications_history`.

**Pruebas manuales:** se suman a `pos-manual-test-plan.md` al terminar.

---

## Revisión con `mp-review` (checklist de seguridad local, sin MCP)

| Punto | Hoy | Con este plan |
|---|---|---|
| Credenciales fuera del navegador | ✅ Solo viaja `NEXT_PUBLIC_MP_PUBLIC_KEY` (la usa el Brick, que se va en el bloque 2). Los tokens de las tiendas se guardan cifrados (`encryptToken`) | Sin cambios |
| HTTPS en el aviso | ✅ `MP_WEBHOOK_URL` es `https://…` en `.env.example` | Va al checklist de despliegue |
| Firma HMAC | ❌ Texto firmado incorrecto; sin secreto no se verifica en ningún entorno | B: el formato de Mercado Pago, en tiempo constante, obligatoria fuera de desarrollo |
| Verificación en el servidor | 🟡 Se consulta el pago en Mercado Pago, pero sin controlar tienda, cobrador ni monto | C: `collector_id`, tienda, monto y moneda |
| Idempotencia | 🟡 Por hash del cuerpo, pero descarta reintentos de avisos que fallaron, y sin candado | C.4 y D: candado de la orden; solo se descartan los ya procesados |
| Respuesta y reintentos | ❌ Siempre 200 (pedidos); suscripciones procesa después de responder | D y B: 500 en fallas pasajeras, `await` en suscripciones, más conciliación |

Diferencia con la guía de `mp-webhooks`: la guía recomienda responder 200 al instante y procesar después. Acá se procesa antes de responder, por lo explicado en D (Vercel + reintentos). El checklist oficial de calidad (`quality_checklist`) necesita el MCP de Mercado Pago autorizado. Queda para cuando se pruebe en sandbox.

---

## Antes de desplegar (checklist)
- [ ] `CRON_SECRET` cargado en Vercel (producción).
- [ ] `MP_RECONCILE_SECRET` cargado en Vercel, y el bloque SQL de "Supabase pg_cron" corrido en producción.
- [ ] Al desplegar, confirmar que Vercel acepta las 6 tareas de `vercel.json`: el plan Hobby las limita a una vez por día, y conviene revisar también el límite de cantidad.
- [ ] `MP_WEBHOOK_SECRET` cargado en Vercel. Es el de la app de Lanzate, en el panel de Mercado Pago: Webhooks → Clave secreta.
- [ ] `MP_WEBHOOK_URL` apuntando a `https://<dominio>/api/mercadopago`.
- [ ] En el panel de Mercado Pago, la app tiene ese webhook con el tema `payment`.
- [ ] Revisar en Vercel que las tareas programadas respondan 200 el primer día.

---

## Fuera de alcance
- **Bloque 2:** sacar el Payment Brick y redirigir; validar la preferencia (A5); excluir efectivo (M24); volver a pagar (M26).
- **Bloque 3:** vencimiento de reservas (C4); pago sobre un pedido cancelado (M23 / C4-F); doble descuento entre el local y Mercado Pago (M2).
- **Pregunta 3 de `pos-pending-mp-verification.md`:** avisar de un pago huérfano del POS. Implementada (2026-11-04, `sales-c3-orphan-pos-payment-notice.md`).
