# Punto 8 — Ventas sin internet

> **Nota (2026-12-08):** la cola de este punto ahora sube desde toda la app (no solo con el POS abierto), y el POS abre sin conexión. Eso lo hace el trabajo de offline y PWA: ver [`offline-pwa.md`](offline-pwa.md). Lo que sigue describe el punto tal como se cerró el 2026-10-26.

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **implementado (2026-10-26), falta la prueba manual**.

## Resultado

- **Tests:**
  - `__tests__/features/sales/offline-queue-rules.test.ts`: 16 tests puros (`classifySyncError`, `selectSyncCandidates`, `describeOfflineWarnings`, `decideCheckoutFailure`, `syncErrorMessageKey`, `getOfflineSaleInfo`).
  - `features/sales/__tests__/pos-pricing-actions-auth.test.ts`: se sumó que `discardOfflineSaleAction` pide `can_update_orders` y escribe el log (3/3).
- **Suite completa:** **1104 pass / 424 fail / 127 errors**. Antes daba 1087 / 424 / 127: **ninguna falla nueva** (las mismas 357 que fallaban antes).
- **`tsc --noEmit`:** 0 errores fuera de `__tests__/` (los de ahí ya estaban).
- **eslint:** sin errores en los archivos tocados. Queda un warning que ya estaba (`setIsMpQrPaid` en `pos-checkout-form-content.tsx`).
- **Hecho:** todo lo de A–E, con estos desvíos del plan:
  - **Barra en lugar de indicador en el encabezado.** El encabezado del POS solo se ve en pantalla completa y en el celular, así que el indicador habría quedado escondido en el modo normal. Es una barra fina arriba del POS (`pos-offline-queue-banner.tsx`), visible en todos los modos: ámbar con pendientes, roja con alguna en revisión. Cubre también el "aviso al abrir el POS si hay ventas en revisión".
  - **Fechas con hora.** La tarjeta del detalle usa `dd/MM/yyyy HH:mm`, porque `formatAbsoluteDate` no muestra la hora.
  - **Sin link "Agregar pago" en el aviso de "faltó plata".** El detalle ya tiene el botón de agregar pago en la sección de pagos, unos centímetros más abajo.
  - **Nombre:** `should-enqueue-on-error.ts` quedó como `decide-checkout-failure.ts`. Se sumaron `sync-error-message-key.ts` (error → texto del panel), `offline-sale-info.ts` (lee el evento CREATED) y `get-queue-owner-id.ts` (usuario de la sesión guardada, funciona sin conexión).
  - **Reintentos:** se sacó `MAX_OFFLINE_SYNC_RETRIES` y se borró `utils/is-non-retryable-error.ts`, que reemplaza `classifySyncError`.
- **Sin test propio:** el hook `use-offline-order-sync.ts` (IndexedDB y Web Locks). El proyecto no tiene `fake-indexeddb`, así que las decisiones del hook (qué reintentar, qué mandar a revisión, qué subir y cuándo) se sacaron a funciones puras testeadas, y el hook solo las aplica. El cableado se verifica con las pruebas manuales 8.1–8.10.
- **Pruebas manuales:** sección "Punto 8" de `pos-manual-test-plan.md` (23 escenarios).

## Objetivo

Que una venta cobrada en el mostrador sin conexión **nunca se pierda ni quede escondida**:
- se guarda en el aparato de forma segura;
- se sincroniza sola cuando vuelve internet;
- si algo falla, el cajero lo ve y puede actuar;
- una vez grabada, el dueño ve en la orden qué pasó (precio distinto, faltó plata, etc.).

**Ya hecho en el punto 4 (servidor):**
- la marca `offlineQueuedAt`;
- las campañas evaluadas a la hora de la venta (tope de 72 h);
- la venta se acepta con avisos en vez de rechazarse;
- se descuenta el stock aunque se haya pagado de menos;
- se guarda la hora real de la venta.

Este punto es lo que falta **del lado del aparato y de las pantallas**.

---

## Qué encontré

### Cómo funciona hoy
- **Al confirmar** (`pos-checkout-form-content.tsx:247-268`): si `navigator.onLine === false`, guarda la venta en IndexedDB (`pending-orders-queue.data.ts`), muestra "venta encolada" y limpia el carrito.
- **Sincronización** (`use-offline-order-sync.ts`): cada 5 s y cuando vuelve la conexión, toma las ventas `pending` o `failed` cuyo reintento ya venció y las manda una por una. Si sale bien, las borra. Si falla, reintenta con espera creciente (2 s, 4 s… hasta 60 s); después de 5 intentos, o si el error "no se arregla reintentando", la pasa a `requires_review`.
- Solo corre **con el POS abierto** (el hook vive en `pos-page-content.tsx`).

### Problemas

| # | Problema | Dónde | Qué pasa |
|---|---|---|---|
| 1 | **Venta trabada en "sincronizando".** La marca `syncing` se pone antes de mandar y, si el envío tira un error (se cortó la red a mitad), no hay `try/catch` | `use-offline-order-sync.ts:41-49` | Queda `syncing` para siempre y el filtro la excluye, así que **nunca se reintenta** |
| 2 | **"Requiere revisión" no tiene pantalla** | — | La venta queda en el aparato y nadie la ve. Es plata cobrada que no figura en el sistema |
| 3 | **"Internet mentiroso":** el navegador dice que hay conexión pero el servidor no responde (wifi sin salida, servidor caído) | `pos-checkout-form-content.tsx:247` (solo mira `navigator.onLine`) | La venta **no se encola**: el cajero ve "error inesperado", pero ya cobró. Si cierra el cobro, la venta se pierde |
| 4 | **Si falla el guardado en el aparato, igual dice "encolada"** | `:260` (`.catch(() => {})`) | Por ejemplo, con el almacenamiento lleno o en modo privado, la venta se pierde y el cajero cree que quedó guardada |
| 5 | **Pocos reintentos.** Con 5 intentos (unos 2 minutos), un corte del servidor más largo manda ventas buenas a "revisión" | `MAX_OFFLINE_SYNC_RETRIES = 5` | Ventas sanas quedan trabadas |
| 6 | **No se guarda quién vendió ni de qué tienda:** `userId: 'unknown'` | `:252` | Si en ese aparato inicia sesión otro usuario u otra tienda, la venta se sincroniza **a nombre del que esté logueado**, o falla por permisos (ver la pregunta 1) |
| 7 | **Dos pestañas del POS abiertas** sincronizan la misma cola a la vez | — | El servidor evita el duplicado (`clientReferenceId`), pero los estados de la cola se pisan y se ven errores falsos |
| 8 | **Stock insuficiente al sincronizar** (otra caja vendió mientras tanto) | `add-order-payment.data.ts:105` | Se reintenta 5 veces y termina en revisión. Decidir si se permite stock negativo es parte del punto 11 (ver la pregunta 3) |
| 9 | **Los avisos de la venta no se ven.** El servidor los guarda en el historial (`metadata.offline.warnings`), pero ninguna pantalla los muestra | — | El dueño no se entera de que una venta se cobró a otro precio o de que faltó plata |
| 10 | **El indicador de red del POS solo mira `navigator.onLine`** y no cuenta las ventas pendientes | `pos-header-indicators.tsx` | El cajero no sabe si tiene ventas sin subir |

---

## Qué se hace

### A. Cola confiable (`use-offline-order-sync.ts` + `pending-orders-queue.data.ts`)
1. **`try/catch` alrededor del envío:** si se corta la red a mitad, la venta vuelve a `failed` con su próximo reintento. Nunca queda `syncing`.
2. **Al abrir el POS**, las ventas que quedaron `syncing` hace más de 2 minutos (pestaña cerrada a mitad de envío) vuelven a `failed`.
3. **Errores de red o de servidor** (sin respuesta, 5xx, timeout): **se reintentan siempre**, con espera creciente hasta 60 s. Ya no van a revisión por cantidad de intentos.
4. **Solo van a "revisión" los errores que no se arreglan reintentando:**
   - datos inválidos;
   - sin permiso en la tienda;
   - producto o sucursal que ya no existe;
   - stock insuficiente (pregunta 3).

   Esa clasificación pasa a una función pura testeable, `classifySyncError`.
5. **Una sola pestaña sincroniza a la vez:** con `navigator.locks` (Web Locks API). Si el navegador no la soporta, se sigue como hoy, porque el servidor ya evita duplicados.
6. **Cada venta guarda quién la hizo y en qué tienda:** `userId` real y `storeId`. La cola sincroniza según la pregunta 1.

### B. Encolar también cuando "hay internet pero no anda"
En `pos-checkout-form-content.tsx`, si la confirmación **falla por red** (el envío tira un error y no llega una respuesta del servidor), la venta **se encola** con el mismo `clientReferenceId` y se muestra "Sin conexión con el servidor: la venta quedó guardada y se subirá sola".
- Es seguro: si el servidor sí la había grabado, al sincronizar devuelve la misma orden (idempotencia) y no se duplica.
- Los errores con respuesta del servidor (promo terminada, pago insuficiente, etc.) **no** se encolan: siguen como en el punto 5.

### C. No mentir si no se pudo guardar
El guardado en el aparato se **espera**. Si falla, no se muestra "encolada": aparece un error claro (*"No se pudo guardar la venta en este dispositivo. No cierres el cobro: anotá la venta o reintentá"*), el cobro queda abierto y el carrito no se limpia.

### D. Pantalla de "ventas sin subir" en el POS
- **Indicador en el encabezado del POS**, junto al de red: un número con las ventas sin subir.
  - gris: ninguna;
  - ámbar: pendientes o reintentando;
  - rojo: alguna en revisión.
- **Al tocarlo, un panel lateral** (mismo patrón que "Últimas ventas") con cada venta guardada en el aparato:
  - hora;
  - total;
  - cantidad de productos;
  - medio de pago;
  - estado (pendiente / reintentando a las HH:MM / en revisión);
  - y, si hay error, **el mensaje en español** (no el código).
- **Acciones:**
  - **"Reintentar ahora":** para pendientes y fallidas, y para las de revisión, por si el problema ya se arregló, por ejemplo si se cargó stock.
  - **"Descartar"** (solo en revisión): ver la pregunta 2.
- Si hay ventas en revisión, al abrir el POS aparece un aviso.

### E. Avisos visibles en la orden (panel)
- **En el detalle de la orden**, si fue una venta sin conexión, una tarjeta de aviso, como la de contracargos de MP (`mp-chargeback-alert.tsx`): *"Venta registrada sin conexión el 25/10 a las 23:58 · sincronizada el 26/10 a las 09:02"*, y debajo cada aviso en lenguaje simple:
  - `PRICE_DIFFERENCE`: *"Remera se cobró $1.000 en el local, pero el sistema la registró a $1.100"*;
  - `PAYMENT_SHORT`: *"Faltan $100 por cobrar"*, con un link a "Agregar pago";
  - `PAYMENT_OVER_NON_CASH`: *"Se cobraron $200 de más con tarjeta"*;
  - `BELOW_MINIMUM`, `METHOD_NOT_ENABLED`, `QUEUED_TOO_OLD`, `TOTAL_DIFFERENCE`: un texto cada uno.
- **En el historial de la orden**, el evento "Creada" muestra "(sin conexión)".
- **Lista de órdenes:** un ícono chico de "sin conexión" en las órdenes con avisos (ver la pregunta 4).
- Los textos salen de una función pura `describeOfflineWarnings(warnings)`, con i18n.

### F. Tests (antes que el código)
- **Funciones puras:**
  - `classifySyncError`: red o timeout → reintentar; datos inválidos, permiso o stock → revisión;
  - selección de candidatos: incluye `syncing` viejas como fallidas, respeta `nextRetryAt` y filtra por usuario y tienda según la pregunta 1;
  - `describeOfflineWarnings`: un texto por cada código.
- **La cola:** el envío que tira un error vuelve la venta a `failed` (con IndexedDB falso, `fake-indexeddb` si ya está en el proyecto, o un adaptador en memoria).
- **Encolar por error de red:** la función que decide "¿encolo o muestro el error?" (pura): un error tirado encola, un `hasError` del servidor no.

---

## Archivos

| Archivo | Cambio |
|---|---|
| `features/sales/hooks/use-offline-order-sync.ts` | try/catch, reset de `syncing` viejas, lock entre pestañas, reintentos sin tope para errores de red, filtro por usuario y tienda |
| `features/sales/utils/classify-sync-error.ts`, `utils/select-sync-candidates.ts`, `utils/describe-offline-warnings.ts`, `utils/should-enqueue-on-error.ts` | **nuevos**, puros |
| `features/sales/data/pending-orders-queue.data.ts` | sin cambios de formato. Se agregan `storeId` y el `userId` real a lo que se guarda (los guardados viejos sin esos datos se tratan como "del usuario actual") |
| `features/sales/types/offline-queue.types.ts` | `storeId`; tipos nuevos |
| `features/sales/components/checkout-form/pos-checkout-form-content.tsx` | encolar por error de red; esperar el guardado; `userId` y `storeId` reales |
| `features/sales/components/pos-offline-queue-indicator.tsx` + `pos-offline-queue-drawer.tsx` | **nuevos**: indicador y panel |
| `features/sales/components/pos-header.tsx` / `pos-page-content.tsx` | montar el indicador y el panel; aviso de ventas en revisión |
| `features/sales/components/order-detail/offline-sale-alert.tsx` | **nuevo**: tarjeta de avisos |
| `features/sales/components/order-detail/order-detail-content.tsx` (o el fetcher que corresponda) | mostrar la tarjeta |
| `features/sales/components/order-detail/order-status-timeline.tsx` | "(sin conexión)" en el evento Creada |
| `features/sales/components/order-card-row.tsx` / `order-card-default.tsx` + data de la lista | ícono de "sin conexión" (si se aprueba la pregunta 4) |
| `messages/es.json`, `messages/en.json` | textos del panel, los avisos y los errores |

No se toca la DB.

## Pruebas manuales (se suman a `pos-manual-test-plan.md`)
Se simula con F12 → Network → Offline (o "Slow 3G" / bloquear el dominio para el "internet mentiroso"):
1. **Corte a mitad de envío:** venta offline → volver online y cortar enseguida → reabrir el POS: la venta se reintenta y sube.
2. **Internet mentiroso:** bloquear solo el servidor (Network → Block request URL) y confirmar: la venta se encola con el aviso y sube al desbloquear. No se duplica.
3. **Servidor caído un rato largo:** las ventas siguen reintentando y suben cuando vuelve. No pasan a revisión.
4. **Revisión:** forzar stock insuficiente (pregunta 3). El indicador se pone rojo, el panel muestra el motivo en español y, después de cargar stock, "Reintentar ahora" la sube.
5. **Dos pestañas del POS:** venta offline, volver online con las dos abiertas: se crea una sola venta y no aparecen errores falsos.
6. **Avisos en la orden:** repetir E5 del punto 4/5 (precio base cambiado): el detalle muestra la tarjeta con "se cobró $1.000, el sistema la registró a $1.100" y "faltan $100", con el link para agregar el pago.
7. **Otro usuario en el mismo aparato:** según la pregunta 1.

---

## Decisiones (2026-10-26)

1. **Usuario y tienda:** opción (a).
   - Cada venta encolada guarda `userId` y `storeId`.
   - Solo se sincroniza cuando ese usuario está logueado y tiene seleccionada esa tienda.
   - El panel muestra "N ventas de otro usuario o tienda esperando".
   - Las ventas que ya estaban en la cola sin esos datos se tratan como del usuario y la tienda actuales.
2. **Descartar:** se permite solo en revisión y solo con el permiso **`can_update_orders`** ("Modificar y cancelar órdenes", el mismo que pide cancelar una orden).
   - La confirmación fuerte muestra los productos, el total y el medio de pago.
   - Se registra en el log de actividad. Para eso hace falta una action de servidor chica que valide el permiso y escriba el log; el borrado del aparato lo hace la pantalla después.
3. **Stock insuficiente al sincronizar:** va a revisión con un mensaje claro. Permitir stock negativo se decide en el punto 11.
4. **Lista de órdenes:** se agrega un ícono chico de "venta sin conexión con avisos" junto al número de venta, con un tooltip.

## Preguntas (respondidas, se dejan como referencia)

**1. Varios usuarios en el mismo aparato.**
- **Contexto:** la cajera A vende sin conexión, cierra sesión, y en esa compu entra el cajero B (o el dueño con otra tienda). Hoy la venta de A se sincroniza **a nombre de B**, o falla si B no tiene permiso en esa tienda.
- **Opciones:**
  - **(a)** Cada venta guarda quién la hizo. Solo se sincroniza cuando **ese** usuario está logueado en **esa** tienda. Mientras tanto, el panel muestra "N ventas de otro usuario esperando que inicie sesión".
  - **(b)** Se sincroniza con el usuario que esté, pero queda registrado en el aviso quién la hizo realmente.
- **Recomiendo (a):** la venta queda a nombre de quien cobró, que importa para las cajas y las comisiones. La contra es que, si A no vuelve a entrar en esa compu, la venta espera. Para eso el dueño puede verla en el panel.

**2. ¿Se puede descartar una venta en revisión?**
- **Contexto:** a veces la venta no se puede subir nunca, por ejemplo si el producto se borró. Si no se puede descartar, queda para siempre en el panel.
- **Propuesta:** permitir "Descartar" **solo** a quien tenga permiso de cancelar órdenes, con una confirmación fuerte que muestre el detalle (productos, total, medio de pago), para que el cajero la cargue a mano si hace falta. El descarte queda registrado en el log de actividad.
- ¿Ok? La alternativa es no permitir descartar nunca.

**3. Stock insuficiente al sincronizar una venta hecha sin conexión.**
- **Contexto:** la mercadería ya se fue con el cliente, pero otra caja vendió el último mientras tanto. Hoy la venta falla.
- **Opciones:**
  - **(a) Por ahora va a "revisión"** con el mensaje *"Sin stock suficiente de X: cargá stock o ajustalo y reintentá"*. Decidir si se permite stock negativo para estos casos queda para el punto 11 (stock).
  - **(b)** Permitir ya que una venta sin conexión deje el stock en negativo y avisarlo en la orden.
- **Recomiendo (a)**, para no adelantar una decisión de stock que tiene más implicancias, como los lotes y las reservas.

**4. ¿Marcamos en la lista de órdenes las ventas sin conexión con avisos?**
- **Propuesta:** un ícono chico al lado del número de venta, con un texto al pasar el mouse ("Venta sin conexión con avisos"), para encontrarlas sin abrir una por una.
- ¿Ok? La alternativa es mostrarlo solo en el detalle de la orden.
