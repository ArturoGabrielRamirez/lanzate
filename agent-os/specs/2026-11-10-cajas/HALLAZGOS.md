# Cajas: hallazgos acumulados

Registro corrido de los hallazgos que van encontrando los agentes `feature-*` (revisión de código, tests, lo que
aparezca de paso), para no tener que ir a buscarlos etapa por etapa. Se agrega una entrada por hallazgo, nunca se
borra; si se resuelve, se marca el estado y se deja el enlace a dónde se resolvió. Orden: el más nuevo arriba.

Formato de cada entrada:

```
## <fecha> · etapa <k> · <gravedad> · <dónde>

**Qué:** ...
**Por qué no bloquea / qué se decidió:** ...
**Estado:** abierto | aceptado así | resuelto en <dónde>
**Fuente:** reviews/stage-<k>-...-<n>.md
```

---

## 2026-12-04 · carga rápida de /new-sale (etapa 4) · menor · `requireAuth` no está cacheado por request

**Qué:** `requireAuth` (`features/auth/utils/require-auth.ts`) hace `getSession` + `getUser()` contra Supabase Auth + la consulta del usuario en la base, y no está envuelto en `React.cache`. Varias páginas y layouts privados lo llaman además de `PrivateShell` (por ejemplo `app/[locale]/(private)/stores/[subdomain]/layout.tsx` y sus páginas de analytics, historial y facturación), así que en esas rutas el costo se paga más de una vez por carga. Contraste: `getStoreAccessContextData` y `getStoreAccessContextByIdData` sí usan `cache()` para deduplicar por pedido.
**Por qué no bloquea:** es solo latencia, no un error. `/new-sale` no se ve afectada (su página no llama a `requireAuth`), por eso no entra en el trabajo de carga del POS.
**Qué se decidió:** anotarlo. Envolver `requireAuth` en `React.cache` mejoraría esas pantallas, pero toca el módulo de autenticación (zona compartida) y exige revisar que ninguna acción dependa de que cada llamada vuelva a consultar (las server actions corren cada una en su propio pedido, así que la caché por pedido no las afecta, pero hay que confirmarlo con un test). Se evalúa aparte.
**Estado:** abierto
**Fuente:** revisión de la etapa 4 con las skills `vercel-react-best-practices` y `vercel:nextjs` (2026-12-04); `agent-os/specs/2026-12-01-pos-new-sale-fast-load/`.

## 2026-11-19 · etapa 20 (prueba manual) · menor · POS en "Obligatorio": se ve el POS completo unos segundos antes de saber si hay turno

**Qué:** al refrescar el POS en modo "Obligatorio" sin turno (cajero), durante unos segundos aparece el POS completo (buscador, carrito, últimas ventas) con huecos grises donde van "Sin turno / Abrir caja", y recién después cambia al cartel "Para vender, abrí una caja".
**Por qué no bloquea:** el servidor rechaza igual la venta ("Abrí tu caja antes de vender."); es solo de interfaz. Es el mismo problema que el hallazgo de los skeletons de la barra del POS.
**Causa:** `isCashShiftSaleBlocked` da "no bloqueado" mientras el turno carga (`data` null), así que el POS dibuja la pantalla de venta hasta que llega la respuesta. La copia del turno que guarda el dispositivo (etapa 19) no sirve para decidir: se borra cuando no hay turno, que es justo el caso bloqueado.
**Estado:** RESUELTO el 2026-11-19 en `fix/pos-store-memory-and-required-loading`; prueba manual aprobada por Horacio el mismo día. El provider recuerda el último modo de cada tienda (`pos:cashMode:<storeId>`, `pos-cash-mode-memory.ts`) y, mientras el turno carga en una tienda vista por última vez en "Obligatorio", el área de venta muestra un `Spinner` ("Revisando tu caja…") y "Cobrar" espera (`isSaleGatePending`). Las tiendas en "Sin cajas", "Opcional" o nunca vistas muestran la pantalla de venta enseguida, como antes. La primera visita a una tienda en "Obligatorio" desde un dispositivo todavía puede mostrar el parpadeo (no hay modo recordado). El escáner no se frena durante la espera: avisaría "Abrí una caja" también a quien sí puede vender. Los skeletons de la barra del POS siguen abiertos aparte.
**Fuente:** `reviews/stage-20-manual-checklist.md` (prueba manual completa, 2026-11-18 y 19).

## 2026-11-19 · etapa 20 (prueba manual) · menor · dueña sin turno en "Obligatorio": no se vio un aviso explícito

**Qué:** la dueña, sin turno y en "Obligatorio", vendió la #0028 sin ningún aviso antes de cobrar (solo el indicador amarillo "Sin turno" de la barra). La regla dice "avisa pero vende".
**Qué hacer:** confirmar con Horacio si el indicador alcanza o si debe haber un aviso al cobrar.
**Estado:** abierto.
**Fuente:** `reviews/stage-20-manual-checklist.md` (prueba manual completa, 2026-11-18 y 19).

## 2026-11-18 · etapa 20 (prueba manual) · menor · ventas: errores y textos del detalle de la orden y del reembolso (no son de cajas)

**Qué:** (1) consola: "Only plain objects can be passed to Client Components from Server Components. Decimal objects are not supported" en `OrderDetailItemsFetcher` → `OrderDetailItemsList` (`costSnapshot` y `taxRateSnapshot`, Decimal de Prisma; Next 16.3.5); falta confirmar si falla también en el build de producción. (2) Reembolsar más de lo que le queda a la orden muestra el código `REFUND_EXCEEDS_REFUNDABLE_BALANCE` sin traducir (`create-order-refund.service.ts:80`; falta la clave en `messages`). (3) El diálogo "Reembolsar" tiene el fondo translúcido y se ve el contenido de atrás (`order-refund-dialog.tsx:475`, `Dialog` global con `responsive="drawer-mobile"`; los demás diálogos son opacos). (4) Un empleado sin "Procesar reembolsos" ve el botón y, al confirmar, recibe "Tienda no encontrada" (`requireStoreAccessForAction` devuelve NOT_FOUND cuando falta un permiso).
**Estado:** (1), (2), (3) y la mitad de (4) RESUELTOS el 2026-11-19 en `fix/order-detail-sales-findings`; prueba manual de Horacio el mismo día: (1) y (2) aprobados. **Pendientes de probar a mano:** (3) el diálogo "Devolución del pago" de una orden pagada con QR de Mercado Pago, con el fondo opaco (y ver si sigue cortado a la derecha); (4) un empleado sin "Procesar reembolsos" no ve "Reembolsar" y la tecla R no abre nada (cubierto por `order-detail-refund-permission.test.tsx`). (1) `serializeOrderDetail` convierte también `costSnapshot` y `taxRateSnapshot` (null queda null). (2) `REFUND_EXCEEDS_REFUNDABLE_BALANCE`, `REFUND_AMOUNT_MUST_BE_POSITIVE` y `CANNOT_CANCEL_COMPLETED_ORDER` pasan a `ORDER_ERROR_MESSAGES` con texto en `messages/*.json` (y "Order not found" de esos dos servicios a `ORDER_ERROR_MESSAGES.NOT_FOUND`). (3) Causa: con un pago de Mercado Pago con número, la clase `bg-[#009EE3]/5` reemplazaba el `bg-card` opaco del `Dialog` global; el tinte ahora va como degradado encima del fondo. Lo de "cortado a la derecha" no se explicó leyendo el código. (4) El botón "Reembolsar" y el atajo R solo se ofrecen con "Procesar reembolsos" y saldo por devolver. **El resto de (4), RESUELTO el 2026-11-19 en `fix/store-access-permission-message`** (falta la prueba manual de Horacio y la revisión de Arturo, zona de tiendas): `assertActionAccess` (`require-store-access.service.ts`) responde `errors.store.noPermission` ("No tenés permiso para hacer esto en esta tienda. Pedíselo al dueño.") cuando la persona es de la tienda pero le falta el permiso que pide la acción; quien no es de la tienda sigue recibiendo "Tienda no encontrada" y una tienda deshabilitada sigue respondiendo `DISABLED` primero. Vale para las dos variantes del guard de acciones. En la cola sin conexión una venta rechazada por permiso sigue yendo a revisar, con su propio texto (`store.sales.offline.errors.noPermission`).
**Fuente:** `reviews/stage-20-manual-checklist.md` (prueba manual completa, 2026-11-18 y 19).

## 2026-11-18 · etapa 20 (prueba manual) · menor · el POS siempre abre en "Lo de Mauri"

**Qué:** el POS no recuerda la última tienda elegida y abre en "Lo de Mauri" (tienda real de Horacio en la base compartida); hay que cambiar a mano. Riesgo de tocar datos reales al probar. Además "Lo de Mauri" está en un modo con cajas ("Sin turno / Abrir caja"): antes de encender hay que dejarla en "Sin cajas" y limpiarla.
**Causa:** `PosStoreSelector` elegía siempre `payload[0]`, de una consulta sin `orderBy` (`find-user-pos-stores.data.ts`), y no recordaba nada. Además, al pasar a pantalla completa el selector se vuelve a montar y volvía a elegir la primera tienda.
**Estado:** RESUELTO el 2026-11-19 en `fix/pos-store-memory-and-required-loading`; prueba manual aprobada por Horacio el mismo día. `pickPosStore` (`pos-store-memory.ts`, misma idea que la sucursal de R-12) elige la tienda que ya está en pantalla, después la recordada por persona (`pos:lastStore:<userId>`) y si no, la primera; las tiendas vienen ordenadas por nombre. Se recuerda cada tienda en la que queda el POS, también la confirmada después de "vaciar carrito". La limpieza de "Lo de Mauri" la hizo Horacio el 2026-11-19.
**Fuente:** `reviews/stage-20-manual-checklist.md` (prueba manual completa, 2026-11-18 y 19).

## 2026-11-15 · etapa 19 · menor · `features/cash-registers/utils/queue-offline-cash-shift-operation.ts` (`getQueuedCashShiftCloseState`: "se está subiendo" cuando el cierre espera una apertura en revisión)

**Qué:** el cierre de un turno local (abierto sin conexión) espera a su apertura aunque esté en revisión (`isWaitingOnCashShift`), y queda `pending` sin intentarse. `getQueuedCashShiftCloseState` solo mira el estado del cierre, así que el diálogo de apertura dice "Tu cierre anterior todavía se está subiendo. Esperá unos segundos…" y, con conexión, no deja abrir, aunque lo que frena es la apertura vieja en revisión, que solo destraba el cajero (reintentar o quitar). No pierde datos: el panel de la cola muestra la apertura en revisión.
**Por qué no bloquea / qué se decidió:** caso raro (apertura sin conexión rechazada y cierre de ese turno encima); el texto confunde pero no deja la app en mal estado.
**Propuesta:** que `getQueuedCashShiftCloseState` responda `review` también cuando la apertura del turno del cierre (`ref:<clientReferenceId>`) está en la cola en revisión.
**Estado:** abierto.
**Fuente:** reviews/stage-19-code-review-3.md, hallazgo 1.

## 2026-11-15 · etapa 19 · menor · `features/cash-registers/components/pos/open-cash-shift-dialog.tsx` (primer vistazo a la cola)

**Qué:** `queuedClose` arranca en `none` hasta que termina la primera lectura de IndexedDB. Un envío en línea en ese instante, con un cierre anterior en la cola, recibe `SHIFT_ALREADY_OPEN` como antes de la corrección (con el turno oculto).
**Por qué no bloquea / qué se decidió:** la ventana es de milisegundos (la lista de cajas tarda más que la lectura) y no escribe nada: el diálogo muestra el error y recarga.
**Propuesta:** un estado inicial "mirando" que deshabilite "Abrir" hasta la primera lectura.
**Estado:** abierto.
**Fuente:** reviews/stage-19-code-review-3.md, hallazgo 2.

## 2026-11-15 · etapa 19 · importante · `features/cash-registers/hooks/use-my-cash-shift.ts` (el dispositivo sigue usando un `CONFLICT` ya cerrado)

**Qué:** con la opción (a), un supervisor puede cerrar desde Cajas el turno `CONFLICT` que un dispositivo sigue usando como turno local. El dispositivo no se enteraba (el turno local siempre ganaba): sus ventas llegaban como tardías, sus movimientos posteriores al cierre iban a revisión y su cierre llegaba como `closedElsewhere`.
**Por qué no bloquea / qué se decidió:** se corrige en la misma etapa.
**Estado:** resuelto en la etapa 19 (corrección de la revisión 2, 2026-11-15): con conexión, cada carga del turno manda el `clientReferenceId` del turno local (`getMyCashShiftAction(storeId, ref)`) y la respuesta dice si ese turno del usuario ya está cerrado (`localShiftClosed`, `isOwnCashShiftClosedByReferenceData`). Si lo está, `mergeWithDevice` lo descarta, el POS avisa (`offline.localShiftClosed`) y pide abrir una caja. La tarjeta de conflictos de Cajas suma la advertencia. Sin conexión no se puede confirmar: el turno local sigue hasta la próxima carga con conexión (al abrir el panel de caja, el diálogo de cierre, "Actualizar" o al recargar).
**Fuente:** reviews/stage-19-code-review-2.md, hallazgo 1.

## 2026-11-15 · etapa 19 · importante · `features/cash-registers/data/list-cash-shifts.data.ts`, `data/balance/get-balance-shift-differences.data.ts` (`CONFLICT` cerrado fuera del historial y del balance)

**Qué:** las dos lecturas filtraban `status: 'CLOSED'`; un `CONFLICT` cerrado no aparecía en ningún lado (ni su diferencia en "Diferencia al cierre"), y el aviso `CLOSE_DIFFERENCE` mandaba a revisarlo en Cajas.
**Por qué no bloquea / qué se decidió:** se corrige en la misma etapa.
**Estado:** resuelto en la etapa 19 (corrección de la revisión 2): las dos usan `status in CLOSED_CASH_SHIFT_STATUSES` (`CLOSED`, `CONFLICT`) con `closedAt` no nulo, el mismo filtro, así que los números coinciden. El historial marca la fila con un `Badge` "Choque" (`history.conflict`). El filtro de cajeros del historial ya leía todos los turnos de la tienda; el detalle ya trataba un `CONFLICT` cerrado como cerrado.
**Fuente:** reviews/stage-19-code-review-2.md, hallazgo 2.

## 2026-11-15 · etapa 19 · importante · `features/sales/utils/plan-offline-sync.ts` (apertura que sube antes que el cierre anterior)

**Qué:** una apertura nunca esperaba. Si el cierre anterior del mismo cajero seguía en la cola (esperando una venta o reintentando), la apertura nueva encontraba el turno viejo `OPEN` y quedaba `CONFLICT` sin choque real, con aviso al dueño. Con conexión, la apertura en línea recibía `SHIFT_ALREADY_OPEN` con el turno oculto.
**Por qué no bloquea / qué se decidió:** se corrige en la misma etapa. Elegido: **avisar en el diálogo**, no encolar siempre la apertura, porque con conexión la lista de cajas del servidor muestra la caja del turno viejo como ocupada hasta que el cierre sube.
**Estado:** resuelto en la etapa 19 (corrección de la revisión 2): `isWaitingOnCashShift` hace esperar a una apertura detrás de todo cierre del mismo cajero y tienda que siga en el dispositivo, no esté en revisión y sea anterior. El diálogo de apertura mira la cola (`getQueuedCashShiftCloseState`): con un cierre subiendo avisa "Tu cierre anterior todavía se está subiendo" y, con conexión, no abre hasta que suba (vuelve a mirar cada 3 s y recarga las cajas cuando sube); sin conexión, encola la apertura, que espera al cierre. Con el cierre en revisión no deja abrir hasta que el cajero lo reintente o lo quite. **Queda una ventana:** si el cierre pasa a revisión después de encolada la apertura, la apertura deja de esperarlo y puede quedar como choque falso (aceptado: el cierre en revisión ya necesita al cajero).
**Fuente:** reviews/stage-19-code-review-2.md, hallazgo 3.

## 2026-11-15 · etapa 19 · menor · `features/cash-registers/context/pos-cash-shift-context.tsx` (`closedElsewhere` solo como aviso en memoria)

**Qué:** el conteo y el retiro de un cierre encolado que encontraba el turno ya cerrado por otra persona solo quedaban en un `toast`; se perdían al recargar.
**Por qué no bloquea / qué se decidió:** ✅ Horacio, 2026-11-15: opción (b), sin cambios en el servidor ni en el historial de actividad.
**Estado:** resuelto en la etapa 19 (corrección de la revisión 2): el cierre queda en la cola en `requires_review` con un error propio (`CASH_SHIFT_CLOSE_SUPERSEDED_ERROR`); el panel muestra "No se registró: otra persona ya había cerrado este turno. Tu conteo fue X (retiro Y)…", solo con "Quitar". En revisión no frena nada, no oculta el turno (`listQueuedCashShiftCloseKeys` lo saltea) ni frena la apertura en el diálogo. El `toast` sigue, ya sin quedar fijo.
**Fuente:** reviews/stage-19-code-review-2.md, hallazgo 4.

## 2026-11-15 · etapa 19 · menor · `features/cash-registers/services/create-cash-movement.service.ts` (movimiento sin conexión: duplicado, relojes, etiqueta)

**Qué:** (1) el duplicado se buscaba después de decidir si el movimiento era tardío, así que uno ya grabado cuyo turno se cerró después iba a revisión; (2) el movimiento tardío salía con `recordedAfterReveal: true` si el turno se había revelado; (3) `createdAt` es la hora del dispositivo y el `closedAt` de un cierre en línea la del servidor.
**Por qué no bloquea / qué se decidió:** (1) y (2) se corrigen; (3) queda como riesgo.
**Estado:** (1) y (2) resueltos en la etapa 19 (corrección de la revisión 2): el duplicado se busca antes y el tardío se graba con `recordedAfterReveal: false`. (3) aceptado así (riesgo anotado en 4.16): con el reloj del dispositivo adelantado, un movimiento hecho antes del cierre de un supervisor puede quedar "después" y va a revisión; no se pierde plata, el cajero lo ve en la cola.
**Fuente:** reviews/stage-19-code-review-2.md, hallazgo 5.

## 2026-11-15 · etapa 19 · menor · `features/cash-registers/components/admin/cash-shift-detail.tsx`, `messages/*.json` (nombre del movimiento tardío y texto del aviso)

**Qué:** el detalle distinguía el movimiento tardío por `!orderId` (una regla no escrita) y el aviso `LATE_ADJUSTMENT` de toda venta tardía pasó a decir "una venta sin conexión o un movimiento de caja".
**Por qué no bloquea / qué se decidió:** se corrige en la misma etapa.
**Estado:** resuelto en la etapa 19 (corrección de la revisión 2): el detalle trae `cashMovementId` y lo usa; el aviso del movimiento tardío manda `adjustmentKind: 'LATE_OFFLINE_MOVEMENT'` (`LATE_OFFLINE_MOVEMENT_ALERT_KIND`, sin migración: es texto libre del payload) con su propia rama en el texto, y el de las ventas tardías volvió al de `dev`.
**Fuente:** reviews/stage-19-code-review-2.md, hallazgo 6.

## 2026-11-15 · etapa 19 · menor · `features/cash-registers/services/correct-cash-shift-count.service.ts` ("Corregir conteo" de un `CONFLICT` cerrado)

**Qué:** el servicio rechazaba corregir el conteo de un `CONFLICT` cerrado (`SHIFT_NOT_CLOSED`) y el detalle escondía el botón; con el hallazgo 2 ese turno entra al historial y al balance como cualquier otro.
**Por qué no bloquea / qué se decidió:** se corrige en la misma etapa.
**Estado:** resuelto en la etapa 19 (corrección de la revisión 2): el servicio lee `closedAt` con `withConflictClosedAtData` después del mismo bloqueo del turno (tienda → turno `NO KEY UPDATE`, sin consultas nuevas para un `CLOSED`) y decide con `isCashShiftClosed`; el botón del detalle depende de `isClosed`.
**Fuente:** reviews/stage-19-code-review-2.md, hallazgo 7.

## 2026-11-15 · etapa 19 · menor · `features/cash-registers/components/admin/cash-shift-detail.tsx:64` (detalle de un `CONFLICT` cerrado)

**Qué:** `isClosed = detail.status === 'CLOSED'`. Un turno `CONFLICT` ya cerrado (conserva su estado) se muestra en el detalle como si siguiera abierto: sin la tarjeta de ajustes posteriores ni lo demás que depende de `isClosed`. Ahora un `CONFLICT` cerrado puede tener ajustes (MP, decisión 3; venta o movimiento tardío).
**Por qué no bloquea / qué se decidió:** visto en la corrección de la revisión 1 de la etapa 19, fuera de lo que pedía el informe. Solo pasa en tiendas con la bandera y con choques sin conexión. Propuesta: usar `isCashShiftClosed` (`utils/is-cash-shift-still-open.ts`) con `closedAt` del detalle.
**Estado:** resuelto en la etapa 19 (2026-11-15, misma corrección, a pedido del coordinador): `isClosed = isCashShiftClosed(detail)`. "Corregir conteo" sigue solo para `CLOSED`, porque `correctCashShiftCountService` rechaza un `CONFLICT` cerrado (`SHIFT_NOT_CLOSED`); corregir el conteo de un `CONFLICT` cerrado queda sin resolver. Actualización (corrección de la revisión 2): "Corregir conteo" también para un `CONFLICT` cerrado (ver la entrada de arriba, hallazgo 7).
**Fuente:** corrección de `reviews/stage-19-code-review-1.md` (implementador).

## 2026-11-15 · etapa 19 · menor · `features/cash-registers/services/void-cash-movement.service.ts:51-52` (anular un movimiento de un `CONFLICT`)

**Qué:** anular un movimiento rechaza cualquier turno que no sea `OPEN` o `CLOSED` ("A CONFLICT shift never has movements"). Desde la etapa 19 un turno `CONFLICT` sí tiene movimientos (los del dispositivo que chocó, P2 (a)), así que no se pueden anular ni con el turno sin cerrar ni cerrado.
**Por qué no bloquea / qué se decidió:** visto en la misma corrección, fuera de lo que pedía el informe. En el POS, los movimientos de un turno local (`local:`) ya no muestran "Anular"; desde el detalle del turno, un supervisor recibe `CASH_SHIFT_NOT_OPEN`. Propuesta: tratar un `CONFLICT` sin cerrar como `OPEN` y uno cerrado como `CLOSED` (`isCashShiftStillOpen` + `withConflictClosedAtData`).
**Estado:** resuelto en la etapa 19 (2026-11-15, misma corrección, a pedido del coordinador): `voidCashMovementService` lee `closedAt` de un `CONFLICT` con `withConflictClosedAtData` bajo el `SHARE` del turno (mismo orden de bloqueos) y decide con `isCashShiftStillOpen`: sin cerrar, como `OPEN`; cerrado, como `CLOSED` (solo supervisor, con ajuste `MOVEMENT_VOIDED`).
**Fuente:** corrección de `reviews/stage-19-code-review-1.md` (implementador).

## 2026-11-15 · etapa 19 · menor · `features/sales/hooks/use-offline-order-sync.ts:320` ("Quitar" una operación de caja)

**Qué:** "Quitar" una operación de turno en revisión la borra del dispositivo sin dejar nada en el servidor. Descartar una venta, en cambio, pasa por `discardOfflineSaleAction`, que lo anota en el historial de actividad. Quitar un movimiento o un cierre es plata que se movió y no queda registrada en ningún lado.
**Por qué no bloquea / qué se decidió:** no se corrige en esta etapa (coordinador, 2026-11-15). Solo en tiendas con la bandera, y solo lo que el cajero decide quitar a mano después de que el servidor lo rechazó. Propuesta: anotar el descarte en el historial, como las ventas.
**Estado:** aceptado así por ahora.
**Fuente:** reviews/stage-19-code-review-1.md, hallazgo 8.

## 2026-11-15 · etapa 19 · menor · `features/cash-registers/data/cash-movement.data.ts:75` (idempotencia del movimiento sin `navigator.locks`)

**Qué:** la idempotencia del movimiento sin conexión depende del lock entre pestañas. Sin `navigator.locks` (Safari < 15.4), dos pestañas pueden subir el mismo movimiento a la vez: las dos tienen el turno en `SHARE`, ninguna ve el duplicado y las dos insertan.
**Por qué no bloquea / qué se decidió:** no se corrige en esta etapa (coordinador, 2026-11-15). Hace falta un navegador viejo, dos pestañas del POS abiertas y la misma ronda a la vez. Propuesta: un `pg_advisory_xact_lock` sobre `shiftId + createdAt` antes de buscar el duplicado.
**Estado:** aceptado así por ahora.
**Fuente:** reviews/stage-19-code-review-1.md, hallazgo 7.

## 2026-11-15 · etapa 19 · menor · `features/sales/data/pending-orders-queue.data.ts` (pestaña con el código viejo)

**Qué:** una pestaña que quedó abierta con el código anterior al despliegue lee las filas nuevas (`kind: 'cash-shift-operation'`) con su `listPendingOrders` sin filtro: las cuenta como ventas en el cartel, su drawer revienta al abrirse (`order.orderData.expectedTotal`) y las intenta subir como venta; la excepción las deja `failed` con espera, y eso demora la subida en la pestaña nueva según `nextRetryAt`.
**Por qué no bloquea / qué se decidió:** no se corrige en esta etapa (coordinador, 2026-11-15); queda como riesgo en el spec (4.16). Solo en tiendas con la bandera, en el mismo dispositivo y con las dos pestañas abiertas; no escribe nada malo en el servidor y se resuelve recargando la pestaña vieja. Propuesta si se quiere evitar del todo: una base IndexedDB aparte (otro nombre, versión 1) con el mismo lock entre pestañas.
**Estado:** aceptado así (riesgo anotado).
**Fuente:** reviews/stage-19-code-review-1.md, hallazgo 3.

## 2026-11-13 · etapa 8b · menor · pendiente para la etapa 19 · `features/cash-registers/data/record-mp-reversal-adjustment.data.ts` (turno `CONFLICT`)

**Qué:** el helper de `MP_REVERSAL` solo escribía el ajuste si el turno estaba `CLOSED`; un reembolso de MP de un pago de un turno `CONFLICT` ya cerrado no dejaba ajuste (estaba anotado en "Lo que cambió al implementar", etapa 8b, no acá).
**Por qué no bloquea / qué se decidió:** nada escribía `CONFLICT` hasta la etapa 19. Decidido 2026-11-15 (Horacio, spec 4.16): deja su ajuste igual que un turno `CLOSED`.
**Estado:** resuelto en la etapa 19 (2026-11-15): el helper escribe si el turno no sigue abierto (`isCashShiftStillOpen`: un `CONFLICT` con `closedAt` cuenta como cerrado; `closedAt` lo lee `withConflictClosedAtData`, solo para un `CONFLICT`).
**Fuente:** spec, "Lo que cambió al implementar", etapa 8b; decisión 3 de Horacio al arrancar la etapa 19.

## 2026-11-15 · etapa 18 · menor · `features/cash-registers/utils/is-store-receipt-url.ts:28-33`

**Qué:** una barra codificada (`.../receipts/<storeId>/..%2F<otra>%2Fx.jpg`) pasa la validación de la URL del comprobante, porque `new URL` no decodifica `%2F`.
**Por qué no bloquea / qué se decidió:** solo lo puede hacer alguien con `can_view_reports` en esa tienda mandando la URL directo a la acción; Storage busca el nombre literal (la foto queda rota), el nombre del archivo ajeno no se puede adivinar y esa URL nunca se usa para borrar. Propuesta: rechazar si el `pathname` tiene `%`.
**Estado:** abierto.
**Fuente:** reviews/stage-18-code-review-2.md, hallazgo 1.

## 2026-11-15 · etapa 18 · menor · `features/cash-registers/components/balance/store-expense-dialog.tsx:59,167`

**Qué:** `max={today}` del campo de fecha se calcula al montar el diálogo; si queda abierto pasada la medianoche, no deja elegir el día nuevo.
**Por qué no bloquea / qué se decidió:** el servidor valida con la fecha del momento en cada envío, así que nunca acepta una fecha futura. Propuesta: calcular `max` en cada render.
**Estado:** abierto.
**Fuente:** reviews/stage-18-code-review-2.md, hallazgo 2.

## 2026-11-15 · etapa 18 · menor · `features/global/constants/media.constants.ts:112`

**Qué:** la regla `receipt: 'store'` alcanza a cualquier empleado de la tienda: uno sin `can_view_reports` puede subir a la carpeta de comprobantes y borrar el comprobante de un gasto ya registrado si conoce la URL (hallazgo 3 de la revisión 1).
**Por qué no bloquea / qué se decidió:** cumple lo que pide 4.15 ("chequear el acceso a la tienda") y es la misma regla que las fotos de producto. La URL solo se ve en el Balance, que exige el permiso, y el nombre del archivo no se puede adivinar (marca de tiempo y `nanoid`). Si más adelante el comprobante tiene que valer como prueba, que no se pueda borrar después de registrado (una regla con permiso, o borrado solo desde el servidor). No se corrige en esta etapa (coordinador, 2026-11-15).
**Estado:** abierto.
**Fuente:** reviews/stage-18-code-review-1.md, hallazgo 3.

## 2026-11-15 · etapa 18 · menor · `features/cash-registers/schemas/store-expense.schema.ts:16-19`

**Qué:** octava copia de `hasAtMostTwoDecimals` (también en `schemas/cash-movement.schema.ts:12`, `close-cash-shift.schema.ts:8`, `register-cash-between-shifts.schema.ts:7`, entre otros) (hallazgo 5 de la revisión 1).
**Por qué no bloquea / qué se decidió:** es deuda que ya existía y la etapa sigue el patrón. Propuesta: en otra rama, llevarla a `features/cash-registers/utils/` y que la importen todos los esquemas. No se corrige en esta etapa (coordinador, 2026-11-15).
**Estado:** abierto.
**Fuente:** reviews/stage-18-code-review-1.md, hallazgo 5.

## 2026-11-15 · etapa 17 · menor · `features/cash-registers/utils/build-balance-csv.ts:82-84`

**Qué:** una fila de diferencias con todos sus turnos sin conteo sale en el CSV con `0,00` en "Diferencia al cierre" y "Diferencia explicada"; la pantalla muestra "—" (hallazgo 4 de la revisión 1). Para el contador, `0,00` se lee como un cierre perfecto.
**Por qué no bloquea / qué se decidió:** la cantidad de turnos va al lado y el caso es raro (cerrar sin conteo). Propuesta: escribir una celda vacía cuando `uncountedShifts === shiftsCount`, como la pantalla. Una línea.
**Estado:** resuelto en la corrección de los tests vuelta 1 de la etapa 17 (2026-11-15, `reviews/stage-17-tests-1.md`, hallazgo 2): `buildBalanceCsv` deja vacías "Diferencia al cierre" y "Diferencia explicada" cuando todos los turnos de la fila son sin conteo; los ajustes posteriores se siguen escribiendo, como en la pantalla.
**Fuente:** reviews/stage-17-code-review-2.md, hallazgo 1.

## 2026-11-15 · etapa 17 · menor · `features/cash-registers/utils/summarize-balance-flow.ts:184-186`

**Qué:** un turno cerrado sin conteo y corregido después tiene `closingDifference = null` pero `explainedDifference` con valor: no cuenta como "sin conteo" y suma 0 a "Diferencia al cierre". Si es el único turno de la fila, el balance muestra "$0" en esa columna, mientras el historial (`cash-shift-history-row.tsx:27`) dice "sin conteo".
**Por qué no bloquea / qué se decidió:** la diferencia explicada, que es la que importa, sale bien. Propuesta: contar aparte los turnos sin conteo al cierre (`closingDifference === null`) y mostrar "—" en esa columna cuando son todos.
**Estado:** abierto.
**Fuente:** reviews/stage-17-code-review-2.md, hallazgo 2.

## 2026-11-15 · etapa 17 · menor · `features/cash-registers/data/{get-cash-registers-screen,get-cash-shift-detail,get-cash-shift-receipt,list-stale-cash-shifts}.data.ts`

**Qué:** quedan cuatro copias de la búsqueda de nombres de cajeros (`prisma.user.findMany` → nombre o `null` si está anonimizado) que podrían usar `getCashierNamesData` (`data/get-cashier-names.data.ts`, etapa 17). Hay una quinta en `features/sales/data/get-order-detail.data.ts:122`.
**Por qué no bloquea / qué se decidió:** son de otras etapas y funcionan igual. Al cambiarlas, revisar si alguna corre dentro de un `tx` (la función nueva usa `prisma` directo).
**Estado:** abierto.
**Fuente:** reviews/stage-17-code-review-2.md, hallazgo 3.

## 2026-11-15 · etapa 17 · menor · `features/cash-registers/components/balance/balance-csv-export-button.tsx:28-45`

**Qué:** un filtro con un id que no está entre las opciones sale en el CSV tal cual (el id). Pasa con un id escrito a mano o con una sucursal borrada (`getStoreBranchesData` no trae las borradas, pero los datos del balance sí filtran por ella).
**Por qué no bloquea / qué se decidió:** no filtra datos de otra tienda (todo filtra por `storeId`) y por la interfaz no se llega. Aceptado así.
**Estado:** aceptado así.
**Fuente:** reviews/stage-17-code-review-2.md, hallazgo 4.

## 2026-11-15 · etapa 17 · menor · `features/cash-registers/utils/build-balance-csv.ts:2`, `components/balance/balance-csv-export-button.tsx:11`

**Qué:** el balance arma y baja el CSV con `buildCsvText` y `downloadCsvFile` de `features/product-import` (R-17, zona de Arturo). Si esa parte cambia el delimitador o la codificación para el importador, el CSV del balance cambia sin que nadie lo note.
**Por qué no bloquea / qué se decidió:** reusar es lo correcto y hoy el formato es el que sirve (`;`, `sep=;`, Windows-1252). Horacio (2026-11-15): no se cambia en la etapa 17. Propuesta para un PR chico, avisándole a Arturo: mover `buildCsvText`, `downloadCsvFile` y `encodeWindows1252` a `features/global/utils/csv/`.
**Estado:** abierto.
**Fuente:** reviews/stage-17-code-review-1.md, hallazgo 5.

## 2026-11-15 · etapa 17 · menor · `features/cash-registers/utils/summarize-balance-flow.ts:46`

**Qué:** una devolución `CASH_DRAWER` sin `cashShiftId` (el dueño sin turno, "Queda sin caja", 6.2) se suma a "Efectivo de la caja" aunque no salió de ningún cajón. Con el filtro de caja no aparece; sin filtro se mezcla con las de caja.
**Por qué no bloquea / qué se decidió:** respeta la lista de medios de 4.14, no es un desvío del plan. Horacio (2026-11-15): no se corrige en la etapa 17. Si hace falta, distinguirlo como "Efectivo, sin caja" (otro medio o una nota con la cantidad).
**Estado:** aceptado así.
**Fuente:** reviews/stage-17-code-review-1.md, hallazgo 7.

## 2026-11-14 · etapa 13 · menor (criterio) · `features/cash-registers/services/get-cash-shift-detail.service.ts`, `components/admin/cash-shift-detail.tsx`

**Qué:** un cajero con cierre ciego que entra por URL al detalle de su turno abierto ve cada pago con su método y su monto, y la apertura: sumando los pagos en efectivo, la apertura y los movimientos reconstruye el esperado que el cierre ciego le esconde (§4.4). El cajón y el widget del POS ya muestran cada venta con su monto (etapa 12), pero acá los pagos vienen separados por método.
**Por qué no bloquea / qué se decidió:** ✅ Horacio (2026-11-14), opción (c): solo el dueño y quien tiene `can_supervise_cash_registers` ven el detalle de un turno, abierto o cerrado. Cualquier otro, incluido el cajero de su propio turno abierto, recibe "no encontrado" (`getCashShiftDetailService` devuelve `null`). El cajero tiene el POS mientras el turno está abierto y el ticket al cerrarlo.
**Estado:** resuelto en la corrección de la etapa 13 (2026-11-14).
**Fuente:** reviews/stage-13-code-review-1.md, hallazgo 7.

## 2026-11-14 · etapa 13 · menor (pendiente) · `features/cash-registers/components/admin/cash-shift-detail.tsx`

**Qué:** los movimientos del detalle no tienen "Anular" (6.3 no lo pide; decisión del coordinador). Anular un movimiento de un turno cerrado (supervisor, ajuste `MOVEMENT_VOIDED`) existe en el servidor desde la 8a pero no tiene ningún lugar en la interfaz. Tampoco hay "Cerrar turno" desde el detalle de un turno abierto (sí desde la fila de la caja y la tarjeta de más de 24 h).
**Por qué no bloquea / qué se decidió:** fuera del alcance de la etapa 13.
**Estado:** abierto (para una etapa posterior)
**Fuente:** reviews/stage-13-code-review-1.md, hallazgo 6.

## 2026-11-14 · etapa 13 · menor · `features/cash-registers/hooks/use-cash-shift-close-source.ts`, `types/cash-registers.types.ts`, data de la etapa

**Qué:** (1) `useCashShiftCloseSource` (pide un turno ajeno por id) y `useCloseCashShiftSource` (elige el contexto montado) tienen nombres casi iguales; conviene renombrar el primero (por ejemplo `useForeignCashShiftForClose`). (2) `openShift.id` y varias props de la pantalla quedaron opcionales solo para no romper `cash-registers-screen.test.tsx`; el tester debería actualizar los fixtures y volverlas requeridas. (3) Crear o anular un movimiento y cambiar o anular un pago no revalidan el detalle del turno (impacto bajo: la página es dinámica). (4) La lectura de nombres de usuario (`isAnonymized ? null : displayName ?? username`) está copiada en seis archivos de `features/cash-registers/data/`. (5) Los filtros de sucursal y caja del historial solo ofrecen las activas.
**Por qué no bloquea / qué se decidió:** nada de esto cambia un resultado. En la corrección de la etapa 13 (2026-11-14): (1) el hook se renombró a `useForeignCashShiftForClose` (`hooks/use-foreign-cash-shift-for-close.ts`, tipos `UseForeignCashShiftForCloseResult` y `ForeignCashShiftForCloseStatus`); (2) `openShift.id`, `subdomain`, `staleShifts`, `cashiers` y `onCloseShift` volvieron a ser requeridos, y los fixtures de `cash-registers-screen.test.tsx` se completaron solo con datos para que compile. (3), (4) y (5) quedan así, anotados.
**Estado:** (1) y (2) resueltos en la corrección de la etapa 13 (2026-11-14); (3), (4) y (5) aceptados así.
**Fuente:** reviews/stage-13-code-review-1.md, hallazgos 1 a 5.

## 2026-11-13 · etapa 14b · importante · `features/stores/actions/delete-branch.action.ts:94`, `transfer-main-and-delete-branch.action.ts:88`

**Qué:** las dos acciones ahora archivan las cajas de la sucursal y no revalidan la pantalla de Cajas (`CASH_REGISTERS_SCREEN_ROUTE_PATTERN`). La pantalla puede mostrar la sucursal archivada hasta que alguien recargue.
**Qué se decidió:** va en esta etapa (decisión del coordinador, igual que en la 14a): `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')` al lado del `revalidatePath` existente, sin condición.
**Estado:** RESUELTO (verificado el 2026-11-18): las dos acciones hacen `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')` (`delete-branch.action.ts:96`, `transfer-main-and-delete-branch.action.ts:90`).
**Fuente:** `reviews/stage-14b-code-review-1.md`, hallazgo 1.

## 2026-11-13 · etapa 14b · menor · `features/cash-registers/services/auto-close-store-cash-shifts.service.ts:29`

**Qué:** `listOpenCashShiftsOfStoreData` está fuera del `try`: si falla, corta el cron entero de tiendas abandonadas. Se suma al problema que el cron ya tenía (`docs/store-delete.md`, hallazgo 98).
**Por qué no bloquea:** solo corre para tiendas con la bandera, y la tienda se reintenta en la próxima corrida.
**Estado:** abierto.
**Fuente:** `reviews/stage-14b-code-review-1.md`, hallazgo 2.

## 2026-11-13 · etapa 14b · menor · opciones de transacción y `lock_timeout` de los servicios de tiendas

**Qué:** cerrar tienda y la transacción de la tienda del cierre automático no usan `STOCK_TRANSACTION_OPTIONS`, y ninguno de los cuatro servicios de tiendas corre `SET LOCAL lock_timeout = '10s'`, que 4.0 pide para todas las filas de su tabla. El JSDoc de `cash-locks.data.ts:79-81` sigue diciendo que todas lo hacen.
**Por qué no bloquea:** `lib/prisma.ts` ya pone 10 s en toda conexión, y los dos caminos con la tienda en `FOR UPDATE` conviene que sigan cortos. Anotado en "Lo que cambió al implementar". Queda por confirmar, fuera de esta etapa, que los 10 s de `lib/prisma.ts` se aplican si la conexión real pasa por un pooler.
**Estado:** RESUELTO el 2026-11-18 en `fix/store-lifecycle-lock-timeout`: la medición contra el pooler real mostró que los 10 s de `lib/prisma.ts` NO se aplican (ver la entrada del pooler), así que los cuatro servicios de tiendas ahora abren con `SET LOCAL lock_timeout = '10s'` y sus tests de orden lo esperan. Siguen sin `STOCK_TRANSACTION_OPTIONS` cerrar tienda y el cierre automático (Prisma los corta a los 5 s, a propósito: conviene que sigan cortos).
**Fuente:** `reviews/stage-14b-code-review-1.md`, hallazgos 3 y 4.

## 2026-11-13 · etapa 14b · menor · pendiente para la etapa 13 · textos "Cerralos desde el POS"

**Qué:** `errors.branch.hasOpenCashShifts`, `errors.store.hasOpenCashShifts` y `cashBlockerOpenShifts` mandan a cerrar los turnos desde el POS, pero ahí cada uno cierra solo el suyo. El dueño no puede cerrar un turno ajeno hasta la etapa 13.
**Por qué no bloquea:** el mensaje dice cómo se resuelve; falta nombrar la pantalla de Cajas cuando exista esa acción.
**Estado:** resuelto en la etapa 13 (2026-11-15, Horacio): los tres textos (es y en) nombran también Operaciones › Cajas, para dueño y supervisores.
**Fuente:** `reviews/stage-14b-code-review-1.md`, hallazgo 6.

## 2026-11-13 · etapa 14b · menor · pendiente para la etapa 19 · turnos `CONFLICT`

**Qué:** `hasOpenCashShiftsData` y `getBranchCashBlockersData` miran solo `status = OPEN`. Un turno `CONFLICT` no frena el archivado de la sucursal ni el cierre de la tienda.
**Por qué no bloquea:** nada escribe `CONFLICT` hasta la etapa 19.
**Estado:** resuelto en la etapa 19 (2026-11-15): `hasOpenCashShiftsData`, `getBranchCashBlockersData` y `listOpenCashShiftsOfStoreData` usan `STILL_OPEN_CASH_SHIFT_WHERE` (`OPEN`, o `CONFLICT` sin `closedAt`), y `autoCloseCashShiftService` cierra también un `CONFLICT` sin cerrar (sin tocar `lastClosedCash`). Decidido el mismo día por Horacio (spec 4.16).
**Fuente:** `reviews/stage-14b-code-review-1.md`, hallazgo 9.

## 2026-11-13 · etapa 14b · menor · pendiente para la etapa 15 · aviso del cierre automático de tienda

**Qué:** el cierre automático de una tienda abandonada emite `SHIFT_AUTO_CLOSED` por cada turno, con el dueño (ya anonimizado) como actor, segundos antes de cerrar la tienda. Hoy solo escribe en el historial.
**Por qué no bloquea:** hasta la etapa 15 no hay notificaciones ni mail. Esa etapa decide si `AUTO_STORE_CLOSED` avisa a alguien.
**Estado:** abierto, para la etapa 15.
**Fuente:** `reviews/stage-14b-code-review-1.md`, hallazgo 10.

## 2026-11-13 · etapa 14b · menor · `action-wrapper.ts:77`, `get-branch-cash-blockers.action.ts:32`, `delete-branch-dialog.tsx`

**Qué:** (1) la clave de bloqueo vencido de toda la app se llama `errors.cashRegisters.busy`; (2) la acción del aviso previo no pide `can_manage_branches`, igual que sus hermanas; (3) tres bloques `Item` repetidos en el paso nuevo del diálogo.
**Por qué no bloquea:** el texto es neutro, la acción devuelve tres booleanos sin montos y verifica tienda y sucursal, y lo tercero es de prolijidad.
**Estado:** abierto.
**Fuente:** `reviews/stage-14b-code-review-1.md`, hallazgos 5, 7 y 8.

## 2026-11-14 · etapa 12 · bloqueante · `features/sales/hooks/use-pos-last-orders.ts`, `features/sales/hooks/use-pos-last-orders-drawer.ts`

**Qué:** después de una venta encolada (sin conexión o sin respuesta del servidor), `POS_SALE_COMPLETED_EVENT` hacía que el widget y el cajón llamaran a la acción de servidor dentro de `startTransition` sin `catch`. Sin red la acción rechazaba, React mandaba el error al `error.tsx` y el POS quedaba tapado justo después de cobrar sin conexión.
**Qué se decidió:** los dos hooks atrapan el rechazo y, si el pedido falla, conservan las filas que había; el `onSuccess` del checkout dispara el evento solo para una venta que creó el servidor (con `result`), la encolada recarga cuando la sincronización la sube. Detalle en el spec, "Lo que cambió al implementar", etapa 12.
**Estado:** resuelto en la corrección de la etapa 12 (2026-11-14).
**Fuente:** reviews/stage-12-code-review-1.md

## 2026-11-14 · etapa 12 · menor · `features/cash-registers/components/print/cash-shift-receipt.tsx`

**Qué:** el ticket no muestra cuántas ventas tuvo el turno (S12, "ventas y cobros por método").
**Qué se decidió:** ✅ Horacio (2026-11-14): no hace falta, "ventas y cobros por método" es lo cobrado por método.
**Estado:** aceptado así.
**Fuente:** reviews/stage-12-code-review-1.md

## 2026-11-14 · etapa 12 · menor · `features/cash-registers/utils/format-receipt-date-time.ts`

**Qué:** copiaba las opciones de `formatShiftOpenedAt` con `year` de más.
**Qué se decidió:** comparten `SHIFT_DATE_TIME_OPTIONS` (exportado de `format-shift-opened-at.ts`).
**Estado:** resuelto en la corrección de la etapa 12 (2026-11-14).
**Fuente:** reviews/stage-12-code-review-1.md

## 2026-11-13 · etapa 12 · importante · `__tests__/features/sales/actions/get-last-orders-for-drawer.action.test.ts:27-31`

**Qué:** el test arma su "hoy" con `new Date().setHours(0, 0, 0, 0)` en el proceso del test, que Bun corre en UTC: es la misma cuenta que hacía el servidor y que era la causa de R-11. Con el cajón contando desde la medianoche argentina, el caso "excludes yesterday" falla entre las 21:00 y las 24:00 (hora argentina): su orden "de ayer" (un segundo antes de la medianoche UTC) para Argentina es de hoy. Fuera de ese horario pasa. `tsc` no se rompe (la firma de la acción no cambió), así que no se tocó.
**Qué se propone:** que el tester arme `todayStart` con `startOfArgentineToday()` (o `startOfDayInTimeZone(formatDateInTimeZone(new Date()))`) y sume el caso de la orden de las 23:30 del día anterior (hora argentina) que no aparece.
**Estado:** resuelto por el tester de la etapa 12 (2026-11-14, `reviews/stage-12-tests-1.md`): `todayStart` sale de `startOfArgentineToday()`, se mockea `getPosOrdersScopeData` y se suman la orden de las 23:30 del día anterior y dos casos con el reloj fijo (22:30 y 02:00, hora argentina). Pasa a cualquier hora.
**Fuente:** implementación de la etapa 12.

## 2026-11-13 · etapa 12 · menor · `features/sales/utils/receipt-format.ts:9-17` (fuera de cajas)

**Qué:** `fmtReceiptDate` formatea con `toLocaleString('es-AR', …)` sin `timeZone`. Los comprobantes de orden y de devolución se arman en el servidor (UTC), así que en producción imprimen la fecha y la hora en UTC: 3 horas más, y después de las 21:00 el día siguiente. El ticket de cierre de caja no lo usa (tiene `formatReceiptDateTime`, con la zona fija).
**Qué se propone:** sumar `timeZone: DEFAULT_TIME_ZONE` en `fmtReceiptDate`, como `formatShiftOpenedAt` y `formatOrderDate`. Es de ventas, no de esta etapa: no se tocó.
**Estado:** abierto.
**Fuente:** implementación de la etapa 12.

## 2026-11-13 · fuera de cajas · menor · `expect(...).rejects` con servicios de tiendas

**Qué:** `await expect(createBranchService(...)).rejects.toThrow(...)` (y lo mismo con `createStoreService`) tarda los 2 s de `maxWait` de Prisma y falla con "Transaction API error: Unable to start a transaction in the given time" en vez del error que lanzó el servicio. La misma llamada con `try/catch` responde en unos 15 ms con el error correcto. No pasa con las transacciones de empleados (usan `STOCK_TRANSACTION_OPTIONS`). Causa de fondo sin determinar.
**Qué se decidió:** el ayudante `__tests__/helpers/expect-rejection.ts` usa `try/catch` y lo usan los dbtests reescritos. Si alguien escribe un test nuevo contra esos servicios con `.rejects` y ve ese error, es esto.
**Estado:** aceptado así. Falta entender por qué (¿Bun, Prisma 7 con el adaptador `pg`, o las opciones por defecto de la transacción?).
**Fuente:** `fix/stale-db-tests-stores`.

## 2026-11-13 · fuera de cajas · menor · otros dbtests de tiendas que fallan

**Qué:** al correr `bun run test:db features/stores` fallan 5 archivos que no son de cajas ni estaban en la lista original: `actions.dbtest.ts`, `branch-payment-methods.data.dbtest.ts`, `branch-payment-methods.integration.dbtest.ts`, `models.dbtest.ts` y `models/branch-payment-method.dbtest.ts` (uno o dos casos cada uno: unicidad de subdominio, unicidad de método de pago por sucursal, validación de `surchargeRate`, errores de `getStoreBySubdomainAction`). No tocan lo que hace la 14b.
**Estado:** abierto. Candidatos a otra tanda de `fix/stale-db-tests-*`, de a uno, con la base local.
**Fuente:** `fix/stale-db-tests-stores`.

## 2026-11-13 · fuera de cajas · menor · la verificación de dueño de `createBranchAction` no tiene test

**Qué:** al sacar del `dbtest` el caso "sucursal en una tienda ajena" (el servicio ya no lo verifica), no queda ningún test que cubra `requireStoreAccessForAction(storeId, userId, 'can_manage_branches')` en `createBranchAction`: no hay tests de esa acción.
**Estado:** abierto. Un test de la acción con la sesión simulada lo cerraría.
**Fuente:** `fix/stale-db-tests-stores`.

---

## 2026-11-13 · etapa 14a · menor (anterior a la etapa) · `features/employees/components/employee-row-actions.tsx`

**Qué:** el botón "Renunciar al equipo" solo está en la pantalla de Empleados, que exige `can_manage_employees`. Un empleado sin ese permiso no ve la pantalla ni el botón y no tiene otra forma de salir del equipo desde la interfaz. Se vio en la prueba manual de la 14a.
**Por qué no bloquea / qué se decidió:** es de antes de la etapa y no la toca el plan. Posible arreglo en una rama aparte: un acceso a "Salir de este equipo" en la tarjeta de la tienda de "Mis tiendas".
**Estado:** abierto. Confirmado otra vez a mano el 2026-11-14 (QA de la 14b): sin "Gestionar empleados" la tienda no muestra Empleados; con el permiso prestado, renunciar con turno abierto funciona (cierra el turno y libera la caja).
**Fuente:** `reviews/stage-14a-manual-1.md`, hallazgo 1.

## 2026-11-14 · fuera de cajas · importante · tests unitarios que ya fallaban en `dev`

**Qué:** `bun run test` da 14 archivos con fallos (28 tests): `storefront/server-actions`, `storefront/buyer-orders-data`, `buyer-data-exposure.integration`, `sale-events/*` (dos archivos), `sales/order-permission-gating`, `sales/refund-cancelled-order`, `sales/order-replay-side-effects`, `sales/pickup-branch-stock.integration`, `sales/unpaid-handover.integration`, `product-expiry` (dos archivos) y `stores/branch-payment-methods*` (dos archivos). La mayoría son `expect(result.hasError).toBe(false)` que recibe `true`.
**Por qué no es de la 14b:** al apilar todo el trabajo de la 14b y correr esos archivos sobre `HEAD` limpio, siguen fallando 28 tests (mismos archivos). Los dos de `stores` también fallan con el `action-wrapper.ts` original. Ninguno toca cajas, empleados ni el borrado de sucursales o tiendas.
**Estado:** abierto. Los `*.integration.test.ts` corren contra la base real (ver memoria de la base compartida), así que parte puede ser de datos. Conviene una rama aparte para ponerlos al día.
**Fuente:** verificación final de la 14b, 2026-11-14.

## 2026-11-17 · etapa 16 · menor · textos · el diálogo de pagar promete un aviso que no llega si paga el dueño

**Qué:** `store.cashRegisters.supplierPayments.payDialog.morePaid` y `lessPaid` dicen "Se avisa al dueño" cuando el monto pagado difiere del asignado. Si quien paga es el propio dueño, el aviso nunca le llega (un aviso no va a quien hace la acción), así que el texto promete algo que no pasa. Cuando paga un cajero o un supervisor, es verdadero.
**Qué proponer:** "Queda registrada la diferencia", o no mostrar la frase al dueño. Va con la pasada de tono de textos.
**Estado:** abierto.
**Fuente:** `reviews/stage-16-tests-1.md`, hallazgo 1; visto en el diálogo durante `reviews/stage-16-manual-1.md`.

## 2026-11-17 · etapa 16 (hallado en la prueba manual) · menor · POS · el cartelito "Actualizar" se abre solo al abrir el panel del turno

**Qué:** cada vez que se abre el panel del turno (el costado derecho del POS), aparece abierto el cartelito "Actualizar" sobre el botón de actualizar. Es el botón que recibe el foco inicial al abrirse el panel, y el tooltip se muestra con el foco. Ya se veía en las capturas de la etapa 14b, así que no es de la etapa 16. Lo vio Arturo.
**Qué proponer:** que el foco inicial del panel vaya al panel o al botón de cerrar (o que el tooltip no se abra por foco programático). Va con la auditoría de interfaz de cajas.
**Estado:** abierto.
**Fuente:** QA manual de la etapa 16, 2026-11-17.

## 2026-11-17 · etapa 16 (hallado en la prueba manual) · menor · Historial de actividad · los pagos a proveedor se ven sin montos

**Qué:** el Historial de la tienda registra "Pago a proveedor asignado", "corregido" y los demás con el usuario y la hora, pero al expandir una fila solo muestra "CAJA" y el identificador de la caja. No muestra los montos ni el antes y el después de una corrección.
**Por qué no bloquea:** `fireLog` guarda el evento con la entidad, igual que los demás eventos de cajas; los tests prueban lo que se guarda.
**Qué proponer:** mostrar el nombre de la caja y los montos relevantes en el detalle, para todos los eventos de cajas, en una rama de Historial.
**Estado:** abierto.
**Fuente:** QA manual de la etapa 16, 2026-11-17.

## 2026-11-17 · etapa 16 · menor · convenciones · `hasAtMostTwoDecimals` copiada por octava vez

**Qué:** la función `hasAtMostTwoDecimals` está copiada en `features/cash-registers/schemas/supplier-payment.schema.ts:7` y en `cash-movement.schema.ts:12`, más seis archivos más. Es el patrón del repo: cada esquema trae su copia.
**Por qué no bloquea:** no cambia el comportamiento.
**Qué proponer:** moverla a `utils/` (o a `features/global/utils/`) en la pasada de convenciones (`refactor/conventions-audit`).
**Estado:** abierto.
**Fuente:** `reviews/stage-16-code-review-1.md`, hallazgo 2.

## 2026-11-15 · etapa 15 (hallado en la prueba manual) · menor · `messages/*.json` · texto del aviso `OPENING_DIFFERENCE` ambiguo

**Qué:** el aviso de apertura con diferencia dice "Caja principal (Sucursal Principal) se abrió con una diferencia de -$ 750,00 respecto de lo que quedó en el cierre anterior (turno de altsu9ou1i9kn)". El nombre entre paréntesis es el de quien abre ahora (el cajero C), pero se puede leer como el cajero del turno anterior.
**Por qué no bloquea:** el aviso llega a quien corresponde con el monto correcto; solo es de redacción.
**Qué proponer:** decir "abierto por" o "turno nuevo de X". Va con la pasada de tono de textos de `agent-os/branch-plan.md` o con la 15 si se vuelve a tocar el archivo de textos.
**Estado:** abierto.
**Fuente:** QA manual de la etapa 15, 2026-11-15.

## 2026-11-15 · etapa 15 (hallado en la prueba manual) · importante · etapa 10 (cajas, POS) · los atajos de una letra del POS se comen letras del motivo en el diálogo de cierre

**Qué:** en el paso 3 del cierre de caja ("Motivo de la diferencia"), al escribir una `q` no entra en el texto y se abre el selector "Cambiar tienda" (atajo `Q`). En la captura 110 el motivo quedó "No se **ue** paso". Pasa con las demás letras de atajos del POS (`B`, `S`, `L`, `W`, `F`, `H`). El motivo se guarda con letras perdidas sin que el cajero lo note. Lo vio Arturo.
**Causa probable (leída en el código, sin probar el navegador):** `useKeyboardShortcuts` (`features/global/hooks/use-keyboard-shortcuts.ts`) apaga los atajos con la bandera `disabled`, y el POS solo la prende cuando está abierto el checkout (`features/sales/components/pos-page-content.tsx:294`: `disabled: isCheckoutOpen`). Los diálogos de cajas de las etapas 9 y 10 (abrir turno, cerrar, movimientos) no la prenden. Además, la guarda `enableOnFormTags: false` debería evitar el disparo dentro de un `textarea`, y acá no alcanzó: falta ver por qué (el campo del diálogo, o el foco).
**Qué proponer:** que `disabled` incluya el estado abierto de los diálogos de cajas, y revisar por qué la guarda de campos de formulario no frenó la `q` en ese textarea. Con un test de componente que escriba cada letra de atajo en el motivo y compruebe que el texto queda completo. Es de la etapa 10, que es de Horacio: avisarle.
**Estado:** RESUELTO en la etapa 16 (PR #550, `v0.107.20`): el POS apaga los atajos con cualquier diálogo de cajas abierto (`pos-page-content.tsx`), con test `pos-page-content-shortcuts.test.tsx`; confirmado en la prueba manual del paso 4 de la 16.
**Fuente:** QA manual de la etapa 15, 2026-11-15 (captura 110).

## 2026-11-15 · etapa 15 (hallado en la prueba manual) · menor · etapa 9 (cajas, POS) · skeletons de la barra de arriba del POS: no coinciden con lo que se carga

**Qué:** mientras carga la barra de arriba del POS, el skeleton muestra 4 piezas (un círculo y tres barras) para 5 elementos reales (selector de tienda, selector de sucursal, número de venta `#0025`, estado del turno y botón "Abrir caja"). Además la cantidad cambia mientras carga: empieza con 3, crece a 4 y baja a 2 cuando faltan los últimos elementos, así que la barra "salta". Lo vio Arturo (capturas 108 y 109).
**Dónde mirar:** cada pieza tiene su propio skeleton y se resuelve por separado: `features/sales/components/pos-store-selector.tsx:74`, `features/sales/components/pos-branch-selector.tsx:131` y `features/cash-registers/components/pos/pos-cash-shift-bar.tsx:37` (una sola barra de `h-5 w-24` mientras `status === 'loading'`; los demás elementos aparecen recién después).
**Qué proponer:** un solo skeleton de la barra entera con la forma final (cinco piezas), que se reemplace de una vez, o que cada pieza reserve su ancho. Va con la auditoría de skeletons que ya estaba anotada (memoria "auditoría de skeletons"), no con la etapa 15.
**Estado:** abierto.
**Fuente:** QA manual de la etapa 15, 2026-11-15.

## 2026-11-15 · etapa 15 (hallado en la prueba manual) · importante · ajeno a cajas · registro de cuenta: no se reenvía el mail de confirmación

**Qué:** al crear una cuenta nueva (un correo de Yopmail), el primer mail de confirmación llegó. Pidiendo otro enlace desde la pantalla de registro, nunca más llegó. Y volviendo a registrarse con el mismo correo, tampoco llegó ningún mail. Lo vio Arturo en la prueba de la etapa 15.
**Qué no se sabe:** no se miró el log del servidor ni el panel de Supabase en ese momento. Hipótesis a descartar, de la más a la menos probable: (1) el límite de envíos por hora de Supabase Auth para ese correo (o para el proyecto) se agotó y la app no lo muestra; (2) el registro con un correo ya existente-no confirmado no vuelve a mandar el mail (Supabase devuelve éxito sin enviar, por seguridad); (3) el botón "reenviar" llama a una acción que no reenvía. Conviene reproducirlo con otro correo y mirar `bun dev` y el panel de Auth antes de tocar código.
**Por qué no es de cajas:** es del flujo de registro (`features/auth`).
**Estado:** abierto.
**Fuente:** QA manual de la etapa 15, 2026-11-15.

## 2026-11-15 · etapa 15 (hallado en la prueba manual) · menor · ajeno a cajas · logo roto en el mail de confirmación (solo con Yopmail)

**Qué:** en el mail "Confirmá tu cuenta en Lanzate" visto en Yopmail, el logo se ve como imagen rota (en el encabezado y en el pie).
**Causa:** no es un error del mail: Yopmail bloquea las imágenes externas hasta que se toca "Show pictures". El logo se pide a `https://lanzate.app/brand/logo.png` (`BRAND_LOGO_URL`, siempre producción a propósito) y esa URL responde 200. En el mail de cierre de caja visto en el correo real el logo se ve bien, y en Gmail también (confirmado por Arturo el 2026-11-15): solo Yopmail lo bloquea.
**Estado:** no requiere acción. Se anota para que no se vuelva a investigar.
**Fuente:** QA manual de la etapa 15, 2026-11-15.

## 2026-11-15 · etapa 14b (pregunta 3 del informe) · importante · antes de la etapa 20 · `PRISMA_DATABASE_URL` es un pooler en modo transacción

**Qué:** `PRISMA_DATABASE_URL` apunta al pooler de Supabase (puerto 6543, `pgbouncer=true`), no a una conexión directa. Todos los bloqueos de cajas son por transacción (`SET LOCAL lock_timeout`, `pg_advisory_xact_lock`) y no se usa ningún bloqueo ni `SET` de sesión: eso funciona con un pooler en modo transacción. Lo que no se sabe es si el `lock_timeout=10s` que `lib/prisma.ts:16` pasa como opción de arranque de la conexión se aplica de verdad detrás del pooler; cajas no depende de eso (cada transacción hace su propio `SET LOCAL`), pero el comentario "todas las conexiones permiten 10 s" podría no valer en producción para el resto del código.
**Qué hacer:** antes de prender la bandera para todos (etapa 20), confirmar contra la conexión real, desde una transacción, que el `lock_timeout` vale lo esperado. No se prueba con SQL sobre la base de producción desde las pruebas manuales: lo hace una persona, una vez, a propósito.
**Estado:** MEDIDO el 2026-11-18 (autorizado por Arturo, consulta de solo lectura `SHOW lock_timeout` con el mismo `Pool` que `lib/prisma.ts`, con y sin la opción de arranque): el pooler IGNORA la opción, `lock_timeout` vale `0` (sin límite) dentro y fuera de una transacción; `SET LOCAL lock_timeout = '10s'` sí se aplica. `statement_timeout` de la base: 2 min. Cajas no se afecta (todo lo suyo hace `SET LOCAL`); los cuatro servicios de tiendas se corrigieron en `fix/store-lifecycle-lock-timeout`.
**Para Horacio (zona compartida, no bloquea el encendido):** la opción `options: '-c lock_timeout=10000ms'` de `lib/prisma.ts` no hace nada en producción; el comentario "fail fast" es falso y `STOCK_TRANSACTION_OPTIONS` habla de esos 10 s. Los servicios de ventas sin `SET LOCAL` (apply-mp-payment, cancel-order, create-order-refund, void-order-payment y otros) esperan un bloqueo hasta los 2 min de `statement_timeout`, aunque Prisma corta la transacción antes (20 s con `STOCK_TRANSACTION_OPTIONS`, 5 s sin ellas). Opciones: (a) `ALTER ROLE <rol de la app> SET lock_timeout = '10s'` en la base (cambio en la base compartida, decide con Arturo); (b) agregar `SET LOCAL` en cada transacción de ventas; (c) dejarlo así y corregir solo el comentario de `lib/prisma.ts`.
**Decidido por Horacio (2026-11-19):** opción (a) más la parte de (c), **después del encendido**, cuando lleve unos días estable (para no cambiar dos cosas a la vez). Ya hecho: los comentarios de `lib/prisma.ts` y `features/global/constants/transaction.constants.ts` dicen la verdad (la opción de arranque no vale detrás del pooler). Pendiente, con Arturo y en un momento de poco movimiento: (1) confirmar el rol del usuario de `PRISMA_DATABASE_URL` (en Supabase, `postgres`); (2) `ALTER ROLE <rol> SET lock_timeout = '10s'` (alcanza también a las migraciones por `PRISMA_DIRECT_URL`; se deshace con `ALTER ROLE <rol> RESET lock_timeout`); (3) verificar con `SHOW lock_timeout` a través del pooler que da `10s` (las conexiones viejas del pooler pueden tardar en tomarlo); (4) anotar aquí la fecha y el comando, y actualizar el comentario de `lib/prisma.ts`. Los `SET LOCAL` de cajas y tiendas se quedan.
**Fuente:** `reviews/stage-14b-code-review-1.md` (pregunta 3); verificado el 2026-11-15 que es un pooler.

## 2026-11-15 · etapa 15 (hallado en la prueba manual) · importante · ajeno a cajas · `features/global/components/form/number-field.tsx:117`

**Qué:** en el `NumberField` global no se puede borrar el primer dígito: si el campo dice `2.000` y se borra hasta el `2`, al borrar el `2` el campo vuelve a mostrar `2.000`. Para cambiarlo por otro número hay que mover el cursor y escribir antes del `2` (por ejemplo `21.000` para poder borrar el `2` y dejar `1.000`). Lo vio Arturo en el diálogo de cierre de turno (monto contado); como es un campo global, afecta a todos los formularios que lo usan (23 según `refactor-log.md`, v0.104.15).
**Causa probable (leída en el código, sin probar en el navegador):** `NumberField` es controlado y pasa `value={currentValue ?? undefined}` a React Aria (línea 117). Al vaciar el campo, `onChange` llega con `NaN`, se normaliza a `null` y el valor pasa a `undefined`: React Aria lo toma como "sin valor controlado" y repone el último valor confirmado. En el modo controlado de React Aria el vacío se representa con `NaN`, no con `undefined`.
**Qué proponer:** probar `value={currentValue ?? NaN}` y verificar que borrar todo deja el campo vacío, que el valor `null` sigue llegando a React Hook Form y que los formularios con `isRequired` siguen validando. Va en una rama aparte (`fix/number-field-clear-first-digit`), con test de componente, y la prueba manual en dos o tres formularios (cierre de turno, producto, empleado).
**Por qué no va en la etapa 15:** es del componente global, no de cajas, y cambiarlo afecta 23 formularios.
**Estado:** resuelto en `fix/number-field-clear-first-digit` (2026-11-15). La causa era la leída arriba, y se reprodujo con un test (`__tests__/features/global/components/form/number-field-clear.test.tsx`): con un valor previo, vaciar el campo hacía volver el valor anterior, y el test mostraba los mismos avisos "uncontrolled/controlled" del log de `bun dev`. El arreglo es `value={currentValue ?? NaN}`. El vacío de React Aria es `NaN`, no `undefined`.
**Fuente:** QA manual de la etapa 15, 2026-11-15.

## 2026-11-14 · etapa 14b (hallado en la prueba manual) · menor · ajeno a cajas · POS sin tiendas, botón "Crear tienda"

**Qué:** una cuenta que se quedó sin tiendas (por ejemplo, tras renunciar a la única donde era empleado) abre `/new-sale` y ve un selector vacío con el botón "Crear tienda". El botón lleva a `/es/stores/new`, que responde "No encontramos esta página". La creación real es el diálogo de `/es/stores`.
**Por qué no bloquea:** no toca cajas ni la 14b; solo afecta a cuentas sin tiendas.
**Estado:** abierto. Arreglo posible: que el botón lleve a `/stores` (o abra el mismo diálogo).
**Fuente:** QA manual de la 14b, 2026-11-14.

## 2026-11-14 · etapa 14b (hallado en la prueba manual) · menor · ajeno a cajas · `features/layout/components/theme-provider.tsx:9`

**Qué:** al sacar al empleado de la tienda, su dashboard se refrescó y la consola mostró "Encountered a script tag while rendering React component" (`ThemeProvider` → `NextThemesProvider`, desde `app/layout.tsx:29`). Es el aviso conocido de `next-themes` con React 19: el provider inyecta un `<script>` y React 19 se queja si el componente se vuelve a renderizar en el cliente.
**Por qué no bloquea:** solo se ve en desarrollo, el tema ya se aplicó en la carga inicial y no rompe nada. Ya hubo dos intentos de arreglo (`cf345757d` reestructuró los layouts; `52765f5a8` revirtió un `memo` que rompía la navegación).
**Estado:** abierto. Versiones: `next-themes` 0.4.6, `react` 19.2.5, `next` 16.3.5. Revisar si hay un `next-themes` más nuevo que lo corrija antes de tocar el layout.
**Fuente:** QA manual de la 14b, 2026-11-14.

## 2026-11-13 · etapa 14a · menor (ajeno a cajas) · `features/landing/components/industrial/landing-header.tsx`

**Qué:** el encabezado público siempre muestra "Access" aunque haya sesión iniciada; se nota en `/invite/<token>`, donde la persona acaba de entrar con su cuenta.
**Estado:** abierto.
**Fuente:** `reviews/stage-14a-manual-1.md`, hallazgo 2.

---

## 2026-11-12 · etapa 14a · importante · `remove-employee.action.ts`, `edit-employee.action.ts`, `leave-store.action.ts`

**Qué:** las tres acciones pueden cerrar un turno (4.12) y no llaman a `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')`: la pantalla de Cajas puede seguir mostrando abierto un turno que la baja cerró.
**Qué se decidió:** va en esta etapa (decisión del coordinador: es "la etapa que los conecta" de la nota de la etapa 6). Vuelve al implementador.
**Estado:** resuelto en la vuelta de corrección (`reviews/stage-14a-code-review-2.md`, LISTO).
**Fuente:** `reviews/stage-14a-code-review-1.md`, hallazgo 1.

## 2026-11-12 · etapa 14a · menor · `features/employees/services/invitation-acceptance.service.ts:29,139`

**Qué:** la constante `EMPLOYEE_ALREADY_MEMBER_ERROR` y el tipo en línea `NonNullable<Awaited<ReturnType<typeof getStoreInvitationByTokenData>>>` viven en el servicio; la guía pide constantes en `constants/` y tipos en `types/`.
**Por qué no bloquea:** el resto de las claves de error de empleados también son literales en los servicios; no cambia el comportamiento.
**Estado:** abierto (opcional: moverlos si el implementador vuelve a tocar el archivo).
**Fuente:** `reviews/stage-14a-code-review-1.md`, hallazgo 2.

## 2026-11-12 · etapa 14a · menor · `features/employees/services/employee-management.service.ts:135`

**Qué:** quitar "Operar caja" cierra el turno solo si la fila tenía el permiso prendido (`employee.canOperateCashRegister && payload… === false`). Un turno abierto de alguien que ya estaba sin el permiso (solo posible en tiendas de prueba, por ediciones anteriores a esta etapa) no se cierra al volver a editar.
**Por qué no bloquea:** es lo que dice 4.12 ("si pasa de `true` a `false`"); desde esta etapa no se puede llegar a ese estado.
**Estado:** aceptado así. Anotado en `spec.md` ("Lo que cambió al implementar", etapa 14a).
**Fuente:** `reviews/stage-14a-code-review-1.md`, hallazgo 3.

## 2026-11-12 · etapa 14a · menor · bloqueo vencido en quitar, renunciar, editar y aceptar invitación

**Qué:** si la espera de un bloqueo vence (10 s), estos cuatro caminos de empleados devuelven el error crudo de Postgres por `actionWrapper` (mensaje genérico). Es el hueco conocido de `errors.cashRegisters.busy`, que nadie dispara; ahora alcanza también a pantallas de empleados de todas las tiendas.
**Por qué no bloquea:** hace falta que un cierre de tienda, una sucursal nueva o una venta del turno tarden más de 10 s; antes de esta etapa esos caminos no esperaban nada.
**Estado:** resuelto en la etapa 14b (2026-11-13), junto con el hueco general de `busy` de la etapa 3: `actionWrapper` traduce el bloqueo vencido (`55P03`) a `errors.cashRegisters.busy` en todas las acciones (`features/global/utils/lock-timeout-error.ts`). Falta que el `dbtest` del tester confirme la forma real del error. Ver `reviews/stage-14b-code-review-1.md`, punto 3.
**Fuente:** `reviews/stage-14a-code-review-1.md`, hallazgo 4.

## 2026-11-12 · etapa 14a · menor · ajeno a cajas · `features/employees/data/get-store-employee-by-id.data.ts`

**Qué:** no filtra `is_active`, así que se puede quitar o editar a un empleado ya inactivo (quitarlo de nuevo le pisa `fired_at`). El servicio nuevo tampoco lo rechaza bajo el bloqueo, aunque `lockStoreEmployeeForCashData` ya devuelve `isActive`.
**Por qué no bloquea:** es el comportamiento de antes; un inactivo no puede tener un turno abierto.
**Estado:** abierto, zona de Arturo. No es de esta etapa.
**Fuente:** `reviews/stage-14a-code-review-1.md`, hallazgo 5.

## 2026-11-12 · etapa 10 · bloqueante · `features/cash-registers/hooks/use-close-cash-shift.ts` y `components/pos/close-cash-shift-dialog.tsx`

**Qué:** después de un error en un `NumberField` del cierre (conteo vacío en el paso 2, retiro mayor al conteo en el paso 4, `WITHDRAWAL_EXCEEDS_COUNT` del servidor), corregir el valor no dejaba enviar. El `NumberField` global usa la validación nativa de react-aria (`setCustomValidity` mientras hay error de RHF); los pasos validan con `trigger`, así que el error no se borraba al cambiar, y el `<form>` sin `noValidate` dejaba que el navegador cancelara el envío.
**Por qué no bloquea / qué se decidió:** corregido de la forma más acotada, sin tocar el global: `noValidate` en el `<form>` del cierre, y el hook revalida con `trigger(campo)` el campo con error cuando cambia. Los otros formularios de cajas con `NumberField` validan con `handleSubmit`, que revalida al cambiar después del primer envío, y no tienen el problema. Queda como observación (no se cambia): cualquier formulario del proyecto que valide un `NumberField` con `trigger` sin `handleSubmit` y sin `noValidate` cae en lo mismo; también, con `handleSubmit`, reenviar **sin cambiar** un valor que tiene un error puesto con `setError` lo frena el navegador ("Valor no válido") en vez de llegar a `onSubmit`. Pasar `validationBehavior="aria"` en `number-field.tsx` lo resolvería para todos, pero hay que revisar cada formulario que lo usa.
**Estado:** resuelto en la corrección de la etapa 10 (2026-11-12). La observación sobre el global, abierta.
**Fuente:** `reviews/stage-10-tests-2.md`, hallazgo 1.

## 2026-11-12 · etapa 10 · menor · `features/cash-registers/components/pos/close-step-withdrawal.tsx:31`

**Qué:** el `NumberField` del retiro tenía `max={countedCash}`. Un retiro mayor al conteo mostraba "No podés retirar más de lo que contaste." mientras se escribía, pero al salir del campo react-aria lo recortaba solo al conteo ("Quedan en la caja $ 0,00") y se podía confirmar un retiro de todo lo contado sin notar el cambio.
**Por qué no bloquea / qué se decidió:** nunca se mandaba más que el conteo y el servidor lo rechaza igual. Decisión de Horacio, opción (b), 2026-11-12: sacar el tope del campo para que el valor quede como lo escribió el cajero y el error siga a la vista, con el cierre bloqueado (`closeCashShiftFormSchema`, prueba `not-above-counted`, vía `trigger('withdrawal')` en `submitClose`) hasta que lo corrija.
**Estado:** resuelto en la corrección de la etapa 10 (2026-11-12): sin `max` en el campo; esquema y servidor sin cambios.
**Fuente:** `reviews/stage-10-tests-1.md`, hallazgo 2.

## 2026-11-12 · etapa 10 · menor · `features/cash-registers/components/pos/cash-movement-dialog.tsx:95-97`

**Qué:** el diálogo de movimiento recarga ante `FORBIDDEN` "si le sacaron el permiso", pero a un cajero sin "Registrar movimientos" lo frena antes `createCashMovementAction` (`requireStoreAccessForAction(…, 'can_record_cash_movements')`), con `errors.store.notFound` y no con `errors.cashRegisters.forbidden`. En ese caso el diálogo solo muestra el `toast` ("tienda no encontrada"), no recarga, y "Ingreso/Egreso" sigue a la vista.
**Por qué no bloquea / qué se decidió:** el servidor rechaza igual. Propuesta: tratar `STORE_ERROR_MESSAGES.NOT_FOUND` como `FORBIDDEN` en ese diálogo (recargar y cerrar), o corregir el comentario.
**Estado:** RESUELTO el 2026-11-19 en `fix/store-access-permission-message`: el guard ahora responde `STORE_ERROR_MESSAGES.NO_PERMISSION` (ya no se confunde con una tienda que no existe) y el diálogo lo trata igual que `FORBIDDEN`: muestra "No tenés permiso…" y recarga el turno, quedando abierto (mismo comportamiento que ya tenía `FORBIDDEN` y su test).
**Fuente:** `reviews/stage-10-code-review-2.md`, hallazgo nuevo 1.

## 2026-11-12 · etapa 10 · menor · `features/cash-registers/components/pos/close-cash-shift-dialog.tsx:75`

**Qué:** si el turno se cierra en otro lado mientras el cierre está en el paso 1 (por ejemplo, el movimiento anidado da `SHIFT_NOT_OPEN`, recarga y se cierra), `shift` pasa a `null` y el paso 1 deja de mostrarse. El diálogo de cierre queda abierto con el cuerpo vacío hasta que "Confirmar" lleva a un `SHIFT_NOT_OPEN` que lo cierra.
**Por qué no bloquea / qué se decidió:** no se escribe nada y se sale solo. Propuesta: en el paso 1, con respuesta y sin turno (o con otro turno), cerrar el diálogo. No en el paso 5.
**Estado:** abierto.
**Fuente:** `reviews/stage-10-code-review-2.md`, hallazgo nuevo 2.

## 2026-11-12 · etapa 10 · importante · `features/cash-registers/services/void-cash-movement.service.ts:54-57`

**Qué:** en un turno abierto, el servidor deja anular un movimiento al cajero del turno aunque no tenga "Registrar movimientos" (`can_record_cash_movements`). §7 lo pide para "Registrar y anular movimientos del turno propio abierto", y crear sí lo exige. La pantalla de la etapa 10 esconde "Anular" sin el permiso, pero la acción se puede llamar directo: un cajero sin el permiso podría anular un ingreso que cargó el dueño o un supervisor en su turno, y eso baja el esperado.
**Por qué no bloquea / qué se decidió:** la bandera está apagada y solo hay tiendas de prueba. Propuesta: en la rama del turno abierto, exigir `isOwner`, `isSupervisor` o `isCashier && canRecordMovements`. Se devuelve al implementador de la etapa 10.
**Estado:** resuelto en la etapa 10 (2026-11-12, corrección de la revisión 1). En un turno abierto, `voidCashMovementService` deja anular al dueño, al supervisor o al cajero del turno con `canRecordMovements`; si no, `FORBIDDEN`. El orden de bloqueos no cambió. Se corrigió la línea de "Anular" en "Lo que cambió al implementar" y §4.7 del spec.
**Fuente:** `reviews/stage-10-code-review-1.md`, hallazgo 1.

## 2026-11-12 · etapa 10 · menor · `features/cash-registers/hooks/use-close-cash-shift.ts:200-203`

**Qué:** con `REVEAL_REQUIRED`, el diálogo de cierre vuelve al paso 2 sin recargar el turno. Si `seesExpectedLive` quedó viejo (le sacaron "Supervisar cajas" o el dueño prendió el cierre ciego con el diálogo abierto), nunca revela y cada intento de cerrar da el mismo error.
**Por qué no bloquea / qué se decidió:** se sale cerrando y volviendo a abrir el diálogo. Propuesta: `await refresh()` antes de volver al paso 2.
**Estado:** resuelto en la etapa 10 (2026-11-12): ante `REVEAL_REQUIRED`, `use-close-cash-shift.ts` hace `await refresh()` antes de volver al paso 2.
**Fuente:** `reviews/stage-10-code-review-1.md`, hallazgo 2.

## 2026-11-12 · etapa 10 · menor · `cash-movement-dialog.tsx:168-171`, `void-cash-movement-dialog.tsx:227-230`

**Qué:** ante un error (`SHIFT_NOT_OPEN`, `MOVEMENT_ALREADY_VOIDED`, `FORBIDDEN`), los diálogos de movimiento y de anular solo muestran el `toast`. No recargan el turno y el POS sigue mostrando lo viejo.
**Por qué no bloquea / qué se decidió:** el servidor rechaza igual. Propuesta: llamar a `onDone()` en esos errores, y cerrar el diálogo de movimiento si el turno ya no está abierto.
**Estado:** resuelto en la etapa 10 (2026-11-12): el diálogo de movimiento, ante `SHIFT_NOT_OPEN` o `SHIFT_NOT_FOUND`, recarga (`onDone`) y se cierra; ante `FORBIDDEN`, recarga. El de anular, ante `MOVEMENT_ALREADY_VOIDED`, `FORBIDDEN`, `SHIFT_NOT_OPEN` o `SHIFT_NOT_FOUND`, recarga y se cierra (ya no queda nada que reintentar).
**Fuente:** `reviews/stage-10-code-review-1.md`, hallazgo 3.

## 2026-11-12 · etapa 10 · menor · `features/cash-registers/hooks/use-close-cash-shift.ts:35`

**Qué:** `lineKey` no incluye `mpVerified`, así que el MP verificado y el MP sin verificar sin `customKey` comparten la clave. Lo escrito se conserva solo porque la consulta pone la línea verificada antes que la sin verificar.
**Por qué no bloquea / qué se decidió:** con el orden de hoy funciona. Propuesta: sumar `mpVerified` a la clave.
**Estado:** resuelto en la etapa 10 (2026-11-12): `lineKey` incluye `mpVerified`.
**Fuente:** `reviews/stage-10-code-review-1.md`, hallazgo 4.

## 2026-11-12 · etapa 10 · menor · `close-cash-shift-dialog.tsx:219-230`, `close-step-checklist.tsx:68-77`

**Qué:** los diálogos anidados del paso 1 (movimiento y anular) quedan dentro del `<form>` del cierre en el árbol de React, y el `submit` atraviesa el portal hasta el `onSubmit` del cierre.
**Por qué no bloquea / qué se decidió:** en el paso 1 ese `onSubmit` no hace nada. Propuesta: montar esos diálogos fuera del `<form>`, o cortar la propagación.
**Estado:** resuelto en la etapa 10 (2026-11-12): el paso 1 (`CloseStepChecklist`, con sus diálogos anidados) se monta fuera del `<form>` del cierre, en `close-cash-shift-dialog.tsx`.
**Fuente:** `reviews/stage-10-code-review-1.md`, hallazgo 5.

## 2026-11-12 · etapa 10 · menor · `features/cash-registers/schemas/cash-movement.schema.ts:195-227`

**Qué:** `cashMovementFormSchema` repite las reglas de `createCashMovementSchema` (categoría válida para el tipo y proveedor obligatorio).
**Por qué no bloquea / qué se decidió:** hoy dicen lo mismo. Propuesta: compartir los dos predicados entre los dos esquemas.
**Estado:** resuelto en la etapa 10 (2026-11-12): `isCategoryValidForType` y `hasSupplierNameIfRequired`, en `cash-movement.schema.ts`, los usan los dos esquemas.
**Fuente:** `reviews/stage-10-code-review-1.md`, hallazgo 6.

## 2026-11-12 · etapa 10 · menor · `features/cash-registers/components/pos/close-step-done.tsx`

**Qué:** el paso 5 del cierre no tiene "Imprimir ticket" ni "Se mandó por mail a …" (spec §6.1): la ruta del ticket (`(print)/stores/[subdomain]/cash-shifts/[shiftId]/print`) llega con la etapa 12 y el mail del comprobante con la 15. La respuesta del cierre ya trae el id del turno.
**Por qué no bloquea / qué se decidió:** instrucción del coordinador: no inventar la ruta. Las etapas 12 y 15 tienen que sumar los dos al paso 5.
**Estado:** "Imprimir ticket" resuelto en la etapa 12 (2026-11-13): `CloseStepDone` abre `(print)/stores/[subdomain]/cash-shifts/[shiftId]/print` en otra pestaña con el `shiftId` de la respuesta del cierre. "Se mandó por mail a …" sigue abierto, para la etapa 15.
**Fuente:** implementación de la etapa 10.

## 2026-11-12 · etapa 10 · menor · `features/cash-registers/hooks/use-close-cash-shift.ts` (declarados con cierre ciego)

**Qué:** el cajero con cierre ciego no puede declarar los otros métodos (tarjeta, transferencia, Mercado Pago sin verificar) en el paso 2: `getMyCashShiftAction` no le manda la lista de métodos del turno, porque `applyBlindVisibility` saca `expected` y `collectedByMethod` enteros, y con ellos qué métodos hubo. Quien ve el esperado (sin cierre ciego, dueño o supervisor) sí los declara, con "verificado por MP" para los pagos confirmados.
**Por qué no bloquea / qué se decidió:** declarar es opcional (spec §4.5) y el servidor cierra igual sin `declared`. Opciones: (a) dejarlo así; (b) que el servidor mande al cajero ciego la lista de métodos sin montos (método, `customKey`, etiqueta, `mpVerified`), un cambio chico en `applyBlindVisibility`; (c) que la pantalla ofrezca todos los métodos de la sucursal. Recomendación: (b), es una decisión de producto (qué ve el cajero ciego).
**Estado:** resuelto en la etapa 10 (2026-11-12, decisión de Horacio: opción (b)). `applyBlindVisibility` le manda al cajero ciego `paidMethods` (método, `customKey`, etiqueta, `mpVerified`, sin ningún monto), y el paso 2 (`use-close-cash-shift.ts`, `close-step-count.tsx`) le ofrece declarar cada método que no es efectivo ni MP verificado, sin esperado; el MP verificado dice "verificado por MP" sin monto. Ver spec §4.4 y "Lo que cambió al implementar", etapa 10.
**Fuente:** implementación de la etapa 10.

## 2026-11-12 · etapa 9 · menor · `features/cash-registers/context/pos-cash-shift-context.tsx:34-41`, `checkout-form/pos-checkout-form-content.tsx:419-421`

**Qué:** ante `CASH_SHIFT_REQUIRED`, el checkout llama a `requestOpenDialog(await refreshCashShift())`. Si la recarga falla (o la pisa otra) y el contexto no tiene respuesta (la primera carga había fallado), `current` es `null` y se muestra "no tenés permiso para abrir una caja" también a quien sí lo tiene. Y si la respuesta nueva ya trae un turno (se abrió en otra pestaña), igual se abre el diálogo de apertura, que termina en `SHIFT_ALREADY_OPEN`. Aparte, quien no tiene permiso ve dos `toast` seguidos ("Abrí tu caja antes de vender." y el de "no tenés permiso"): se acepta, el segundo explica el primero.
**Por qué no bloquea / qué se decidió:** el servidor rechaza igual y la venta no se pierde; son casos de carrera o de red caída. Propuesta: en `requestOpenDialog`, sin respuesta conocida no mostrar el aviso de permiso (el `toast` del servidor ya dijo qué pasa); y en el checkout abrir solo si `fresh` es `null` o `isCashShiftSaleBlocked(fresh)`.
**Estado:** resuelto en la etapa 10 (2026-11-12, aprobado por Horacio): `requestOpenDialog` sin ninguna respuesta conocida no hace nada (`pos-cash-shift-context.tsx`), y ante `CASH_SHIFT_REQUIRED` el checkout recarga el turno y solo cierra y pide abrir caja si la recarga falló o la venta sigue bloqueada (`pos-checkout-form-content.tsx`); con un turno ya abierto en otra pestaña, el checkout queda abierto.
**Fuente:** `reviews/stage-9-code-review-2.md`, hallazgo 1.

## 2026-11-12 · etapa 9 · menor · `features/sales/components/pos-page-content.tsx:241`, `checkout-form/pos-checkout-form-content.tsx:417`

**Qué:** con la venta bloqueada ("Obligatorio" sin turno), el atajo de "Cobrar" y un `CASH_SHIFT_REQUIRED` del servidor abren el diálogo de apertura también para quien no tiene "Operar caja". El diálogo solo muestra "No se pudieron cargar las cajas" (el servidor rechaza por permiso).
**Por qué no bloquea / qué se decidió:** el servidor rechaza igual; es un mensaje que confunde. Propuesta: abrir el diálogo solo con `data?.canOperate` y, si no, un `toast` con el texto de "no tenés permiso".
**Estado:** resuelto en la corrección de la etapa 9 (2026-11-12): el contexto expone `requestOpenDialog`, que abre el diálogo solo con `canOperate` y si no muestra `requiredState.noPermission` en un `toast`. Lo usan el atajo de "Cobrar" (`pos-page-content.tsx`) y `CASH_SHIFT_REQUIRED` (`pos-checkout-form-content.tsx`, con la respuesta recién recargada, así que también sirve cuando la primera carga había fallado).
**Fuente:** `reviews/stage-9-code-review-1.md`, hallazgo 1.

## 2026-11-12 · etapa 9 · menor · `features/sales/components/checkout-form/pos-checkout-form-content.tsx:414`

**Qué:** en "Obligatorio", un `CASH_SHIFT_CHANGED` (un supervisor cerró el turno durante el cobro) solo recarga el turno: el checkout queda abierto y recién el segundo intento (`CASH_SHIFT_REQUIRED`) abre el diálogo de apertura. La tabla del §8 dice "recarga y pide abrir caja".
**Por qué no bloquea / qué se decidió:** se llega igual con un clic más, y la venta no se pierde. Propuesta: si después de recargar la venta queda bloqueada, seguir el camino de `openCashShift`.
**Estado:** resuelto en la corrección de la etapa 9 (2026-11-12): `refresh` devuelve la respuesta nueva; si con ella la venta queda bloqueada (`isCashShiftSaleBlocked`, la misma regla del contexto), el checkout se cierra sin `reset` y pide abrir caja por `requestOpenDialog`.
**Fuente:** `reviews/stage-9-code-review-1.md`, hallazgo 2.

## 2026-11-12 · etapa 9 · menor · `features/sales/components/pos-page-content.tsx:123-128` (`usePosBarcodeHandler`)

**Qué:** con la venta bloqueada, el lector de códigos sigue sumando productos a un carrito que no se ve. Al abrir la caja aparecen.
**Por qué no bloquea / qué se decidió:** no se puede cobrar sin abrir la caja, y el carrito se ve antes de cobrar. Propuesta: no agregar con `isSaleBlocked`, o avisar.
**Estado:** resuelto en la corrección de la etapa 9 (2026-11-12): con `isSaleBlocked`, `usePosBarcodeHandler` no agrega y avisa con `store.sales.pos.scanBlockedByCashShift` (también si el bloqueo llega con escaneos en cola).
**Fuente:** `reviews/stage-9-code-review-1.md`, hallazgo 3.

## 2026-11-12 · etapa 9 · menor · `features/cash-registers/components/pos/open-cash-shift-dialog.tsx:75-116`

**Qué:** el diálogo toma las sucursales de un `usePosBranches` aparte (la misma lista se pide dos veces con la bandera). Si esa carga falla, se queda en "Cargando cajas…" para siempre.
**Por qué no bloquea / qué se decidió:** es solo en las tiendas de prueba, y cerrar y volver a abrir el POS lo resuelve. Propuesta: con la lista vacía y sin carga en curso, mostrar `store.cashRegisters.noBranches`.
**Estado:** resuelto en la corrección de la etapa 9 (2026-11-12): `usePosBranchesState` informa si la carga terminó o falló. Con la lista vacía, el diálogo muestra `store.cashRegisters.noBranches`; si falló, `openShiftDialog.branchesError` con "Reintentar". La segunda carga de sucursales queda: el selector guarda su lista en su propio estado y se remonta, y compartirla agrandaba el cambio.
**Fuente:** `reviews/stage-9-code-review-1.md`, hallazgo 4.

## 2026-11-12 · etapa 9 · importante · pendiente para la etapa 19 · `features/sales/components/checkout-form/pos-checkout-form-content.tsx` (`cashShiftId` sin conexión)

**Qué:** un POS que **arranca** sin conexión nunca pudo leer el turno (`getMyCashShiftAction` falla en la primera carga y el hook responde "sin cajas"), así que encola las ventas con `cashShiftId: null`. Al subir, el servidor las deja "sin caja" (o con el aviso `CASH_SHIFT_MISSING` en "Obligatorio" para quien no es dueño), aunque la persona tuviera un turno abierto. Si la conexión se corta **después** de cargar el turno, no pasa: el hook conserva el último turno conocido y la venta se encola con ese id.
**Por qué no bloquea / qué se decidió:** decisión de Horacio al arrancar la etapa 9: no se resuelve ahora. La etapa 19 (turnos sin conexión) tiene que decidir cómo conoce el POS su turno sin conexión (por ejemplo, guardarlo en el dispositivo al cargarlo).
**Estado:** resuelto en la etapa 19 (2026-11-15): `useMyCashShift` guarda cada carga con turno en el dispositivo (`pos-cash-shift-device-storage.ts`, `pos:cashShift:<userId>:<storeId>`) y, si la primera carga falla, sigue con esa copia; se borra cuando el POS queda sin turno (al cerrar). Decidido el mismo día por Horacio (spec 4.16).
**Fuente:** decisión 3 del coordinador para la etapa 9.

## 2026-11-12 · etapa 9 · menor · `__tests__/features/sales/pos-screen-pricing.test.ts:77-91`

**Qué:** los cuatro tests de `resolvePosOrderErrorAction` comparan con `toEqual` el objeto entero `{ refreshPricing, reloadPaymentMethods }`. La etapa 9 le sumó `reloadCashShift` y `openCashShift` a `PosOrderErrorAction` (decisión 2), así que fallan (4 tests) y `tsc` marca 6 errores de tipos en ese archivo.
**Por qué no bloquea / qué se decidió:** es el cambio de forma pedido; el tester actualiza los `toEqual` y suma los casos nuevos.
**Estado:** abierto, para el tester de la etapa 9.
**Fuente:** implementación de la etapa 9.

## 2026-11-12 · etapa 8a (hallado en la prueba manual) · importante · `messages/*.json` (`activityLog.entityTypes` y `activityLog.actions`)

**Qué:** las etapas 4 y 5 agregaron la entidad `CASH_REGISTER` y nueve acciones de actividad (`CASH_SHIFT_CLOSED`, `CASH_MOVEMENT_CREATED`, `CASH_MOVEMENT_VOIDED`, `CASH_SETTINGS_UPDATED`, `CASH_REGISTER_CREATED`, `_RENAMED`, `_ARCHIVED`, `_WITHDRAWAL`, `_CONTRIBUTION`) a `activity-log.constants.ts`, pero solo `CASH_SHIFT_OPENED` y la entidad `CASH_SHIFT` tenían texto. El filtro de Historial recorre todas las entidades, así que **en cualquier tienda** mostraba `MISSING_MESSAGE: activityLog.entityTypes.CASH_REGISTER` (clave cruda en el desplegable); las filas de esas acciones habrían salido sin texto. Nadie lo vio porque las revisiones de las etapas 4 y 5 no miraron el Historial.
**Estado:** resuelto en la rama de la 8a: se agregaron las diez claves en es y en.
**Fuente:** error de consola pasado por Horacio durante la prueba manual de la 8a.

## 2026-11-12 · etapa 8a (hallado en la prueba manual) · menor · ajeno a cajas · `errors.positiveAmount`

**Qué:** `order-management.schema.ts` usa `errors.positiveAmount` (líneas 21, 44 y 104, de reembolsos de MP, `43412582c` y anteriores) y esa clave no existe en `messages/es.json` ni `en.json`. Se ve al validar un monto en 0 o negativo en el diálogo de reembolso (`number-field.tsx` → `translate-message-key.ts`).
**Estado:** abierto, no es de cajas ni lo tocó esta rama. Candidato a una rama aparte.

## 2026-11-12 · etapa 8a (hallado en la prueba manual) · menor · ajeno a cajas · Decimal en el detalle de la orden

**Qué:** "Only plain objects can be passed to Client Components ... Decimal objects are not supported" en `OrderDetailItemsFetcher` → `OrderDetailItemsList` (`costSnapshot` y `taxRateSnapshot` llegan como `Decimal`). Esta rama no toca esos componentes ni `get-order-detail.action.ts`; no se reprodujo en `dev` limpia, así que no está confirmado que sea previo.
**Estado:** abierto, pendiente de confirmar y de arreglar fuera de cajas (convertir a número en la acción antes de pasar al cliente).

## 2026-11-12 · etapa 7 · menor · `features/sales/services/add-order-payment.service.ts:88`

**Qué:** la transacción del cobro posterior no hace `SET LOCAL lock_timeout = '10s'`, que el spec 4.0 pide para los caminos de caja. Con el turno `SHARE` nuevo, un cobro puede esperar a un cierre en curso (acotado por el `timeout` de 20 s de `STOCK_TRANSACTION_OPTIONS`).
**Por qué no bloquea / qué se decidió:** no hay espera indefinida; la etapa 8a toca el mismo servicio y lo suma ahí.
**Estado:** resuelto en la etapa 8a (`add-order-payment.service.ts`, 2026-11-12).
**Fuente:** `reviews/stage-7-code-review-1.md`, hallazgo 2.

## 2026-11-12 · etapa 6 · importante · `features/cash-registers/actions/*.action.ts` (falta `revalidatePath`)

**Qué:** el spec (4.1, "Efectos") pide `revalidatePath` de la pantalla de cajas. Cuatro acciones de las etapas 3 a 5
(`update-store-cash-settings.action.ts:38`, `create-cash-register.action.ts:27`, `open-cash-shift.action.ts:40`,
`close-cash-shift.action.ts:47`) tienen el comentario "No cash-registers screen yet (stage 6): nothing to
revalidate". La etapa 6 creó la pantalla y no lo agregó: la pantalla se actualiza con `router.refresh()` y los
comentarios quedaron diciendo algo que ya no es cierto.
**Por qué no bloquea / qué se decidió:** hoy no hay un error visible (el único lector es la pantalla, que se
refresca sola). Vuelve al implementador igual, porque es un efecto del spec que ya se pateó una vez y porque abrir
y cerrar turno se van a llamar desde el POS (etapas 9 y 10), donde no hay `router.refresh()` de esta ruta.
**Estado:** resuelto en la corrección revisada en la vuelta 2 de la etapa 6: las ocho acciones que cambian lo que muestra la pantalla llaman a `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')`.
**Fuente:** `reviews/stage-6-code-review-1.md`, hallazgo 1; `reviews/stage-6-code-review-2.md`.

## 2026-11-12 · etapa 6 · menor · `features/cash-registers/actions/list-store-cash-registers.action.ts`

**Qué:** la acción quedó sin llamador (la página lee con `getCashRegistersScreenData`), no mira la bandera (4.18) y
repite a mano el guard que ahora vive en `canSeeCashRegistersScreen`.
**Por qué no bloquea / qué se decidió:** nadie la importa desde el cliente, y lo que devolvería es la lista de cajas
de la propia tienda de quien llama. La etapa 13 no la necesita: lista turnos mediante otra acción. Se eliminó esta
acción sin consumidor; `listStoreCashRegistersData` se conserva porque la pantalla la usa directamente.
**Estado:** resuelto — acción eliminada el 2026-11-12; no tenía referencias ni tests.
**Fuente:** `reviews/stage-6-code-review-1.md`, hallazgo 2; `reviews/stage-6-code-review-2.md`, hallazgo 1.

## 2026-11-12 · etapa 6 · menor · `features/cash-registers/components/admin/cash-settings-panel.tsx:37-47`

**Qué:** el formulario toma los ajustes como valores iniciales una sola vez. Si llegan ajustes nuevos por un
`router.refresh()` (por ejemplo, después de crear una caja, cuando otra persona ya cambió el modo), el panel sigue
mostrando los de antes hasta recargar la página. Además, el umbral acepta escribir 0 (`min={0}`) y recién al guardar
avisa "Ingresá un monto válido": el campo vacío es la forma de apagarlo.
**Por qué no bloquea / qué se decidió:** el servidor valida siempre contra lo guardado y el guardado propio sí
actualiza el formulario (`reset`). Es un caso de dos personas configurando a la vez.
**Estado:** resuelto en la corrección revisada en la vuelta 2 de la etapa 6: el panel sincroniza los ajustes recibidos cuando no hay cambios locales y limita el umbral visible a 0,01 o más.
**Fuente:** `reviews/stage-6-code-review-1.md`, hallazgo 3; `reviews/stage-6-code-review-2.md`.

## 2026-11-12 · etapa 6 · menor · `features/stores/types/components.ts:16`

**Qué:** `bunx eslint` marca `'LucideIcon' is defined but never used`. Ya estaba en `HEAD` (`git show
HEAD:features/stores/types/components.ts`, línea 16): no lo introdujo la etapa 6, que solo tocó ese archivo para
sumar props.
**Por qué no bloquea / qué se decidió:** es anterior y de la zona de Arturo. No se arregla dentro de cajas; avisarle
junto con el resto de los cambios de navegación.
**Estado:** abierto (avisar a Arturo)
**Fuente:** `reviews/stage-6-code-review-1.md`, hallazgo 4.

## 2026-11-12 · etapa 6 · menor · `app/[locale]/(private)/stores/[subdomain]/operations/cash-registers/loading.tsx`

**Qué:** el esqueleto de la lista de cajas también se va a mostrar al cargar `shifts/[shiftId]` (etapa 13), que cuelga
de la misma carpeta. Lo mismo pasa con el encabezado: `useStorePageHeaderData` trata toda esa rama como "Cajas".
**Por qué no bloquea / qué se decidió:** la ruta hija todavía no existe. Quedó anotado en la tarea de la página del
detalle, en la etapa 13 de `tasks.md`.
**Estado:** resuelto en la etapa 13 (2026-11-14): `shifts/[shiftId]/loading.tsx` propio con `CashShiftDetailSkeleton`, y el detalle arma su propio encabezado (`isCashShiftDetail` en `use-store-page-header-data.ts`, como `isBranchDetail`). Ver `reviews/stage-13-code-review-1.md` y el spec, "Lo que cambió al implementar", etapa 13.
**Fuente:** `reviews/stage-6-code-review-1.md`, hallazgo 5.

## 2026-11-11 · etapa 3 · menor · `agent-os/specs/2026-11-10-cajas/spec.md` §11.1

**Qué:** la tabla "Archivos de zonas de Arturo que se tocan" no listaba `features/global/utils/action-wrapper.ts`.
Esta etapa le agregó una rama nueva (traduce el `P2002` de `cash_shifts_one_open_per_user_idx` a
`CASH_SHIFT_ALREADY_OPEN`, spec §3.4). Es zona compartida real: el archivo normaliza errores de Prisma para toda la
app (no es POS ni tienda pública), y ya tiene ramas de otras features (`PRODUCT_ERROR_MESSAGES.VARIANT_SKU_EXISTS`,
etc.) — dos personas agregando una rama `if` a la vez en la misma función es un punto de conflicto real al mergear.
**Por qué no bloquea:** el cambio en sí es aditivo y de bajo riesgo (una rama `if` más, mismo patrón que las
existentes); se confirmó que `isUniqueViolationOn` compara por columnas reales de la restricción, no por nombre de
índice, así que no puede confundirse con otra. Solo falta la fila en la tabla del plan.
**Estado:** resuelto — fila agregada a `spec.md` §11.1 en esta revisión. Falta avisarle a Arturo (lo hace el
coordinador, junto con `activity-log.constants.ts`).
**Fuente:** `reviews/stage-3-code-review-1.md`.

## 2026-11-11 · etapa 2 · menor · `features/stores/data/get-store-access-context.data.ts:53,59`

**Qué:** `bunx eslint` marca `'_' is assigned a value but never used` en los dos `const { employees: _, ...storeData } = store;` (el patrón para descartar `employees` del objeto). No lo tocó esta etapa; solo cambió `EMPLOYEE_PERMISSIONS_SELECT` más arriba en el mismo archivo.
**Por qué no bloquea:** confirmado preexistente — está igual en `HEAD` (`git show HEAD:...`), sin relación con las claves de permisos nuevas.
**Estado:** abierto, ajeno a cajas.
**Fuente:** `reviews/stage-2-code-review-1.md`.

## 2026-11-11 · etapa 2 · menor · `__tests__/features/analytics/analytics-top-products.test.tsx`

**Qué:** 3 de 4 tests fallan en `bun run test analytics-top-products` por una búsqueda de DOM con `testing-library` que no encuentra el nodo esperado; no tiene que ver con permisos de empleados ni con `StoreEmployeePermissions`.
**Por qué no bloquea:** confirmado preexistente y ajeno a esta etapa (ni el componente ni el test tocan empleados o cajas).
**Estado:** abierto, ajeno a cajas.
**Fuente:** `reviews/stage-2-code-review-1.md`.

## 2026-11-10 · etapa 1 · menor · `branch-store.service.dbtest.ts`

**Qué:** las 12 pruebas pasan, pero el proceso de `bun test` termina con código de salida 127 y nunca imprime el
resumen final, así que `run-db-tests.ts` lo cuenta como fallado aunque ningún `expect()` haya fallado.
**Por qué no bloquea:** confirmado preexistente — corre igual con `create-branch.service.ts` y
`create-store.service.ts` restaurados a la versión de `HEAD` (sin los cambios de cajas). Compatible con el problema
conocido de `bun`/Prisma y `afterAll` asíncronos contra la base real.
**Estado:** resuelto — el 2026-11-13 pasa 12 de 12 y `test:db` lo cuenta como pasado (el código de salida 127 no se reprodujo). Se verificó en `fix/stale-db-tests-stores`.
**Fuente:** `reviews/stage-1-tests-1.md`

## 2026-11-10 · etapa 1 · menor · `branch-limits.dbtest.ts`

**Qué:** falla por dos motivos ajenos a cajas: (1) el test asume `branchesPerStore = 3` para FREE pero es `2` desde
el commit `4fa55577a`; (2) espera que `createBranchService` rechace por dueño ajeno, pero esa verificación la hace
el llamador (`requireStoreAccessForAction`), no el servicio.
**Por qué no bloquea:** confirmado preexistente de la misma forma (reproducido con el código de `HEAD`). Es una
zona compartida con Arturo (`accountLimits.constants.ts`).
**Estado:** resuelto en `fix/stale-db-tests-stores` (2026-11-13): el test lee el límite de `ACCOUNT_LIMITS` en vez de un 3 fijo, y se sacó el caso del dueño ajeno (la verificación la hace `createBranchAction`, no el servicio; el motivo quedó escrito en el test). `branch-limits.dbtest.ts` pasa y la regresión de la 14b ya es válida.
**Fuente:** `reviews/stage-1-tests-1.md`

## 2026-11-10 · etapa 1 · menor · `get-store-cash-settings.data.ts:26-29`

**Qué:** para una tienda fuera de la bandera, igual consulta `store_cash_settings` aunque el resultado siempre sea
`DISABLED`. Desde la etapa 7 la llaman todas las ventas, cobros y reembolsos de todas las tiendas: una consulta de
más por operación mientras la bandera esté apagada.
**Por qué no bloquea:** optimización, no corrección; se puede hacer ahora o en la etapa 7 sin romper nada.
**Estado:** abierto.
**Fuente:** `reviews/stage-1-code-review-1.md`, hallazgo 5.

## 2026-11-10 · etapa 1 · menor · `ensure-main-cash-register.data.ts:39`

**Qué:** bloquea la tienda pero no mira `deleted_at`: para una sucursal activa de una tienda cerrada, crearía la
caja. Hoy no pasa porque todas ya tienen caja y los llamadores pasan por un guard que rechaza tiendas cerradas.
**Por qué no bloquea:** no tiene llamador real todavía.
**Estado:** resuelto en la etapa 3 — ahora lee `store.deletedAt` bajo el `lockStoreForCashData` y sale con `false` si está cerrada.
**Fuente:** `reviews/stage-1-code-review-1.md`, hallazgo 4; `reviews/stage-3-code-review-1.md`.

## 2026-11-10 · etapa 1 · menor · `ensure-main-cash-register.data.ts:35-37`

**Qué:** cuando no recibe `tx`, abre su propia transacción sin `SET LOCAL lock_timeout = '10s'` ni
`STOCK_TRANSACTION_OPTIONS`, que la regla de bloqueos (4.0 del spec) pide para toda transacción de cajas.
**Por qué no bloquea:** todavía no hay llamadores que abran su propia transacción (recién etapas 3 y 6).
**Estado:** resuelto en la etapa 3 — la transacción propia ahora usa `SET LOCAL lock_timeout = '10s'` y `STOCK_TRANSACTION_OPTIONS`.
**Fuente:** `reviews/stage-1-code-review-1.md`, hallazgo 3; `reviews/stage-3-code-review-1.md`.

## 2026-11-10 · etapa 1 · menor · `ensure-main-cash-register.data.ts:25-26,39,48`

**Qué:** los bloqueos de tienda y del advisory lock van en SQL en línea, con un `TODO(stage 3)`, en vez de usar
`lockStoreForCashData` / `lockBranchCashRegistersAdvisoryData`.
**Por qué no bloquea:** esas funciones todavía no existen (se crean en `cash-locks.data.ts` de la etapa 3); el SQL
en línea ya sigue la regla de 4.0.
**Estado:** resuelto en la etapa 3 — ahora usa `lockStoreForCashData` y `lockBranchCashRegistersAdvisoryData` de `cash-locks.data.ts`, sin SQL en línea.
**Fuente:** `reviews/stage-1-code-review-1.md`, hallazgo 2; `reviews/stage-3-code-review-1.md`.

## 2026-11-10 · etapa 1 · menor · relleno de la migración (tiendas cerradas)

**Qué:** el relleno de `migration.sql` creó "Caja principal" en 5 sucursales activas de 4 tiendas cerradas
(`deletedAt` en la tienda, no en la sucursal) porque solo filtra por `deleted_at` de la sucursal.
**Por qué no bloquea:** no tienen turnos, `lastClosedCash = 0`, una tienda cerrada no se puede abrir ni ver.
**Estado:** resuelto — decisión del usuario (2026-11-10): no se archivan. Quedan como están; no se suma tarea de
limpieza a la etapa 14b.
**Fuente:** `reviews/stage-1-code-review-1.md`, hallazgo 1; decisión en `HANDOFF.md`.
