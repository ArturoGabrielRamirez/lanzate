# Etapa 19 (Turnos sin conexión): revisión de código, vuelta 3

Fecha: 2026-11-15. Rama `feature/cash-offline-shifts`, sin commits: la etapa es el diff del working tree (`supabase/.temp/` es ajeno). Revisa la corrección de `reviews/stage-19-code-review-2.md`: los hallazgos 1, 2 y 3 (importantes), el 4 con la opción (b) de Horacio y los menores 5, 6 y 7.

## Resultado

**LISTO.** Los tres importantes, la opción (b) y los tres menores están hechos como dice el spec ("Lo que cambió al implementar", corrección de la revisión 2, y 4.16). Quedan 2 menores nuevos, sin pérdida de datos, anotados en `HALLAZGOS.md`. La etapa pasa a `en tests`.

## Lo verificado sin hallazgos

- **Hallazgo 1: `getMyCashShiftAction(storeId, localClientReferenceId?)`.**
  - **Sin el segundo argumento responde igual que antes.** `localCashShiftReferenceSchema` es `uuid().required()`, así que `undefined` o `null` no valida, no se hace la consulta y `localShiftClosed` no va en la respuesta. Las mismas consultas y el mismo objeto que en `dev`. El único otro llamador son los tests, que no lo pasan.
  - **No deja consultar turnos ajenos.** Primero corren `requireAuth` y `requireStoreAccessForAction(storeId)`. Después, `isOwnCashShiftClosedByReferenceData` busca por `storeId_clientReferenceId` (la tienda del pedido) y exige `openedByUserId === dbUser.id`. Un turno de otra tienda o de otro usuario responde `false`, igual que una referencia desconocida, y solo se devuelve un booleano. No hay forma de distinguir "no existe" de "es de otro".
  - **En el cliente.** `useMyCashShift` lee el turno local antes de llamar. `mergeWithDevice` solo lo descarta si la respuesta corresponde a la misma referencia que preguntó (`stored.clientReferenceId === askedReference`), así que un turno local que cambió mientras tanto no se pierde. El aviso sale una vez, porque el registro del dispositivo se borra y la próxima carga ya no pregunta. El cierre propio no dispara el aviso por error: el turno local se descarta al encolar su cierre.
- **Hallazgo 2: `CONFLICT` cerrados en el historial y el balance.**
  - `listCashShiftsData` y `getBalanceShiftDifferencesData` usan el mismo filtro: `status in CLOSED_CASH_SHIFT_STATUSES` y `closedAt: { not: null }`.
  - **Para un `CLOSED` no cambia nada,** porque siempre tiene `closedAt`. Los filtros de sucursal, caja, cajero y fechas no cambian. `count` y `findMany` comparten el mismo `where`, así que el total y la paginación siguen coherentes. El orden sigue siendo `closedAt desc, id desc`.
  - **Balance (etapa 17).** Pagos, reembolsos, ventas y costos no miran el estado del turno (`get-balance-payments`, `get-balance-refunds`, `get-balance-sales-and-costs`). Lo único que cambia es que la tarjeta de diferencias suma las filas de los `CONFLICT` cerrados.
  - No queda ninguna otra lectura con `status: 'CLOSED'` que deba incluirlos. `open-cash-shift.data.ts:21` busca el cierre anterior de la caja y está bien que deje afuera un `CONFLICT`, que no es dueño de `lastClosedCash`.
  - Badge `sm` `warning` "Choque" (`history.conflict`), con textos en es/en.
- **Hallazgo 3: la apertura espera al cierre anterior.**
  - En `isWaitingOnCashShift`, la rama `isOpen` espera cualquier cierre de `outstanding` (ya filtrado por cajero y tienda) que no esté en revisión y sea anterior. Un cierre `closedElsewhere` queda en revisión y no frena.
  - **El sondeo de 3 s está bien acotado.**
    - El diálogo se monta solo mientras está abierto (`isOpenCashShiftDialogOpen && storeId`, `pos-page-content.tsx:588`), y el efecto limpia el intervalo y los dos listeners al desmontarse o al cambiar `queuedClose`.
    - El intervalo existe solo si `queuedClose !== 'none'`. Cada vuelta lee IndexedDB, sin servidor.
    - `getQueuedCashShiftCloseState` no dispara `OFFLINE_QUEUE_CHANGED_EVENT`, así que no hay bucle. Un `setQueuedClose` con el mismo valor no vuelve a renderizar.
    - La lista de cajas se pide al servidor una sola vez, cuando el estado pasa de `pending`/`review` a `none`.
  - Con conexión y `pending`, el envío se corta con un `toast`. Sin conexión, la apertura se encola y espera. Con `review`, el botón queda deshabilitado.
- **Hallazgo 4, opción (b).**
  - Con `closedElsewhere`, la ronda deja el cierre en `requires_review` con `CASH_SHIFT_CLOSE_SUPERSEDED_ERROR` y lo marca en revisión en `outstanding`, así que no frena nada.
  - El panel arma `closeSuperseded` con el conteo y el retiro, y solo ofrece "Quitar".
  - `listQueuedCashShiftCloseKeys` y `getQueuedCashShiftCloseState` lo saltean.
  - "Quitar" anuncia `applied: false` y el proveedor recarga, sin efectos de más.
- **Menor 5.** El duplicado se busca después del permiso y antes de decidir si el movimiento es tardío. El tardío no lee `expectedRevealedAt` y se graba con `recordedAfterReveal: false`. El orden de bloqueos sigue igual: tienda, turno `SHARE`.
- **Menor 6.** El detalle nombra "movimiento" por `cashMovementId`. El aviso manda `LATE_OFFLINE_MOVEMENT`, con su rama en el `select` de es/en, y el texto de la venta tardía volvió al de `dev`.
- **Menor 7: "Corregir conteo" en un `CONFLICT` cerrado.**
  - El orden es tienda `KEY SHARE` → `lockCashShiftData(… 'NO KEY UPDATE')`, igual que antes.
  - `withConflictClosedAtData` solo hace una lectura más si la fila es `CONFLICT`, así que un `CLOSED` hace las mismas consultas.
  - El servicio solo inserta la corrección (`createCashShiftCountCorrectionData`) y no toca `lastClosedCash` ni la caja.
  - La acción no tiene otro chequeo de `status`. El botón del detalle depende de `isClosed`.
- **Cola de ventas con la bandera apagada.** Sin operaciones de caja en el dispositivo, `planOfflineSync` devuelve las ventas en el orden de `selectSyncCandidates` y `outstanding` queda vacío, así que nada espera. `syncSale` es el mismo cuerpo que antes, movido a una función. `refreshState` también lee las operaciones del mismo almacén, que no hay, y no cambia lo que se muestra. Además, el POS ni siquiera llama a `getMyCashShiftAction` fuera de la bandera.
- **Convenciones.** Prisma solo en `*.data.ts`. Imports con `@/`. Componentes globales (`Badge`, `Button`, `ConfirmDialog`). Textos en es/en al lado de sus hermanos.
- **Verificación.**
  - `bunx tsc --noEmit`: 0 errores.
  - `bunx eslint` sobre los 67 `.ts`/`.tsx` del diff: 0 errores y 1 aviso que ya existía (`setIsMpQrPaid`, `pos-checkout-form-content.tsx:463`).
  - `bun run test cash-registers` (57 archivos, listados antes, ninguno `.integration.` ni `dbtest`): 55 pasan, 940 tests. Fallan solo los dos casos rotos a propósito y anotados ("a shift in CONFLICT" y "counting the same as left (0 against 0)").
  - `bun run test offline-order-sync` (6) y `bun run test offline-queue` (16): pasan.
  - `bun run test pos-order` (5 archivos, ninguno `.integration.`): 4 pasan. Falla `features/sales/__tests__/create-pos-order-notification.test.ts`, que usa `vi.mock` de vitest y no corre con bun. Ese archivo no es de la etapa ni está tocado.

## Hallazgos

1. **menor**: `features/cash-registers/utils/queue-offline-cash-shift-operation.ts` (`getQueuedCashShiftCloseState`).
   - **Qué pasa.** El cierre de un turno local espera a su apertura, aunque esa apertura esté en revisión, y sigue `pending` sin intentarse. El diálogo de apertura dice entonces "todavía se está subiendo, esperá unos segundos" y, con conexión, no deja abrir. Lo que de verdad frena es la apertura vieja en revisión, que solo se destraba si el cajero la reintenta o la quita. No se pierden datos: el panel de la cola muestra esa apertura en revisión.
   - **Qué propongo.** Que `getQueuedCashShiftCloseState` responda `review` también cuando la apertura del turno de ese cierre (`ref:`) esté en revisión en la cola.
2. **menor**: `features/cash-registers/components/pos/open-cash-shift-dialog.tsx` (estado inicial de `queuedClose`).
   - **Qué pasa.** `queuedClose` vale `none` hasta que termina la primera lectura de IndexedDB. Un envío en línea justo en ese momento, con un cierre en la cola, recibe `SHIFT_ALREADY_OPEN` como antes de la corrección. La ventana es de milisegundos y no se escribe nada.
   - **Qué propongo.** Un estado inicial "mirando" que deshabilite "Abrir" hasta la primera lectura.

Los dos quedan en `HALLAZGOS.md`. No frenan la etapa: se pueden sumar a la etapa de tests o dejar para después.

## Preguntas para el usuario

Ninguna.

## Archivos tocados

- `agent-os/specs/2026-11-10-cajas/reviews/stage-19-code-review-3.md` (este informe)
- `agent-os/specs/2026-11-10-cajas/tasks.md`: línea `Estado` de la etapa 19 → `en tests`.
- `agent-os/specs/2026-11-10-cajas/HALLAZGOS.md`: los 2 menores de esta vuelta.
- `agent-os/refactor-log.md`: la fila de la etapa 19 suma lo de UI de la corrección de la revisión 2 (Badge "Choque", aviso del diálogo de apertura, cierre reemplazado en el panel).
- El spec ya estaba al día (4.16 y "Lo que cambió al implementar", verificado). No hay notas en `docs/` ni en `agent-os/audits/` que dependan de esta etapa.
