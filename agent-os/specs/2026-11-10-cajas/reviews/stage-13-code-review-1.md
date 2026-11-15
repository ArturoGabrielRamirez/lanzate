# Etapa 13 · revisión de código · vuelta 1

Fecha: 2026-11-14. Rama `feature/cash-shifts-history` (desde `dev` v0.107.12), sin commits: working tree contra `HEAD`.
Revisado sobre los archivos que informó el implementador y los que ellos importan.

## Resultado

**LISTO.** Sin bloqueantes ni importantes. Siete menores (abajo) y una pregunta de criterio para Horacio.

Verificación:
- `bunx tsc --noEmit`: 0 errores.
- `bunx eslint` sobre los 52 archivos `.ts`/`.tsx` tocados o nuevos: limpio.
- Claves de `messages/*.json`: todas las que usa la etapa existen en los dos idiomas. Las únicas diferencias entre `es` y `en` (`orders.detail.actions.printRefundReceipt`, `orders.detail.refundRow.*`, solo en `es`) ya están en `HEAD` y no son de cajas.
- Tests de `use-store-page-header-data.ts`: no existe ningún test unitario de ese hook. Su único consumidor (`store-page-blueprint-frame.tsx`) solo lo renderiza `cash-registers-menu-visibility.test.tsx`, que pasa 5/5. Se corrieron uno por uno los 30 archivos `*.test.ts(x)` de `__tests__/features/stores/` **sin** el `*.integration.test.ts`: fallan 9 tests en 3 archivos (`branch-payment-methods-collection-data.action.test.ts` 1, `branch-payment-methods.actions.test.ts` 1, `hooks/use-store-media-slot.test.tsx` 7). Ninguno importa un archivo de esta etapa ni el hook del encabezado (los tres son de medios y métodos de pago, sin cambios desde el 30/10 al 6/11). Los 12 de la corrida del implementador son esos 9 más los del `*.integration.test.ts` que no debió correr. **No hay fallos atribuibles a la etapa.**

## Lo que se verificó

**Corregir conteo (4.6).** `correct-cash-shift-count.service.ts`: `SET LOCAL lock_timeout = '10s'` → `lockStoreForCashData` (tienda `KEY SHARE`) → `lockCashShiftData(..., 'NO KEY UPDATE')` → comprueba tienda y `CLOSED` → lee el conteo vigente (última corrección o `closingCountedCash`) → inserta. Coincide con la fila "Corregir conteo" de 4.0. No toca el turno ni `lastClosedCash`. Dos correcciones a la vez se esperan en el turno, así que el "anterior" de la segunda es el "corregido" de la primera. Un turno `OPEN` o `CONFLICT` da `SHIFT_NOT_CLOSED`. Un turno cerrado sin conteo se puede corregir y guarda `previousCountedCash = null` (la columna es nullable, comentada así en el esquema). Después del commit llama a `notifyCashEvent({ kind: 'COUNT_CORRECTED', ... })`, que anota `CASH_SHIFT_COUNT_CORRECTED` en el historial; el aviso queda para la etapa 15, como el resto. Permiso: la acción pide `can_supervise_cash_registers` con la tienda del turno (leída sin bloqueo, como el resto de las acciones de turno) y la bandera; el servicio vuelve a exigir `isSupervisor`. Esquema propio con `CASH_AMOUNT_MAX`, dos decimales y `reason` 1-500.

**Cerrar un turno ajeno (S2).** `CloseForeignCashShiftDialog` lee el turno por id con `getCashShiftForCloseAction` (supervisor + bandera; el turno tiene que estar `OPEN` y ser de la tienda) y lo pasa al mismo `CloseCashShiftDialog` por `CloseCashShiftSourceContext`. Como la acción solo responde a supervisores, `data.isSupervisor` es siempre `true` y `seesExpectedLive = !blindClose || isSupervisor` es siempre verdadero: **quien cierra un turno ajeno siempre ve el esperado y nunca revela**. La acción devuelve el resumen sin `applyBlindVisibility`, lo que es correcto para ese lector. El cierre en sí usa `closeCashShiftAction`, que ya admitía a quien abrió, al dueño o a un supervisor. Después del cierre, la recarga responde `SHIFT_NOT_OPEN`, la fuente se queda con `shift: null` en estado `ready` y el diálogo sigue en el paso 5 con su foto, como en el POS. El ticket del paso 5 abre la ruta de impresión, que ya permite a un supervisor (`canViewCashShiftReceipt`).

**El POS no cambia.** `useCloseCashShiftSource` devuelve el `CloseCashShiftSourceContext` si está montado y si no `{ data, shift, refresh }` de `PosCashShiftContext`, que es lo mismo que antes leían el diálogo, el paso 1 y `useCloseCashShift`. En el POS no se monta el contexto nuevo, así que el camino es idéntico.

**Detalle del turno.** `getCashShiftDetailService`: supervisor (incluido el dueño), cualquier turno de la tienda; cualquier otro, solo su turno `OPEN`; lo demás es `null` y la página responde `notFound()` (igual que para un id que no existe, sin bandera o sin acceso a la tienda). Esto coincide con §6.3 ("un cajero solo puede ver su turno abierto y, al cerrarlo, su comprobante"): el comprobante del turno recién cerrado ya lo cubre la ruta de impresión de la etapa 12. La fila de §7 "o del que acaba de cerrar" queda cubierta por el ticket, no por esta página (anotado en el spec). Lo que el cierre congeló se lee tal cual; los tres números salen de `computeExplainedDifference`, que suma solo los ajustes `CASH` y usa la última corrección si hay. "Primer conteo" aparece solo si `revealedCountedCash` difiere de `closingCountedCash`. Los movimientos entre turnos son los sin turno de la caja entre el cierre del turno anterior (`previousShiftId`, que escribe la apertura) y la apertura de este.

**Historial.** `listCashShiftsAction`: supervisor + bandera; turnos `CLOSED` de la tienda, filtros por sucursal, caja, cajero y días de cierre (día argentino con `startOfDayInTimeZone`/`endOfDayInTimeZone`), tamaño de página con tope de 100. La tarjeta de turnos de más de 24 h y los cajeros del filtro se leen solo si quien mira supervisa (`page.tsx`).

**Caminos de escritura.** La etapa escribe un solo modelo nuevo, `CashShiftCountCorrection`: `Grep` de `cashShiftCountCorrection` encuentra solo `correct-cash-shift-count.data.ts` (escritura) y las lecturas del detalle y del historial. No empieza a exigir ningún campo nuevo en caminos existentes.

**Puntos del informe del implementador:**
- *Dos hooks de nombre casi igual:* hacen falta los dos (uno pide el turno por id, el otro elige entre los dos contextos), pero los nombres confunden: menor 1.
- *Props opcionales para no romper `cash-registers-screen.test.tsx`:* aceptable para esta vuelta, con una salvedad: menor 2.
- *Sin acción `get-cash-shift-detail`:* correcto. La única lectura es la página de servidor, que llama al servicio directo; una acción sin consumidor sería la misma situación que se corrigió en la etapa 6. Anotado en el spec, porque §7 y la tarea 13.1 la nombran.
- *`revalidatePath` del detalle:* menor 3.
- *Encabezado propio (`isCashShiftDetail`):* correcto, mismo patrón que `isBranchDetail`; la página arma su `StoreDetailPageHeader` con migas a Operaciones y Cajas. El archivo ya figura en 11.1 (etapa 6); se le sumó la etapa 13.
- *"Anular" en los movimientos del detalle:* no está (`canVoid={false}`), como decidió el coordinador y dice 6.3. Pendiente anotado: menor 6.
- *Orden de bloqueos de corregir y `notifyCashEvent`:* correctos (arriba).

## Hallazgos

1. **menor** · `features/cash-registers/hooks/use-cash-shift-close-source.ts` y `features/cash-registers/hooks/use-close-cash-shift-source.ts`
   Los dos hacen falta, pero los nombres solo cambian el orden de las palabras y no dicen qué hace cada uno: `useCashShiftCloseSource(shiftId)` **pide** un turno ajeno por id y `useCloseCashShiftSource()` **elige** el contexto montado. Es fácil importar el equivocado.
   Propuesta: renombrar el primero a algo como `useForeignCashShiftForClose` (archivo `use-foreign-cash-shift-for-close.ts`) y su tipo `UseCashShiftCloseSourceResult` en consecuencia.

2. **menor** · `features/cash-registers/types/cash-registers.types.ts` (`CashRegisterScreenRow.openShift.id?`, `CashRegistersPageContentProps.subdomain?`/`staleShifts?`/`cashiers?`, `CashRegisterRowProps.onCloseShift?`/`subdomain?`)
   Se dejaron opcionales solo para que compile `cash-registers-screen.test.tsx`. En las props de la pantalla es tolerable (sin `subdomain` la pantalla se ve como antes), pero `openShift.id` es un dato que `listStoreCashRegistersData` siempre escribe: opcional, una fila sin id esconde en silencio "Ver turno" y "Cerrar turno".
   Propuesta: que el tester actualice los fixtures de `cash-registers-screen.test.tsx` y que `openShift.id` pase a requerido (y, si se quiere, también `subdomain` en las props de la pantalla y de la fila).

3. **menor** · `features/cash-registers/actions/create-cash-movement.action.ts`, `void-cash-movement.action.ts` y las acciones de cambiar o anular pagos con ajuste (8a)
   No revalidan `CASH_SHIFT_DETAIL_ROUTE_PATTERN` (sí lo hacen cerrar, corregir y las tres acciones de empleados). Impacto bajo: la página es dinámica (lee la sesión) y el caché del router para páginas dinámicas no guarda el contenido entre navegaciones; abrir el detalle de nuevo trae lo último. Solo afecta a un detalle ya abierto en otra pestaña, que de todos modos no se actualiza solo.
   Propuesta: aceptarlo así; si se quiere prolijidad, sumar el `revalidatePath` del detalle en esas acciones cuando se toquen (etapa 15 o la de "Anular" en el detalle).

4. **menor** · `features/cash-registers/data/get-cash-shift-detail.data.ts:141-146`, `list-cash-shifts.data.ts:60-66`, `list-cash-shift-cashiers.data.ts:16-20`, `list-stale-cash-shifts.data.ts:28-32`
   Cuatro copias nuevas de la misma lectura de nombres (`user.findMany` + `isAnonymized ? null : displayName ?? username`), que ya estaba en `get-cash-registers-screen.data.ts:58` y `get-cash-shift-receipt.data.ts:81`: seis copias en la feature.
   Propuesta: una función `getUserDisplayNamesData(userIds): Promise<Map<string, string | null>>` en `features/cash-registers/data/` y usarla en las seis. No urge.

5. **menor** · `features/cash-registers/components/admin/cash-shifts-history.tsx:85-94`
   Los filtros de sucursal y caja salen de las sucursales y cajas **activas** de la pantalla: los turnos de una caja o sucursal archivada siguen en la lista, pero no se pueden filtrar por ella. Además, el esquema usa `INVALID_REFERENCE` como mensaje de una fecha mal formada (`list-cash-shifts.schema.ts:23`), que el usuario no ve porque el campo es `type="date"`.
   Propuesta: aceptarlo para esta etapa (lo normal es filtrar cajas vigentes); si Horacio lo pide, traer también las archivadas que tengan turnos.

6. **menor (pendiente decidido)** · `features/cash-registers/components/admin/cash-shift-detail.tsx:170`
   Los movimientos del detalle no tienen "Anular" (`canVoid={false}`), por decisión del coordinador y como dice 6.3. Anular un movimiento de un turno cerrado (supervisor, con ajuste `MOVEMENT_VOIDED`) existe en el servidor desde la 8a, pero hoy no hay ningún lugar de la interfaz donde hacerlo para un turno cerrado. Tampoco hay "Cerrar turno" desde el detalle de un turno abierto (sí desde la fila de la caja y la tarjeta de más de 24 h).
   Propuesta: anotarlo como pendiente (hecho en `HALLAZGOS.md`) para una etapa posterior.

7. **menor (criterio)** · `features/cash-registers/services/get-cash-shift-detail.service.ts:13-16`, `cash-shift-detail.tsx:173-206`
   Un cajero con cierre ciego que entra por URL al detalle de su turno abierto ve cada pago con su método y su monto, y la apertura. Sumando los pagos en efectivo, la apertura y los movimientos puede reconstruir el esperado, que el cierre ciego le esconde (§4.4). No es una filtración nueva del todo: el cajón y el widget del POS ya le muestran cada venta con su monto (etapa 12), y la página no está enlazada desde el POS. Pero acá los pagos vienen ya separados por método, lo que lo hace trivial.
   Propuesta: ver la pregunta 1.

## Preguntas para el usuario

1. **Detalle del turno abierto con cierre ciego, mirado por el propio cajero.** ¿Qué ve?
   - (a) Como está: cada pago con su método y monto (puede sumar el esperado del efectivo).
   - (b) Los pagos sin monto (número de orden, método y hora), como `paidMethods` del cierre.
   - (c) Ese cajero no ve el detalle de su turno abierto: le alcanza con el POS y, al cerrar, el ticket.
   
   Recomendación: **(c)**. Nadie enlaza esa página desde el POS, §6.3 la pensó para supervisores y el ticket cubre al cajero que cierra; es la opción más simple y no deja una puerta trasera al cierre ciego. Si Horacio prefiere conservarla, (b).

## Archivos tocados (documentación)

- `agent-os/specs/2026-11-10-cajas/reviews/stage-13-code-review-1.md` (este informe)
- `agent-os/specs/2026-11-10-cajas/tasks.md`: casillas de la etapa 13 y estado `en tests`
- `agent-os/specs/2026-11-10-cajas/spec.md`: "Lo que cambió al implementar", etapa 13; fila de navegación y de desactivar empleados en 11.1
- `agent-os/specs/2026-11-10-cajas/HALLAZGOS.md`: cerrado el esqueleto y el encabezado de `shifts/[shiftId]` (etapa 6); menores nuevos
- `agent-os/specs/2026-11-10-cajas/HANDOFF.md`: estado de la etapa 13 e incidente del `*.integration.test.ts`
- `agent-os/refactor-log.md`: fila de la etapa 13
