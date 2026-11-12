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

## 2026-11-12 · etapa 9 · menor · `features/cash-registers/context/pos-cash-shift-context.tsx:34-41`, `checkout-form/pos-checkout-form-content.tsx:419-421`

**Qué:** ante `CASH_SHIFT_REQUIRED`, el checkout llama a `requestOpenDialog(await refreshCashShift())`. Si la recarga falla (o la pisa otra) y el contexto no tiene respuesta (la primera carga había fallado), `current` es `null` y se muestra "no tenés permiso para abrir una caja" también a quien sí lo tiene. Y si la respuesta nueva ya trae un turno (se abrió en otra pestaña), igual se abre el diálogo de apertura, que termina en `SHIFT_ALREADY_OPEN`. Aparte, quien no tiene permiso ve dos `toast` seguidos ("Abrí tu caja antes de vender." y el de "no tenés permiso"): se acepta, el segundo explica el primero.
**Por qué no bloquea / qué se decidió:** el servidor rechaza igual y la venta no se pierde; son casos de carrera o de red caída. Propuesta: en `requestOpenDialog`, sin respuesta conocida no mostrar el aviso de permiso (el `toast` del servidor ya dijo qué pasa); y en el checkout abrir solo si `fresh` es `null` o `isCashShiftSaleBlocked(fresh)`.
**Estado:** abierto.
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
**Estado:** abierto, para la etapa 19.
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
**Estado:** abierto (lo resuelve la etapa 13)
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
**Estado:** abierto. Candidato a una rama aparte `fix/stale-db-tests-stores`, sin tocar en el flujo de cajas.
**Fuente:** `reviews/stage-1-tests-1.md`

## 2026-11-10 · etapa 1 · menor · `branch-limits.dbtest.ts`

**Qué:** falla por dos motivos ajenos a cajas: (1) el test asume `branchesPerStore = 3` para FREE pero es `2` desde
el commit `4fa55577a`; (2) espera que `createBranchService` rechace por dueño ajeno, pero esa verificación la hace
el llamador (`requireStoreAccessForAction`), no el servicio.
**Por qué no bloquea:** confirmado preexistente de la misma forma (reproducido con el código de `HEAD`). Es una
zona compartida con Arturo (`accountLimits.constants.ts`).
**Estado:** abierto. Candidato a la misma rama `fix/stale-db-tests-stores`, avisando a Arturo.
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
