# Etapa 12 · Revisión de código 1

Rama `feature/cash-pos-last-orders-and-ticket`, cambios sin commitear (2026-11-14). Revisé los archivos que informó el
implementador y los que ellos importan: `get-pos-orders-scope.data.ts`, `build-pos-orders-where.ts`, las dos
acciones, las dos funciones de datos, los dos hooks, `use-offline-order-sync.ts`, `pos-page-content.tsx`, el cajón y
el widget, la página del ticket, `get-cash-shift-receipt.data.ts`, `cash-shift-receipt.tsx`,
`can-view-cash-shift-receipt.ts`, `format-receipt-date-time.ts`, `PrintPageShell`, el paso 5 del cierre, los tipos y
los textos.

## Resultado

**CON OBSERVACIONES.** Un hallazgo bloqueante: después de una venta sin conexión (o encolada porque el servidor no
respondió), la recarga automática nueva llama a una acción de servidor dentro de `startTransition` sin `try/catch`.
Sin red, la acción rechaza con un error de red, React 19 manda ese error al `error.tsx` más cercano y el POS queda
tapado por la pantalla de error. Le pasa a todas las tiendas, en la ventana de cuidado. Todo lo demás está bien: el
alcance lo decide el servidor, el ticket tiene todos los `notFound()` y trae S12, y las diferencias anotadas en el
spec son aceptables.

`bunx tsc --noEmit`: 0 errores. `bunx eslint` sobre los 25 archivos de la etapa: 0 errores y 0 avisos. Coincide con lo
que informó el implementador.

## Verificación

### Todas las tiendas (ventana de cuidado)
- **Sin bandera no hay consultas de cajas.** `getPosOrdersScopeData` devuelve `{ kind: 'store' }` antes de cualquier
  consulta si `!isCashRegistersAvailable(storeId)`. Con la bandera, en "Sin cajas" o sin turno propio también responde
  "toda la tienda" (`getStoreCashSettingsData` ya fuerza `DISABLED` fuera de la bandera).
- **Mismas órdenes que antes.** Con alcance "tienda", `buildPosOrdersWhere` devuelve `{ storeId }` para el widget
  (igual que antes: nunca tuvo corte de día) y `{ storeId, createdAt: { gte: medianoche argentina } }` para el cajón.
  Los dos sin filtro de sucursal, con el mismo `orderBy`, `take` y `select`. La única diferencia es desde qué
  medianoche cuenta el cajón (R-11, 11.2).
- **Sin bucles ni pedidos de más.** El evento sale de tres lugares: el `onSuccess` del checkout (venta en línea y venta
  encolada), y `use-offline-order-sync.ts` solo si la ronda subió al menos una venta. Ningún oyente vuelve a disparar
  el evento, `router.refresh()` no cambia `fetch` (depende solo de `storeId`) y el cajón cerrado no escucha. Sin turno,
  `cashShiftId` queda `null` y no agrega ningún pedido. Con turno, el `null → id` del arranque puede sumar un segundo
  pedido, y `requestRef` descarta la respuesta vieja. **Pero** la recarga después de una venta sin conexión rompe el
  POS: ver el hallazgo 1.

### Alcance por turno
- Las dos acciones llaman a `requireAuth` → `requireStoreAccessForAction` → `getPosOrdersScopeData(storeId,
  dbUser.id)`. El cliente no manda ningún id de turno: `cashShiftId` solo se usa como clave de recarga y para elegir
  el texto de lista vacía.
- El turno se busca por `storeId + openedByUserId + OPEN`: es el turno de quien pregunta y de esa tienda (Q4: uno por
  persona y por tienda). El `where` siempre lleva `storeId`. Con turno: `payments.some.cashShiftId = turno` **o**
  `createdByUserId = cajero` y `createdAt >= apertura`. No se ven órdenes de otra tienda ni de otro cajero (salvo una
  orden de otro que tenga un pago de este turno, que pasó por este cajón y está bien que aparezca).
- `Order.createdByUserId` existe en el esquema (`prisma/schema.prisma:1236`).
- Cierre ciego en las listas: ninguna suma, cada venta con su monto (S1). No hay nada que esconder.

### Ticket
- `params` es una promesa y se espera con `await` (Next 16, spec §6.3), igual que las páginas de comprobantes de orden.
- `notFound()` en cada caso: sin acceso (`getStoreAccessContextData` solo cuenta al dueño o a un empleado activo),
  tienda borrada, fuera de la bandera, turno de otra tienda (`findFirst` con `id + storeId`), turno no cerrado
  (`closedAt === null`) y §7 (`canViewCashShiftReceipt`: cajero del turno, quien cerró o supervisor, y
  `getCashActorContext` hace supervisor al dueño, R5).
- Lee lo que guardó el cierre: columnas de cierre del turno y `CashShiftMethodTotal`. El cierre sin conteo también
  escribe `CashShiftMethodTotal` (`auto-close-cash-shift.service.ts:50-51`), así que el ticket de un turno cerrado
  solo trae sus métodos.
- S12 completo: tienda, sucursal y caja; cajero (y "Cerró" si fue otra persona); apertura y cierre; efectivo inicial;
  cobrado, reembolsado, esperado y declarado por método (MP verificado marcado); reembolsos en efectivo; movimientos
  por tipo y categoría, sin anulados y sin el retiro de cierre; esperado, contado ("Sin conteo" en un cierre
  automático, con el motivo), diferencia y motivo; retiro y lo que quedó; pagos pendientes a proveedor de la caja.
- `PrintPageShell`: `title ?? \`Comprobante #${orderNumber}\``. Las dos páginas de orden siguen pasando
  `orderNumber` y no pasan `title`: se ven igual que antes.
- Textos `store.cashRegisters.receipt.*`, `closeShiftDialog.done.printReceipt` y `lastOrdersDrawer.emptyShift`: las
  mismas claves en `es.json` y en `en.json`.

### Diferencias anotadas en el spec ("Lo que cambió al implementar", etapa 12)
Todas son aceptables contra `tasks.md`, §6.1, S1, S12, §6.3, §7 y requisitos §13.4:
- **`use-offline-order-sync.ts`:** hace falta. Ahí es donde la venta encolada llega al servidor, y R-11 pide que la
  lista se recargue.
- **`title` opcional en `PrintPageShell`:** no cambia los comprobantes de orden.
- **`subdomain` y `receiptHref` opcionales:** el diálogo de cierre lo va a reusar la etapa 13 desde la pantalla de
  cajas. Sin `subdomain`, no se muestra el botón.
- **`scope` opcional en las funciones de datos:** mantiene `later-payments.dbtest.ts`, y el valor por defecto es
  "toda la tienda", el comportamiento de antes.
- **El widget sin turno sigue sin corte de día:** es lo que dice §13.4, "toda la tienda, como hoy". El widget nunca
  tuvo "hoy".
- **"Todavía no hay ventas en este turno":** texto nuevo, en los dos idiomas.
- **Esqueletos solo en la primera carga:** evita el parpadeo después de cada venta.
- **`formatReceiptDateTime` con zona fija:** correcto, porque el ticket se arma en el servidor.
- **Cierre ciego en el ticket:** ✅ decidido por Horacio el 2026-11-14 (el cajero ve todo en el ticket de su turno
  cerrado). Quedó anotado en el spec.

## Hallazgos

1. **bloqueante** · `features/sales/hooks/use-pos-last-orders.ts:27-35`, `features/sales/hooks/use-pos-last-orders-drawer.ts:24-32`
   (los dispara `features/sales/components/pos-page-content.tsx:581`)
   - **Qué está mal.** El `onSuccess` del checkout dispara `POS_SALE_COMPLETED_EVENT` también cuando la venta se
     encoló:
     - con `!navigator.onLine` (`pos-checkout-form-content.tsx:361`);
     - o porque el servidor no respondió (`:442-447`).

     El widget escucha siempre, y el cajón mientras está abierto. Los dos llaman a la acción de servidor dentro de
     `startTransition(async () => …)` sin `try/catch`. Sin red, la acción rechaza ("Failed to fetch"; por eso mismo el
     checkout envuelve `createPosOrderAction` en `try/catch`). En React 19.2, un error dentro de la función de
     `startTransition` se manda al error boundary más cercano: `app/[locale]/(private)/error.tsx` reemplaza el POS
     justo después de cobrar sin conexión. "Reintentar" vuelve a montar los hooks, que piden otra vez sin red y caen
     de nuevo.
   - **Por qué es bloqueante.** Antes de la etapa, el widget pedía solo al cambiar de tienda, así que una venta sin
     conexión no disparaba ningún pedido. El problema es nuevo, le pasa a todas las tiendas (no depende de la bandera)
     y rompe justo el camino que la cola sin conexión existe para cubrir.
   - **Qué propone.**
     - En los dos hooks, envolver la llamada en `try/catch` dentro de la transición, como hace
       `use-pos-product-search.ts:52-54` con `.catch(() => null)`.
     - Si falla (error de red o `hasError`), **dejar las filas que había** en vez de vaciar la lista: hoy el `else`
       hace `setLastOrders([])` y `setOrders([])`. Con recargas automáticas, un error pasajero ya no debería borrar
       el widget.
     - Opcional: no disparar el evento en `onSuccess` si `!navigator.onLine`. La sincronización lo dispara igual
       cuando la venta sube.

2. **menor** · `features/cash-registers/utils/format-receipt-date-time.ts:8-22`
   - **Qué.** Es una copia de `formatShiftOpenedAt` (`features/cash-registers/utils/format-shift-opened-at.ts:9-20`)
     con `year: 'numeric'` de más.
   - **Qué propone.** Se puede dejar así. Si se toca, que `formatShiftOpenedAt` acepte `{ withYear }`, o que las dos
     compartan las opciones base.

3. **menor** · `features/cash-registers/components/print/cash-shift-receipt.tsx` (sección de métodos)
   - **Qué.** S12 dice "ventas y cobros por método". El ticket muestra lo cobrado, reembolsado, esperado y declarado
     por método, pero no **cuántas ventas** tuvo el turno. Leído literal, "ventas" puede ser solo el título.
   - **Qué propone.** Nada por ahora. Ver la pregunta 1.

## Preguntas para el usuario

1. ¿El ticket de cierre tiene que mostrar la **cantidad de ventas** del turno (S12, "ventas y cobros por método")?
   - (a) No: "ventas y cobros por método" es el cobrado por método, como está ahora.
   - (b) Sí: sumar una línea "Ventas: N" (órdenes con algún pago del turno), calculada al imprimir.

   Recomendación: **(a)** para esta etapa. El cierre no congela esa cantidad, así que habría que contarla al imprimir.
   Si hace falta, se suma con el mail de la etapa 15, que lleva el mismo contenido.

## Tests para el tester

- **Unitarios.**
  - `buildPosOrdersWhere`:
    - "tienda" sin `since`: `{ storeId }`;
    - "tienda" con `since`: `createdAt.gte`;
    - "turno": el `OR` de pago del turno, o creada por el cajero desde la apertura, sin `since` aunque se lo pasen.
  - `startOfArgentineToday`: a las 22:00 y a las 02:00 (hora argentina) devuelve la medianoche argentina de ese día
    (03:00 UTC).
  - `getPosOrdersScopeData`, con Prisma mockeado:
    - fuera de la bandera, ninguna consulta;
    - en "Sin cajas", "tienda";
    - sin turno, "tienda";
    - con turno, "turno" con `cashierUserId` = quien pregunta.
  - `canViewCashShiftReceipt`: cajero, quien cerró, supervisor, y un tercero sin permiso (`false`).
- **Hooks.** `usePosLastOrders` y `usePosLastOrdersDrawer`:
  - recargan con `POS_SALE_COMPLETED_EVENT`;
  - el cajón cerrado no recarga;
  - cambiar `cashShiftId` recarga;
  - una respuesta vieja se descarta;
  - **la acción rechaza y el hook no lanza ni vacía la lista** (cubre el hallazgo 1, después del arreglo).
- **`use-offline-order-sync`.** Dispara el evento solo si la ronda subió al menos una venta.
- **Render, con `render-with-intl`.**
  - `CashShiftReceipt` con un cierre contado:
    - todos los datos de S12;
    - MP verificado marcado;
    - "Cerró" solo si cerró otra persona;
    - movimientos agrupados.
  - `CashShiftReceipt` con un cierre automático: "Sin conteo" y el texto de `closeKind`.
  - `CloseStepDone` con y sin `receiptHref`.
  - El cajón con `cashShiftId` y sin órdenes: "Todavía no hay ventas en este turno".
  - El widget: esqueletos solo en la primera carga.
  - `PrintPageShell`: con `orderNumber`, "Comprobante #N"; con `title`, el título.
- **Página del ticket**, con mocks: `notFound()` en cada uno de estos casos:
  - sin acceso;
  - fuera de la bandera;
  - turno de otra tienda;
  - turno abierto;
  - un empleado que no es el cajero, ni cerró, ni supervisa.

  Renderiza para el cajero, para quien cerró y para el dueño.
- **`__tests__/features/cash-registers/drawer-scope.dbtest.ts`** (`tasks.md`), con una tienda de
  `CASH_REGISTERS_PREVIEW_STORE_IDS`, o mockeando la bandera:
  - con turno: aparecen las órdenes con pago de ese turno y las creadas por el cajero desde la apertura; no aparecen
    las de otro cajero, las de otra tienda, ni las del cajero de antes de la apertura;
  - sin turno: las de todas las sucursales desde la medianoche argentina; una de las 23:30 del día anterior (hora
    argentina) no aparece;
  - en "Sin cajas", con un turno viejo en la base: toda la tienda.
- **`get-cash-shift-receipt`** (en el mismo `dbtest` o en uno propio):
  - lee `CashShiftMethodTotal` y no recalcula;
  - deja afuera los movimientos anulados y el retiro de cierre;
  - trae los pagos pendientes de la caja.
- **Actualizar `__tests__/features/sales/actions/get-last-orders-for-drawer.action.test.ts`.** Que arme `todayStart`
  con `startOfArgentineToday()` (hoy falla de 21 a 24 h, hora argentina; ver `HALLAZGOS.md`), y que sume el mock de
  `getPosOrdersScopeData`.
- **Siguen pasando:**
  - `__tests__/features/sales/later-payments.dbtest.ts` (llama a `getLastOrdersForDrawerData(storeId)` sin alcance);
  - los tests del cajón y del cierre (`pos-close-cash-shift-dialog.test.tsx`).

## Documentación actualizada

- `tasks.md`: línea `Estado` de la etapa 12 (sigue en revisión, con el resultado de esta vuelta). Las casillas
  marcadas están verificadas. La del test de la acción sigue sin marcar, para el tester.
- `spec.md` ("Lo que cambió al implementar", etapa 12): el cierre ciego en el ticket pasa de pregunta a ✅ decidido
  por Horacio (2026-11-14).
- `agent-os/refactor-log.md`: fila de `feature/cash-pos-last-orders-and-ticket` (ticket nuevo, `title` en
  `PrintPageShell`, esqueletos del widget, "Imprimir ticket").
- `agent-os/audits/launch-roadmap-2026-11.md`: nota en R-11 con la causa, el arreglo y el enlace al spec (en revisión,
  sin mergear).
