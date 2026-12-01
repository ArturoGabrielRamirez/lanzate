# Auditoría completa de ventas: POS y tienda online

Fecha: 2026-10-28 · Rama: `refactor/pos-storefront-sales` · Tipo: solo lectura (no se cambió código ni datos).

## Cómo se hizo

- **Seis revisiones en paralelo:**
  - stock sin vencimiento;
  - lotes y vencimientos;
  - promociones;
  - medios de pago;
  - guardado de órdenes;
  - recorrido del comprador en la tienda.
- **Cada revisión siguió el código real de punta a punta.** Los documentos de `agent-os/audits/` y `docs/` se usaron como contexto, no como verdad.
- **Los hallazgos más graves los volví a verificar a mano en el código.** Están marcados con 🔍 (en la primera versión, ✔).
- **Tests:** corrieron solo los unitarios puros (precios, totales, recargos, pagos, cola offline, lotes) y pasaron todos (más de 200). Los tests que escriben en la base compartida no se corrieron. Los tests de `features/storefront/__tests__` fallan porque usan `vi.mock` (de vitest), que bun no tiene; no dicen nada del código.
- **Lo que NO se probó:** nada se ejecutó contra la base ni contra Mercado Pago real. Las carreras de concurrencia salen de razonar sobre el orden de los locks, y lo de Mercado Pago, de compararlo con su documentación pública. Por eso algunos hallazgos dicen "probar en sandbox".

## Cómo leer cada hallazgo

Cada punto tiene tres partes:

- **Técnico:** qué pasa, en qué archivo y por qué.
- **En simple:** lo mismo, para alguien que no conoce la app ni programa.
- **Arreglo:** qué habría que hacer.

Esas tres partes son el hallazgo original del 2026-10-28 y no se tocan: describen el código de ese día, no el de hoy. Lo que pasó después va en el bloque de estado, arriba de ellas.

Gravedad:

| Nivel | Qué significa |
|---|---|
| 🔴 CRÍTICO | En uso normal se pierde plata o stock, o se rompe la venta. Hay que arreglarlo antes de vender. |
| 🟠 ALTO | Puede pasar con cierta frecuencia y deja datos mal (plata, stock o datos de clientes). |
| 🟡 MEDIO | Pasa en casos menos comunes, o con alguien que fuerza la app a propósito. |
| ⚪ BAJO | Detalle, mejora o caso muy raro. |

### Estado de cada punto

El estado va al final del título, siempre igual: `— <ícono> <Estado> (fecha)`.

| Ícono | Estado | Qué significa |
|---|---|---|
| ✅ | Resuelto | El problema del título está arreglado en el código. Puede faltar probarlo (notas 🧪). |
| ◐ | Parcial | Una parte del problema del título sigue en el código. |
| ⏳ | Pendiente | No se hizo nada todavía. |
| 📌 | Queda así | Se decidió no cambiarlo, a propósito. |
| ⏸️ | Fuera de alcance | No aplica mientras dure una pausa (por ejemplo, cuenta corriente). |

🔍 en el título quiere decir que el hallazgo se verificó a mano en el código durante la auditoría (antes se marcaba con ✔).

**El estado del título mira solo el problema original.** Lo que apareció después (un hallazgo relacionado, una limpieza, una prueba que falta) va como nota, con su propio ícono, y no cambia el estado del título.

### Bloque de estado

Justo debajo del título, en una cita, siempre en este orden:

> **Hecho (fecha, documento del arreglo):** qué se cambió.
>
> **Tests:** qué tests lo cubren.
>
> **Notas:**
> - ícono **Tipo:** texto.

El primer ícono de cada nota dice si queda algo por hacer:

| Ícono | Qué significa |
|---|---|
| ⏳ | Queda código, configuración o una decisión por hacer. |
| 🧪 | Falta probar: manual (`pos-manual-test-plan.md`, sección indicada) o en el sandbox de Mercado Pago. |
| 📌 | Límite aceptado: se sabe y queda así. |
| ✅ | Era una nota pendiente y ya se hizo (dice dónde). |
| ℹ️ | Contexto; no pide nada. |

Los tipos de nota son: **Hallazgo (fecha)** (algo nuevo encontrado en el código), **Limpieza**, **Entorno** (algo a configurar o confirmar en producción), **Decisión**, **Límite** y **Falta probar**.

Los bajos son una línea cada uno y empiezan con el ícono de su estado.

**Pruebas manuales:** al 2026-10-31 ninguna sección de `pos-manual-test-plan.md` tiene resultados cargados, así que todos los puntos resueltos llevan su 🧪.

---

## Tablero de estado

> Al 2026-10-31, revisado contra el código punto por punto: cada arreglo marcado ✅ se comprobó en el código, y se trajeron los pendientes que solo figuraban en los documentos de cada arreglo. El estado de cada punto está también en su título, con el formato de "Cómo leer cada hallazgo".

| Grupo | ✅ Resuelto | ◐ Parcial | ⏳ Pendiente | 📌 / ⏸️ |
|---|---|---|---|---|
| 🔴 Críticos (C1-C5) | 5 | — | — | — |
| 🟠 Altos (A1-A10, A1-MP) | 11 | — | — | — |
| 🟡 Medios (M1-M32) | 32 | — | — | — |
| ⚪ Bajos | 37 | 1 | 9 | 1 📌, 2 ⏸️ |
| Decisiones (D1-D9) | 9 | — | 0 | — |

**Cuenta corriente (fiado) está pausada desde el 2026-10-30:** no hay lista de clientes a los que el local les fía, y no hace falta para salir a vender. Está oculta en todas las pantallas y el servidor la rechaza; el código queda, y se vuelve a prender con `ACCOUNT_PAYMENT_AVAILABLE` en `features/sales/constants/payment-methods.ts`. Esta auditoría no la toma en cuenta mientras esté pausada (⏸️).

### Qué queda: código

| Punto | Qué falta |
|---|---|
| M5, M21, M29 | ⏳ Limpieza: sacar `QUOTE` y sus columnas del schema; garantía en la base del `@@unique` de medios de pago; `validateFulfillmentSubStatus` sin uso. |
| Bajos | 8 pendientes (2 son hallazgos nuevos del 2026-11-07, al cerrar "borrar una variante deja lotes huérfanos", 1 del 2026-11-08, al cerrar el monto máximo y la compra sin cuenta, y 1 del 2026-11-09, al cerrar el stock inicial: el stock explícito en una sucursal sin validar). Ver la sección de bajos. |

### Qué queda: probar

- 🧪 **Pruebas manuales:** ninguna sección de `pos-manual-test-plan.md` tiene resultados cargados. Cada punto resuelto dice su sección; M25 y M28 tienen el plan en `sales-m25-storefront-availability.md`.
- 🧪 **Sandbox de Mercado Pago:** C1, C2 (que los pagos de la tienda lleguen al camino de pedidos), C3, A4, A5, A1-MP (parcial, segunda parcial, el resto, parcial desde el panel y qué responde MP al repetir una clave), M19, M23, M24 y M26.

### Qué queda: entorno real

- ⏳ Cargar `MP_WEBHOOK_SECRET`, `CRON_SECRET`, `MP_RECONCILE_SECRET` y `ORDER_IP_HASH_SECRET` en producción.
- ⏳ Instalar los pg_cron de `reconcile-mp-payments`, `expire-reservations` y `revalidate-campaigns` (`docs/webhooks-and-crons.md` §3).
- ⏳ Las demás preguntas del final: pooler de Supabase y región de las funciones.
- ℹ️ `docs/webhooks-and-crons.md`, que esta auditoría cita, todavía no está en git (al 2026-10-31 figura como archivo sin seguimiento).

---

---

## Veredicto

> El estado actual de cada punto está en el **Tablero de estado** (arriba) y en el título de cada punto. Lo que sigue es el veredicto original del 2026-10-28; las marcas ✅ de esta sección se agregaron después.

**Ventas presenciales (POS): el corazón está bien hecho.** Hay una sola forma de crear una venta, en una sola operación de base de datos: o se guarda todo o no se guarda nada. El precio lo calcula siempre el servidor. El stock se descuenta con "candado", así que dos cajas no pueden vender la última unidad a la vez. Un doble clic no duplica la venta y el vuelto se guarda bien. **Antes de vender con tranquilidad hay que arreglar 4 cosas** que no están en la venta misma sino alrededor:

1. Editar un producto pisa su stock (🔴 C5). ✅
2. Una devolución parcial repone todos los productos (🟠 A1). ✅
3. Dos devoluciones al mismo tiempo pueden devolver de más (🟠 A2). ✅
4. La operación de venta puede cortarse a los 5 segundos con carritos grandes o mucha concurrencia (🟠 A3). ✅

**Tienda online cobrando con Mercado Pago: hoy NO es segura para vender.**

- El pago con tarjeta probablemente nunca se crea (🔴 C1).
- La verificación de los avisos de Mercado Pago está mal armada (🔴 C2).
- Si un aviso falla, el pago se pierde para siempre (🔴 C3).
- Los pedidos abandonados bloquean stock sin límite de tiempo (🔴 C4).

La tienda con medios manuales (transferencia, efectivo al retirar) funciona, pero comparte el problema de las reservas que no vencen (C4).

**Promociones: funcionan bien, pero NO se suman.** Si un producto tiene varias promos, se aplica solo la que deja el precio más bajo. Es lo que se decidió en el plan de octubre, pero es lo contrario de lo que esperabas. Es una **decisión de producto pendiente** (sección D1).

> ✅ **D1 resuelto (2026-10-29):** cada promo se puede marcar como combinable; las marcadas se encadenan y, si no, gana la mejor como antes.

### Semáforo por área

| Área | 2026-10-28 | Al 2026-10-31 | Resumen |
|---|---|---|---|
| Stock sin vencimiento | 🟡 | 🟢 | Venta y devolución sólidas. Fallaban la edición de producto (C5), las devoluciones parciales (A1) y las reservas que no vencen (C4): resueltas. |
| Lotes con vencimiento | 🟡 | 🟢 | El orden de consumo es correcto y la devolución vuelve al mismo lote. Los casos de borde (reclamos, bajas y altas con varias sucursales) se resolvieron en A7-A10 y M9-M14. |
| Promociones | 🟢 | 🟢 | Cálculo correcto y el mismo en todos lados. Se suman según D1. Precio fijo no va a toda la tienda y las fechas se anclan a Argentina, según D5 y D6. |
| Medios de pago (POS) | 🟢 | 🟢 | Validación completa en el servidor, también "Pagar después" (M17). Una venta repetida no repite nada y guarda el alias que usó (M30). |
| Medios de pago (tienda / Mercado Pago) | 🔴 | 🟡 | Cobro, avisos, reintentos y aislamiento resueltos en los bloques 1-3 y A1-MP. Falta el sandbox y configurar el entorno. Un recargo que cambia antes de confirmar se rechaza (M22). |
| Guardado de órdenes | 🟢/🟡 | 🟢 | Atómico y con montos exactos. Las carreras de devoluciones (A2) y cancelaciones (M4) y los presupuestos (M5) están resueltos, las ventas repetidas (M30) y el número de venta con varias cajas a la vez (M31) también. |

---

## Lo que está bien (verificado)

Esto importa tanto como los errores: estas partes **se pueden dar por seguras**. *Verificado de nuevo contra el código el 2026-10-31;* las líneas citadas pueden haberse movido, y lo que cambió desde entonces va en cursiva.

- **Una sola forma de crear ventas para los dos canales** (`features/sales/services/create-order-transaction.service.ts`). Orden, productos, pagos, descuento de stock, lotes, reservas e historial van en **una sola transacción**: si algo falla, no queda nada a medias.
  - *En simple:* o la venta se guarda completa, o no se guarda. Nunca queda una venta sin su stock descontado, ni stock descontado sin venta.
- **El servidor nunca confía en precios que manda la pantalla.** Recalcula precio, promo, impuesto, envío, recargo y total. Lo que manda la pantalla solo sirve para detectar si algo cambió; en ese caso bloquea con "la promo terminó" o "los precios cambiaron".
  - *En simple:* aunque alguien manipule la página para poner un precio menor, el sistema cobra el precio real.
- **El stock se descuenta con candado** (`deduct-order-stock.data.ts:83`, `SELECT … FOR UPDATE`). *Desde A3, todas las filas juntas con `lockVariantInventoriesData`.*
  - Dos cajeros, o la caja y la tienda online, compitiendo por la última unidad: uno vende y el otro recibe "sin stock".
  - El stock no puede quedar negativo.
  - El POS respeta las reservas de la tienda online.
- **Doble clic, reintento o venta offline reenviada no duplican la venta:** hay un índice único en la base `[storeId, channel, clientReferenceId]`.
- **La cuenta cierra al centavo.** Todo se calcula en centavos enteros y se guarda como `Decimal`: total = subtotal − descuento + impuesto + envío + recargo. El vuelto se guarda aparte. El ticket y el detalle leen lo guardado, no recalculan con precios nuevos.
- **Devoluciones y cancelaciones nunca reponen dos veces.** Hay un tope por producto ("descontado − ya repuesto") y un candado sobre la orden. Reponen en la sucursal de la que salió la mercadería.
- **Lotes:**
  - se consumen primero los que vencen antes;
  - *desde M9, después el stock sin lote;*
  - después, los vencidos (y en el POS piden confirmación al cajero; *desde M10, también al entregar*);
  - nunca los que están en reclamo *ni, desde M13, los que están en revisión*;
  - se registra qué lote salió para cada producto vendido, y la devolución vuelve a ese mismo lote.
- **Promociones:** se calculan igual en la caja, el servidor, la grilla de la tienda, la ficha, el carrito, el checkout y las ventas offline. Una promo nunca sube el precio ni lo deja negativo, y el redondeo es al centavo por unidad.
- **POS y medios de pago:** el servidor rechaza medios deshabilitados, fiado apagado (*desde el 2026-10-30, cuenta corriente siempre: está pausada*) y pagos múltiples no permitidos. Solo el efectivo puede pasarse del total (es vuelto). Los recargos se cobran, se guardan y se recalculan al agregar o anular un pago. Los pagos de Mercado Pago del POS se verifican contra Mercado Pago: monto, estado y que no se usen dos veces.
- **Multi-tienda al crear ventas:** no se puede vender un producto, una sucursal o un medio de pago de otra tienda.

---

## 🔴 Críticos (bloquean la venta segura)

### C1 — La tienda online no cobra con tarjeta en Mercado Pago 🔍 — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloque 2, `sales-block2-storefront-mp-redirect.md`):** la tienda ya no tiene formulario de tarjeta: el checkout redirige al link de Mercado Pago (Checkout Pro), igual que el QR del POS. El pago se confirma por el aviso (bloque 1) y, al volver, se verifica en el servidor por `payment_id`.
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección "Bloque 2", y en el sandbox de Mercado Pago.

- **Técnico:** `features/storefront/components/mp-bricks-widget.tsx:121-131`. El Payment Brick se inicializa con `amount: 0` y su `onSubmit` solo hace `router.push` al seguimiento. Nunca manda el `formData` (el token de la tarjeta) a un servidor que llame a `POST /v1/payments`, y no existe ninguna acción que cree pagos. Con el Payment Brick, la tarjeta y los cupones de efectivo los tiene que cobrar el backend; solo la billetera de Mercado Pago funciona sola.
- **En simple:** el comprador carga su tarjeta, toca "Pagar" y la página lo lleva a "tu pedido". Pero nadie le cobró: el pedido queda "sin pagar" y la mercadería queda apartada para siempre.
- **Arreglo:** crear una acción de servidor que reciba los datos del Brick y cree el pago con el token del vendedor, con el monto que calcula el servidor y la referencia del pedido. La alternativa es usar el checkout con redirección de Mercado Pago. Probar en sandbox.

> ℹ️ **Decisión (2026-10-29): redirección.** Se saca el Payment Brick y se manda al comprador al link de Checkout Pro, como el QR del POS. Ver "Orden sugerido de arreglos".

### C2 — La verificación de los avisos (webhooks) de Mercado Pago está mal armada, y sin ella cualquiera puede marcar pedidos como pagados 🔍 — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloque 1, `sales-block1-mp-webhooks.md`):**
> - La firma se arma como la arma Mercado Pago, con `x-request-id`. Sin secreto, fuera de desarrollo, se responde 503.
> - `user_id` se lee también del cuerpo.
> - Cada pago se aplica con `applyMpPaymentToOrderService`: tiene que cobrarlo la cuenta de la tienda (`collector_id`) y ser de un pedido de esa tienda. Se registra el monto que de verdad entró, y otra moneda no se registra; los dos casos dejan nota y aviso.
>
> **Notas:**
> - 🧪 **Hallazgo (2026-10-29), falta probar:** como el `user_id` venía en el cuerpo y no en la URL, los pagos de la tienda probablemente nunca llegaron al camino de pedidos. Confirmarlo en el sandbox de Mercado Pago.
> - ⏳ **Entorno:** cargar `MP_WEBHOOK_SECRET` en producción; sin él, el aviso responde 503 y no se acredita ningún pago online.
> - 📌 **Límite (verificado 2026-10-31):** un aviso firmado hace más de 5 minutos solo queda en el log (`route.ts:78`), no se rechaza, porque los reintentos de Mercado Pago llegan tarde. No abre una puerta: el pago siempre se vuelve a leer de Mercado Pago con el token de la tienda.
> - 🧪 **Falta probar:** manual, sección "Bloque 1".

- **Técnico:**
  1. `verify-mp-webhook-signature.service.ts:36` arma el texto firmado como `id:<id>;request-date:<ts>;`, pero Mercado Pago firma `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`. El header `x-request-id` no se lee en ningún lado. Resultado: con `MP_WEBHOOK_SECRET` cargado, **todos** los avisos reales se rechazan con 400; sin la variable, **no hay ninguna verificación** (`app/api/mercadopago/route.ts:37-48`).
  2. Para encontrar el pago, `find-order-payment-by-mp-id.data.ts:14-21` busca por `mpPaymentId` **o** por `external_reference` en **todas** las tiendas, sin comparar con la tienda del aviso.
  3. `process-mp-order-payment-webhook.service.ts` no compara el monto pagado (`transaction_amount`) ni la moneda contra lo que se debía.
  4. El aviso se dirige a pedidos solo si trae `user_id` en la URL (`route.ts:50`), pero la preferencia no lo agrega a `notification_url`. Si Mercado Pago lo manda en el cuerpo y no en la URL, todos los pagos de la tienda caen en el camino de suscripciones y se ignoran. *Probar en sandbox.*
- **En simple:** cuando alguien paga, Mercado Pago le "avisa" a la app. Hoy pasa una de dos cosas:
  - la app rechaza todos los avisos verdaderos y ningún pedido se marca como pagado;
  - o acepta cualquier aviso, incluso uno inventado. Alguien con otra tienda podría pagarse $1 a sí mismo, "avisar" que pagó un pedido ajeno, y ese pedido se marcaría como pagado completo.
- **Arreglo:**
  - armar la firma como dice Mercado Pago y rechazar avisos viejos (más de 5 minutos);
  - en producción, rechazar todo si falta el secreto;
  - buscar el pago solo dentro de la tienda del aviso;
  - exigir que monto y moneda coincidan, y si no coinciden, dejar una nota sin marcar pagado;
  - leer `user_id` también del cuerpo.

### C3 — Los avisos de Mercado Pago que fallan se pierden para siempre 🔍 — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloque 1, `sales-block1-mp-webhooks.md`):**
> - Una falla pasajera responde 500 y no marca el aviso como procesado, así que el reenvío se procesa. Un aviso ya procesado se toma como repetido.
> - Conciliación `api/sales/reconcile-mp-payments`: cada 10 minutos con Supabase pg_cron, y una vez por día con Vercel como respaldo.
> - Botón "Verificar pago" en el detalle del pedido.
> - El camino de suscripciones ya no procesa después de responder.
>
> **Notas:**
> - ⏳ **Entorno:** instalar el pg_cron de `reconcile-mp-payments` (`docs/webhooks-and-crons.md` §3); sin él, la conciliación corre una vez por día con Vercel.
> - ✅ **Decisión (de `pos-pending-mp-verification.md`, pregunta 3; decidido 2026-11-01), resuelta (2026-11-04, `sales-c3-orphan-pos-payment-notice.md`):** un pago del QR del POS sin venta asociada (la caja cobró y la venta nunca se creó) hoy solo queda anotado como error en el aviso; nadie se entera. **Se avisa al dueño.**
>   - **Cuándo pasa:** se cortó en el medio (pestaña cerrada, sin internet, la compu se colgó o el cajero salió de la pantalla), el servidor rechazó la venta después del pago (sin stock, precio cambiado), o el cliente pagó en el último segundo del QR mientras el cajero cerraba el cobro.
>   - **No en el aviso de Mercado Pago:** en un cobro normal el pago llega *antes* que la venta (el POS crea la venta cuando ve el pago), así que avisar ahí daría una falsa alarma en cada QR.
>   - **En la conciliación (`reconcile-mp-payments`):** busca pagos `pos:` aprobados hace más de 15 minutos que siguen sin venta, y por cada uno manda una notificación al dueño ("Entró un pago de Mercado Pago de $X por QR de la caja, sin venta registrada (pago #id)"), una sola vez por pago. El dueño decide si carga la venta o devuelve la plata.
>   - ℹ️ Con Vercel en plan Hobby, sin el pg_cron de la conciliación el aviso llega al día siguiente. Sirve igual: el objetivo es que el dueño se entere antes del cierre de caja, no en el momento.
> - 🧪 **Falta probar:** manual, sección "Bloque 1", y en el sandbox de Mercado Pago.

- **Técnico:** `handle-mp-order-payment-webhook.service.ts:55-63` atrapa cualquier error, lo anota en `order_payment_webhook_events.processing_error` y responde 200, así que Mercado Pago no reintenta. Si lo reenviara igual, la deduplicación por hash del cuerpo (`payloadHash @unique`) lo descarta. No hay ningún proceso que reprocese los eventos con error ni que concilie pagos pendientes.
- **En simple:** si en el momento justo del aviso la base tarda o Mercado Pago no responde, la plata entra a la cuenta del vendedor pero el pedido queda "sin pagar" y nadie se entera.
- **Arreglo:**
  - responder error (5xx) cuando la falla es pasajera, para que Mercado Pago reintente;
  - deduplicar solo los avisos ya procesados;
  - una tarea programada que reconcilie con Mercado Pago los pagos pendientes;
  - un botón "verificar pago" en el pedido.

### C4 — Las reservas de la tienda online no vencen nunca, y cualquiera puede crear pedidos sin límite 🔍 — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloque 3, `sales-block3-reservations-and-abuse.md`):**
> - Las reservas online tienen plazo: 30 minutos con Mercado Pago y 48 horas con el resto, configurable por tienda. Vencidas, dejan de contar al instante.
> - Una tarea las cancela cada 10 minutos, después de buscar en Mercado Pago si el pago llegó.
> - Contra pedidos falsos: 3 sin pagar por email o IP, 10 por hora por IP, y Vercel BotID.
>
> **Notas:**
> - ✅ **Decisión D4:** el plazo de las reservas quedó decidido con este arreglo.
> - ⏳ **Entorno:** instalar el pg_cron de `expire-reservations` (`docs/webhooks-and-crons.md` §3); sin él, los pedidos vencidos se cancelan una vez por día. El stock se libera igual al vencer, porque una reserva vencida deja de contar.
> - ⏳ **Entorno:** cargar `ORDER_IP_HASH_SECRET`. Sin él, `getClientIpHash` devuelve `null` y los dos límites por IP se saltean sin ningún aviso (`client-ip-hash.ts`). Solo queda el de 3 por email.
> - ⏳ **Hallazgo operativo (2026-10-31):** el tope de 3 pedidos sin pagar **por IP** (`check-storefront-order-limits.service.ts`) cuenta a todos los compradores que salen por la misma IP: datos móviles (las operadoras comparten IP entre muchos clientes), el wifi de una oficina o una familia. Con reservas de 48 h para transferencia o efectivo, el cuarto comprador real queda bloqueado. Además ve "Ya tenés pedidos pendientes de pago en esta tienda", que para él no es cierto.
> - ✅ **Decisión (2026-11-01), resuelta (2026-11-03, `sales-c4-ip-order-limit.md`):** el tope de pedidos sin pagar **por IP sube de 3 a 15** (`MAX_OPEN_UNPAID_ORDERS_PER_IP`, antes compartía la constante con el de email). Su mensaje pasa a uno que no acusa al comprador: "Hay muchos pedidos sin pagar desde esta conexión. Probá en unos minutos o terminá de pagar uno pendiente" (`TOO_MANY_PENDING_ORDERS_FROM_IP`). El de 3 por email (`MAX_OPEN_UNPAID_ORDERS_PER_BUYER`) y el de 10 por hora por IP quedan igual, con sus textos de siempre. No se saca el de IP: con emails distintos, alguien podría seguir apartando stock (10 por hora, reservas de 48 h).
> - 🧪 **Falta probar:** manual, sección "Bloque 3".

- **Técnico:** `InventoryReservation` no tiene `expiresAt` (`prisma/schema.prisma`). Lo único que libera una reserva es cancelar el pedido (`cancel-order.service.ts:64`); no hay ninguna tarea programada. La acción de compra como invitado (`create-guest-storefront-order.action.ts`) es pública, sin límite de frecuencia, sin captcha y sin tope de cantidad en el servidor. El POS descuenta las reservas activas del disponible (`sum-active-reserved-quantity`). El plan para resolverlo ya está escrito en `agent-os/audits/pos-pending-reservation-expiry.md`, pero sin implementar.
- **En simple:** cuando alguien hace un pedido en la tienda online, la mercadería queda "apartada" hasta que pague. Si nunca paga, queda apartada para siempre. El cajero tiene el producto en la mano y el sistema le dice "sin stock". Peor: alguien malintencionado puede hacer pedidos falsos por todo el stock y dejar la tienda "agotada" en los dos canales.
- **Arreglo:**
  - implementar el plan de `pos-pending-reservation-expiry.md`: vencimiento de reservas, tarea que cancele los pedidos vencidos y vencimiento de la preferencia de Mercado Pago;
  - límite de pedidos por IP y por email;
  - tope de pedidos abiertos sin pagar;
  - captcha para compras de invitado.

### C5 — Guardar la edición de un producto simple pisa y mueve su stock 🔍 — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29):**
> - **Servidor** (`update-full-product.data.ts`): el guardado nunca reescribe el stock que una variante ya tiene. Solo pone stock inicial en variantes nuevas o sin stock cargado, en la sucursal principal, y nunca en productos con vencimiento (también cierra M14 para la edición). Pasar a "Stock ilimitado" deja un movimiento por sucursal.
> - **Formulario:** guarda el id de la variante del producto simple, así cambiar el SKU ya no crea una variante nueva. El stock existente se muestra solo para mirar.
> - **"Ajustar stock"** (diálogo nuevo, en "Editar producto" y en la ficha de la variante): stock por sucursal con lo apartado; candado por fila; rechazo si el número cambió mientras el diálogo estaba abierto; no deja bajar por debajo de lo apartado; movimiento `MANUAL_ADJUSTMENT` con motivo y nota. Navi usa el mismo servicio.
>
> **Tests:** `__tests__/features/products/product-stock-edit.integration.test.ts` (12 casos contra la base real; con el guardado viejo fallan 3 de los 6 de edición) y `edit-form-stock-mappers.test.ts`.
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección C5.

- **Técnico:**
  1. `map-product-to-form-state.ts:101` precarga el campo stock con `totalStock`, que es la **suma de todas las sucursales** (`get-product-for-edit.data.ts:57`).
  2. `map-form-state-to-update-input.ts:59` siempre manda `initialStock`, aunque el usuario no lo haya tocado.
  3. `update-full-product.data.ts:221-238` hace `variantInventory.deleteMany` (todas las sucursales) y crea una fila en la sucursal principal con ese número. No deja movimiento en el historial ni usa candado.
  4. Los productos **con** variantes no se ven afectados.
- **En simple:** si tenés 5 unidades en el local Centro y 3 en el local Norte, y editás el producto solo para cambiarle la descripción, al guardar quedan 8 en Centro y 0 en Norte. Y si mientras tenías el formulario abierto la caja vendió 2, al guardar esas 2 "vuelven" al stock aunque ya se vendieron.
- **Arreglo:** que el formulario de edición mande el stock **solo si el usuario lo modificó**. Mejor todavía: sacar el stock del formulario de edición y que se cambie desde el ajuste de inventario por sucursal, que ya existe y deja historial. Nunca borrar las filas de todas las sucursales.

---

## 🟠 Altos

### A1 — Una devolución parcial repone TODOS los productos de la venta 🔍 — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29):** la devolución pide qué productos y cuántas unidades vuelven, y solo eso se repone:
> - **Diálogo** (`order-refund-dialog.tsx` + `refund-items-picker.tsx`): lista las líneas de la venta agrupadas por producto, como el selector de campañas. Cada línea tiene casilla y cantidad con − y + (hasta lo que queda por devolver); las ya devueltas se ven pero no se pueden marcar. El monto se propone solo (`computeSuggestedRefundAmount`: lo marcado al precio cobrado; si no se marca nada o se marca todo, el saldo completo) y se puede editar. El switch "Vuelven al stock" aparece solo si lo marcado maneja stock.
> - **Base:** tabla nueva `OrderRefundItem` (línea, unidades, monto, si volvió al stock). Lo devuelto por línea es el mayor entre esa tabla y los movimientos `RETURN_RESTOCK`, así las devoluciones de antes tampoco se repiten.
> - **Servidor:** `createOrderRefundService` y `processMpRefundService` validan las líneas bajo el candado de la orden (`resolveRefundItems`: de esta venta, enteros ≥ 1, sin pasarse). La de Mercado Pago valida antes de pedir la plata a MP.
> - **Bug encontrado y arreglado:** `restockOrderInventoryData` tomaba la cantidad pedida como tope acumulado (`min(pedido, descontado) − ya repuesto`): una segunda devolución parcial reponía de menos. Ahora es `min(pedido, descontado − ya repuesto)`.
> - **También:** el botón "Reembolsar" queda mientras haya saldo (hallazgo de abajo); el comprobante de devolución lista solo lo devuelto y suma las devoluciones manuales (antes contaba solo las que tenían pago asociado, y el botón para imprimirlo no aparecía tras una devolución manual); el detalle de la venta muestra "Devueltas N" por línea.
>
> **Tests:** `__tests__/features/sales/refund-items.integration.test.ts` (10 casos contra la base) y `refund-selection.test.ts` (5, cálculos).
>
> **Notas:**
> - ✅ **Hallazgo (2026-10-29), no se podía reembolsar dos veces:** resuelto dentro de A1 (ver abajo).
> - ✅ **Devoluciones parciales por Mercado Pago:** quedaron fuera de A1 y se hicieron como A1-MP (2026-10-31).
> - 🧪 **Falta probar:** manual, sección A1.

- **Técnico:** en `order-refund-dialog.tsx:149,167,218,226`, el switch "productos devueltos" arranca activado y se traduce en `RESTOCK_ALL`. `create-order-refund.service.ts:63-81` repone entonces `order.items` completo. La interfaz nunca ofrece `RESTOCK_ITEMS` y no existe la devolución de una cantidad parcial de un mismo producto. Lo mismo pasa con la devolución por Mercado Pago.
- **En simple:** un cliente compró A, B y C, y devuelve solo B. El cajero carga la devolución de B y deja el switch como viene: el sistema suma al stock A, B y C. Ahora el sistema cree que hay 2 unidades que en realidad no existen, y se pueden vender.
- **Arreglo:** que la devolución pida qué productos y qué cantidades vuelven, y que el switch arranque apagado cuando el monto es menor al total.

> ✅ **Hallazgo relacionado (2026-10-29), resuelto dentro de A1: no se podía reembolsar dos veces.** En `order-detail-actions-card.tsx:93` el botón "Reembolsar" se muestra solo con `canRefund && !hasSucceededRefund`: después de la primera devolución exitosa desaparece, aunque quede saldo. Sin arreglarlo, A1 no permite devolver unidades en varias visitas. Se suma a A1: el botón se muestra mientras quede saldo devolvible (el servidor ya lo controla contra `paidTotal − devoluciones`).

> ✅ **Devoluciones parciales por Mercado Pago (decidido 2026-10-29), resuelto como A1-MP (2026-10-31).** En ese momento `process-mp-refund.service.ts` mandaba `body: {}` a la API, o sea que siempre devuelve el cobro completo. Se quiere poder devolver un monto parcial por MP (`body: { amount }`). Queda fuera de A1 porque cambia cómo se detectan duplicados: `findMpApiRefundData` corta con `ALREADY_REFUNDED` ante cualquier devolución exitosa, y `findRecordedMpRefundData` y el webhook asumen una sola devolución por pago (ver A2). Hacerlo como un punto propio, después de A1. Análisis y plan: **A1-MP**, abajo.

### A1-MP — Devoluciones parciales por Mercado Pago — ✅ Resuelto (2026-10-31)

> **Hecho (2026-10-31, fases 1 y 2):** una devolución por Mercado Pago puede ser por todo o por una parte de lo que queda del pago, y un pago se puede devolver en varias veces.
> - **Base:** `OrderRefund.mpRefundId` e `idempotencyKey`, los dos únicos (migración `20261031120000_order_refund_mp_refund_id`, que copia los `metadata.mpRefundId` existentes a la columna).
> - **Servidor** (`process-mp-refund.service.ts`): bajo el candado de la orden se controla el monto contra lo que queda **del pago** y **de la orden** (una devolución en efectivo cargada a mano también resta), se validan las líneas y se anota la devolución `PENDING` con su clave. Después se pide a MP: sin body si es todo el pago y no hubo devoluciones antes, `{ amount }` si no, siempre con `X-Idempotency-Key` y una instancia del SDK por llamada. Con la respuesta pasa a `SUCCEEDED` con el id y el **monto que informa MP**, y recién ahí se guardan las líneas y se repone stock.
> - **Doble clic:** el segundo encuentra la `PENDING` y recibe "ya hay una devolución en curso"; MP se llama una sola vez.
> - **Sin respuesta de MP** (timeout, red, 5xx): queda `PENDING` y reserva el monto (también para la devolución manual). La cierra el webhook cuando MP la informa, o un nuevo intento pasados 2 minutos, que la reintenta con **la misma clave** y sus propias líneas (el resultado avisa `resumed`).
> - **Rechazos:** `3024`/`4295` → `FAILED` y el mensaje "este cobro no admite devolución parcial"; cualquier otro 4xx → `FAILED`. "Ya devuelto" (`4296`, `4037` o el texto) → si se pidió todo el pago se anota como hecha, si no `FAILED` y el webhook anota lo real.
> - **Webhook y conciliación** (`record-mp-refunds.data.ts`, desde `apply-mp-payment-to-order.service.ts`): primero cierra la `PENDING` propia con la devolución de MP del mismo monto que no tenga fila; después anota lo que falta (total devuelto según MP menos lo anotado o en curso) como las devoluciones de MP sin fila, cada una con su id, y el resto (contracargo, pago sin lista) en una fila sin id. El control por total es lo que evita volver a contar las filas viejas, que no tienen id. `toMpPaymentData` ahora trae `refunds[]`.
> - **Diálogo:** el pago de MP queda mientras le quede saldo (`remainingAmount` en `get-order-refundable-entries.ts`); el formulario de MP tiene campo de monto, propuesto según lo marcado y con tope en lo que queda del pago y de la orden; avisa si hay una devolución sin confirmar. El cartel de error ya no queda fijo por un intento fallido viejo, y no manda al panel sin avisar que primero hay que revisar que no figure ya en la venta.
> - **Mensajes:** los errores nuevos están traducidos (`errors.order.mpRefund*`).
>
> **Tests:** `__tests__/features/sales/mp-partial-refunds.integration.test.ts` (11 casos contra la base). `refund-concurrency.integration.test.ts` actualizado: si el webhook ya anotó todo el pago, ahora se rechaza sin llamar a MP.
>
> **Hecho (2026-10-31, fase 3): marcar qué productos volvieron en una devolución hecha desde el panel.** En Acciones del detalle de la venta, cada devolución que anotó el webhook sin productos muestra "Se devolvieron $X desde el panel de Mercado Pago. ¿Volvieron productos?" con el botón "Marcar productos". El diálogo usa el mismo selector de líneas y el switch "Vuelven al stock" que la devolución (y pide la sucursal si la de la venta está cerrada, M12). No registra plata.
> - **Servidor:** `assign-order-refund-items.service.ts`, bajo el candado de la orden. Solo para una devolución `SUCCEEDED` de `source: mp_webhook`, de esa venta, sin líneas; una sola vez. Las líneas se controlan como cualquier devolución (no más de lo que queda por devolver, contando las anteriores). Deja una nota en el historial de la orden y el registro de actividad.
> - **"No volvió ningún producto":** marca la devolución como revisada (`metadata.itemsReviewed`) y deja de preguntar, sin tocar stock.
> - Tests: 5 casos nuevos en `refund-items.integration.test.ts`.
>
> **Notas:**
> - 🧪 **Falta probar:** manual (todas las fases), sección Y.
> - 📌 **Límite (verificado 2026-10-31):** una devolución sin respuesta de Mercado Pago queda `PENDING` y reserva el monto hasta que el aviso la cierre o alguien la reintente (pasados 2 minutos, `PENDING_IN_FLIGHT_MS`). Ninguna tarea la cierra sola; el diálogo avisa que hay una sin confirmar.
> - 🧪 **Falta probar en el sandbox de Mercado Pago:** parcial, segunda parcial, el resto, parcial desde el panel con el webhook, y qué responde MP al repetir una clave (se asume que devuelve la misma devolución; si respondiera error, el reintento de una `PENDING` caería en `FAILED` y la cerraría el webhook).

> ℹ️ Lo que sigue (por qué, verificación contra Mercado Pago, hallazgos y propuesta) es el análisis previo al arreglo, del 2026-10-31. Queda como referencia: describe el código de antes.

**Por qué no alcanza con mandar al comerciante al panel de MP.** La devolución total ya sale por la API desde Lanzate. La parcial hecha en el panel deja la plata bien (el webhook la anota, M19), pero:
- **El stock no vuelve, y no hay forma correcta de hacerlo volver.** El webhook no sabe qué productos se devolvieron. Después de esa devolución el pago queda como "ya devuelto" (`get-order-refundable-entries.ts:24`) y el diálogo muestra la devolución manual. Esa pide un monto mayor a 0 y se guarda sin pago asociado, así que **la plata se cuenta dos veces**. El orden no cambia nada: si la manual va primero, el webhook no la ve (suma solo por `orderPaymentId`) y vuelve a anotar el monto.
- **El resto del saldo no tiene buen camino:** el diálogo ofrece devolverlo "a mano", pero esa plata tiene que salir por MP.

**Verificado contra Mercado Pago (2026-10-31)** ([referencia "Crear reembolso"](https://www.mercadopago.com.ar/developers/es/reference/online-payments/checkout-pro-preferences/create-refund/post) y SDK `mercadopago` 2.11.0 instalado):
- `POST /v1/payments/{id}/refunds`: sin `amount` es devolución total; con `amount`, parcial. Existe un endpoint que lista las devoluciones de un pago, y el pago trae `refunds[]` (id, monto, estado) y `transaction_amount_refunded`.
- `X-Idempotency-Key` es **obligatorio**. Si no se pasa `requestOptions: { idempotencyKey }`, el SDK inventa una clave nueva en cada llamada: **hoy no hay protección contra duplicados.** Con devoluciones totales no se nota (MP rechaza la segunda); con parciales, un doble clic devolvería dos veces. Ojo: el SDK guarda la clave en la instancia de `PaymentRefund`, así que hay que crear una instancia por llamada.
- Plazo de 180 días desde la aprobación; el vendedor necesita saldo disponible. Algunos cobros no admiten parcial (errores `3024` y `4295`). "Ya devuelto" figura como `4296`; el código busca `4037` o el texto "already" (probablemente lo detecta igual, a probar).
- No documentado: si hay un máximo de devoluciones parciales por pago, y qué responde MP al repetir una clave (se asume que devuelve la misma devolución; probar en sandbox).

**Hallazgos de la revisión local** (no se notan con solo devoluciones totales; con parciales se vuelven reales). ✅ Los cuatro quedaron resueltos con A1-MP; el 4 se verificó de nuevo el 2026-10-31 (`find-captured-mp-order-payment.data.ts` toma el pago elegido):
1. No se manda una clave de idempotencia fija (`process-mp-refund.service.ts:87`).
2. Se anota `payment.amount`, no el monto que MP informa que devolvió.
3. `findRecordedMpRefundData` reusa cualquier devolución previa del pago: una parcial del panel ya anotada "se come" una nueva hecha por la API.
4. `findCapturedMpOrderPaymentData` toma el primer pago de MP: una venta con dos pagos de MP solo puede devolver uno (menor).

Lo bueno: el token del vendedor se usa solo en el servidor, por tienda y sin cachear; se controla `can_process_refunds`; el webhook verifica la firma y el `collector_id`.

**Propuesta: devolución parcial por la API, con una fila por devolución de MP.** ✅ Implementada (fases 1, 2 y 3).

*Fase 1 — Base y servidor*
- **Migración:** `OrderRefund.mpRefundId String? @unique` (hoy vive en `metadata`) e `idempotencyKey String? @unique`. Pasar los valores existentes de `metadata.mpRefundId` a la columna.
- **Reservar antes de llamar a MP.** En `processMpRefundService`, bajo el candado de la orden: validar líneas y monto contra lo que queda de **ese pago** (`payment.amount − SUCCEEDED − PENDING`) y crear la devolución en `PENDING` con `idempotencyKey = id`. Un doble clic encuentra la `PENDING` y corta con `REFUND_IN_PROGRESS`. Así se reemplaza el "reusar la primera que se anotó" de A2.
- **Llamar a MP** con `body: amount < saldo del pago ? { amount } : {}` y `requestOptions: { idempotencyKey }`, con una instancia nueva por llamada.
- **Si sale bien:** pasar a `SUCCEEDED` con `mpRefundId` y el **monto que devuelve MP**, guardar las líneas y reponer stock (como hoy). **Si falla:** `FAILED`, salvo `3024`/`4295`, que devuelven un error claro ("este cobro no admite devolución parcial: hacela total o desde el panel"). Si falla sin respuesta (timeout), queda `PENDING`: reintentarla con la **misma clave** es seguro.
- **Webhook (`apply-mp-payment-to-order.service.ts`) y `reconcile-order-mp-payments.service.ts`:** recorrer `mpPayment.refunds[]` aprobadas y anotar las que no tengan fila con ese `mpRefundId` (`source: mp_webhook`). Si hay una `PENDING` de la API para ese pago, cerrarla con la devolución de MP del mismo monto que no esté anotada, en vez de duplicarla. Contracargos: se mantiene el cálculo por total que existe hoy.
- **Duplicados:** `findMpApiRefundData` y `findRecordedMpRefundData` pasan a buscar por `mpRefundId`/`idempotencyKey`, no "la devolución del pago".

*Fase 2 — Diálogo*
- `get-order-refundable-entries.ts`: cambiar `alreadyRefunded` por `remainingAmount` del pago. El pago de MP sigue en el diálogo mientras le quede saldo.
- `MpRefundEntry`: sumar `RefundAmountField` (propuesto según lo marcado, con tope en el saldo del pago), como la devolución manual. El texto dice cuánto se devuelve y que sale por Mercado Pago.
- Mostrar la lista de devoluciones de MP ya hechas (monto, fecha, #id), en vez de un solo estado "devuelto".
- Para un pago de MP, no ofrecer "devolver a mano" el saldo de ese pago.

*Fase 3 — Devoluciones hechas en el panel*
- En una devolución anotada por el webhook sin productos, ofrecer "Marcar qué productos volvieron": se eligen líneas y si vuelven al stock, **sin monto nuevo** (se guardan como `OrderRefundItem` de esa devolución). Cierra el problema de stock de las devoluciones hechas en el panel.

*Tests*
- Integración (`refund-items.integration.test.ts` o un archivo nuevo, con MP simulado): dos parciales seguidas; doble clic (`REFUND_IN_PROGRESS`); timeout y reintento con la misma clave; webhook antes y después de la respuesta de la API (una sola fila); panel parcial + API por el resto; `3024`; tope por pago.
- Manuales en sandbox: parcial, segunda parcial, total del resto, parcial desde el panel + marcar productos.

**Propuesta de orden:** fases 1 y 2 juntas (sin la 2 la 1 no se ve), y la 3 después. No bloquea nada: mientras tanto la plata del panel queda bien, pero **no conviene devolver productos de ventas pagadas por MP hasta tenerlo**, porque el stock queda mal o la plata se cuenta dos veces.

### A2 — Dos devoluciones al mismo tiempo pueden devolver más plata de la cobrada 🔍 — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29):** los tres lugares que graban devoluciones bloquean la orden (`lockOrderForUpdateData`) antes de calcular el saldo:
> - la devolución manual (`create-order-refund.service.ts`);
> - la devolución por la API de Mercado Pago (`process-mp-refund.service.ts`), que además reusa la devolución si el otro clic o el aviso de MP ya la grabó (`findRecordedMpRefundData`);
> - el aviso de devolución de MP, que ahora marca sus devoluciones con `source: mp_webhook`.
>
> **Tests:** `__tests__/features/sales/refund-concurrency.integration.test.ts` (6 casos contra la base real; sin el arreglo fallan 5).
>
> **Notas:**
> - ✅ **Reemplazado por A1-MP (2026-10-31):** la devolución por Mercado Pago ya no reusa "la devolución del pago" (`findRecordedMpRefundData` no existe más). Reserva una fila `PENDING` con su clave antes de llamar a Mercado Pago, y el doble clic recibe "ya hay una devolución en curso". Eso es lo que cierra el bajo del doble clic.
> - 🧪 **Falta probar:** manual, sección A2.

- **Técnico:** `create-order-refund.service.ts:32-51` lee `paidTotal` y la suma de devoluciones sin candado (`get-order-for-refund.data.ts` es un `findUnique` común) y recién después escribe. Con el aislamiento READ COMMITTED de Postgres, dos pedidos simultáneos pasan el control.
- **En simple:** una venta de $1.000; dos empleados (o dos pestañas, o un doble clic) cargan una devolución de $1.000 a la vez, y el sistema registra $2.000 devueltos.
- **Arreglo:** bloquear la orden (`SELECT … FOR UPDATE`) como primer paso de la devolución, antes de calcular el saldo.

### A3 — La operación de venta tiene 5 segundos de límite, menos que la espera del candado (10 s) 🔍 — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29):** medido antes del arreglo contra la base de desarrollo (62 ms por consulta desde la máquina de desarrollo): una venta de 1 producto hacía 39 consultas dentro de la transacción y **8 más por cada producto**; una de 10 productos ya fallaba a los 5 s. Era peor que lo sospechado.
> - **Más tiempo:** `STOCK_TRANSACTION_OPTIONS` (`features/global/constants/transaction.constants.ts`, `timeout` 20 s, `maxWait` 5 s) en crear venta (POS y tienda), agregar pago, cambiar medio de pago, cancelar, reembolso manual y por MP, aviso de MP, anular pago, actualizar entrega, transferir y ajustar stock.
> - **Menos viajes:** `deductOrderStockData` bloquea y lee todo el stock en una consulta (`lockVariantInventoriesData`, mismo orden de bloqueo), suma lo apartado en otra, descuenta con un solo `UPDATE` (`applyVariantInventoryDeltasData`) y graba los movimientos con un `createMany`. Lo mismo `restockOrderInventoryData`. Las líneas de la venta se insertan de una vez (`createManyAndReturn`). Solo los lotes de productos con vencimiento siguen línea por línea.
> - **Resultado:** una venta de 40 productos pasa de unas 350 consultas a unas 43 (en desarrollo, de fallar a tardar ~3 s), y su devolución completa a menos de 60.
>
> **Tests:** `__tests__/features/sales/sale-round-trips.integration.test.ts` cuenta las consultas de una venta y una devolución de 40 productos (tope 60), así no depende de la red.
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección A3.
> - ⏳ **Entorno (fuera de este punto):** en `vercel.json` no hay región (*verificado 2026-10-31*). Si las funciones corren en Washington (la región por defecto) y la base en San Pablo (sa-east-1), cada consulta cuesta ~120 ms; moverlas a `gru1` es decisión del dueño del proyecto.

- **Técnico:** `create-order-transaction.service.ts:133` llama a `prisma.$transaction` sin opciones, así que usa el default de Prisma: `timeout` 5000 ms y `maxWait` 2000 ms. A la vez fija `lock_timeout = 10s` (`:134` y `lib/prisma.ts:16`). El descuento hace varias consultas en serie por producto, así que un carrito de unas 40 líneas con 20-30 ms de latencia entre Vercel y Supabase ya pasa los 5 s. Lo mismo vale para agregar un pago y para cancelar. *Sospechado: depende de la latencia real.*
- **En simple:** en un día de mucho movimiento, o con una venta de muchos productos, la venta se cancela sola y el cajero ve "error al procesar". No se pierde nada, pero hay que repetirla.
- **Arreglo:** `prisma.$transaction(fn, { timeout: 15000, maxWait: 5000 })`, más agrupar consultas (traer todos los productos juntos y crear los movimientos de una vez).

### A4 — El webhook toma el pago equivocado entre varios intentos 🔍 — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloque 1):**
> - Se busca primero por el id exacto, y después por la referencia, dentro de la tienda.
> - Un pago cobrado no se baja por el aviso de otro intento, y se guarda el id aprobado.
> - Con candado de la orden: dos avisos simultáneos descuentan el stock una sola vez.
> - Un segundo pago aprobado se registra con una nota "devolvé uno".
>
> **Notas:**
> - ✅ **Hallazgo (2026-10-31), resuelto (2026-11-01):** ese segundo pago se grababa con la moneda que viniera, sin controlarla. Ahora, si viene en otra moneda, no se graba ni se suma a lo cobrado: queda una sola nota `CURRENCY_MISMATCH` con aviso al dueño, como en el primer pago (`isOtherCurrency` en `apply-mp-payment-to-order.service.ts`). En pesos se graba con la moneda de la fila, no con la que mande MP. Ver el bajo de la moneda.
> - 🧪 **Falta probar:** en el sandbox de Mercado Pago, y la moneda en la sección MC del plan manual.
>
> **Tests (moneda):** `mp-payments-block1.integration.test.ts` (segundo pago en USD: no crea fila, `paidTotal` sigue igual, una sola nota aunque el aviso se repita).

- **Técnico:** `find-order-payment-by-mp-id.data.ts` usa `findFirst` con un `OR` (`mpPaymentId` o `external_reference`), sin orden ni prioridad. `process-mp-order-payment-webhook.service.ts:145` conserva el `mpPaymentId` viejo con `orderPayment.mpPaymentId ?? nuevo`.
  - El intento 1 se rechaza: la fila queda FAILED con el id 111.
  - El intento 2 se aprueba: se encuentra la misma fila por la referencia, pasa a CAPTURED y conserva el id 111.
  - Un aviso tardío del 111 la vuelve a FAILED. El reembolso posterior del pago 2 se ignora.
- **En simple:** si la primera tarjeta del comprador se rechaza y la segunda pasa, un aviso atrasado de la primera puede hacer que el pedido figure como "no pagado", aunque se cobró.
- **Arreglo:**
  - buscar primero por id exacto del pago;
  - por referencia, solo filas pendientes sin id;
  - nunca pasar un pago cobrado a fallido;
  - crear una fila por intento.

### A5 — Cualquiera puede generar un cobro de Mercado Pago para cualquier pedido, saltándose recargos y validaciones — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloque 2):**
> - El link solo se genera para un pedido online abierto de la tienda de la URL, con Mercado Pago como medio elegido, y cobra el saldo.
> - Se reusa si le queda vigencia y el monto no cambió; si no, el anterior se vence.
> - Cobrar en el local o cancelar vence los links pendientes.
>
> **Notas:**
> - ✅ **Hallazgo (2026-10-31), pago parcial en el local — resuelto (2026-11-01):** el link se vence solo si el cobro en el local deja el pedido **pagado** (`add-order-payment.service.ts:143`). Si el comprador paga una parte en el local, el link anterior sigue vivo por el saldo viejo. Si después lo paga, el aviso lo registra sin marcar diferencia (el monto coincide con su fila, `apply-mp-payment-to-order.service.ts:244`), y el pedido queda cobrado de más sin ningún aviso. Arreglo: vencer los links pendientes con cualquier cobro en el local, no solo con el que completa el pago.
>   - **Hecho:** cualquier cobro en el local vence los links pendientes, no solo el que deja el pedido pagado; el siguiente link sale por el saldo nuevo.
>   - **También (encontrado al revisar):** vencer el link no alcanzaba. Si el comprador ya estaba en la pantalla de pago, o el aviso de vencimiento no llegaba a Mercado Pago, el pago se tomaba igual sobre la fila cancelada sin ninguna nota. Lo mismo pasaba con un pedido pagado **completo** en el local, aunque el comentario del código decía que quedaba anotado. Ahora, al capturar, se compara lo cobrado con el saldo que debía el pedido: si lo pasa, se registra igual (la plata entró), pero con el aviso nuevo `OVERPAID` ("quedó cobrado de más: devolvé la diferencia") en el detalle y al dueño. En ese caso reemplaza a `AMOUNT_MISMATCH`.
> - ✅ **Pendiente (del bloque 2, verificado 2026-10-31) — resuelto (2026-11-01):** las dos acciones públicas, sacar el link (`get-storefront-mp-payment-link.action.ts`) y confirmar la vuelta (`confirm-storefront-mp-return.action.ts`), no tienen límite por IP ni BotID. Alguien podría llamarlas muchas veces y gastar consultas a Mercado Pago con el token de la tienda. No cambian nada que Mercado Pago no confirme. El bloque 2 lo dejó para el bloque 3, que solo limitó la creación de pedidos.
>   - **Hecho:** las dos acciones pasan primero por `guardStorefrontMpActionService`: BotID (se sumó la página del pedido a `instrumentation-client.ts`) y un límite por IP y por hora, 20 links y 30 vueltas, contado en la tabla nueva `public_rate_limits` con el hash de la IP (`getClientIpHash`, nunca la IP). La tabla es genérica para otras acciones públicas y borra sola las ventanas de más de un día. Pasado el límite, "Hubo muchos intentos seguidos desde tu conexión…".
>   - **También:** la vuelta de un pago ya cobrado en este pedido responde desde la base, sin volver a consultar a Mercado Pago en cada recarga.
>   - **Sin `ORDER_IP_HASH_SECRET`** (o sin IP) no se cuenta por IP, igual que los límites de pedidos; ya figura en "entorno real".
> - **Tests:** `storefront-mp-link.integration.test.ts` (5 nuevos) y `storefront-mp-action-guard.integration.test.ts` (6).
> - 🧪 **Falta probar:** manual, secciones "Bloque 2" y O (notas de A5), y en el sandbox de Mercado Pago.

- **Técnico:** `create-mp-bricks-preference.action.ts:33-46` es pública y `find-order-for-mp-bricks.data.ts` busca solo por id. No controla:
  - canal, estado o saldo del pedido;
  - que el medio elegido sea Mercado Pago, ni que Mercado Pago esté habilitado;
  - el monto: cobra `order.total`, no el saldo pendiente;
  - la preferencia anterior: la reutiliza aunque el monto haya cambiado y no le pone vencimiento.
- **En simple:**
  - un comprador elige "transferencia" (sin recargo) y después pide a mano el link de Mercado Pago: paga con tarjeta sin el 10% de recargo;
  - si pagó una seña en el local, Mercado Pago le cobra el total de nuevo;
  - se puede pedir un link de pago para un pedido ya cancelado o ya pagado.
- **Arreglo:**
  - exigir pedido de la tienda online, abierto, con saldo y con Mercado Pago como medio elegido;
  - cobrar el saldo;
  - vencer y recrear la preferencia si el monto cambia;
  - cancelar la preferencia si se cobra en el local.

### A6 — Datos de compradores expuestos sin iniciar sesión 🔍 — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, `sales-a6-buyer-data-exposure.md`):**
> - **"Mis pedidos":** pide sesión y usa el usuario de la sesión; muestra solo pedidos online. El resumen del perfil del comprador también. Antes, el dueño veía como compras propias las ventas que cobró en el POS.
> - **Seguimiento:** solo encuentra pedidos online de la tienda de la URL. Ya no manda `userId` ni el email; el banner "creá tu cuenta" no lo pone en la dirección. La línea de tiempo muestra solo los cambios de estado, sin `NOTE_ADDED` ni textos libres. Antes le *mostraba* al comprador las notas internas en inglés (recargo recalculado, notas de stock, pago con la tienda cerrada) y mandaba los motivos que escribe el personal.
> - **Ficha de producto:** manda por variante solo lo que usa la pantalla y el total de stock. Sin costo, código de barras ni stock por sucursal. Ya no trae el producto digital.
> - **También:** se sacó `'use server'` de dos servicios de la tienda (`create-storefront-order`, `create-mercadopago-order-checkout`).
>
> **Tests:** `__tests__/features/storefront/buyer-data-exposure.integration.test.ts` (8, contra la base), `buyer-data-exposure.test.ts` (8) y `buyer-orders-action-session.test.ts` (2).
>
> **Notas:**
> - ℹ️ `create-mercadopago-order-checkout` se borró después, en el bloque 2.
> - ✅ **Fuera de A6, resuelto con M25 (2026-10-30):** el estado de stock de la ficha salía del stock crudo, sin restar reservas ni vencidos.
> - 🧪 **Falta probar:** manual, sección A6.

- **Técnico:**
  - `get-buyer-orders.action.ts` es una acción de servidor que recibe `userId` y `storeId` del cliente y **no** llama a `requireAuth`.
  - `get-storefront-order-tracking.data.ts` busca el pedido solo por id, sin filtrar por tienda ni canal, y devuelve `userId`, `customerEmail` y todos los eventos (incluidas notas internas y avisos de stock).
  - Con un pedido del POS, el `userId` es **el del cajero**, así que se podrían listar todas sus ventas.
  - La ficha de producto manda al navegador el **costo** de cada variante y el stock por sucursal (`products/[slug]/page.tsx:133-194`).
- **En simple:** con el link de seguimiento de un pedido, alguien con conocimientos técnicos puede ver los pedidos y emails de otros clientes, y además ver cuánto le cuesta cada producto al comercio.
- **Arreglo:**
  - en `getBuyerOrdersAction`, exigir sesión y usar el usuario de la sesión;
  - en el seguimiento, filtrar por tienda y canal, no devolver `userId` y elegir qué eventos mostrar;
  - mandar al navegador solo los campos que la pantalla usa.

### A7 — Lotes: si un lote reservado pasa a "reclamo", después reaparecen unidades vendidas — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30, bloque 3 de lotes, opción a):** ya no se puede poner un lote en reclamo si sus unidades hacen falta para lo apartado (pedidos online sin pagar y señas del POS): la aprobación del reclamo se rechaza diciendo cuántas hay apartadas, por qué pedidos y cuántas se pueden sacar. Lo de "reaparecen unidades vendidas" ya se había cortado con A10 (los lotes mueven el stock por la diferencia).
>
> **Tests:** `reserved-units.integration.test.ts`.
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección A7 + A8.

- **Técnico:** con reserva, `deduct-order-stock.data.ts:101-111` solo controla `stock < cantidad`, sin mirar lotes en reclamo. Resta la cantidad completa del stock (`:131`), pero `planBatchDeduction` no toca lotes en reclamo, así que esa cantidad queda como faltante. Después, `resolve-batch-hold.service.ts:90-98` y `create-batch.service.ts:79-87` resincronizan el stock al valor de la suma de lotes (no por diferencia). *Confirmado con una simulación.*
- **En simple:** hay 10 unidades en un lote. Un cliente online las aparta, el dueño marca el lote "en reclamo al proveedor" y el cliente paga. El sistema descuenta las 10 del stock pero el lote sigue diciendo 10. Cuando se resuelve el reclamo o entra un lote nuevo, el sistema "recupera" esas 10 unidades ya vendidas.
- **Arreglo:** con reserva, descontar del stock solo lo que efectivamente salió de lotes, o no dejar marcar en reclamo un lote que tiene unidades reservadas. Resincronizar por diferencia, no pisando el valor.

### A8 — Bajas de lotes, transferencias y ajustes manuales ignoran las reservas — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30, bloque 3 de lotes):** una sola regla, `assertReservationsCoveredData`: después de la operación, lo que se puede entregar (stock menos lo que está en reclamo) tiene que cubrir lo apartado por reservas vigentes (pedidos online sin pagar y señas del POS; una reserva online vencida no cuenta). Se revisa con la fila de stock bloqueada.
> - **Dónde:** aprobar pérdida total, carga errónea, corrección hacia abajo, renovación con menos unidades y reclamo al proveedor (A7); transferir, con y sin lotes (también productos sin vencimiento).
> - **El mensaje** dice cuántas hay apartadas, los números de pedido y cuántas se pueden sacar ("Se pueden sacar hasta 3"). Los 4 diálogos de Vencimientos ahora muestran esos números.
> - **No hacía falta:** resolver un reclamo con crédito parcial (las unidades que salen ya estaban en reclamo y no cubrían nada), "Ajustar stock" (ya tenía el piso desde C5) ni el ajuste manual viejo (`update-inventory`, sin pantalla y bloqueado para productos con vencimiento). Dar de baja un lote que ya estaba en reclamo tampoco se bloquea.
> - **Error del POS:** si unas unidades apartadas igual faltan (datos de antes del arreglo), cobrar el pedido muestra "Las unidades apartadas de {producto} para este pedido ya no están en la sucursal…" en vez del error en inglés.
> - **Flujo para una pérdida real:** primero se cancela el pedido (o se espera a que lo retiren) y después se aprueba la baja.
>
> **Tests:** `__tests__/features/product-expiry/reserved-units.integration.test.ts` (10 casos contra la base).
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección A7 + A8.

- **Técnico:**
  - Las bajas de lotes, el crédito parcial de un reclamo y las transferencias comparan solo contra `quantity`, sin restar las reservas activas: `approve-batch-adjustment.service.ts:100-166`, `resolve-batch-hold.service.ts:76-99` y `transfer-inventory.data.ts:150-160` y `:251-262`.
  - El ajuste manual pisa un valor absoluto (`update-inventory.data.ts:63-84`).
  - Al cobrar después, `deduct-order-stock.data.ts:103-107` lanza un `Error` en inglés ("Insufficient stock to consume reservation"), no un mensaje para el cajero.
- **En simple:** hay 3 unidades, las 3 apartadas por un pedido online, y alguien las transfiere a otro local. Cuando el cliente viene a retirar y pagar, la caja da un error incomprensible. Si en cambio paga por Mercado Pago, se le cobra por mercadería que ya no está.
- **Arreglo:** que transferencias, bajas y ajustes validen contra "stock − reservas" (la función `computeSellableStock` ya existe) y avisen o bloqueen. Además, convertir el error en un mensaje claro.

### A9 — Alta de producto con vencimiento en una tienda con varias sucursales: el stock se duplica — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30):** el lote inicial viaja dentro del alta y se crea en la misma operación (`createFullProductData` → `createVariantInitialBatchData`):
> - Un producto con vencimiento recibe stock **solo** de su lote inicial, en la sucursal del lote. `initialStock` y las filas de `inventory` se ignoran: el stock sin lote es justo lo que se duplicaba. Una variante con stock ilimitado no lleva lote.
> - El lote tiene que ir a una sucursal activa de la tienda; si no, el alta entera se rechaza y no queda nada a medias. El navegador ya no llama a `createBatchAction` después del alta, así que un fallo ya no deja stock sin lote. El esquema del servidor valida el lote (sucursal, cantidad entera ≥ 1, fecha).
> - ✅ **Hallazgo (2026-10-30), lote fantasma, resuelto:** el lote del producto simple quedaba guardado (oculto) al pasar a "con variantes" y al crear se asignaba a la primera variante, sumándole stock. Ahora el mapeo manda el lote de la configuración solo en modo simple, y el formulario lo limpia al cambiar de modo (al volver a simple arranca uno nuevo). Apagar el vencimiento también vacía los lotes de las variantes, y prenderlo apaga "Stock ilimitado".
> - **Cambio de permiso:** el lote inicial ahora es parte de crear el producto (`can_create_products`), igual que el stock inicial de un producto sin vencimiento. Antes pedía además `can_manage_stock` y, sin él, fallaba con un aviso y dejaba el stock sin lote.
>
> **Tests:** `__tests__/features/products/create-product-initial-batch.integration.test.ts` (6 casos contra la base) y 3 casos nuevos en `create-product-form.test.ts` (mapeo).
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección A9.

- **Técnico:** `map-form-state-to-action-input.ts:91,100` siempre manda `initialStock`. `create-full-product.data.ts:97-111` lo crea en la sucursal principal. Después el cliente, en otra llamada, crea el lote inicial en la sucursal elegida (`create-product-form-content.tsx:93-147`), que puede ser otra. Si esa segunda llamada falla, solo aparece un aviso y queda stock sin lote.
- **En simple:** cargás un producto nuevo con 20 unidades y vencimiento, con el lote en el local Norte. El sistema anota 20 en Norte (con lote) y 20 en Centro (sin lote): 40 en total cuando hay 20.
- **Arreglo:** para productos con vencimiento, ignorar el stock inicial y crear el lote dentro de la misma operación del alta.

### A10 — Las resincronizaciones de lotes pisan el stock, y el control de "stock no declarado" deja pasar casos — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30), por diferencia:** cada cambio de un lote suma o resta al stock exactamente lo que cambió el lote; ya no se reemplaza el stock por la suma de lotes.
> - **Un solo camino:** `lockBatchStockRowData` bloquea la fila de stock (la crea en 0 si no existe) y `applyBatchStockDeltaData` aplica la diferencia y deja un movimiento `MANUAL_ADJUSTMENT` con `{ reason, batchId, previousQuantity, newQuantity }`. Los motivos están en `BATCH_STOCK_MOVEMENT_REASONS` (lote creado, pérdida total, renovado, carga errónea, corrección, crédito parcial). Sin migración. Antes ninguno de estos cambios quedaba en el historial.
> - **Los 4 lugares:** crear un lote (Vencimientos y Editar producto), aprobar un reporte, resolver un reclamo con crédito parcial y transferir con lotes. La transferencia mueve el stock por lo transferido (ya dejaba sus movimientos `TRANSFER`) y ahora también exige que el origen tenga ese stock, no solo los lotes.
> - **El stock nunca queda negativo:** si los lotes tenían más que el stock (una venta tomó unidades que los lotes no cubrían), bajar un lote solo saca lo que hay.
> - **Control de stock no declarado** (`has-undeclared-stock.data.ts`): compara, por variante y sucursal, el stock con lo que suman los lotes con cantidad mayor a 0, en las dos direcciones. Antes alcanzaba con tener cualquier lote, aunque estuviera en 0, y no miraba si sumaban. Lo usan "Activar vencimiento" y el guardado del producto; el mensaje de error se ajustó.
> - **De paso:** crear un lote rechaza una variante de otro producto.
> - ✅ **Qué quedaba:** un desfase que ya existía se conserva sin crecer. Mostrarlo y corregirlo se hizo con M9 (2026-10-30).
>
> **Tests:** `__tests__/features/product-expiry/batch-stock-delta.integration.test.ts` (13 casos contra la base). Siguen pasando `stock-batches.test.ts`, `cash-variant-expiry-sale`, `product-stock-edit` y `create-product-initial-batch`. Los tres tests con `vi.mock` de `features/product-expiry/__tests__` que describían el código viejo (orden del candado, reclamo, activar vencimiento) se reescribieron para bun contra la base: 18 casos, incluidas una venta y un cambio de lote al mismo tiempo, y dos resoluciones del mismo reclamo a la vez.
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección A10.
> - 📝 **Nota (2026-12-01):** el control de "stock no declarado" sigue siendo la guarda, pero ya no es el único camino: un producto con stock sin lotes se activa cargando los lotes iniciales (`activateExpiryWithLotsService`), que crea los lotes sin mover el stock y activa `tracksExpiry` en la misma transacción. Ver `agent-os/specs/2026-11-30-expiry-activation-with-lots/spec.md`.
> - 📌 **Límite conocido:** una venta que ya leyó `tracksExpiry = false` antes de la activación no queda cubierta por el bloqueo de la fila de stock; el chequeo de desfase (`STOCK_LOT_GAP_CHANGED`) solo detecta lo que ya cambió el stock (spec 4.2).
> - 📌 **Ítem aparte:** el reembolso de pedidos ya cobrados que el asistente advierte (quinto punto del aviso) no está resuelto por esta función.


- **Técnico:** `has-undeclared-stock.data.ts:130-141` considera declarada una combinación variante + sucursal si tiene **cualquier** lote, aunque esté en 0. Además, cada vez que se crea un lote, se aprueba un ajuste, se resuelve un reclamo o se transfiere, el stock se reemplaza por la suma de lotes en vez de ajustarse por la diferencia.
  - Crear un lote pasa siempre por `createBatchService` (`create-batch.service.ts`), desde dos lugares: el diálogo de Vencimientos (`create-batch-dialog.tsx`) y "Agregar lote" en Editar producto (`edit-product-form-content.tsx`). Arreglar el servicio cubre los dos. *Agregado el 2026-10-30.*
  - El alta de producto ya no pasa por acá: desde A9 crea el lote y el stock juntos, sobre una variante nueva, sin resincronizar.
- **En simple:** si en algún momento el stock y los lotes quedaron desparejos (por ejemplo, porque se apagó y volvió a prender el control de vencimiento), la próxima vez que cargás un lote el sistema "borra" o "inventa" unidades sin avisar.
- **Arreglo:** que el control compare contra lotes con cantidad mayor a 0, y que las resincronizaciones ajusten por diferencia o al menos avisen cuando había un desfase.

---

## 🟡 Medios

### Stock y ventas

#### M1 — Mandar el mismo producto en dos líneas aparta más de lo que hay — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloque 3, `sales-block3-reservations-and-abuse.md`):** se suma por variante antes de validar.
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección "Bloque 3".

- *Técnico:* en modo RESERVED, `create-order-transaction.service.ts:368-375` valida el disponible **por línea**, pero `reserve-order-inventory.data.ts:30-33` reserva la **suma** por variante. Con disponible 5, `[{v,3},{v,3}]` reserva 6. El carrito normal fusiona las líneas, pero la compra de invitado es pública y se puede armar a mano.
- *En simple:* forzando la página, alguien puede apartar más unidades de las que existen y dejar el producto "agotado" para todos.
- *Arreglo:* sumar por producto antes de validar, o rechazar líneas repetidas.

#### M2 — Si el cliente paga por Mercado Pago y a la vez le cobran en el local, se descuenta el stock dos veces 🔍 — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloques 1 y 3):** el aviso bloquea la orden y no descuenta si ya hubo descuento.
>
> **Notas:**
> - ℹ️ **Verificado 2026-10-31:** la protección es el candado de la orden, que toman todos los caminos que descuentan una venta existente (cobro en el local, aviso de MP, cambio de medio). `consumeReservationsByIdsData` sigue sin mirar cuántas filas cambió, así que un camino nuevo que descuente sin ese candado volvería a abrir la carrera.
> - 🧪 **Falta probar:** manual, secciones "Bloque 1" y "Bloque 3".

- *Técnico:* `deduct-order-stock.data.ts:59` lee las reservas activas **antes** de tomar el candado del inventario (`:83`) y no las vuelve a leer después. `consumeReservationById` no controla cuántas filas cambió. El webhook no bloquea la orden ni consulta `hasSaleDeductionData`. *Requiere coincidencia de tiempos.*
- *En simple:* si justo en el mismo segundo entra el pago online y el cajero también cobra, el sistema descuenta 4 unidades por una venta de 2.
- *Arreglo:* releer la reserva después del candado (o usar `UPDATE … RETURNING` como compuerta), y que el webhook bloquee la orden como lo hace el cobro en el local.

#### M3 — "Retirar en otra sucursal" descuenta el stock de la sucursal que vende — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30, `sales-m3-pickup-branch.md`):** el stock sale de la sucursal de la entrega en todos los caminos (cobrada, pagar después, seña, Mercado Pago, devoluciones). La venta queda pendiente de retiro allá, el POS mira el stock de esa sucursal y Norte la ve en su ficha.
>
> **Notas:**
> - ℹ️ **Fuera de M3** (`sales-m3-pickup-branch.md`): no hay una lista de "pedidos a retirar" por sucursal; la ficha de Norte muestra las ventas del día. Un aviso a la sucursal que entrega (`PICKUP_ASSIGNED`) quedó como opcional.
> - 🧪 **Falta probar:** manual, sección M3.

- *Técnico:* el envío o retiro va a `pickupBranchId` (`create-order-fulfillments.data.ts:40`), pero el descuento y la reserva usan `branchId` (`create-order-transaction.service.ts:354,388`).
- *En simple:* el cajero de Centro vende algo "para retirar en Norte". El sistema descuenta de Centro, pero la mercadería sale de Norte. Los dos locales quedan con el stock mal.
- *Arreglo:* descontar de la sucursal que entrega.

#### M4 — Cancelar un pedido justo mientras se lo cobra puede dejarlo "cancelado y cobrado" — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloque 3):** la cancelación bloquea la orden antes de leerla.
>
> **Notas:**
> - ✅ **Hecho (2026-11-04), anular un pago** (`sales-m4-void-payment-lock.md`): `voidOrderPaymentData` ahora toma `lockOrderForUpdateData` al empezar, como cobrar, cancelar y cambiar el medio — una anulación y un cobro (o una entrega, D7) al mismo tiempo se ordenan en vez de competir. También se agregó la regla que faltaba: anular un pago está rechazado si lo que queda cobrado sin él no cubre lo ya devuelto (las devoluciones son del pedido, no del pago, M20), para que la plata no se devuelva dos veces. Los mensajes de error pasaron de texto en inglés a claves traducibles.
> - 🧪 **Falta probar:** manual, sección "Bloque 3" (agrega V.14-V.16 en `pos-manual-test-plan.md`).

- *Técnico:* `cancel-order.service.ts:43-61` lee el estado sin candado, mientras que el cobro sí bloquea la orden. Así se puede saltar la regla "no cancelar una venta completada". *Sospechado: carrera.*
- *En simple:* si alguien cancela en el mismo instante en que otro cobra, puede quedar una venta cancelada pero con la plata cobrada y el stock descontado.
- *Arreglo:* bloquear la orden al empezar la cancelación.

#### M5 — Un presupuesto se puede cobrar, descuenta stock y queda como "presupuesto" para siempre 🔍 — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30), quitando los presupuestos:** el POS ya no ofrece el modo (ni en el checkout, ni como modo por defecto, ni el atajo `4`), la configuración perdió el campo de vencimiento, el servidor rechaza `checkoutMode: 'QUOTE'` y `addOrderPaymentData` solo acepta órdenes `OPEN`, así que un presupuesto viejo ya no se puede cobrar. Si una tienda tenía guardado `QUOTE` como modo por defecto, el POS abre en "Cobrado". La etiqueta del estado se conserva para que una orden vieja se siga viendo. Cierra **D3**.
>
> **Notas:**
> - ⏳ **Limpieza:** quedan en el schema el estado `OrderLifecycleStatus.QUOTE` (`schema.prisma:69`), las columnas `quote_expires_at` y `quote_default_expiration_days` (con su comentario `PosCheckoutMode … QUOTE`) y 6 lugares del código que todavía miran `'QUOTE'` (por ejemplo, `archive-or-delete-variant.data.ts:22`). *Verificado 2026-10-31.*
> - 🧪 **Falta probar:** manual, sección 4/5-D (D3, "No aplica") y 11-E.

- *Técnico:* `add-order-payment.data.ts:46` acepta `lifecycleStatus = 'QUOTE'`, pero `maybe-complete-order-lifecycle` solo completa órdenes OPEN. Tampoco se mira `quoteExpiresAt`: un presupuesto vencido conserva el precio de una promo que ya terminó.
- *En simple:* si se registra un pago sobre un presupuesto, el sistema cobra y descuenta stock, pero la venta nunca figura como completada. Y se puede cobrar con el precio de una promo de hace semanas.
- *Arreglo:* no permitir pagos sobre presupuestos, o convertirlos a venta (recalculando el precio) en el mismo paso.

#### M6 — Una venta offline sin stock no se registra y queda "en revisión" — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30, `sales-m6-m8-offline-sales.md`):** se registra igual y descuenta lo que hay en la sucursal, sin dejar el stock en negativo (primero lo libre, después lo vencido y al final lo apartado por otros pedidos; nunca lotes en reclamo o en revisión). Lo que faltaba queda como aviso de la venta sin conexión, y si usó unidades apartadas nombra esos pedidos. Una seña sin conexión aparta lo que hay. Cierra **D2**.
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección M6 + M7 + M8.

- *Técnico:* `deduct-order-stock.data.ts:114-120` rechaza también las ventas offline, y `classify-sync-error.ts:22` las manda a revisión. Si se descartan, el stock queda inflado. Es una decisión de diseño previa.
- *En simple:* si se vendió sin internet algo que el sistema creía agotado (por ejemplo, por una reserva abandonada, ver C4), la venta queda trabada aunque la plata ya entró y el producto ya se fue.
- *Arreglo (a decidir):* registrar igual la venta offline, con una nota en la orden.

### Ventas sin conexión (offline)

#### M7 — La marca "venta offline" la pone la pantalla, y con ella se saltan los controles — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30, `sales-m6-m8-offline-sales.md`):** la marca tiene que ser una fecha válida y llegar con el `clientReferenceId` de la cola. Si tiene más de 72 h o el reloj de la caja está más de 5 minutos adelantado, la venta queda con la hora de llegada y se cobra con los precios de ese momento. Una promo que ya no corre solo vale si la caja la aplicó en esa línea, y una creada después de la venta no vale. El dueño recibe la notificación `ORDER_OFFLINE_WARNINGS` cuando una venta sin conexión llega con diferencias.
>
> **Notas:**
> - 📌 **Límite:** no se puede probar que una venta fue realmente sin conexión; lo que cambia es que marcarla así ya casi no da ventaja.
> - 🧪 **Falta probar:** manual, sección M6 + M7 + M8.

- *Técnico:* `offlineQueuedAt` es un texto libre (`order-creation.schema.ts:142`). Un usuario con permiso de venta que lo mande en una venta normal:
  - pasa a modo offline, donde "promo terminada", "medio no habilitado", "monto insuficiente" y "mínimo de compra" son solo avisos;
  - puede aplicar promos de hasta 72 h atrás;
  - puede fechar la venta en cualquier fecha (`placedAt = queuedAt` sin límite inferior, `create-order-transaction.service.ts:321`).
- *En simple:* un empleado que sepa manipular la página podría vender con una promo vencida o cobrar menos, y queda solo como un aviso en el historial.
- *Arreglo:*
  - rechazar fechas inválidas;
  - limitar `placedAt`;
  - aceptar una promo vencida solo si es la que vio la caja;
  - avisar al dueño de las ventas offline con diferencias.

#### M8 — Si el dueño pausa una promo mientras una venta offline espera conexión, la venta queda "con deuda" aunque el cliente pagó bien — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30, `sales-m6-m8-offline-sales.md`):** una promo pausada o terminada después de la venta se respeta en las líneas donde la caja la aplicó, si sus fechas cubrían la hora de la venta.
>
> **Notas:**
> - 📌 **Límite:** si después de la venta se cambió el valor de la promo, sigue saliendo la diferencia de precio. Lo mismo si la promo se borró: no se puede reconstruir.
> - 🧪 **Falta probar:** manual, sección M6 + M7 + M8.

- *Técnico:* la venta offline se evalúa "a la hora de la venta" solo en las fechas. El estado, el valor y los productos de la campaña se leen como están ahora (`get-running-events-for-store.data.ts`).
- *En simple:* a las 10 se vendió con 20% de descuento sin internet; a las 10:30 el dueño pausó la promo; a las 11, cuando vuelve internet, el sistema dice que faltan $2.000.
- *Arreglo:* respetar la promo que vio la caja si estaba vigente en ese momento.

### Lotes y vencimientos

#### M9 — Con stock "no declarado", la venta descuenta de lotes vencidos aunque se vendieron unidades buenas — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30, bloque 2 de lotes):**
> - **La venta** (`planBatchDeduction`, llamado desde `deductOrderStockData`) toma primero los lotes buenos, después el stock sin lote y recién al final los vencidos. El tope que protege las reservas online cubre los dos primeros. El POS ya contaba ese stock como bueno, así que solo pregunta por vencidas cuando de verdad hacen falta. Lo vendido sin lote deja la nota "los lotes no alcanzaron" y ya no anota vencidas que siguen en la góndola. Cubre todos los cobros: POS, pagar después, seña, Mercado Pago y sin conexión.
> - **Mostrar el desfase:** `getStockLotGapsData` lista cada variante y sucursal donde el stock no coincide con los lotes, en las dos direcciones (el control de "Activar vencimiento" la usa). Vencimientos muestra la etiqueta "Desfase" en el producto y, al abrirlo, la lista ("Entera · Centro — Stock 10 · lotes 7 · 3 unidades sin lote"). La ficha de la variante muestra "10 u. · lotes 7" con la misma etiqueta.
> - **Corregirlo** (permiso de stock): "Cargar como lote" crea un lote con las unidades sin lote **sin sumar stock** (cargar un lote normal las sumaría de nuevo, por A10), nunca más de las que hay. "Igualar a los lotes" deja el stock en lo que suman los lotes, con un movimiento `STOCK_LOTS_RECONCILED`; rechaza si los números cambiaron desde que se cargó la pantalla y no baja de lo reservado. Las dos bloquean la fila de stock y recalculan.
>
> **Tests:** `__tests__/features/product-expiry/stock-lot-gaps.integration.test.ts` (12 casos contra la base) y 3 casos nuevos en `plan-batch-movements.test.ts`.
>
> **Notas:**
> - ✅ **Mostrar el desfase** (anotado 2026-10-30, para hacer junto con M9): hecho, ver arriba. Desde A10 los lotes ajustan el stock por la diferencia, así que un desfase previo ya no se borra solo: hay que verlo para corregirlo.
> - 📌 **Límite:** si los lotes tienen más que el stock, no se sabe qué unidades faltan; la venta sigue suponiendo que faltan buenas y pide confirmar vencidas.
> - ℹ️ *Confirmado con una prueba el 2026-10-30, antes del arreglo:* tampoco le preguntaba al cajero; la nota de la orden decía "vencidas vendidas, sin confirmar". El stock sin lote que lo disparaba venía sobre todo de A9.
> - 🧪 **Falta probar:** manual, sección M9.
> - 📝 **Nota (2026-12-01):** el desfase ya no solo se corrige con "Cargar como lote" o "Igualar a los lotes": al activar vencimientos en un producto con stock, el asistente de lotes iniciales declara ese stock en lotes con sus fechas (sin mover el stock), así el producto nunca empieza a controlar con unidades sin lote. Los desfases que no se pueden declarar (stock ≤ 0, lotes > stock, sucursal cerrada, variante archivada) se corrigen con "Ajustar stock".

- *Técnico:* `plan-batch-movements.ts:65-72`.
- *En simple:* el sistema anota que vendiste mercadería vencida cuando no fue así, y el conteo de vencidos queda mal.

#### M10 — Se pueden entregar unidades vencidas sin aviso — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30, bloque 5 de lotes):** la pregunta por vencidas se hace cuando la mercadería pasa a manos del cliente, no cuando se paga:
> - **Cobrar en la caja un pedido que todavía no se retiró** ("Agregar pago": pagar después, seña o pedido online): pregunta como el cobro del POS, también cuando el lote que cubría la reserva venció mientras el pedido esperaba (antes, con reserva, nunca preguntaba). Si el pedido ya figuraba retirado, no pregunta: la mercadería ya salió.
> - **Pago por Mercado Pago:** descuenta igual y, si tomó vencidas, avisa al local con la notificación `ORDER_EXPIRED_UNITS`.
> - **Retirado, retiro directo, despachar y entregado:** si el pedido tiene vencidas que nadie confirmó, el botón pregunta antes de confirmar y deja anotado que se vieron (`expiredUnitsAcknowledged`). Si se confirmaron al cobrar, no vuelve a preguntar.
>
> **Tests:** `__tests__/features/sales/expired-handover-and-closed-branch.integration.test.ts`. Se ajustó `stock-batches.test.ts` (pagar después de un pedido ya retirado no pregunta; si no se retiró, sí).
>
> **Notas:**
> - 📌 **Límite:** si se entrega sin marcarlo en el sistema, no hay a quién preguntar; para eso queda la notificación.
> - 🧪 **Falta probar:** manual, sección M10 + M12.

- *Técnico:* casos sin aviso:
  - pedidos online cuyo lote venció antes del cobro;
  - ventas "pagar después" del POS, porque `add-order-payment.service.ts` no pasa `askBeforeExpired`.

  Los avisos solo quedan en el detalle de la orden.
- *En simple:* un cliente online puede recibir un producto vencido, y el cajero no ve ninguna advertencia en el momento.

#### M11 — Devolver productos sin registro de lote los suma al stock sin lote, y la próxima resincronización los borra — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30, con A10):** siguen volviendo como stock sin lote (no se sabe de qué lote salieron), pero ningún cambio de lote posterior los borra.
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección A10.

- *Técnico:* `restock-order-inventory.data.ts:115-117`.

#### M12 — Una devolución después de archivar una sucursal deja el stock en la sucursal archivada y el lote en otra — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30, bloque 5 de lotes):** si la sucursal de la venta está cerrada, el diálogo de devolución pregunta "¿A qué sucursal vuelven?" con la sugerida ya elegida (la que recibió su stock al cerrarla, guardada ahora en `Branch.stockMovedToBranchId`, o la principal). El stock vuelve ahí, al lote solo si el lote está en esa sucursal (si no, queda como stock sin lote y se ve como "Desfase"), y el movimiento anota la sucursal cerrada. Sin sucursal elegida no se registra la devolución, y por Mercado Pago se controla antes de pedir la plata.
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección M10 + M12.

- *Técnico:* `restock-order-inventory.data.ts:103-113`.

#### M13 — Un lote reportado (pendiente de revisión) se sigue vendiendo; la aprobación usa cantidades viejas, y dos aprobaciones a la vez duplican el stock — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30), en dos partes:**
> - **Con A10:** la aprobación vuelve a leer el lote y el reporte bajo el candado del stock, así que usa la cantidad actual (una renovación ya no devuelve unidades vendidas) y dos aprobaciones a la vez aplican una sola.
> - **Bloque 4 de lotes:** un lote reportado ya no se vende mientras se revisa, y un reporte se puede rechazar o retirar.
>   - **En revisión:** un reporte pendiente de pérdida total, carga errónea, reclamo al proveedor o renovado por proveedor saca el lote de la venta, de las reservas online y de las transferencias, como un lote en reclamo (`lot-under-review.ts`, aplicado en `getUnsellableBatchQuantitiesData`, `deductBatchInventoryFifo`, la transferencia con lotes y el aviso de vencimiento del POS). La corrección de cantidad no frena la venta. Sin migración para esto: se deduce del reporte pendiente. Vencimientos y la ficha del producto muestran la etiqueta "En revisión".
>   - **Reportar es una operación de stock:** se hace con la fila de stock bloqueada (cierra la carrera de dos reportes a la vez) y, si el lote cubre unidades apartadas, se rechaza con el mensaje de A8. Editar un reporte hacia un tipo que frena la venta sigue la misma regla. Al aprobar, el lote en revisión ya no se cuenta dos veces.
>   - **Rechazado:** estado nuevo `REJECTED` con quién, cuándo y por qué (migración `20261030163736_batch_adjustment_rejected`). "Rechazar" (dueño o quien aprueba, motivo obligatorio) en los tres diálogos de revisión, con aviso a quien reportó (`BATCH_ADJUSTMENT_REJECTED`). "Retirar reporte" (solo quien lo hizo, motivo opcional) en el diálogo de editar. Nada se mueve: el lote se puede volver a vender y volver a reportar; un reporte rechazado no se puede aprobar. Rechazar y aprobar a la vez aplican uno solo.
>   - **Pantallas:** etiquetas "Rechazado" y "Retirado" en la lista de reportes y en "Reportes recientes", opción "Rechazados" en el filtro, y el reporte cerrado se abre en modo lectura con quién, cuándo y el motivo.
>   - **Al subirlo:** los reportes pendientes que ya existan de esos tipos frenan la venta de su lote desde ese momento.
>
> **Tests:** `__tests__/features/product-expiry/lot-under-review.integration.test.ts` (11 casos contra la base). Se ajustaron `reserved-units` (el control de lo apartado pasa a la hora de reportar) y `batch-stock-delta` (una renovación conserva lo que volvió al lote por una devolución).
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección M13.

- *Técnico:* `approve-batch-adjustment.service.ts:67-81`.

#### M14 — La edición del producto escribe stock directo en productos con vencimiento — ✅ Resuelto (2026-10-30)

> **Hecho, en dos partes:**
> - **Con C5 (2026-10-29):** el guardado no toca el stock de un producto con vencimiento (sale solo de los lotes), y "Ajustar stock" los rechaza (`adjust-variant-stock.service.ts`).
> - **Último hueco (2026-10-30):** el caso "Stock ilimitado" se evaluaba antes que el de vencimiento. Si llegaba al servidor para un producto con vencimiento (la pantalla ya tenía el botón apagado), se borraban sus filas de stock, la variante quedaba sin descontar y los lotes, congelados. Ahora el guardado se rechaza (`UNLIMITED_STOCK_WITH_LOTS`) si la variante, o el producto entero, todavía tiene unidades en stock o en lotes. No cambia nada: el rechazo deshace todo el guardado. Una variante sin unidades sí puede pasar a ilimitada, porque el alta lo permite. En el alta (`create-full-product.data.ts`), un producto ilimitado con vencimiento y lote inicial también se rechaza.
>
> **Tests:** 3 casos nuevos en `__tests__/features/products/product-stock-edit.integration.test.ts`.
>
> **Notas:**
> - 🧪 **Falta probar:** manual, secciones C5 y M14.

- *Técnico:* sin el control que sí tiene el ajuste de inventario (`update-full-product.data.ts:196-246`).

### Medios de pago

#### M15 — La tienda online ofrece "Cuenta corriente" (fiado) y cualquier medio habilitado; no hay forma de ocultarlos — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30):**
> - **Mostrar en la tienda:** cada medio de la sucursal tiene ahora el interruptor "Mostrar en la tienda online" en su diálogo de configuración. El panel lo guarda y lo vuelve a cargar al editar; antes cada guardado lo volvía a poner en "sí". Si está apagado, el medio sigue en la caja, pero la tienda no lo lista ni lo acepta.
> - **Cuenta corriente:** la tienda nunca la ofrece ni la acepta. Además está pausada en todo el sistema (ver Veredicto): se ocultó el interruptor "Fiado" de Ajustes, la opción en los medios de la sucursal y en "cambiar medio de pago", y el servidor la rechaza en el POS, en "agregar pago" y al cambiar el medio.
>
> **Tests:** `__tests__/features/storefront/storefront-payment-methods.integration.test.ts` (7 casos contra la base, junto con M16) y el caso de cuenta corriente pausada en `pos-order-rules.test.ts`.
>
> **Notas:**
> - ⏸️ **Decisión:** si cuenta corriente vuelve, en la tienda va a necesitar además un cliente logueado y aprobado por el local.
> - 🧪 **Falta probar:** manual, sección M15 + M16.

- *Técnico:* `showInStorefront` no se guarda (`update-branch-payment-methods.data.ts:89-115`) y la tienda no mira `fiadoEnabled`.
- *En simple:* un comprador anónimo puede elegir "pagar con cuenta corriente".

#### M16 — La tienda ignora "mismos medios de pago para todas las sucursales" (`perBranchPaymentMethods`), que el POS sí respeta — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30):**
> - La lista del checkout y el control del servidor usan ahora la misma regla (`resolve-storefront-payment-branch.data.ts`): si los medios no son por sucursal, son los de la sucursal principal, igual que el POS. Antes el control buscaba el medio en la sucursal del pedido, así que un medio de la principal tampoco habría pasado.
> - La página de seguimiento ya buscaba el medio elegido por id, así que muestra bien los datos de cobro de la principal.
>
> **Notas:**
> - ✅ **Cerrado con M21 (2026-10-31):** el panel borraba y volvía a crear los medios en cada guardado, así que cambiaban sus ids y un pedido en curso se rechazaba ("medio no habilitado"). Ahora el guardado actualiza cada fila en su lugar.
> - ✅ **Hallazgo (2026-10-31), resuelto con M30:** la copia del alias en la venta del POS leía los medios de la sucursal de la venta sin mirar `perBranchPaymentMethods`, así que con los medios compartidos una transferencia fuera de la principal no guardaba el alias.
> - 🧪 **Falta probar:** manual, sección M15 + M16.

#### M17 — "Pagar después" se controla solo en la pantalla; el servidor acepta ventas UNPAID aunque esté apagado — ✅ Resuelto (2026-10-31)

> **Hecho (2026-10-31, `sales-m17-pay-later-server.md`):** con "Envíos/retiros sin pago" apagado, el servidor rechaza "Pagar después" y también una reserva sin seña: la reserva del POS no vence, así que apartar sin cobrar era lo mismo, con la mercadería trabada. El pedido anticipado (PREORDER), oculto en la pantalla, ahora también se rechaza en el servidor siempre (cierra ese bajo). Una venta sin conexión no se rechaza: se registra con aviso al dueño. La pantalla vuelve a "Pagado" si el ajuste se apaga y pide la seña al reservar.
>
> **Notas:**
> - ✅ **Decisión (de `sales-m17-pay-later-server.md`), resuelta (2026-11-03):** las señas del POS no vencen nunca (su reserva se crea con `expiresAt: null`; el vencimiento solo mira pedidos online) — **decidido (2026-11-01) que quede así**, a propósito: hay plata cobrada, y cancelarlas en automático obligaría a decidir sola qué pasa con la seña. Más adelante se puede sumar un aviso de "señas con más de 30 días".
>   - **Interruptor "Reservas" nuevo, hecho (2026-11-03, `sales-m17-reservations-toggle.md`):** apagado, "Reservar" desaparece del POS (menú y atajo `3`) y el servidor lo rechaza siempre, con seña o sin ella — `checkPayLaterAllowed` gana con `RESERVED_DISABLED` antes de mirar la seña, y no hay aviso de "sin conexión" que lo esquive. Con los dos prendidos se reserva sin seña igual que antes; apagar solo "Reservas" no toca "Pagar después" y viceversa.
>   - **Rename, hecho (2026-11-03):** "Pagar después" (`payLaterEnabled`) ya no se llama "Envíos/retiros sin pago"; el texto de Ajustes → Pagos pasa a "Pagar después" con una descripción que menciona también reservar sin seña. "Fiado" sigue aparte, pausado.
>   - 🔴 **Hallazgo (2026-11-03), encontrado al planificar "Reservas", resuelto en el mismo cambio:** `checkPayLaterAllowed` corría para cualquier canal. La tienda online siempre crea `RESERVED` sin seña por diseño (es cómo aparta stock mientras el comprador paga, con su propio vencimiento, bloque 3) — así que con "Pagar después" apagado, **toda la tienda online rechazaba cada pedido** con "para reservar hay que cobrar una seña". Nadie lo había notado: ningún test probaba la tienda con ese ajuste apagado. Arreglo: ni esta regla ni la nueva de "Reservas" corren para `channel !== 'POS'` (`create-order-transaction.service.ts`).
> - 🧪 **Falta probar:** manual, sección M17 (ahora X.1 a X.12).

#### M18 — La página de seguimiento muestra instrucciones de un medio de pago que el comprador no eligió — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloque 2):** las instrucciones salen de `selectedPaymentMethod`.
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección "Bloque 2".

- *Técnico:* toma el primer medio que no es Mercado Pago (`get-storefront-order-tracking.data.ts:55-76`).
- *En simple:* el comprador eligió transferencia y la página le muestra instrucciones de efectivo, sin el alias.

#### M19 — Un reembolso hecho desde el panel de Mercado Pago se ignora si antes hubo un intento de reembolso fallido — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloque 1):** la devolución sale del total devuelto que informa Mercado Pago, menos lo ya registrado como `SUCCEEDED`. También cubre las devoluciones parciales del panel, que antes nunca se registraban. Con A1-MP (2026-10-31) cada devolución del panel queda en su propia fila, con su id de MP.
>
> **Notas:**
> - 🧪 **Falta probar:** en el sandbox de Mercado Pago (ver A1-MP) y manual, sección "Bloque 1".

- *Técnico:* `process-mp-order-payment-webhook.service.ts:89-96` no filtra por estado.

#### M20 — Un reembolso puede quedar asociado al pago de otra orden u otra tienda — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30):** `createOrderRefundAction` y `createOrderRefundService` ya no reciben `orderPaymentId`. Ninguna pantalla lo mandaba, así que un reembolso cargado a mano nunca queda asociado a un pago. Los de Mercado Pago siguen por `processMpRefundService`, que busca el pago por su cuenta (y desde A1-MP, solo entre los pagos de esa orden). En la base no había ningún reembolso asociado al pago de otra orden.
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección A1 (devolución a mano).

- *Técnico:* `create-order-refund.service.ts:53` no valida `orderPaymentId`.

#### M21 — Guardar la configuración de medios de pago les cambia los IDs — ✅ Resuelto (2026-10-31)

> **Hecho (2026-10-31, `sales-m21-payment-methods-save.md`):** el guardado actualiza cada fila en su lugar y los medios apagados conservan sus datos. Transferencia exige alias o CBU; Mercado Pago sin conectar se acepta solo con alias MP, link o QR, y el POS lo cobra a mano (sin QR dinámico, sin esperar su pago). Durante el arreglo apareció **M32**.
>
> **Notas:**
> - ⏳ **Limpieza (de `sales-m21-payment-methods-save.md`):** el `@@unique([branchId, method, customKey])` no protege los medios fijos, porque Postgres no toma dos `customKey` nulos como iguales. El guardado empareja en código; la garantía en la base pide una migración.
> - 🧪 **Falta probar:** manual, sección M21.

- Borra y recrea todo (`update-branch-payment-methods.data.ts:87-88`), así que un checkout abierto falla.
- Además, se puede habilitar Mercado Pago sin conectarlo, o transferencia sin alias ni CBU.

#### M22 — Si el recargo cambia entre que el comprador ve el resumen y confirma, se cobra el nuevo sin avisar — ✅ Resuelto (2026-10-31)

> **Hecho (2026-10-31):**
> - **La tienda manda lo que vio:** el checkout manda `expectedSurchargeTotal`, el recargo del medio elegido que mostraba el resumen (`checkout-form.tsx`, `surchargeFor`), en los dos caminos (Mercado Pago y los demás). Lo aceptan los dos esquemas (`create-storefront-order.schema.ts`, `checkout-guest-order.schema.ts`), la acción de invitado y `mapStorefrontOrderInput`.
> - **El servidor rechaza si cambió:** en `createOrderTransaction`, con un medio elegido en la tienda, si el recargo que calcula ahora difiere en 1 centavo o más de lo que vio el comprador, lanza `SURCHARGE_CHANGED` y no graba nada. Sin el campo (una pestaña con el código viejo) no compara, como antes. El POS no cambia: con conexión, un recargo distinto ya hace que los pagos no cierren; sin conexión sigue el aviso `SURCHARGE_DIFFERENCE`.
> - **El checkout se actualiza:** el mensaje nuevo es "El recargo del medio de pago cambió. Actualizamos el total: revisalo y confirmá de nuevo." `SURCHARGE_CHANGED` pide recargar los medios de pago (`resolvePosOrderErrorAction`), y el checkout vuelve a leer los de la sucursal y conserva el elegido si sigue ofrecido. Lo mismo pasa ahora con "medio de pago no habilitado", que antes no recargaba nada en la tienda.
>
> **Tests:** `__tests__/features/sales/payment-surcharges.test.ts` (3 casos nuevos contra la base: el recargo coincide y se crea; cambió y no se crea; un medio que ya no tiene recargo también se rechaza), `pos-screen-pricing.test.ts` (`SURCHARGE_CHANGED` recarga los medios) y `storefront-order-schema.test.ts` (el campo pasa los dos esquemas).
>
> **Notas:**
> - ℹ️ **Verificado 2026-10-31, antes del arreglo:** seguía igual. La tienda mandaba `expectedTotal` sin el recargo (`checkout-form.tsx:290` y `:314`, armado con `buildStorefrontCheckoutTotals`) y el servidor lo comparaba contra el total sin recargo; el recargo del medio elegido se sumaba después (`create-order-transaction.service.ts:326-328`) sin comparar nada.
> - ✅ **Hallazgo (2026-10-31), el arreglo ya tenía dónde engancharse:** el esquema aceptaba `expectedSurchargeTotal` (`order-creation.schema.ts:161`), pero solo lo usaba el POS sin conexión, y como aviso (`SURCHARGE_DIFFERENCE`). Resuelto arriba, con un error propio (`SURCHARGE_CHANGED`) en vez de "los precios cambiaron": lo que hay que recargar son los medios de pago, no los precios del carrito.
> - ℹ️ **Hallazgo (2026-10-31), texto de "los precios cambiaron" en la tienda:** `PRICES_CHANGED` y `PROMO_ENDED` terminan con "volvé a cobrar", que es texto de caja; en la tienda lo lee el comprador. No se tocó con M22.
> - ℹ️ **Decisión:** si no se cargan recargos en los medios que ve la tienda, no pasa.
> - 🧪 **Falta probar:** manual, sección M22.

- *Técnico:* la tienda no manda el recargo esperado.

#### M23 — Un pago de Mercado Pago sobre un pedido cancelado queda "cobrado" sin aviso a nadie — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloque 3):** se registra con la nota `PAID_AFTER_CANCEL`, sin descontar stock. Además, la notificación `ORDER_PAID` avisa cuando se paga un pedido online.
>
> **Notas:**
> - ✅ **Hallazgo operativo (2026-10-31), resuelto (2026-11-03):** la nota del pedido y la notificación dicen "devolvelo o **reactivá el pedido**" (`messages/es.json`, `PAID_AFTER_CANCEL`), pero no existía ninguna acción para reactivar un pedido cancelado. Ahora existe: botón "Reactivar pedido" en el detalle de un pedido cancelado (`reopen-cancelled-order.service.ts`, `.action.ts`, `reopen-order-button.tsx`), visible para quien puede actualizar pedidos. Vuelve a apartar el stock liberado (si no se tomó todavía) o, si ya está pagado, lo descuenta como lo haría el aviso de Mercado Pago sobre un pedido abierto; un pedido online recalcula el vencimiento de su reserva. Deshabilitado con el motivo si el pedido ya descontó stock al venderse (`REOPEN_STOCK_DEDUCTED`) o si algo ya se entregó o retiró (`REOPEN_HANDED_OVER`, D7) — en esos casos reabrirlo tendría que deshacer una venta real.
> - 🧪 **Falta probar:** manual, sección "Bloque 3" (V.9b y V.9c cubren el botón "Reactivar pedido"), y en el sandbox de Mercado Pago.

- Tampoco había ninguna notificación cuando un pedido online se paga.

#### M24 — Los cupones de efectivo (Rapipago, Pago Fácil) no están excluidos — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloque 2):** toda preferencia, de la tienda y del QR del POS, excluye `ticket` y `atm`.
>
> **Notas:**
> - 📌 **Límite:** si un cupón viejo vence, el pedido queda abierto con la mercadería apartada hasta que venza la reserva (C4).
> - 🧪 **Falta probar:** en el sandbox de Mercado Pago.

#### M32 — Se podían leer los datos de cobro de una sucursal de otra tienda — ✅ Resuelto (2026-10-31)

> Encontrado el 2026-10-31, durante M21.
>
> **Hecho (2026-10-31):** `getBranchPaymentMethodsAction` y `getAllBranchPaymentMethodsAction` verificaban el permiso sobre `storeId` (`can_manage_branches`) y después leían el `branchId` recibido sin cruzarlos. Ahora `isStoreBranchData` (`features/stores/data/is-store-branch.data.ts`) exige que la sucursal sea de esa tienda; si no, "sucursal no encontrada". Es el mismo control que ya tenía el guardado (`docs/branch-create.md` #68).
>
> **Tests:** `__tests__/features/stores/branch-payment-methods-read-ownership.test.ts`.

- *En simple:* quien maneja las sucursales de su tienda podía ver el alias, CBU, titular, CUIT, alias MP, link y nota interna de otra tienda con solo conocer el ID de una de sus sucursales.

### Tienda online (experiencia del comprador)

#### M25 — El disponible no coincide entre grilla, ficha y checkout — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30, `sales-m25-storefront-availability.md`):** un solo dato para grilla, ficha, botón y carrito. Se muestra la suma vendible de las sucursales activas; un pedido llega hasta la sucursal más grande. Además, toda sucursal ofrece retiro o envío, y el mostrador del POS no depende del retiro.
>
> **Notas:**
> - 📌 **Límite:** un pedido sale de una sola sucursal, así que puede llevar hasta lo que tenga la sucursal más grande, aunque la grilla muestre la suma. Repartir un pedido entre sucursales quedó fuera.
> - ✅ **Hecho (2026-11-04, `sales-m25-admin-stock-closed-branches.md`):** el stock total del panel (detalle de producto, detalle de variante y listado) ya no suma sucursales cerradas: `getProductAdminDetailData`, `getProductAdminVariantsData`, `getVariantAdminDetailData` y `getProductsData` filtran `inventory` por `branch: { deletedAt: null }`, igual que ya hacía "Editar producto". `getVariantAdminDetailData` no estaba citado en el hallazgo original; se incluyó en el mismo arreglo por ser el mismo bug.
> - 🧪 **Falta probar:** manual (el plan de M25/M28 está en `sales-m25-storefront-availability.md`; el hallazgo de stock cerrado en sección "ST" de `pos-manual-test-plan.md`).

- La grilla suma todas las sucursales y no resta reservas ni vencidos.
- La ficha mira solo la sucursal principal.
- El checkout mira todas.
- *En simple:* la grilla dice "hay stock", la ficha dice "sin stock" y no deja comprar, aunque otro local tiene.

#### M26 — Si el comprador cierra la ventana de Mercado Pago, no puede volver a pagar — ✅ Resuelto (2026-10-29)

> **Hecho (2026-10-29, bloque 2):** el seguimiento muestra "Pagar con Mercado Pago" (y un QR en la computadora) mientras el pedido esté abierto y tenga saldo.
>
> **Notas:**
> - 🧪 **Falta probar:** manual, sección "Bloque 2", y en el sandbox de Mercado Pago.

- El carrito ya se vació y el seguimiento no ofrece "pagar".

#### M27 — Tras un aviso de "los precios cambiaron", el checkout cambia sin avisar la sucursal y el tipo de entrega — ✅ Resuelto (2026-10-31)

> **Hecho (2026-10-31, `sales-m27-checkout-selection-reset.md`):** refrescar precios ya no vuelve a buscar sucursales; si el carrito cambia, se mantiene la elección mientras siga disponible, y si hay que cambiarla se avisa.
>
> **Notas:**
> - ℹ️ **Fuera de M27:** cuando el pedido se rechaza por falta de stock, el checkout no vuelve a buscar sucursales (solo refresca precios).
> - 🧪 **Falta probar:** manual, sección M27 (pruebas N).

- *Técnico:* `checkout-form.tsx:196-220`.

#### M28 — La tienda puede mostrar precios de promo viejos hasta 1 hora — ✅ Resuelto (2026-10-30)

> **Hecho (2026-10-30, con M25):** las acciones de campañas y productos regeneran la tienda, una ruta programada (`/api/storefront/revalidate-campaigns`) cubre las campañas que empiezan o terminan solas y el respaldo baja a 10 minutos (`revalidate = 600` en las tres páginas de la tienda).
>
> **Notas:**
> - ⏳ **Entorno:** instalar el pg_cron `revalidate-campaigns` (`docs/webhooks-and-crons.md` §3). La ruta no tiene cron de Vercel en `vercel.json`: sin pg_cron, una promo que empieza o termina sola tarda hasta 10 minutos en verse. *Verificado 2026-10-31.*
> - 🧪 **Falta probar:** manual (plan en `sales-m25-storefront-availability.md`).

- *Técnico:* las páginas se cachean con `revalidate = 3600`. No se cobra mal (el checkout recalcula), pero se anuncia un precio que después no se respeta. *Sospechado: depende de que las páginas se sirvan realmente cacheadas.*

### Órdenes

#### M29 — Un empleado de una tienda podría modificar el envío de un pedido de otra tienda; no hay reglas de transición 🔍 — ✅ Resuelto (2026-10-31)

> **Hecho (2026-10-31, `sales-m29-fulfillment-transitions.md`):** el envío se busca con su pedido (uno de otra tienda da "no encontrado") y solo avanza por una tabla de pasos; el servidor calcula el estado. No se vuelve atrás desde "entregado" o "retirado", no se cancela un retiro o envío fuera de cancelar el pedido, y un pedido esperando stock no se despacha a mano. Si dos personas lo mueven a la vez, pasa una sola.
>
> **Notas:**
> - ✅ **Decisión D7, resuelto (2026-11-03):** marcar "retirado" o "entregado" ahora mira si el pedido está cobrado, en `updateOrderFulfillmentService` (candado + chequeo, no en la tabla pura de `fulfillment-transitions.ts`). Cierra el bajo "una venta sin cobrar se puede marcar retirada". Ver D7.
> - ✅ **Hecho (2026-11-04, `sales-m29-digital-revoke-completion.md`):** el hallazgo era más amplio de lo que decía esta nota — ningún pedido digital llegaba nunca a `COMPLETED`, revocado o no. Se resolvió de raíz (opción b): "Hacer disponible" (`PENDING → AVAILABLE`) pasa a ser el paso terminal de un digital (`status: COMPLETED`, no `IN_PROGRESS`), y "Revocar acceso" se separó en su propio servicio (`revokeDigitalAccessService`, mismo molde que `undoOrderHandoverService`) que actúa sobre ese estado terminal sin reabrir el pedido — revocar es una decisión de control de acceso, no una reversión de la venta. `maybeCompleteOrderLifecycle` también aprende a no bloquearse con un digital `CANCELLED`/`REVOKED`/`EXPIRED` en un pedido mixto. De paso se corrigió, defensivamente, un hallazgo de D9 (ver su nota abajo): `resolve-fulfillment-state.ts` no tenía un caso para `DIGITAL` pagado al instante (hoy inalcanzable desde el POS, el schema solo acepta retiro/envío).
> - ⏳ **Limpieza:** `validateFulfillmentSubStatus` (`validate-fulfillment-substatus.service.ts`) ya no se usa en ningún camino; sigue exportado.
> - ⏳ **Decisión operativa (2026-10-31):** la tabla de pasos (`fulfillment-transitions.ts:26-41`) solo avanza. Hay dos casos de todos los días sin camino:
>   - **un "retirado" o "entregado" marcado por error** no se puede deshacer, y el pedido ya quedó completado;
>   - **un envío que no se pudo entregar** (nadie en el domicilio, vuelve al local) no puede volver de "en camino" a "esperando envío". La única salida es cancelar el pedido entero.
>
>   **✅ Resuelto (2026-11-03, `sales-m29-undo-fulfillment.md`):**
>   - **"Volvió al local"** (de "en camino" a "esperando envío"): quien ya puede mover envíos, con motivo opcional registrado aparte en el historial (`fulfillment-transitions.ts`, `update-order-fulfillment.service.ts`).
>   - **"Deshacer retiro/entrega"** (de "retirado"/"entregado" a "esperando retiro"/"esperando envío", y el pedido vuelve a abrirse): servicio propio (`undo-order-handover.service.ts`), dueño o con `can_process_refunds` **o** `can_manage_store` (sin permiso nuevo, decisión del usuario), motivo obligatorio y un plazo de 48 h desde `completedAt` (`get-handover-undo-blocker.data.ts`). No toca stock ni pagos.
> - 🧪 **Falta probar:** manual, sección M29 (`pos-manual-test-plan.md`).

- *Técnico:* `update-order-fulfillment.service.ts:31` busca el fulfillment sin filtrar por orden. Además, no hay reglas de transición: se puede volver de "entregado" a "pendiente".

#### M30 — Reintentar una venta ya creada repite la notificación, el registro de actividad y la copia del alias — ✅ Resuelto (2026-10-31)

> **Hecho (2026-10-31):**
> - **Repetición marcada:** cuando el `clientReferenceId` ya tenía una venta, el servicio la devuelve con `replayed: true` (`PosOrderResult` y `CreateStorefrontOrderResult`), tanto si la encuentra antes de crear como si pierde la carrera contra otro envío (`withSaleNumberRetry`). Una venta nueva sale con `replayed: false`.
> - **POS** (`create-pos-order.action.ts`): con una repetición no se copia el alias, no se escribe el registro de actividad ni se manda `ORDER_RECEIVED`. El registro usa ahora `fireLog`, que sí atrapa el error asíncrono.
> - **Tienda** (`create-storefront-order.action.ts` y `create-guest-storefront-order.action.ts`): con una repetición no se manda `ORDER_RECEIVED`. El servicio tampoco pisa el hash de IP del pedido ganador.
> - **Copia del alias** (`snapshotPaymentAliasData`, ahora recibe solo la orden): lee los medios que usó la venta, los de la sucursal o los de la principal si son compartidos (la misma regla del POS y la tienda, `resolveStorefrontPaymentBranchIdData`). Guarda el alias de una transferencia y el alias MP y el link de un Mercado Pago cobrado a mano; deja quieto un pago verificado contra Mercado Pago (`mpPaymentId`). Solo toca pagos sin copia, así que nunca reescribe una vieja.
> - **También al cobrar después:** "Agregar pago" (`add-order-payment.service.ts`) y "Cambiar medio de pago" (`change-order-payment-method.service.ts`) copian el alias del pago nuevo.
>
> **Tests:** `__tests__/features/sales/order-replay-alias-snapshot.integration.test.ts` (8 casos contra la base: repetición, medios compartidos y por sucursal, no reescribir, Mercado Pago a mano y verificado, "Agregar pago" con referencia) y `order-replay-side-effects.test.ts` (4, las tres acciones con una venta nueva y una repetida). Se arregló `order-activity-log-wiring.test.ts`, que ya fallaba porque su validación simulada devolvía `undefined`.
>
> **Notas:**
> - ✅ **Hallazgo (2026-10-31), tienda:** las dos acciones de la tienda mandaban `ORDER_RECEIVED` también con un pedido repetido. Resuelto arriba.
> - ✅ **Hallazgo (2026-10-31), copia del alias:** ignoraba los medios compartidos, nunca guardaba el alias MP ni el link y solo se hacía al crear la venta. Resuelto arriba.
> - ℹ️ Un pedido de la tienda pagado por transferencia en el local también guarda el alias ahora, porque pasa por "Agregar pago".
> - 🧪 **Falta probar:** manual, sección M30.

- *Técnico:* `create-pos-order.action.ts:96-117`.

#### M31 — El número de venta es "máximo + 1" calculado fuera de la transacción — ✅ Resuelto (2026-10-31)

> **Hecho (2026-10-31):**
> - **Número dentro de la transacción:** `getNextSaleNumberData(tx, storeId)` toma un candado de la tienda (`pg_advisory_xact_lock`) y recién ahí calcula "máximo + 1". Se llama justo antes de crear la orden (paso 5), así que las ventas de una misma tienda se numeran de a una desde ese paso hasta guardarse, y las de otras tiendas no se esperan. Una venta que falla suelta el candado sin gastar el número. Todas las ventas toman los candados en el mismo orden (sucursal → tienda → variantes), así que no se traban entre ellas. `getLastSaleNumberData` queda solo para el número que muestra el POS antes de cobrar.
> - **Sin bucle de reintentos:** `withSaleNumberRetry` pasó a ser `withOrderReplayGuard` (`features/sales/utils/with-order-replay-guard.ts`), que distingue el duplicado por sus columnas. Si es `clientReferenceId`, devuelve la venta que ganó. Si es `mpPaymentId` (dos cajas con el mismo pago a la vez), corre la venta una vez más: la verificación ya ve el pago usado y responde "Ese pago de Mercado Pago ya se usó en otra venta.", u offline la guarda con el aviso `MP_NOT_VERIFIED`. Cualquier otro duplicado sale tal cual. Mercado Pago se consulta una sola vez por venta, salvo ese caso. Se borraron `MAX_POS_ORDER_CREATE_RETRIES` y el `MAX_RETRIES` de la tienda.
> - **Columnas del duplicado con Prisma 7:** con `@prisma/adapter-pg`, el error `P2002` no trae `meta.target`. Las columnas vienen en `meta.driverAdapterError.cause.constraint.fields`, con los nombres de la base (`store_id`, `sale_number`); se confirmó con un choque real. El helper `uniqueViolationFields` / `isUniqueViolationOn` (`features/global/utils/unique-violation.ts`) las lee y, si no están, usa `meta.target`.
>
> **Tests:** `__tests__/features/sales/sale-number-concurrency.integration.test.ts` corre contra la base. Tiene 2 casos: 5 ventas a la vez salen con números seguidos y una consulta a Mercado Pago cada una; y el mismo pago en dos cajas termina en una venta y "ya se usó" en la otra, pasando por el choque real de `mp_payment_id`. También hay unitarios: `with-order-replay-guard.test.ts` (8) y `__tests__/features/global/utils/unique-violation.test.ts` (5). Siguen pasando `mp-payment-verification`, `cash-simple-sale`, `offline-replay`, `order-replay-alias-snapshot`, `expired-handover-and-closed-branch`, `create-pos-order.data`, `reserved-units` y `order-replay-side-effects`.
>
> **Notas:**
> - ✅ **Hallazgo (2026-10-31), el error de un pago de MP ya usado:** la auditoría decía que terminaba en el error de Prisma. En realidad, el reintento volvía a verificar, veía el pago ya guardado y respondía "ya se usó", pero de casualidad y con una consulta de más a Mercado Pago. Ahora es a propósito (arriba).
> - ✅ **Hallazgo (2026-10-31), `meta.target` vacío en otros tres lugares:** por lo mismo de Prisma 7 había tres casos rotos:
>   - `cancel-order.service.ts`: la segunda de dos cancelaciones a la vez no se reconocía como "ya cancelada".
>   - `create-user.service.ts`: el usuario repetido al registrarse no se detectaba.
>   - `action-wrapper.ts`: el mensaje decía "field".
>
>   Los tres usan ahora el helper. El test de cancelación (`cancel-order-concurrency.test.ts`) arma el error como lo manda el adaptador; antes lo simulaba con `target` y por eso no lo detectaba.
> - ℹ️ El mensaje genérico de `actionWrapper` ahora nombra la columna de la base (`store_id`), no el campo de Prisma.
> - ℹ️ Los tests con `vitest` de `features/**/__tests__` no los corre ningún comando del repo: `bun test` no tiene `vi.mock` y `vitest.config.ts` solo tiene el proyecto de Storybook. El de cancelación y `shipping-computation.test.ts` se corrieron a mano con una configuración temporal y pasan.
> - 🧪 **Falta probar:** manual, sección M31 (U).

- *Técnico:* con varias cajas a la vez, se reintenta la operación entera, incluida la llamada a Mercado Pago. Además, cualquier error de duplicado se trata como choque de número.

---

---

## ⚪ Bajos (resumen)

Cada línea empieza con su estado. "Verificado 2026-10-31" quiere decir que se volvió a mirar en el código ese día.

**Órdenes y stock**
- ✅ **Hecho (2026-11-05):** la línea de la orden no guardaba el costo, el nombre de la variante (solo el SKU), el id de la promo ni la tasa de impuesto; la promo quedaba solo en un JSON del evento de creación. *Verificado 2026-10-31:* `OrderItem` solo tenía `variantSkuSnapshot`. Ahora `OrderItem` guarda las cuatro cosas (`sales-bajo-order-item-snapshots.md`): `costSnapshot` (con `costSnapshotIsEstimate` cuando no hay costo cargado y se usa el precio de lista como referencia), `variantNameSnapshot` (la combinación de atributos), `saleEventIdsSnapshot` (los ids de las promos combinables que tocaron la línea) y `taxRateSnapshot` (la tasa de la tienda al momento de vender, solo a modo de registro — el impuesto sigue calculándose a nivel de pedido). Sin backfill para ventas de antes de este cambio.
- ✅ PREORDER está oculto en la interfaz pero el servidor lo acepta, y si se paga completo nunca descuenta stock. *Resuelto con M17 (2026-10-31):* el servidor lo rechaza siempre.
- ✅ Resuelto con **D7** (2026-11-03): con "Envíos/retiros sin pago" prendido, entregar sin cobrar descuenta el stock en ese momento, con confirmación y nota en el historial; apagado, no se entrega hasta cobrar del todo.
- ✅ **Hecho (2026-11-07)** — Si se apagaba el control de stock después de vender, cancelar no reponía. La causa de fondo: el ∞ del producto simple (y "Digital") apagaba el campo del producto y dejaba las filas de stock guardadas, que quedaban cortas; el ∞ de una variante, en cambio, las borraba. Ahora "Stock ilimitado" se guarda siempre en la variante (también la oculta del simple), pasar a ∞ borra las filas con su ajuste `UNLIMITED_STOCK`, y el producto queda siempre controlado. Una migración de datos pasó los productos viejos a la regla. Arregla también el caso de un producto simple en ∞ al que se le agregan variantes (quedaban ilimitadas aunque el formulario las mostrara controladas). `restock-order-inventory.data.ts` no cambió. Plan: [`sales-bajo-restock-untracked.md`](sales-bajo-restock-untracked.md).
- ✅ **Hecho (2026-11-07)** — "Stock ilimitado" tenía un tope de 9999 en las reservas: `computeAvailableQuantity` (`get-available-quantity.data.ts`) devolvía 9999 para una variante sin control de stock, así que una seña o un pedido de la tienda de más de 9999 unidades se rechazaba como "sin stock", y una seña offline dejaba un `STOCK_SHORT` falso. Ahora devuelve `Infinity`. Ningún llamador manda ese número al navegador. Plan: [`sales-bajo-unlimited-9999.md`](sales-bajo-unlimited-9999.md).
- ✅ **Hecho (2026-11-09)** — Archivar una variante con ventas dejaba su stock sin lotes (`VariantInventory` con unidades) inmóvil: la variante archivada no aparece en el POS ni en la tienda, pero sus unidades seguían contando en el stock de la sucursal (y, con vencimiento, como desfase). Ahora archivar pone el stock en 0 con un ajuste `VARIANT_ARCHIVED` por sucursal (el diálogo de "Eliminar variante" lo dice), y cancelar o devolver una venta vieja de esa variante (también por Mercado Pago) no repone stock ni lotes: el pedido muestra "N unidades no volvieron al stock porque la variante fue eliminada". "Ajustar stock" y "Transferir" rechazan una variante archivada (también en el servidor y dentro de la transacción), y reabrir un pedido cancelado con una línea de una variante archivada dice que la variante ya no existe en vez de "sin stock". Una migración de datos pasó a 0 el stock de las variantes ya archivadas (en dev no había). Plan: [`sales-bajo-archived-variant-stock.md`](sales-bajo-archived-variant-stock.md). Prueba manual: sección VA.
- ✅ **Hecho (2026-11-09)** — Eliminar un **producto** con ventas lo archivaba y dejaba su stock inmóvil. Ahora "Eliminar producto" con ventas, igual que la variante, se bloquea si hay un pedido en curso o lotes con unidades, un reclamo o un reporte pendiente, y si no, pone en 0 el stock de todas sus variantes (ajuste `PRODUCT_DELETED`) antes de archivar. El borrado masivo saltea los productos bloqueados y dice cuántos no pudo eliminar. Cambiar el estado a "Archivado" (selector o acción masiva) no toca el stock, porque es reversible. Decisión 4 de [`sales-bajo-archived-variant-stock.md`](sales-bajo-archived-variant-stock.md). Prueba manual: VA.9 a VA.12.
- ✅ **Hecho (2026-11-09)** — Cancelar o devolver una venta de un producto eliminado le reponía stock, y un producto eliminado no se distinguía de uno archivado a propósito. Ahora "Eliminar producto" con ventas archiva también todas sus variantes (así no se repone, no se ajusta ni transfiere y no se reactiva su pedido, como con una variante) y marca el producto con `deletedAt`: no aparece en ningún listado ni filtro del panel, ni se puede abrir, editar o reactivar; sus ventas lo siguen mostrando. Archivar una variante (sola o con su producto) libera su SKU: pasa a `<sku>~del~<id>` y el original queda en `deletedSku`, que es lo que muestran las pantallas. Los productos eliminados antes de este cambio quedan como archivados comunes. Decisiones 5 y 6 de [`sales-bajo-archived-variant-stock.md`](sales-bajo-archived-variant-stock.md). Prueba manual: VA.13 a VA.19.
- ✅ **Hecho (2026-11-09)** — `ProductVariant.sku` era `@unique` en toda la base, no por tienda: dos tiendas distintas no podían usar el mismo SKU, y la segunda recibía "Ya existe un registro con este sku" sobre algo que no podía ver. Ahora la variante guarda la tienda de su producto (`ProductVariant.storeId`, FK a `Store` en cascada) y el SKU es único por tienda (`@@unique([storeId, sku])`; se sacó el índice suelto de `sku`). Los cuatro caminos que crean variantes (crear producto, variante nueva al editar, duplicar y Lanzatito) ponen la tienda; el campo es obligatorio, así que el compilador lo exige. Dentro de la tienda el SKU sigue sin poder repetirse, y el choque dice "Ya existe una variante con este SKU en tu tienda" (antes de este cambio, con el índice compuesto, el mensaje genérico habría dicho `store_id`). Archivar sigue liberando el SKU dentro de la tienda. Migración `20261109200000_variant_sku_unique_per_store` (columna, relleno desde el producto, `NOT NULL`, índice nuevo); en dev no había pares repetidos. Plan: [`sales-bajo-sku-per-store.md`](sales-bajo-sku-per-store.md). Prueba manual: sección SK.
- ✅ **Hecho (2026-11-09)** — Borrar de verdad una variante (sin ventas) se llevaba su historial de stock (`InventoryMovement.variant` es `Cascade`) y la sacaba de los combos (`BundleItem` en cascada) sin aviso. Ahora una variante o un producto con **historia** (alguna venta **o** algún movimiento de stock: ajuste, transferencia, lote) se archiva en vez de borrarse, con el mismo camino que con ventas (stock a 0 con su ajuste, SKU liberado); sin historia se sigue borrando. Vale para todos los caminos (eliminar variante, sacarla en "Editar producto", eliminar producto, borrado masivo). Eliminar saca además de las promos, también al archivar: antes la variante archivada o el producto eliminado quedaba en la promo y **la promo ya no se podía editar** ("destinos inválidos"; hallazgo de esta revisión). El diálogo de eliminar avisa "Esta variante está en la promo «X» y va a salir de ella", y las promos del panel ya no muestran variantes archivadas ni productos eliminados (sin migración). Los combos no tienen pantalla: al borrar la fila se va en cascada y al archivar queda; no se avisa. Plan: [`sales-bajo-variant-hard-delete-history.md`](sales-bajo-variant-hard-delete-history.md). Prueba manual: sección HD.
- ✅ **Hecho (2026-11-07)** — No había tope de cantidad ni de cantidad de líneas en el servidor: los tres esquemas pedían `min(1)` y nada más, y el 99 del carrito vivía solo en el navegador. Ahora el POS (también las ventas offline) acepta hasta 9.999 unidades por línea y 300 líneas, y la tienda (con cuenta e invitado) hasta 99 por línea y 50 líneas. El total también se valida: si pasa de 99.999.999,99 (lo que entra en `Decimal(10, 2)`) se rechaza con "El total supera el máximo permitido", al crear la venta y al recalcular el recargo, en lugar del error de Postgres. Plan: [`sales-bajo-order-limits.md`](sales-bajo-order-limits.md).
- ✅ **Hecho (2026-11-09)** — Faltaban traducciones de mensajes de ventas: 15 claves de `ORDER_VALIDATION_MESSAGES` (`storeIdRequired`, `branchIdRequired`, `itemsRequired`, `variantIdInvalid`, `productIdRequired`, `productIdInvalid`, `quantityRequired`, `quantityMin`, `quantityInteger`, `priceRequired`, `priceMin`, `priceMax`, `checkoutModeInvalid`, `deliveryAddressRequired`, `paymentAmountMin`), todas del esquema del POS (`posOrderSchema`), y además `ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED` y `NOT_FOUND`, que usan casi todas las acciones de ventas. Sin traducción, el cajero veía "Ocurrió un error inesperado" en vez del motivo. Ahora están en `errors.order` de `messages/es.json` y `en.json` (el precio máximo dice $999.999,99, igual que el esquema). **Corrección del hallazgo:** no había dos bloques `"order"` dentro de `errors`; el segundo está dentro de `success` (`success.order`), y ningún JSON tiene claves repetidas en ningún nivel. Un test (`__tests__/features/sales/sales-messages-i18n.test.ts`) recorre todas las constantes de `features/sales/constants/messages.ts` y falla si alguna clave no existe en es o en. Prueba manual: TR.
- ✅ **Hecho (2026-11-05)** — `clientReferenceId` de respaldo no era UUID: si el POS se abría por HTTP en la red local, todas las ventas fallaban, y el checkout de la tienda (`crypto.randomUUID()` sin respaldo) no abría. Ahora los dos usan `randomUuid()` (`features/global/utils/random-uuid.ts`), que por HTTP arma un UUID v4 con `crypto.getRandomValues`. El esquema del POS sigue aceptando el formato viejo exacto, para que suban las ventas que hayan quedado trabadas en la cola offline, y `errors.order.clientReferenceIdInvalid` tiene traducción. Plan: [`sales-bajo-client-reference-uuid.md`](sales-bajo-client-reference-uuid.md).
- ✅ **Hecho (2026-11-05, `sales-bajo-activity-log-firelog.md`):** `try { void insertActivityLog() } catch`: el catch no atrapaba el error asíncrono. Eran **5 llamadas en 4 archivos**, no 4: `cancel-order.service.ts` tenía dos (cancelar y la devolución de la seña al cancelar). Las cinco (`add-order-payment.service.ts`, `cancel-order.service.ts` ×2, `change-order-payment-method.service.ts`, `void-order-payment.service.ts`) pasaron a `fireLog`, y el JSDoc de `insert-activity-log.data.ts` ya no muestra el patrón roto. Quedan fuera los dos services de Mercado Pago (`apply-mp-payment-to-order.service.ts`, `assign-order-refund-items.service.ts`), que atrapan con `.catch(() => {})` sin loguear: funcionan, no son este bajo.
- ✅ **Hecho (2026-11-05)** — Algunos eventos guardaban montos falsos (`paidTotal: 0`): `add-order-payment.data.ts`, `void-order-payment.data.ts` (ya en `:82-83`) y `change-order-payment-method.service.ts`. Ahora guardan el monto cobrado antes y después, como los eventos de Mercado Pago. Ninguna pantalla mostraba ese número, así que no cambia nada a la vista. Plan: [`sales-bajo-event-paid-total.md`](sales-bajo-event-paid-total.md).
- ⏸️ `storeCustomerId` se guarda sin validar. Nada lo lee mientras cuenta corriente esté pausada; validarlo cuando vuelva.
- ✅ **Hallazgo operativo (2026-10-31), resuelto (2026-11-03, `sales-deposit-on-cancel.md`):** cancelar un pedido que tiene plata cobrada en el local (una seña o un pago parcial en efectivo, transferencia o tarjeta) no avisaba nada — el diálogo solo avisaba si había un pago de Mercado Pago. Ahora el diálogo de cancelar muestra lo cobrado en el local y obliga a elegir, sin opción marcada, entre "Devolver $X" (hace el reembolso en la misma transacción que cancela, nunca en dos pasos sueltos) y "La tienda se queda con la seña" (con motivo obligatorio, registrado en el historial del pedido). Cancelar un pedido con plata local pendiente exige además el permiso de Procesar reembolsos, no solo el de Actualizar pedidos (hallazgo nuevo de esta revisión: son permisos independientes, y decidir sobre esa plata no debería quedar en manos de quien no puede reembolsar). *Ajuste (2026-11-07, `sales-bajo-mp-payment-change.md`):* un pago de Mercado Pago cargado a mano (sin número de pago) ahora cuenta como plata cobrada en el local, y el aviso "se reembolsa por Mercado Pago" sale solo para el que tiene número; antes los dos se trataban como Mercado Pago real y esa plata quedaba sin decisión.

**Promociones**
- ✅ Resuelto con **D5** (2026-11-03): `sale-event.schema.ts` rechaza `FIXED_PRICE` con alcance `ALL_STORE`, y el formulario deja de ofrecer esa combinación.
- ✅ Resuelto con **D5** (2026-11-03): el 100% de descuento sigue permitido (se guarda un sorteo, por ejemplo), pero ahora pide confirmación en el formulario antes de guardar.
- ✅ La sección de promos de la tienda muestra cada promo por separado y sugiere que se suman. *Resuelto con D1 (2026-10-29):* cada tarjeta dice si se suma o no.
- ✅ El carrito de la tienda no guarda qué promo aplicó. *Resuelto con D1 (2026-10-29), verificado 2026-10-31:* cada línea guarda `saleEventIds` (`cart.types.ts:24`) y el servidor los compara como `expectedSaleEventIds`.
- ✅ Resuelto con **D6** (2026-11-03): las fechas de promo (inicio y fin) pasaron a ser una fecha de calendario, sin hora, anclada siempre a Argentina por el servidor (`startOfDayInTimeZone`/`endOfDayInTimeZone`, `features/global/utils/time-zone.ts`) — nunca a la zona del navegador de quien edite. El fin queda inclusivo (23:59:59.999 Argentina de ese día). De paso se uniformó una inconsistencia encontrada al revisar: 3 consultas en `get-products.data.ts` comparaban con `gte` donde el resto del código usa `gt`.

**Lotes**
- ✅ **Hecho (2026-11-07):** no había desempate entre lotes con el mismo vencimiento (`byExpiry` comparaba solo la fecha y el orden dependía de cómo vinieran las filas de la base). Ahora `compareBatchesForConsumption` (`plan-batch-movements.ts`) ordena por vencimiento → recepción (`receivedAt`) → carga (`createdAt`) → `id`, y lo usan la venta, la devolución parcial y la transferencia entre sucursales con lotes: a igual vencimiento sale (y vuelve) primero el lote recibido antes. Plan: [`sales-bajo-batch-tiebreak.md`](sales-bajo-batch-tiebreak.md). Prueba manual: sección LD.
- 📌 Una devolución parcial de una línea que salió de un lote bueno y de uno vencido vuelve primero al vencido (el que vence antes), aunque la unidad devuelta fuera buena. *Encontrado y confirmado con una prueba el 2026-10-30.* **Decidido (2026-10-30): queda así a propósito.** No se sabe cuál de las dos unidades devolvieron, y un producto que vence muchas veces se devuelve justamente por estar vencido: si volviera al lote bueno, una vencida se vendería como buena sin aviso. Así, en el peor caso, una buena queda como vencida y el POS pide confirmar para venderla. Solo pasa en líneas que salieron de los dos tipos de lote; una línea de lotes buenos vuelve a sus lotes buenos.
- ✅ **Hecho (2026-11-07):** borrar una variante sin ventas dejaba sus lotes con unidades y sin variante (`ProductBatch.variant` es `onDelete: SetNull`): seguían en Vencimientos y en las alertas, trababan apagar el control de vencimientos y nadie los podía vender. Ahora `archive-or-delete-variant.data.ts` bloquea la fila de la variante (`FOR UPDATE`) y, si algún lote tiene unidades, un reclamo al proveedor esperando crédito o un reporte pendiente, rechaza con `VARIANT_HAS_ACTIVE_BATCHES` ("dalos de baja desde Vencimientos o vendé esas unidades"). Vale para los dos caminos, borrar (sin ventas) y **archivar** (con ventas), desde el botón "Eliminar variante" y al sacarla del formulario de edición. Si se borra, los lotes ya en 0 se borran con ella; si se archiva, se quedan apuntando a la variante. En la base de desarrollo no había lotes sueltos con unidades ni lotes con unidades de variantes archivadas (consulta del 2026-11-07); en producción no se corrió (la consulta está en el plan). Plan: [`sales-bajo-variant-delete-orphan-lots.md`](sales-bajo-variant-delete-orphan-lots.md). Prueba manual: sección VL.
- ✅ **Hecho (2026-11-09):** borrar un producto entero sin ventas borraba sus lotes en cascada (`ProductBatch.product` es `Cascade`), incluidos los que tenían unidades y los reclamos al proveedor esperando crédito, sin aviso. Ahora `archiveOrDeleteProductData` mira los lotes antes de decidir entre borrar y archivar, igual que la variante: con un lote con unidades, un reclamo o un reporte pendiente, "Eliminar producto" rechaza con `PRODUCT_DELETE_HAS_ACTIVE_BATCHES` haya tenido ventas o no, y el borrado masivo lo saltea y lo cuenta entre los que no pudo eliminar. Los lotes en 0 sin nada pendiente se van con el producto. Plan: [`sales-bajo-product-delete-lots-and-batch-lock.md`](sales-bajo-product-delete-lots-and-batch-lock.md). Prueba manual: sección PB.
- ✅ **Hecho (2026-11-09):** archivar un producto (con ventas) dejaba sus lotes con unidades en Vencimientos y en las alertas sin decir por qué no se vendían (`get-products-with-expiry-tracking.data.ts` y `classify-store-batch-alerts.service.ts` no miraban el estado del producto). Desde "Eliminar producto" con `deletedAt` el caso que quedaba era el archivado a mano (selector o acción masiva), una pausa reversible, más los eliminados antes de ese cambio. Decisión del usuario: se siguen mostrando y contando (son unidades reales que se vencen), con la etiqueta "Archivado" (o "Borrador", que tampoco se vende) y un tooltip que dice que no se vende y que hay que reactivar el producto o dar de baja el lote. La etiqueta sale en Vencimientos (seguidos y sin seguir), en la campanita de la tienda y en los reportes de lotes. Las alertas dejan afuera los productos eliminados (`deletedAt`), como ya hacía Vencimientos; el crédito pendiente con el proveedor no se filtra. Archivar no se bloquea ni toca el stock. Plan: [`sales-bajo-archived-product-lots.md`](sales-bajo-archived-product-lots.md). Prueba manual: sección AP.
- ✅ **Hecho (2026-11-09):** `create-batch.service.ts` comprobaba `deletedAt` de la variante sin candado (un lote cargado justo mientras se archivaba la variante podía quedar en una variante archivada), no miraba si el producto estaba eliminado, y sin variante elegida y sin variante activa creaba un lote **sin variante**. Ahora, dentro de la transacción, toma el producto y la variante `FOR KEY SHARE` antes de la fila de stock (orden producto → variante → stock → lote, el mismo que eliminar un producto o archivar una variante; de paso cierra un deadlock posible con "Eliminar producto"), rechaza un producto eliminado o una variante archivada con `BATCH_TARGET_DELETED` ("Este producto o variante fue eliminado: no se le pueden cargar lotes.") y nunca crea un lote sin variante. El candado de la sucursal se sumó después, antes del producto (2026-11-09, [`sales-bajo-stock-lock-order.md`](sales-bajo-stock-lock-order.md)). Plan: [`sales-bajo-product-delete-lots-and-batch-lock.md`](sales-bajo-product-delete-lots-and-batch-lock.md). Prueba manual: sección PB.
- ✅ **Hecho (2026-11-09):** "Cargar como lote" (`declare-untracked-stock.service.ts`) bloqueaba la fila de stock sin tomar antes la variante y podía trabarse (deadlock) contra un archivado de esa variante (o eliminar su producto): el archivado tenía la variante y pedía el stock, "Cargar como lote" tenía el stock y pedía la variante al insertar el lote. Ahora `lockBatchStockRowData` toma la sucursal y la variante (`FOR KEY SHARE`) antes del stock, para todas las operaciones de lotes; después de un archivado el stock está en 0 y "Cargar como lote" rechaza con `STOCK_LOT_GAP_CHANGED`. Igualar stock a lotes tenía el mismo ciclo y quedó cubierto. Plan: [`sales-bajo-stock-lock-order.md`](sales-bajo-stock-lock-order.md). Prueba manual: sección CS.
- ✅ Un producto con vencimiento y variante con stock ilimitado tiene los lotes congelados. *Resuelto con M14 (2026-10-30):* una variante con unidades ya no puede pasar a ilimitada, y una que es ilimitada no tiene lotes.
- ✅ **Hecho (2026-11-07):** podía haber un deadlock entre aprobar un lote y vender. Ya no: desde A10 la aprobación bloquea la fila de stock (variante × sucursal) antes de tocar el lote y el reporte, igual que la venta, así que las dos se ordenan sobre esa fila y no se esperan una a la otra. Tampoco era cierto que "se reintenta": ni la aprobación ni la venta del POS reintentan; si pasaba, el usuario veía un error y repetía a mano. Sin cambio de código; lo fijan un test unitario del orden de bloqueo para los cinco tipos de reporte (`approve-batch-adjustment-lock-order.test.ts`) y un `*.dbtest.ts` (orden determinístico contra Postgres y carrera aprobación + venta de dos variantes) que queda listo para cuando haya base de pruebas. Plan: [`sales-bajo-batch-approval-deadlock.md`](sales-bajo-batch-approval-deadlock.md). Prueba manual: sección LA.
- ✅ **Hecho (2026-11-09):** aprobar un reporte de lote, cargar un lote, resolver un reclamo al proveedor, declarar stock sin lote o igualar stock a lotes **a la vez que se transfería stock de esa variante entre sucursales o se cerraba la sucursal** podía trabarse (deadlock): transferir y cerrar toman la sucursal `FOR UPDATE` y después el stock; esas operaciones tomaban el stock y recién al insertar el movimiento o el lote Postgres pedía la sucursal. Mismo patrón en cancelar y devolver, cobrar después o entregar sin cobrar y el ajuste manual. Ahora todo lo que escribe stock sigue un solo orden: **sucursal → (producto) → variante → stock → lotes**. La sucursal se toma `FOR KEY SHARE` al empezar (`lockBranchesForStockData`, `features/stores/data/lock-branches-for-stock.data.ts`, con la regla en su JSDoc): solo espera si alguien la está transfiriendo o cerrando (`FOR UPDATE`); no `FOR SHARE` como la venta, porque eso abría un ciclo nuevo con "Cambiar sucursal principal". Cubre las operaciones de lotes (`lockBatchStockRowData`), cancelar y devolver, cobrar después, entregar sin cobrar, el webhook de MP, reactivar un pedido, el ajuste manual, y archivar una variante, eliminar un producto y guardar el formulario de edición (estos tres toman todas las sucursales de la tienda antes de la variante o el producto; así se cierra también el ciclo que entró con el stock de variantes archivadas: el archivado tenía la variante y pedía la sucursal, la transferencia al revés). La venta nueva no cambió. Plan: [`sales-bajo-stock-lock-order.md`](sales-bajo-stock-lock-order.md). Prueba manual: sección CS.
- ✅ **Hecho (2026-11-09):** la aprobación de un reporte de lote (`approve-batch-adjustment.service.ts`) y la resolución de un reclamo al proveedor (`resolve-batch-hold.service.ts`) tomaban la variante y la sucursal del lote, y comprobaban que la sucursal no estuviera cerrada, con una lectura de **afuera** de la transacción: si la sucursal se cerraba con transferencia justo en ese momento, se movía el stock de la sucursal vieja con el lote ya en la nueva (el lote quedaba en 0 y el stock del destino no bajaba). Ahora, lo primero dentro de la transacción es tomar esa sucursal y volver a leer el lote (`lockBatchLocationData`); si cambió de sucursal o de variante rechaza con "El lote cambió mientras lo procesabas (se cerró su sucursal o se movió a otra). Volvé a intentar." (`BATCH_MOVED_MEANWHILE`), y aprobar con la sucursal cerrada rechaza como antes (`BATCH_BRANCH_ARCHIVED`). Mientras se tiene ese candado el cierre no puede empezar, así que el lote no se mueve hasta que termine. Plan: [`sales-bajo-stock-lock-order.md`](sales-bajo-stock-lock-order.md). Prueba manual: sección CS.
- ✅ **Hecho (2026-11-09):** la venta nueva (POS y tienda) tomaba su sucursal `FOR SHARE` y después, al insertar la orden, la tienda; "Cambiar sucursal principal" (`set-main-branch.service.ts`) toma la tienda `FOR UPDATE` y después actualiza las sucursales: podían trabarse (deadlock). Ahora la venta toma su sucursal `FOR KEY SHARE` (`create-order-transaction.service.ts`), como el resto de los escritores de stock: sigue esperando a cerrar o transferir la sucursal, pero no a editarla ni a cambiar la principal. Editar la sucursal (costo de envío, retiros) ya no espera a una venta en curso; la venta usa el valor que leyó (decisión del usuario). Además la venta toma antes la fila de la tienda `FOR KEY SHARE` (el candado que ya pedía al insertar la orden, adelantado): sin eso, con la sucursal en `FOR KEY SHARE`, "Cerrar tienda" (que archiva las sucursales con un `UPDATE` que ya no espera a la venta) podía dejar un pedido abierto en una tienda cerrada. Plan: [`sales-bajo-sale-branch-locks.md`](sales-bajo-sale-branch-locks.md). Prueba manual: sección SL. *Encontrado el 2026-11-09, al cerrar el orden de candados del stock.*
- ✅ **Hecho (2026-11-09):** una venta del POS con retiro en otra sucursal tomaba su sucursal, bloqueaba el stock de la de retiro y recién al crear la entrega tomaba esa sucursal, validada antes con una lectura sin candado: al revés que transferir entre esas dos o cerrar una transfiriendo a la otra (deadlock posible), y si la de retiro se cerraba en ese instante la venta podía quedar con retiro en una sucursal cerrada. Ahora las dos sucursales se toman juntas, ordenadas por id, en la primera consulta de la venta, y recién después se valida la de retiro (de la tienda, abierta, hace retiros). Sin conexión sigue igual: si la de retiro no sirve, la venta queda en su sucursal con el aviso `PICKUP_BRANCH_UNAVAILABLE`. El checkout de la tienda no tiene un caso de dos sucursales (manda una sola). Plan: [`sales-bajo-sale-branch-locks.md`](sales-bajo-sale-branch-locks.md). Prueba manual: sección SL. *Encontrado el 2026-11-09, al cerrar el orden de candados del stock.*
- ✅ **Hecho (2026-11-09):** cargar un lote (`create-batch.service.ts`) y "Ajustar stock" (`adjust-inventory.data.ts`) comprobaban que la sucursal estuviera abierta solo afuera de la transacción: un cierre que terminaba entre esa lectura y la transacción dejaba el lote (con su stock) o la fila de stock en la sucursal cerrada. Ahora toman la sucursal y releen `deleted_at` bajo ese candado (`lockOpenBranchForStockData`, `lock-branches-for-stock.data.ts`): cargar un lote rechaza con "Esta sucursal se cerró: no se le pueden cargar lotes." (`BATCH_BRANCH_CLOSED`, nuevo) y el ajuste con "Sucursal no encontrada." (el mismo de antes). "Cargar como lote" e igualar no lo necesitan (confirmado: después del cierre el stock está en 0 o stock y lotes se movieron juntos). Plan: [`sales-bajo-sale-branch-locks.md`](sales-bajo-sale-branch-locks.md). Prueba manual: sección SL. *Encontrado el 2026-11-09, al cerrar el orden de candados del stock.*
- ✅ **Hecho (2026-11-09):** crear un producto con stock o lote inicial (`create-full-product.data.ts`), duplicarlo (`duplicate-full-product.data.ts`) y crearlo con IA (`create-product-from-ai.data.ts`) leían las sucursales abiertas adentro de la transacción pero sin candado: si un cierre de sucursal confirmaba entre esa lectura y el `INSERT`, el stock (o el lote) quedaba en la sucursal cerrada. Ahora toman todas las sucursales de la tienda `FOR KEY SHARE`, ordenadas, como primera consulta, y deciden con las abiertas leídas bajo ese candado (`lockOpenStoreBranchesForStockData`, nuevo); un lote inicial a una sucursal cerrada rechaza con "Sucursal no encontrada.". El stock inicial del formulario de edición ya estaba cubierto (`update-full-product.data.ts` toma las sucursales antes de leerlas). Plan: [`sales-bajo-sale-branch-locks.md`](sales-bajo-sale-branch-locks.md), sección "Stock inicial". Prueba manual: SL.9-SL.12. *Encontrado el 2026-11-09, al cerrar los candados de la venta.*
- ⏳ **Hallazgo (2026-11-09, al cerrar el stock inicial):** el `inventory` explícito de `createFullProductData` (`create-full-product.data.ts`) y el camino `set-explicit` de `update-full-product.data.ts` escriben filas de stock en el `branchId` que manda quien llama, sin validar que la sucursal esté abierta ni que sea de la tienda. Ya era así antes. El formulario no los arma (`map-form-state-to-action-input.ts`), así que hoy solo los alcanza un llamador programático. Arreglo posible: validar esos `branchId` contra las sucursales abiertas de la tienda tomadas con `lockOpenStoreBranchesForStockData`. Ver "Todos los caminos revisados" en [`sales-bajo-sale-branch-locks.md`](sales-bajo-sale-branch-locks.md).

**Medios de pago**
- ✅ La devolución por la API de Mercado Pago admite una sola por orden, devuelve siempre el total y puede duplicarse con doble clic. *Resuelto con A1-MP (2026-10-31):* parciales, varias por pago, con clave de idempotencia; el segundo clic recibe "ya hay una devolución en curso".
- ✅ **Hecho (2026-11-07):** cambiar un pago a Mercado Pago no tenía vuelta atrás (`change-order-payment-method.service.ts` y `void-order-payment.data.ts` rechazaban todo pago de Mercado Pago). Ahora un Mercado Pago cargado a mano (cambiado desde el detalle, transferencia al alias sin número, venta sin conexión sin verificar) se puede cambiar y anular como una transferencia. El real (con número de pago, o atado a un link o QR de MP) sigue bloqueado, con el mensaje nuevo `PAYMENT_NOT_CHANGEABLE`. Servidor y pantalla usan la misma regla (`isProviderBackedMpPayment`, `features/sales/utils/mp-payment-kind.ts`). De paso: cambiar a Mercado Pago marca el pago "vía Mercado Pago", y al cancelar un MP a mano cuenta como plata a devolver a mano (ver "seña al cancelar"). Plan: [`sales-bajo-mp-payment-change.md`](sales-bajo-mp-payment-change.md). Prueba manual: sección MPC.
- ✅ **Hecho (2026-11-08):** los medios propios (OTHER) cobraban recargo en la tienda pero no en el POS (`buildSurchargeConfigs` los salteaba), y el POS ni los distinguía: dos "Otro" con el mismo nombre, y la venta quedaba como "Otro". Ahora cada medio propio es una opción aparte en el POS, en "Agregar pago" y en "Cambiar medio", cobra su propio recargo (la tabla de recargos va por `customKey ?? method`, `features/sales/utils/payment-method-key.ts`), y cada pago guarda cuál fue y su nombre (columnas nuevas `OrderPayment.customKey` y `methodLabel`, migración `20261108135733_order_payment_custom_method`). El detalle, el ticket, las últimas ventas y el seguimiento del comprador muestran el nombre. Un "Otro" sin clave solo vale con un "Otro" estándar (filas viejas) o sin conexión. De paso: "Agregar pago" ya no ofrece Mercado Pago (que después rechazaba), el POS saca de las filas un medio que dejó de estar habilitado, y la cola sin conexión muestra los medios por nombre. Pagos viejos: siguen como "Otro". Plan: [`sales-bajo-custom-method-surcharge.md`](sales-bajo-custom-method-surcharge.md). Prueba manual: sección MPR.
- ✅ No se verifica la moneda. El aviso de Mercado Pago sí la controla desde C2 (`CURRENCY_MISMATCH`). **Hallazgo (2026-10-31):** quedaban dos caminos sin control: la verificación de pagos de Mercado Pago del POS y el segundo pago aprobado de un pedido ya cobrado. *Resuelto (2026-11-01, con A4):*
  - el segundo pago en otra moneda no se graba, solo se anota (ver A4);
  - el POS rechaza un pago de Mercado Pago que no esté en pesos (`CURRENCY_MISMATCH` en `verify-pos-mp-payments.service.ts`, mensaje "está en otra moneda"); offline queda como aviso `MP_NOT_VERIFIED`, como los demás motivos;
  - "Transferencias recibidas" ya no ofrece transferencias en otra moneda (`get-pos-mp-transfer-candidates.service.ts`);
  - la moneda del POS es una constante (`POS_PAYMENT_CURRENCY`, ARS), la misma que graba `add-order-payment.data.ts`. Decidido en D8: no hay moneda por tienda; todo se cobra en pesos.
  - Tests: `verify-pos-mp-payments.service.test.ts` y `get-pos-mp-transfer-candidates.service.test.ts`. Prueba manual: sección MC.
- ⏸️ El fiado cuenta como "pagado". Fuera de alcance mientras cuenta corriente esté pausada (2026-10-30).
- ✅ **Hecho (2026-11-08):** `maximumOrderAmount` y `allowGuestCheckout` existían en la configuración pero no hacían nada. Ahora:
  - **Monto máximo, solo en la tienda online:** se carga en Ajustes → Pagos → "Límites y envíos". Mide lo mismo que el mínimo (productos con descuentos, sin impuesto, envío ni recargo). En el checkout muestra un aviso y deshabilita "Confirmar"; el servidor rechaza con `ABOVE_MAXIMUM` (`create-order-transaction.service.ts`, solo `channel === 'STOREFRONT'`). El POS no lo mira. Mínimo y máximo se guardan con una acción propia (`update-store-order-limits-checkout-settings.action.ts`), bajo candado de la fila: entre 0 y `ORDER_MAX_TOTAL`, y el máximo estrictamente mayor que el mínimo. De paso, el mínimo dejó de aceptar negativos y las otras tarjetas de cobro ya no lo reescriben.
  - **Login de la tienda:** en el subdominio de una tienda, `/login` se reescribía a la tienda y daba 404, así que ningún comprador podía iniciar sesión. Ahora "Iniciar sesión", "Crear cuenta", "Mis pedidos", "Perfil", la configuración de la cuenta y el perfil público van al login, registro o panel de `lanzate.app` y vuelven a la página de la tienda. La sesión ya se compartía entre los dos hosts (confirmado en producción). **Corrección (2026-11-27, `agent-os/specs/2026-11-26-store-session-handoff`):** la sesión **no** se comparte entre `lanzate.app` y las tiendas por subdominio: las cookies de Supabase se crean sin `Domain` y cada host tiene las suyas. Lo que se ve hoy es un **traspaso**: al tocar "Iniciar sesión" en la tienda, `start` → `issue` → `complete` le da a esa tienda su propia sesión. En vistas previas de Vercel y otros hosts sin forma de tienda sigue el enlace de antes (el comprador vuelve como invitado). No se creó ninguna página de login nueva.
  - **Compra sin cuenta:** interruptor en Ajustes → Pagos, con la advertencia "Tus clientes van a tener que crear una cuenta para comprar". Apagado, el checkout sin sesión muestra "Esta tienda pide una cuenta para comprar", con login y registro que vuelven al checkout, y `createStorefrontOrderService` rechaza al invitado (`GUEST_CHECKOUT_DISABLED`). El seguimiento, el link de Mercado Pago y el reclamo de pedidos no cambian.
  - **Hallazgo cerrado de paso, redirección abierta en el login:** `?redirect=` llegaba a `router.push` sin ningún control, y los `startsWith('/')` del registro, Google, Facebook, el callback, los términos y el reclamo de pedidos dejaban pasar `//otro.com`. Ahora todos usan una sola regla (`resolveAuthRedirect`): una ruta del sitio, o una dirección `https` del dominio o de sus subdominios.
  - Plan: [`sales-bajo-checkout-unused-settings.md`](sales-bajo-checkout-unused-settings.md). Prueba manual: sección MX (lo que pide un navegador o el subdominio real queda ahí).
- ⏳ **Hallazgo (2026-11-08):** "Recuperar contraseña" no conserva la vuelta a la tienda: un comprador que llega al login desde la tienda y pide recuperar la contraseña termina en el panel, no en la tienda (`/reset-password` no recibe `redirect`).

**Tienda**
- ✅ **Hecho (2026-11-08):** el esquema de compra con sesión era más flojo que el de invitado: aceptaba "digital" para productos físicos (y así se salteaba el control de retiro/envío de la sucursal) y la dirección como objeto libre. Ahora las dos puertas usan **el mismo esquema** (`create-storefront-order.schema.ts`; `checkoutGuestOrderSchema` es el mismo objeto): retiro o envío, dirección validada, nombre y email obligatorios. La pantalla ya mandaba todo eso, así que el comprador no ve cambios. Plan: [`sales-bajo-signed-in-checkout-schema.md`](sales-bajo-signed-in-checkout-schema.md). Prueba manual: sección SC.
  - Los productos digitales se siguen vendiendo y caen en retiro o envío. **Lo que sigue:** la entrega digital de verdad, armada por el servidor según `Product.isDigital` (el comprador nunca elige "digital"): [`sales-digital-delivery-design.md`](sales-digital-delivery-design.md).
  - ✅ **Hecho (2026-11-08):** entrega digital completa ([`sales-digital-delivery-plan.md`](sales-digital-delivery-plan.md), 7 fases):
    - El servidor arma la entrega digital: solo digital o mixta, de a una unidad, con email obligatorio.
    - Se libera sola al cobrar y le manda el link al comprador por email.
    - El link es de Lanzate: una página de descarga que cuenta cada descarga contra el límite de esa compra. Sin vencimiento.
    - Cancelar o devolver revoca el acceso.
    - La tienda, el POS y el panel lo muestran, y el panel tiene "Reenviar link".
    - 🧪 **Falta probar:** manual, sección DG. Hay dos `*.dbtest.ts` listos (`digital-order-fulfillments`, `digital-release`) que no se corrieron porque no hay base de pruebas.
    - ✅ **Hecho (2026-11-09):** los cuatro pendientes del plan, cerrados ("Pendientes cerrados" en [`sales-digital-delivery-plan.md`](sales-digital-delivery-plan.md)): en un pedido mixto o con varias entregas cada entrega lleva su estado y sus botones (antes la digital nunca mostraba "Revocar acceso"); "tienda sin retiro ni envío" no aplica desde M25; las columnas sin uso y el email sin reintento quedan así por decisión del usuario. Prueba manual: DG.24 a DG.27.
- ✅ **Hecho (2026-11-08):** una sesión vencida en el checkout no pasaba al modo invitado: la página elegía la compra "con cuenta" o "como invitado" al abrirse, y si la sesión se cerraba antes de confirmar, la compra fallaba con un error suelto. Ahora la compra con cuenta, sin sesión, contesta `SESSION_EXPIRED` antes de crear nada, y el checkout muestra "Tu sesión se cerró" con "Seguir como invitado" (mismo pedido, mismo `clientReferenceId`, sin pedidos dobles) e "Iniciar sesión de nuevo" (vuelve al checkout con el carrito; los datos se vuelven a escribir). Con la compra sin cuenta apagada, solo el login; si el dueño la apaga mientras tanto, el reintento cae en el mismo aviso. El aviso avisa que el pedido de invitado se puede vincular después si se usó el mismo email. De paso, el caso al revés: un invitado que inició sesión en otra pestaña compra a nombre de su cuenta. Plan: [`sales-bajo-checkout-session-expired.md`](sales-bajo-checkout-session-expired.md). Prueba manual: sección SV.
- ✅ `createMercadoPagoOrderCheckoutAction` es código sin uso. *Resuelto en el bloque 2 (2026-10-29):* se borró junto con el Payment Brick.

**Tests**
- ✅ **Hecho (2026-11-09):** `features/sales/__tests__/restock-order-inventory.test.ts` fallaba 6 de 7 casos (hallazgo del 2026-11-09, al cerrar el stock de variantes archivadas): su `tx` falso era de una versión vieja de `restockOrderInventoryData`. Se actualizó solo el `tx` falso a lo que usa hoy la función (candado de sucursales por `$queryRaw`, `branch.findMany`, `variantInventory.createMany`, el `UPDATE` de stock por `$executeRaw`, `inventoryMovement.createMany`, lotes filtrados por sucursal); los 7 casos comprueban lo mismo que antes y pasan, sin cambios de código de producción. Se sumó una comprobación: la sucursal a la que vuelven las unidades se toma antes que el stock. Las variantes archivadas siguen en `__tests__/features/sales/restock-archived-variant.test.ts`. Es solo un test: sin plan propio ni prueba manual.
- ⏳ **Hallazgo (2026-11-07):** `bun run test` también corre tests que escriben en la base de `.env`. `scripts/run-unit-tests.ts` toma `**/*.test.{ts,tsx}`, así que incluye los `*.integration.test.ts` (la mayoría importan `prisma` directo) y algunos `features/product-expiry/__tests__/*.service.test.ts` con `deleteMany` reales; `__tests__/setup.ts` no tiene guarda. Un `bun run test products` o `bun run test product-expiry` escribe en la base de desarrollo compartida. Mientras no se arregle, correr solo rutas exactas de tests unitarios.

---

## Decisiones de producto

Estas no son errores de código: hay que decidir qué se quiere. El estado usa los mismos íconos que los puntos.

### D1 — ¿Las promos se suman? — ✅ Resuelto (2026-10-29)

> **Decidido (2026-10-29): opción (e).** Cada promo tiene la casilla "Se combina con otras promos", apagada por defecto. Las combinables se encadenan; si no, gana la mejor como antes.
>
> **Hecho (2026-10-29, `sales-d1-combinable-promotions.md`).**
>
> **Notas:**
> - ℹ️ **Fuera de D1** (`sales-d1-combinable-promotions.md`): "excluir un producto de la promo general" (que un precio especial no reciba también el % de toda la tienda) no existe. Hoy se resuelve a medias: si la promo general no es combinable, gana la mejor.
> - 🧪 **Falta probar:** manual, sección D1.

Antes **no**: ganaba la que deja el precio más bajo (`compute-effective-price.ts:49-58`).

| Precio | Promos activas | Antes | Si se encadenan | Si se suman los % |
|---|---|---|---|---|
| $10.000 | Toda la tienda 10% + este producto 20% | **$8.000** | $7.200 | $7.000 |
| $10.000 | Toda la tienda 20% + "precio especial" $9.000 para este producto | **$8.000** (la excepción nunca se aplica) | — | — |

- **Opciones:**
  - (a) dejar "gana la mejor" y aclararlo en la pantalla;
  - (b) encadenar porcentajes;
  - (c) sumar porcentajes;
  - (d) prioridad por especificidad: la de la variante le gana a la del producto, y esa a la de toda la tienda;
  - (e) marcar por promo si es combinable.
- **Si se combinan, hay que definir además:** el orden entre precio fijo y porcentaje, el tope de descuento y qué nombre de promo se muestra.
- **No existen hoy:** promos por categoría, "monto fijo de descuento", 2x1, escalas por cantidad ni cupones.

### D2 — Venta offline sin stock: ¿se registra con una nota o sigue yendo a revisión? — ✅ Resuelto (2026-10-30)

> **Decidido e implementado (2026-10-30):** se registra con una nota (ver M6).

### D3 — Presupuestos: ¿se pueden cobrar? ¿Mantienen el precio del día en que se hicieron, aun vencidos? — ✅ Resuelto (2026-10-30)

> **Decidido e implementado (2026-10-30):** no aplica más. Los presupuestos se quitaron del POS y el servidor no los acepta (ver M5).

### D4 — Vencimiento de reservas: aprobar el plan de `pos-pending-reservation-expiry.md`, incluido el plazo — ✅ Resuelto (2026-10-29)

> **Decidido e implementado con C4 (2026-10-29, bloque 3):** 30 minutos con Mercado Pago y 48 horas con el resto, configurable por tienda; las señas del POS no vencen. *Verificado 2026-10-31:* columnas `reservation_minutes_mercado_pago` y `reservation_hours_other` y la ruta `/api/sales/expire-reservations`.

### D5 — ¿Se permite "precio fijo" con alcance "toda la tienda"? — ✅ Resuelto (2026-11-03)

> **Hecho (2026-11-03, `sales-d5-d6-promotions.md`):**
> - **"Precio fijo" con alcance "toda la tienda": no se permite.** Regla cruzada nueva en `sale-event.schema.ts` (`no-fixed-price-all-store`); el formulario deja de ofrecer "toda la tienda" en el selector de alcance cuando el tipo es "precio fijo", y si ya estaba elegido, cambia solo a "productos específicos". Sigue disponible para un producto o una variante.
> - **100% de descuento: se permite, con confirmación.** Un `ConfirmDialog` ("¿Regalar los productos?") aparece antes de guardar cuando el descuento es 100%; el esquema no cambia esa regla (sigue siendo válido a nivel servidor, regalar es legítimo — un sorteo, por ejemplo).
> - Cierra los dos bajos de promociones.
>
> **Tests:** `sale-event-schema-values.test.ts` (3 casos nuevos: rechaza `FIXED_PRICE`+`ALL_STORE`, acepta `FIXED_PRICE`+`SPECIFIC_PRODUCTS`, acepta `PERCENTAGE`+`ALL_STORE`).
>
> **Notas:**
> - 🧪 **Falta probar:** manual.

### D6 — ¿Zona horaria por tienda, y promos que terminan "al final del día"? — ✅ Resuelto (2026-11-03)

> **Hecho (2026-11-03, `sales-d5-d6-promotions.md`):**
> - **Una sola zona horaria, la de Argentina.** El formulario de campañas pasó de datetime a fecha de calendario (sin hora) para inicio y fin — se decidió que sea igual para los dos, no solo el fin. El servidor ancla cada fecha al inicio/fin de ese día en Argentina (`startOfDayInTimeZone`/`endOfDayInTimeZone`, `features/global/utils/time-zone.ts`, usa `Intl` nativo, sin libraría nueva), nunca a la zona del navegador de quien edite.
> - **El fin de una promo es inclusivo:** termina a las 23:59:59.999 hora de Argentina de ese día. El cálculo lo hace siempre el servidor al guardar, no el formulario.
> - Todas las comparaciones que miran "¿la promo sigue corriendo?" ya comparaban instantes correctamente (`compute-effective-price.ts`, `get-running-events-for-store.data.ts`, etc.) — el problema entero estaba en cómo se guardaba la fecha, no en cómo se leía; arreglado el guardado, esas lecturas quedaron bien sin tocarlas.
> - Cierra el bajo de fechas de promo.
>
> **Notas:**
> - ✅ **Hallazgo (2026-11-03), encontrado al revisar, resuelto en el mismo cambio:** `get-products.data.ts` comparaba el fin de promo con `gte` en 3 lugares, mientras el resto del código usa `gt` — inconsistencia que no estaba en la auditoría original. Uniformado a `gt`.
> - ℹ️ **Relación con el plan 3k** (`agent-os/audits/locale-formatting.md`, solo analizado): 3k ya define esta "zona de negocio" fija para lo que es del negocio. Que más adelante cada persona *vea* las fechas en su zona no cambia esto: el fin de una promo es una regla del negocio y se calcula siempre con la zona de la tienda.
> - 🧪 **Falta probar:** manual.

### D7 — ¿Se puede entregar un pedido sin cobrar? — ✅ Resuelto (2026-11-03)

> **Hecho (2026-11-03, `sales-d7-unpaid-handover.md`):** opción (b), atada al ajuste "Envíos/retiros sin pago" (`StoreCheckoutSettings.payLaterEnabled`), implementada en `updateOrderFulfillmentService`:
> - **Ajuste prendido:** marcar "retirado" o "entregado" sin cobrar pide confirmar ("Este pedido no está cobrado: faltan $X"), que queda en el historial (`NOTE_ADDED`, `metadata.unpaidHandover`).
> - **Ajuste apagado:** se rechaza con `UNPAID_HANDOVER_NOT_ALLOWED` hasta que el pedido esté cobrado del todo (incluye una seña con saldo pendiente).
> - **Stock:** se descuenta en ese momento (`deductOrderStockData`, modo venta sin conexión), no cuando se cobra después; un cobro posterior no descuenta de nuevo.
> - **Envíos:** se frena al despachar (`IN_TRANSIT`), y se vuelve a preguntar al marcar "entregado" si para entonces sigue sin cobrar (por ejemplo, porque se anuló el pago en el medio).
> - **Cancelar** (`cancel-order.service.ts`): nunca repone lo que ya se entregó o retiró; un envío todavía en camino sí se repone, como antes. El diálogo avisa cuando hay mercadería ya entregada.
> - **Vencimiento de reservas** (`expire-reservations.service.ts`): un pedido online con algo entregado o en camino ya no es candidato, y la cancelación vuelve a comprobarlo bajo el candado de la orden (`onlyIfReservationExpiredBefore`) para que una entrega en el mismo instante gane la carrera.
>
> **Tests:** `__tests__/features/sales/unpaid-handover.integration.test.ts` (14 casos contra la base real: ajuste apagado/prendido, seña, envío despachado y entregado, unidades vendidas a otro mientras tanto, anulación después de despachar, cancelar lo entregado vs. un envío en camino). `reservation-expiry.integration.test.ts` suma los dos casos de la carrera con el vencimiento. `expired-handover-and-closed-branch.integration.test.ts` y `update-order-fulfillment-guards.integration.test.ts` se actualizaron para el candado nuevo (dos personas moviendo el mismo envío ahora se ordenan en vez de competir).
>
> **Notas:**
> - ✅ **Relacionado (M4), resuelto 2026-11-04:** anular un pago también bloquea el pedido ahora (`sales-m4-void-payment-lock.md`), así que una anulación en el mismo instante que una entrega ya no se cruza con la revisión de cobro de D7.
> - 🧪 **Falta probar:** manual, sección D7 (`pos-manual-test-plan.md`).
> - ⏳ **Hallazgo (2026-11-01), fuera de D7 — pedidos con varias entregas:** `createOrderFulfillmentsData` crea más de una entrega por pedido solo con `useMixedFulfillment`, que el esquema (`order-creation.schema.ts:136`) acepta pero ninguna pantalla manda. Si un día se usa, D7 descuenta el stock de **todo** el pedido en la primera entrega sin cobrar, y cancelar deja sin reponer solo las líneas de las entregas completadas. Arreglo cuando se use: descontar por entrega (las líneas de esa entrega), o sacar `useMixedFulfillment` del esquema si no se va a usar.
> - ✅ **Resuelto como D9 (2026-11-04, `sales-d9-digital-unpaid-handover.md`):** D7 solo miraba retiros y envíos; pasar un producto digital a "disponible" no miraba si el pedido estaba cobrado. Ahora sigue la misma regla, ver D9 en "Decisiones de producto".

> Anotado el 2026-10-31, durante M29.

- Hoy un pedido sin cobrar ("Pagar después" o una reserva con seña) se puede marcar "retirado" o "entregado", y queda abierto con la mercadería ya entregada. Las reglas de M29 (`fulfillment-transitions.ts`) no miran el pago.
- *En simple:* el cajero puede dar la mercadería y olvidarse de cobrarla, y nada se lo impide.
- **Opciones:**
  - (a) bloquear la entrega hasta que el pedido esté cobrado;
  - (b) dejarla, pero pedir confirmación ("este pedido no está cobrado") y registrarlo en el historial;
  - (c) distinguir el pago contra entrega: un envío se puede entregar sin cobrar, un retiro en el local no.
- Cuando se decida, se implementa en `resolveFulfillmentTransition` / `updateOrderFulfillmentService`.

### D8 — ¿En qué moneda se cobra? — ✅ Decidido (2026-11-01)

> **Decidido (2026-11-01): solo pesos argentinos (ARS).** No hay moneda por tienda y no se crea una. Todas las ventas, líneas y pagos se graban en ARS. Un pago de Mercado Pago en otra moneda nunca se suma como si fueran pesos: el aviso lo anota (`CURRENCY_MISMATCH`) y el POS lo rechaza (ver A4 y el bajo de la moneda).
>
> **Notas:**
> - ℹ️ **Si un día hay tiendas en otros países o se cobra en dólares:** hace falta un campo de moneda en la tienda y reemplazar los `'ARS'` fijos de `create-order.data.ts`, `create-order-items.data.ts` y `add-order-payment.data.ts` por ese valor. Los controles de Mercado Pago ya leen la moneda de un solo lugar (`POS_PAYMENT_CURRENCY` y la moneda de cada fila de pago). Va junto con la zona horaria de D6.

### D9 — ¿Se puede liberar la descarga de un producto digital sin cobrar? — ✅ Resuelto (2026-11-04)

> **Decidido (2026-11-04): misma regla que D7,** atada al mismo ajuste "Envíos/retiros sin pago" (`StoreCheckoutSettings.payLaterEnabled`). También se cierra el agujero equivalente en el servicio de descarga, aunque hoy no lo use ninguna pantalla.
>
> **Hecho (2026-11-04, `sales-d9-digital-unpaid-handover.md`):**
> - **`updateOrderFulfillmentService`:** `handsOver` ahora incluye `AVAILABLE` además de `IN_TRANSIT`/`PICKED_UP`/`DELIVERED` — pasar un producto digital de `PENDING` a `AVAILABLE` sigue la misma regla que D7: con el ajuste prendido pide confirmar y queda anotado (`NOTE_ADDED`, `metadata.unpaidHandover`); con el ajuste apagado se rechaza con `UNPAID_HANDOVER_NOT_ALLOWED` hasta cobrar del todo. "Revocar acceso" (`AVAILABLE`/`DELIVERED → REVOKED`) no entrega nada, así que no pide nada sobre el pago.
> - **Pantalla** (`fulfillment-action-buttons.tsx`): el botón "Hacer disponible" ahora también renderiza el diálogo de confirmación (`handoverDialog`), que antes solo estaba en las ramas de retiro/envío.
> - **Texto propio para digital:** `detail.unpaidHandover.description` suma un caso `AVAILABLE` ("¿Liberás la descarga igual?"), sin mencionar stock.
> - **`getDownloadUrlService` (`features/products/services/get-download-url.service.ts`):** hallazgo nuevo de esta revisión — es la única pieza de código que devuelve un archivo real, pero **no la llama ninguna pantalla** (código sin uso) y, antes de este cambio, tampoco miraba `digitalStatus` ni el pago: cualquier comprador con cualquier orden para ese producto podía descargarlo. Ahora exige que el `OrderFulfillment` de ese `orderItem` esté en `digitalStatus: AVAILABLE` (o `DELIVERED`), con la clave ya existente y sin uso `PRODUCT_ERROR_MESSAGES.DOWNLOAD_NOT_AVAILABLE`. No hace falta mirar el pago de nuevo ahí: si `digitalStatus` ya es `AVAILABLE`, es porque el cambio anterior ya aplicó esa regla.
>
> **Tests:** `__tests__/features/sales/digital-unpaid-handover.integration.test.ts` (5 casos contra la base real: ajuste apagado/prendido, confirmación, pedido cobrado, revocar sin preguntar nada). `__tests__/features/products/get-download-url.integration.test.ts` (2 casos, primer test de integración de este servicio: rechaza en `PENDING`, acepta en `AVAILABLE`).
>
> **Notas:**
> - ℹ️ **No es la auditoría original:** este punto no tenía letra el 2026-10-28; nace de una nota dentro de D7 ("fuera de D7 — productos digitales", anotada el 2026-11-01) y se abre como D9 porque D8 ya estaba decidido.
> - ℹ️ **Verificado al planificar:** hoy no existe ninguna pantalla de "mis compras / descargar" para el comprador — `getDownloadUrlAction` no lo llama nadie. El agujero de pago en la transición de todas formas se cerró por consistencia con D7 y porque es la pieza que el día de mañana conecta con una descarga real.
> - ✅ **Hallazgo (2026-11-04), fuera de D9, resuelto (2026-11-04, `sales-m29-digital-revoke-completion.md`):** una venta de POS de un digital pagado al instante nunca podía "hacerse disponible" — `resolve-fulfillment-state.ts` no tenía un caso especial para `fulfillmentType === 'DIGITAL'` y lo trataba como un retiro instantáneo. Se corrigió defensivamente (una rama más en el `checkoutMode === 'PAID'`, igual a como ya lo trata `STOREFRONT`) — sigue sin ser alcanzable desde el POS real hoy: `posOrderSchema` solo acepta `fulfillmentType` `PICKUP`/`DELIVERY`, ninguna pantalla ofrece "Digital". No es sobre pagar antes de liberar (lo que resuelve D9), es sobre si el POS necesita un flujo de digital distinto al de retiro — habilitar esa venta sigue siendo trabajo nuevo, no parte de este arreglo.
> - 🧪 **Falta probar:** manual, sección D9 (`pos-manual-test-plan.md`).

## Orden sugerido de arreglos

> **Orden acordado el 2026-10-29** (reemplaza la lista original, que queda abajo). La tienda online **no va a tener formulario de tarjeta**: el Payment Brick se reemplaza por un botón "Pagar con Mercado Pago" que lleva al link de Checkout Pro, igual que el QR del POS (se reusa su preferencia, vencimiento y verificación). El comprador elige el medio dentro de Mercado Pago. Así, **C1 pasa a ser "sacar el Brick y redirigir"**, no crear pagos con tarjeta desde el servidor.
>
> 1. ✅ **POS:** C5, A1, A2 y A3. D1 (promos) también. 🧪 Falta la prueba manual.
> 2. ✅ **A6, datos expuestos** (`sales-a6-buyer-data-exposure.md`). 🧪 Falta la prueba manual.
> 3. ✅ **Bloque 1, avisos de Mercado Pago:** tareas programadas de Vercel, C2 (firma), A4 (pago equivocado), C3 (reintentos) y M19 (reembolso desde el panel) (`sales-block1-mp-webhooks.md`). 🧪 Falta la prueba manual y en sandbox.
> 4. ✅ **Bloque 2, cobro:** C1 (redirección a Checkout Pro), A5 (validación de la preferencia), M24 (cupones de efectivo), M26 (volver a pagar) y M18 (`sales-block2-storefront-mp-redirect.md`). 🧪 Falta la prueba manual y en sandbox.
> 5. ✅ **Bloque 3, reservas y concurrencia:** C4 (vencimiento de reservas), M1, M2, M4, M23 y límite de pedidos o captcha (`sales-block3-reservations-and-abuse.md`). 🧪 Falta la prueba manual.
> 6. ✅ **Lotes:** A7, A8, A9 y A10, y después M9-M14. 🧪 Falta la prueba manual.
> 7. ✅ **A1-MP, devoluciones parciales por Mercado Pago** (agregado 2026-10-31): fases 1, 2 y 3. 🧪 Falta la prueba manual y en sandbox.
> 8. ⏳ **El resto**, por impacto en el negocio. Ya hechos: M3, M4 (resto, 2026-11-04), M5-M8, M15-M17, M20-M22, M25, M27-M32, D5, D6, D7, D9, M29 (resto, 2026-11-03 y 2026-11-04) y, de los bajos, los snapshots de la línea de la orden, el registro de actividad con `fireLog`, los montos reales en los eventos de pago y el `clientReferenceId` por HTTP (2026-11-05), el desempate entre lotes con el mismo vencimiento, el stock ilimitado por variante, la vuelta atrás de un pago cambiado a Mercado Pago, el tope de 9999 del stock ilimitado, los lotes que quedaban sueltos al borrar una variante, los límites de cantidad, de líneas y del total y el deadlock entre aprobar un lote y vender (2026-11-07), y el monto máximo online, la compra sin cuenta, el login de la tienda, el esquema de compra con sesión igual al de invitado y la sesión que se cierra en el checkout y el recargo de los medios propios en el POS (2026-11-08), y el stock de las variantes y los productos eliminados, el borrado de un producto con lotes, el candado de la variante al cargar un lote, la etiqueta "Archivado" en los lotes de un producto archivado y el orden de candados de todo lo que escribe stock (el deadlock con transferir o cerrar sucursal, el lote releído al aprobar o resolver un reclamo y "Cargar como lote" contra un archivado) y las traducciones que faltaban de los mensajes de ventas y el historial de stock que se perdía al borrar una variante o un producto sin ventas y el SKU único por tienda y los candados de la venta (la sucursal en `FOR KEY SHARE`, el retiro en otra sucursal en orden y la sucursal releída al cargar un lote o ajustar stock) y las sucursales tomadas antes de elegir una al crear un producto con stock o lote inicial, duplicarlo o crearlo con IA (2026-11-09). Quedan los bajos (ver "Qué queda" en el Tablero).

Lista original (2026-10-28):

1. **Antes de abrir la tienda online con Mercado Pago:**
   - C1, C2 y C3: cobro con tarjeta, firma y reintentos (probar todo en sandbox);
   - A4 y A5: búsqueda del pago y validación de la preferencia;
   - A6: datos expuestos;
   - C4 + M1: vencimiento de reservas, límites y líneas duplicadas.
2. **Antes de usar el POS a diario:** C5 (edición de producto), A1 y A2 (devoluciones) y A3 (timeout).
3. **Lotes:** A7, A8, A9 y A10, y después M9-M14.
4. **Concurrencia y seguridad interna:** M2, M4, M7, M29 y M20.
5. **El resto de los medios**, por impacto en el negocio.

## Preguntas abiertas que hay que confirmar en el entorno real

> ℹ️ **Tareas programadas y plan Hobby de Vercel:** Vercel corre cada tarea **una vez por día**, a una hora no exacta (`docs/webhooks-and-crons.md`). Toda frecuencia mayor (conciliar pagos, vencer reservas, el aviso de C3) depende de los pg_cron de Supabase. Cualquier arreglo nuevo que dependa de una tarea programada tiene que funcionar bien aunque corra una sola vez por día.

- ⏳ ¿Está cargado `ORDER_IP_HASH_SECRET` en producción? Sin él, `getClientIpHash` devuelve `null` y los dos límites por IP de la tienda (C4) se saltean sin aviso; solo queda el de 3 por email.

- ⏳ ¿Está cargado `MP_WEBHOOK_SECRET` en producción? Desde C2, sin él el aviso responde 503 fuera de desarrollo, así que **sin esta variable no se acredita ningún pago online**. Si estaba cargado antes del arreglo, revisar los logs `[mp-webhook] Invalid signature`: confirmaría C2.
- 🧪 ¿Mercado Pago manda `user_id` en la URL del aviso o solo en el cuerpo? Desde C2 se lee de los dos lados; queda confirmarlo en sandbox.
- ⏳ ¿Alguna vez se acreditó un pago real con tarjeta en la tienda? Si nunca, C1 + C2 lo explican. Ya no cambia el arreglo; sirve para saber si hay pedidos viejos pagados que figuran sin pagar.
- ⏳ ¿`PRISMA_DATABASE_URL` apunta al pooler de Supabase en modo transacción? En ese caso el `lock_timeout` de `lib/prisma.ts` podría ignorarse.
- ◐ Las tareas programadas ¿corren en Vercel? *Verificado en el código el 2026-10-31:* las rutas de `vercel.json` exportan `GET` y aceptan `Authorization: Bearer $CRON_SECRET` (`verify-cron-request.ts`), como pide Vercel; la duda de "exportan `POST` y usan un header propio" ya no aplica. Falta confirmar en Vercel que `CRON_SECRET` y `MP_RECONCILE_SECRET` estén cargados, y en Supabase que los pg_cron de `reconcile-mp-payments`, `expire-reservations` y `revalidate-campaigns` estén instalados (`docs/webhooks-and-crons.md` §3). Sin pg_cron, conciliar pagos y vencer reservas corre una sola vez por día.
- ⏳ ¿En qué región corren las funciones? `vercel.json` no tiene región (ver A3): si corren en Washington y la base en San Pablo, cada consulta cuesta ~120 ms.
