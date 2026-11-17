# Etapa 19 (Turnos sin conexión): tests, vuelta 1

Fecha: 2026-11-15. Rama `feature/cash-offline-shifts`, sin commits. Revisión de código previa: `reviews/stage-19-code-review-3.md` (`LISTO`).

## Resultado

**LISTO.** No encontré errores en el código de la app.
- `offline-shifts.dbtest.ts` (nuevo) pasa 22/22 contra la base local. Pasó dos veces: solo y dentro de la corrida de los 18 dbtests de cajas.
- Los dos tests rotos a propósito ya están actualizados al comportamiento nuevo.
- La regresión pedida está en verde. Las únicas fallas son tres que ya existían y no tienen relación con la etapa (ver "Corridas").
- `tsc` da 0 errores y `eslint` no marca nada en los 12 archivos de test.
- No modifiqué ningún archivo de la app.

## Tests escritos o cambiados

### Nuevos

**`__tests__/features/sales/plan-offline-sync.test.ts`** (22 casos, unitario puro)
- **`selectCashShiftOperationCandidates`:**
  - toma solo las operaciones del cajero y la tienda actuales;
  - sin usuario o sin tienda, no toma nada;
  - aplica la misma regla de vencimiento que las ventas: pendiente, fallida con su reintento vencido, o trabada en "subiendo". Nunca toma una en revisión.
- **`planOfflineSync`:**
  - sin operaciones de turno, devuelve las ventas exactamente como las dejó `selectSyncCandidates` (la cola de siempre, con la bandera apagada);
  - con operaciones, ordena por hora del dispositivo: apertura → ventas → movimiento → cierre, aunque lleguen desordenadas;
  - si dos tienen la misma hora, conserva el orden en que llegaron;
  - una hora ilegible no rompe la ronda.
- **`isWaitingOnCashShift`:**
  - la venta, el movimiento y el cierre de un turno sin conexión esperan a su apertura, incluso si la apertura está en revisión, y dejan de esperar cuando se quita;
  - la apertura no espera a nada de su propio turno;
  - el cierre espera a las ventas y movimientos de su turno hechos antes que él, pero no a los posteriores ni a los que están en revisión;
  - lo que es de otro turno no frena;
  - una venta de un turno del servidor no espera a su cierre;
  - una venta "sin caja" nunca espera;
  - una apertura espera al cierre anterior del mismo cajero, salvo que ese cierre esté en revisión o sea posterior a ella (hallazgo 3).
- **`withRecordedCashShiftId`:**
  - le pone el id del servidor a las ventas y operaciones del turno, sin modificar el original;
  - no toca la apertura, los otros turnos ni lo que ya tenía id.
- **`cashShiftKeyOfItem`.**
- **`classifyCashShiftSyncError`:**
  - reintenta cuando no hubo respuesta, cuando venció la sesión, ante `BUSY` y ante `SHIFT_ALREADY_OPEN`;
  - manda a revisión `FORBIDDEN`, `REGISTER_UNAVAILABLE` y `SHIFT_NOT_OPEN`.

**`__tests__/features/sales/offline-cash-shift-queue.test.ts`** (16 casos)
- Usa los módulos `data` reales sobre un IndexedDB mínimo en memoria; happy-dom no trae uno.
- **Un almacén, dos tipos de fila:**
  - `listPendingOrders` y `getQueueStats` dejan afuera las filas con `kind: 'cash-shift-operation'`;
  - `listPendingCashShiftOperations` devuelve solo esas filas;
  - `updatePendingCashShiftOperation` nunca toca una venta, aunque tenga el mismo id;
  - borrar una operación no borra la venta.
- **`queueOfflineCashShiftOperation`:**
  - la apertura queda guardada bajo su `clientReferenceId`, con el cajero, la tienda y la hora del dispositivo, y despierta la sincronización;
  - un cierre recibe un id propio;
  - sin sesión, responde `false` y no guarda nada.
- **`hasQueuedItemsOfCashShift`:** reconoce las ventas y los movimientos del turno, y un id vacío nunca coincide.
- **`listQueuedCashShiftCloseKeys` y `getQueuedCashShiftCloseState`:**
  - devuelven `none`, `pending` o `review` (`review` gana);
  - no cuentan lo de otro cajero, otra tienda, ni las aperturas o movimientos;
  - un cierre `closedElsewhere` no oculta nada ni frena.
- **Turno guardado en el dispositivo (decisión 1):**
  - se guarda por usuario y tienda, y al leerlo las fechas vuelven a ser `Date`;
  - se borra cuando se pide;
  - sin usuario, no se escribe nada;
  - una copia rota se lee como si no existiera;
  - la lista de cajas se guarda por tienda y sucursal.

**`__tests__/features/sales/offline-cash-shift-sync.test.tsx`** (10 casos)
- Prueba `useOfflineOrderSync` de punta a punta, con la cola y las acciones simuladas.
- Sin operaciones de turno, la acción de cajas nunca se llama y las ventas mantienen su orden.
- Para un turno abierto sin conexión, el orden de subida es: apertura → `sale:s-1(shift-new)` → `sale:s-2(shift-new)` → `movement:shift-new` → `close:shift-new`. Las ventas y el cierre suben con el id que devolvió la apertura, y se avisan las tres respuestas.
- Si la apertura responde `FORBIDDEN`, queda en revisión y frena su venta y su cierre.
- Si la apertura no recibe respuesta, pasa a `failed` con su próximo reintento.
- Si el cierre anterior no subió, la apertura espera. Cuando el cierre sube, la apertura va después, en la misma ronda.
- Un cierre que recibe `closedElsewhere` queda en revisión con `CASH_SHIFT_CLOSE_SUPERSEDED_ERROR` y se avisa.
- Las operaciones de otro cajero o de otra tienda no se suben ni aparecen en el panel.
- "Quitar" solo funciona con una operación en revisión, y avisa `applied: false`.

**`__tests__/features/cash-registers/use-my-cash-shift-device.test.tsx`** (10 casos)
- **Copia en el dispositivo:**
  - una carga con turno se guarda en el dispositivo, y una carga sin turno borra la copia;
  - si el POS arranca sin conexión y la primera carga falla, sigue con la copia (estado `error`, con las fechas como `Date`);
  - sin copia no se muestra nada, y una copia de una tienda en "Sin cajas" no se usa;
  - `setLocalShift` escribe la copia y `setLocalShift(null)` la borra.
- **Turno local:**
  - le gana a la respuesta del servidor, y en cada carga se pregunta al servidor por su referencia;
  - con `localShiftClosed`, se descarta, se borra la copia y se llama una sola vez a `onLocalShiftClosed`; la carga siguiente ya no pregunta;
  - si su cierre está en la cola, no se muestra.
- **Turno del servidor con su cierre en la cola:** no se muestra. Un cierre de otro turno, o uno `closedElsewhere`, no oculta nada.

**`__tests__/features/cash-registers/offline-cash-shift-components.test.tsx`** (13 casos)
- **`OpenCashShiftDialog`:**
  - sin conexión, usa la lista de cajas guardada y muestra `offlineNotice`. La apertura va a la cola con un UUID como id; no se llama a la acción, se arma el turno local y sale el aviso `queued`;
  - sin conexión y sin lista guardada, muestra `registersError`;
  - con conexión pero sin respuesta, encola con **la misma** referencia que mandó la llamada en línea;
  - con el cierre anterior todavía subiendo y conexión, aparece el aviso; al tocar "Abrir caja" sale un `toast` y no se envía ni se encola nada;
  - lo mismo sin conexión: la apertura se encola;
  - con el cierre anterior en revisión, aparece el aviso y "Abrir caja" queda deshabilitado;
  - un cierre `closedElsewhere` no frena la apertura.
- **Panel "Operaciones de caja":**
  - no muestra nada si no hay operaciones;
  - muestra una línea por operación, con su estado;
  - "Reintentar ahora" aparece siempre; "Quitar", solo en revisión y con confirmación;
  - en revisión, muestra el motivo del servidor;
  - un cierre `requires_review` reemplazado por otro muestra el conteo y el retiro, y solo ofrece "Quitar";
  - mientras sube, no hay botones;
  - un egreso se ve con su monto.

**`__tests__/features/cash-registers/offline-shifts.dbtest.ts`** (22 casos, base de pruebas)
- **Apertura:**
  - repetida, es idempotente: una sola fila, la misma respuesta y un solo `SHIFT_OPENED`;
  - **la misma apertura subida dos veces a la vez** (`Promise.allSettled`): las dos responden el mismo turno y queda una sola fila;
  - **choque por caja**: queda `CONFLICT` sin `previousShiftId`. El turno normal sigue `OPEN`, `lastClosedCash` no cambia y sale `OFFLINE_OPEN_CONFLICT`. El cajero del choque puede abrir otra caja en línea, y el choque aparece en `listUnclosedConflictCashShiftsData`;
  - **choque por persona**: queda `CONFLICT` y la caja sigue `FREE`;
  - **dos cajeros abren la misma caja a la vez**: queda uno `OPEN` y uno `CONFLICT`;
  - con la tienda en "Sin cajas", responde `applied: false`, sin fila y sin avisos;
  - la apertura queda con la hora del dispositivo; una hora futura se recorta a ahora.
- **Movimiento:**
  - duplicado, queda una sola fila;
  - **tardío**: queda en ese turno, con `recordedAfterReveal: false` y un ajuste `LATE_OFFLINE_SALE` en efectivo de −250, con `cashMovementId`. Al subirlo dos veces no se duplica nada, y sale un solo `LATE_ADJUSTMENT` con `LATE_OFFLINE_MOVEMENT`;
  - hecho después del cierre: `SHIFT_NOT_OPEN`, sin movimiento ni ajuste;
  - en un `CONFLICT` sin cerrar: va a ese turno, sin ajuste.
- **Cierre:**
  - usa la hora del dispositivo, calcula la diferencia, registra el retiro, deja `lastClosedCash` y sale `SHIFT_CLOSED`;
  - **`closedAt` queda acotado por `openedAt`** (reloj atrasado) **y por ahora** (reloj adelantado);
  - un reintento responde `closedElsewhere: false` y no escribe de nuevo;
  - **el supervisor cierra un `CONFLICT` desde Cajas**: sigue `CONFLICT` y no toca `lastClosedCash`. El cierre encolado que llega después responde `closedElsewhere: true` y no pisa el conteo;
  - el cajero cierra su `CONFLICT` desde la cola: sigue `CONFLICT`, el retiro queda en ese turno y la caja no cambia. Después, el cierre normal sí fija la caja.
- **`CONFLICT` sin cerrar frena:**
  - archivar la sucursal (`errors.branch.hasOpenCashShifts`);
  - cerrar la tienda (`errors.store.hasOpenCashShifts`);
  - pasar a "Sin cajas" (`SETTINGS_OPEN_SHIFTS`);
  - archivar la caja (`REGISTER_HAS_OPEN_SHIFT`).
  Una vez cerrado, archivar la caja y pasar a "Sin cajas" funcionan.
- **Reembolso de MP:** sobre un `CONFLICT` sin cerrar no se escribe nada. Sobre uno cerrado queda un solo `MP_REVERSAL` de −300, idempotente.
- **Historial y balance:** un `CONFLICT` cerrado aparece en `listCashShiftsData` con `isConflict` y en `getBalanceShiftDifferencesData`. Sin cerrar, no aparece en ninguno.
- **Corregir conteo:** sin cerrar, `SHIFT_NOT_CLOSED`. Cerrado, se guarda la corrección y la caja no cambia.
- **Anular movimiento:**
  - sin cerrar, el cajero lo anula sin ajuste;
  - cerrado, el cajero recibe `FORBIDDEN`;
  - cerrado, el supervisor lo anula con un ajuste `MOVEMENT_VOIDED` de +200.
- **`isOwnCashShiftClosedByReferenceData`:**
  - turno propio cerrado: `true`;
  - propio abierto: `false`;
  - de otra persona: `false`;
  - de otra tienda: `false`;
  - referencia desconocida: `false`.

### Ampliados o corregidos

- **`__tests__/features/cash-registers/resolve-payment-cash-shift.test.ts`**
  - El caso roto "a shift in CONFLICT" pasa a ser "a CONFLICT shift of another person", que sigue dando `CASH_SHIFT_UNKNOWN`.
  - Casos nuevos:
    - su propio `CONFLICT` sin cerrar: queda vinculado como `OPEN`, con `SHARE` y después la lectura de `closedAt`;
    - su propio `CONFLICT` cerrado: queda como `CLOSED`;
    - `OPEN` y `CLOSED` no hacen la lectura extra;
    - una referencia conocida se traduce antes del `SHARE` y sin `FOR UPDATE`;
    - una referencia a un `CONFLICT` propio queda vinculada;
    - una referencia desconocida da `CASH_SHIFT_UNKNOWN` sin bloqueo;
    - una referencia de otra persona da `CASH_SHIFT_UNKNOWN`;
    - si viene el id, se usa ese y no se traduce la referencia.
  - Para esto, la transacción falsa suma `cashShift.findUnique`.
- **`__tests__/features/cash-registers/pos-cash-shift-components.test.tsx`:** el caso roto "counting the same as left (0 against 0)" ahora espera también `clientReferenceId` (un UUID v4).
- **`__tests__/features/cash-registers/lock-order/open-shift-lock-order.test.ts`** (10 casos nuevos):
  - la apertura en línea con `clientReferenceId` hace las mismas consultas, guarda la referencia y no escribe `status`;
  - **orden de la apertura sin conexión, empleado:** tienda `KEY SHARE` → referencia → modo → empleado `SHARE` → sucursal → caja `NO KEY UPDATE` → referencia → cajas abribles → turno de la persona → último cerrado → insert;
  - **dueño:** el mismo orden, sin el empleado;
  - choque por caja y choque por persona: el insert va como `CONFLICT`, sin "pase de caja";
  - un reintento corta después de la tienda;
  - una segunda subida ve la primera bajo la caja;
  - "Sin cajas" no toca ni el empleado ni la sucursal;
  - sin permiso, rechaza;
  - la hora futura se recorta;
  - ninguna consulta usa `FOR UPDATE`.
- **`__tests__/features/cash-registers/get-my-cash-shift.action.test.ts`** (3 casos nuevos):
  - sin referencia, o con `null`, no viene el campo y no se lee nada;
  - una referencia que no es UUID se ignora;
  - con una referencia válida, se pregunta por (tienda, usuario de la sesión, referencia) y se devuelve `localShiftClosed`.
- **`__tests__/features/cash-registers/cash-registers-screen.test.tsx`** (4 casos nuevos sobre `ConflictShiftsCard`):
  - el supervisor la ve, con el detalle;
  - sin choques, no aparece;
  - quien no supervisa no la ve;
  - "Cerrar turno" abre el cierre de ese turno.
- **`__tests__/features/cash-registers/cash-shifts-history.test.tsx`** (1 caso nuevo): el Badge "Choque" aparece solo en la fila del `CONFLICT`.

## Corridas

Antes de cada filtro listé qué archivos agarraba. Ninguno incluyó un `.integration.` ni se usó `bun test` sobre un archivo que tocara la base. Los dbtests corrieron solo con `TEST_DATABASE_URL=…127.0.0.1:54322/lanzate_test bun run test:db`, y el script confirmó `against 127.0.0.1/lanzate_test`.

| Comando | Resultado |
|---|---|
| `bun run test:db offline-shifts` | **1/1, 22 pass, 0 fail** |
| `bun run test:db cash-registers` (los 18 dbtests de cajas, con balance de la etapa 17 y gastos de la 18) | **18/18 archivos**, 326 tests, 0 fallas |
| `bun run test:db later-payments.dbtest order-cancel-refund.service.dbtest order-payment-webhook-refund.dbtest create-pos-order.data.dbtest mp-payment-change.dbtest payment-surcharges.dbtest branch-limits.dbtest` | 6/7. Falla `order-cancel-refund.service.dbtest.ts` (2 de 3), **ya existía**: está documentado en `stage-8a-tests-1.md`, hallazgo 1 (la sucursal no tiene `BranchPaymentMethod`, `create-order-transaction.service.ts:481`). La etapa 19 solo agregó `expectedShiftClientReferenceId` en la línea 535 |
| `bun run test cash-registers offline-order-sync offline-queue pos-order plan-offline-sync offline-cash-shift features/employees/__tests__ delete-store-service fire-notification payment-methods-label get-last-orders-for-drawer` (78 archivos: los 8 de orden de bloqueos 9.1, balance, gastos, offline-order-sync, offline-queue y pos-order) | **76/78**, 1185 tests. Fallan `features/notifications/__tests__/fire-notification.test.ts` y `features/sales/__tests__/create-pos-order-notification.test.ts`, **que ya fallaban antes**: usan `vi.mock` de vitest y no corren con bun. Ninguno está tocado (la revisión 3 ya lo había anotado para el segundo) |
| `bunx tsc --noEmit` | **0 errores** en todo el repo |
| `bunx eslint` sobre los 12 archivos de test | 0 errores, 0 avisos |

## Hallazgos

No encontré errores en el código de la app. Lo que sigue es para tener en cuenta:

1. **menor (ya conocido)**, `features/cash-registers/utils/queue-offline-cash-shift-operation.ts` (`getQueuedCashShiftCloseState`). Es el menor 1 de la revisión 3 y sigue igual: el cierre de un turno local cuya apertura quedó en revisión figura como `pending`, y el diálogo dice "esperá unos segundos" cuando en realidad hay que reintentar o quitar la apertura. No escribí un test que fije este comportamiento, para no consolidarlo. Ya está en `HALLAZGOS.md`.
2. **menor (ya conocido)**, `features/cash-registers/components/pos/open-cash-shift-dialog.tsx:117`. Es el menor 2 de la revisión 3: `queuedClose` vale `none` hasta la primera lectura. Ya está en `HALLAZGOS.md`.
3. **menor (del entorno de tests, no de la etapa)**, `__tests__/features/cash-registers/cash-registers-screen.test.tsx:92`.
   - **Qué pasó.** Con la máquina cargada, el primer caso tarda más que el timeout de bun (5 s) porque es el primero en importar la pantalla, y queda colgado. Como su `render` no se limpia, el segundo caso ve los botones del primero y falla. Bun además imprime el DOM entero, y la corrida tardó 580 s.
   - **Cómo lo comprobé.** Pasa entero, 20/20 en 2,3 s, con `--timeout 30000` y también con la máquina libre.
   - **Qué propongo.** Si se repite, un `setDefaultTimeout` más alto en ese archivo, o hacer un import previo de la pantalla en un `beforeAll`.

## Preguntas para el usuario

Ninguna.

## Prueba manual

Se hace en el servidor que ya tenés levantado.
- **Rutas:** el POS está en `/es/new-sale`, con **lo-de-mauri** elegida en el selector de tienda. Cajas está en `/es/stores/lo-de-mauri/operations/cash-registers`.
- **Usuarios:** el dueño, un **supervisor** (empleado con "Supervisar cajas") y **dos cajeros** (empleados con "Operar caja" y "Registrar movimientos", sin "Supervisar cajas"). Usá la tienda en modo **Obligatorio** o **Opcional**.

**Cómo simular "sin conexión".** En Chrome, con la página **ya cargada**, abrí DevTools (F12) → pestaña **Network** → el desplegable de throttling ("No throttling") → **Offline**. Para volver, elegí "No throttling".
- No recargues la página estando en Offline: la app no tiene service worker y la página no carga. Eso no es parte de esta etapa.
- **Dos dispositivos** pueden ser dos navegadores (Chrome y Edge) o dos perfiles de Chrome, cada uno con su sesión y su propio DevTools en Offline.

### A. Abrir, vender dos veces y cerrar sin conexión (tasks.md, caso 1)
1. Entrá al POS como **cajero 1**, con conexión. Si tiene un turno abierto, cerralo.
   - Abrí y cerrá una vez "Abrir caja" con conexión. Así el dispositivo guarda la lista de cajas.
2. Poné **Offline**. Tocá **"Abrir caja"**.
   - Arriba de la lista aparece "Sin conexión: se muestran las cajas que este dispositivo vio por última vez…".
   - Elegí una caja libre, contá lo que dice "quedaron" y abrí.
   - Sale el aviso "Sin conexión: la caja quedó abierta en este dispositivo…".
   - La barra del POS muestra la caja abierta.
3. Hacé **dos ventas en efectivo**.
   - El cartel de arriba cuenta "operaciones sin subir".
   - En el panel de pendientes aparecen la sección **"Operaciones de caja"** (Apertura de … (sucursal), Pendiente) y las dos ventas.
4. Cargá un **egreso** de $100.
   - Aparece en la lista de movimientos de la caja, sin "Anular".
   - Sale "Sin conexión: el movimiento quedó guardado…".
5. **Cerrá la caja**: contá y, si querés, retirá algo.
   - Se salta el paso del esperado y avisa "Sin conexión: no se puede mostrar lo esperado…".
   - El último paso dice que el cierre quedó guardado. No hay ticket.
   - El POS queda **sin turno**; en Obligatorio, pide abrir caja.
6. Volvé a **No throttling** y esperá unos segundos, como máximo 5.
   - El cartel y la sección "Operaciones de caja" se vacían.
7. Como **dueño**, entrá a Cajas → **Historial de turnos**. Aparece **un** turno de cajero 1, cerrado a la hora en que cerraste (no a la hora en que volvió la conexión).
   - Abrí el detalle: tiene las **dos ventas**, el **egreso** y el retiro de cierre.
   - El esperado incluye las ventas y el egreso, y la diferencia es la de tu conteo.
   - No tiene ajustes por "venta sin conexión que llegó después del cierre".

### B. Dos dispositivos sin conexión abren la misma caja (tasks.md, caso 2)
1. Abrí el POS en el **navegador A como cajero 1** y en el **navegador B como cajero 2**, los dos con conexión y sin turno.
   - En los dos, abrí y cerrá "Abrir caja" una vez, para que guarden la lista de cajas.
2. Poné **Offline en los dos**. En los dos, abrí **la misma caja**.
   - Los dos la ven abierta.
3. Hacé una venta en efectivo en cada uno.
4. Volvé la conexión **primero en A**, esperá a que se vacíe su cola, y después en B.
   - A sigue normal.
   - B muestra "Tu caja abierta sin conexión chocó con otro turno: quedó registrada aparte y se avisó al dueño…" y **sigue con su turno**.
5. Como **dueño**:
   - La campana tiene el aviso de **apertura en conflicto**, y llega el mail si lo tenés activado.
   - En Cajas aparece la tarjeta **"Turnos en conflicto sin cerrar"**, con la caja, la sucursal y "cajero 2 · desde …".
   - En la fila de la caja, esa caja figura **en uso por cajero 1**: el choque no la ocupa.
6. En B, cerrá la caja. Con conexión, el cierre se registra.
   - La tarjeta de conflictos desaparece.
   - En el historial, ese turno aparece con el badge **"Choque"**, con la venta de B.
   - La caja conserva el "quedaron" del turno de A cuando A cierre: el cierre del choque no lo cambia.

### C. Cerrar un choque desde Cajas
1. Repetí B.1 a B.4, pero **sin cerrar en B**.
2. Como **supervisor** (y probalo también como dueño), en la tarjeta "Turnos en conflicto sin cerrar", tocá el candado **"Cerrar turno"**.
   - Se abre el cierre de turno ajeno, con el esperado a la vista.
   - Cerralo con un conteo cualquiera y un motivo.
   - La tarjeta desaparece.
   - El turno queda en el historial con "Choque".
   - En la fila de la caja, el "quedaron" **no cambia**.
3. Con un **cajero sin "Supervisar cajas"**, la tarjeta no aparece.
4. En **B**, que seguía con el turno local, hacé una de estas dos cosas:
   - tocá "Actualizar" en el panel de caja, o abrí el diálogo de cierre: sale "Tu turno de este dispositivo ya está cerrado…" y el POS pide abrir caja;
   - si en cambio cerrás desde B **sin conexión** y después volvés a tenerla: en "Operaciones de caja", el cierre queda **"Necesita revisión"** con "No se registró: otra persona ya había cerrado este turno. Tu conteo fue $X (retiro $Y)…". Solo tiene "Quitar". Quitalo y la lista queda vacía.
   - En el detalle del turno, sigue el conteo del supervisor.

### D. Abrir con el cierre anterior todavía en la cola
1. Como **cajero 1**, con un turno abierto, hacé una venta **sin conexión** y después cerrá la caja **sin conexión**.
2. Siempre sin conexión, tocá **"Abrir caja"**.
   - Aparece "Tu cierre anterior todavía se está subiendo… Sin conexión, la apertura se guarda y sube después del cierre."
   - Abrí: la apertura se encola.
3. Volvé la conexión. Se sube primero el cierre y después la apertura.
   - El turno nuevo queda **normal**: no hay tarjeta de conflictos ni aviso de choque.
4. **Con conexión y el cierre todavía en la cola:** repetí los pasos 1 y 2, pero volvé la conexión e **inmediatamente** tocá "Abrir caja".
   - Si alcanzás a verlo, sale el mismo aviso y "Abrir caja" muestra un aviso y no abre.
   - Cuando el cierre sube, unos 3 segundos después, la lista de cajas se recarga y ya se puede abrir.
5. **En revisión** (opcional: ya lo cubren los unitarios de `offline-cash-shift-components.test.tsx`). Cuesta provocar un cierre en revisión desde la interfaz. Quitarle "Operar caja" al cajero no alcanza: la baja del permiso cierra su turno sin conteo y el cierre encolado queda "reemplazado", que no frena. Una forma de lograrlo:
   - el cajero cierra sin conexión;
   - mientras sigue sin conexión, el dueño lo **desactiva** en Empleados;
   - el cajero vuelve a tener conexión: el servidor rechaza el acceso y el cierre queda "Necesita revisión";
   - el dueño lo reactiva.

   Ahora, en el POS del cajero, "Abrir caja" muestra "Tu cierre anterior quedó en revisión…" y el botón queda **deshabilitado**. Tocá "Reintentar ahora" en el panel: el cierre responde "ya cerrado por otro" (lo cerró la baja), queda como reemplazado y el botón se habilita.

### E. POS que arranca sin conexión
1. Como **dueño**, con conexión y un turno abierto en lo-de-mauri, entrá al POS: queda guardada la copia.
   - Necesitás tener otra tienda en el selector.
2. Poné **Offline**. En el selector, cambiá a **otra tienda** y volvé a **lo-de-mauri**.
   - El POS vuelve a cargar el turno, falla y usa la copia: la barra muestra tu caja, con un aviso compacto de error y "Reintentar".
3. Hacé una venta: queda en la cola.
4. Volvé la conexión. La venta sube y aparece **en tu turno**, no "sin caja".
5. Cerrá el turno con conexión, poné Offline y repetí el paso 2.
   - El POS ya no tiene copia: la barra no muestra caja. En Obligatorio, un empleado vería el bloqueo, pero el dueño no.

### F. Cierre con conexión mientras la cola tiene ventas del turno
1. Con un turno del servidor (abierto con conexión), hacé una venta **sin conexión**.
2. Volvé la conexión y, **antes** de que la cola suba (en los primeros segundos), tocá cerrar la caja.
   - Aparece "Hay ventas o movimientos de este turno que todavía se están subiendo…".
   - El cierre se encola: "…se registra solo después de las ventas y movimientos pendientes".
3. En el historial, el turno tiene la venta **adentro del cierre**, no como ajuste tardío.

### G. Movimiento que llega después del cierre de un supervisor
1. El cajero, **sin conexión**, carga un egreso de $300 en su turno.
2. Con el cajero todavía sin conexión, un **supervisor** cierra ese turno desde Cajas.
3. El cajero vuelve a tener conexión.
   - En el detalle del turno, el egreso está y hay un ajuste **"Movimiento sin conexión que llegó después del cierre"** por −$300.
   - Llega el aviso de ajuste posterior.

### H. Visual y varios dispositivos
- Celular: en el POS, el panel de pendientes y la sección "Operaciones de caja" se leen bien, y los botones "Reintentar ahora" y "Quitar" se pueden tocar.
- Badge "Choque" en el historial y tarjeta de conflictos, en modo claro y oscuro.
- Ticket: un cierre sin conexión **no imprime ticket**, y eso es lo esperado. El ticket del turno, desde el detalle, sale normal con lo que se registró.
- Mail: el aviso de cierre con diferencia de un cierre sin conexión llega cuando el cierre sube.

## Archivos tocados

- Nuevos:
  - `__tests__/features/sales/plan-offline-sync.test.ts`
  - `__tests__/features/sales/offline-cash-shift-queue.test.ts`
  - `__tests__/features/sales/offline-cash-shift-sync.test.tsx`
  - `__tests__/features/cash-registers/use-my-cash-shift-device.test.tsx`
  - `__tests__/features/cash-registers/offline-cash-shift-components.test.tsx`
  - `__tests__/features/cash-registers/offline-shifts.dbtest.ts`
- Cambiados:
  - `__tests__/features/cash-registers/resolve-payment-cash-shift.test.ts`
  - `__tests__/features/cash-registers/pos-cash-shift-components.test.tsx`
  - `__tests__/features/cash-registers/lock-order/open-shift-lock-order.test.ts`
  - `__tests__/features/cash-registers/get-my-cash-shift.action.test.ts`
  - `__tests__/features/cash-registers/cash-registers-screen.test.tsx`
  - `__tests__/features/cash-registers/cash-shifts-history.test.tsx`
- `agent-os/specs/2026-11-10-cajas/tasks.md`: el estado de la etapa 19 pasa a `lista para QA manual`.
- `agent-os/specs/2026-11-10-cajas/reviews/stage-19-tests-1.md` (este informe).
