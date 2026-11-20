# Etapa 16, tests, vuelta 1

Fecha: 2026-11-17. Rama `feature/cash-supplier-payments` (cambios sin commitear). Tester: `feature-tester`. Revisión de código previa: `reviews/stage-16-code-review-1.md` (LISTO).

## Resultado: LISTO

Ningún test mostró un error del código. Todo lo que se pudo correr pasa, incluido el dbtest contra la base de pruebas local. La etapa pasa a `lista para QA manual`. No toqué código de la app.

## Tests escritos

Unitarios nuevos (238 casos: 222 en 9 archivos nuevos y 16 en un archivo ampliado):

| Archivo | Casos | Qué cubre |
|---|---|---|
| `__tests__/features/cash-registers/supplier-payment.schema.test.ts` | 39 | `ORDER_MAX_TOTAL` pasa y un centavo más no; más de dos decimales; ruido de float; 0, negativos y NaN; proveedor obligatorio (120 sí, 121 no); nota y motivo (500); motivo obligatorio al cancelar; ids; `stripUnknown`; los tres esquemas de formulario |
| `__tests__/features/cash-registers/supplier-payment-actions.test.ts` | 25 | Asignar, corregir y cancelar piden `can_supervise_cash_registers`; pagar pide `can_record_cash_movements` (un supervisor sin él, rechazado); el dueño siempre pasa; el permiso se pide contra la tienda leída del servidor (pendiente o caja), nunca una que mande el cliente; pendiente o caja inexistente sin pedir acceso; el esquema corre antes del permiso; el servicio recibe lo validado y el actor |
| `__tests__/features/cash-registers/supplier-payment-actions-flag.test.ts` | 5 | Las cuatro acciones, con los servicios reales y una tienda fuera de la lista de prueba, devuelven `NOT_AVAILABLE` y no abren transacción |
| `__tests__/features/cash-registers/supplier-payment-services.test.ts` | 44 | Los cuatro servicios con la capa de datos simulada: bandera; asignar rechaza `DISABLED` con y sin aporte, sucursal no abierta, caja inexistente, archivada, ajena, bloqueada por el plan; aporte con turno (`OPEN` revalidado bajo `SHARE`) vs caja libre; modo de bloqueo de la caja elegido de entrada; pagar: sin turno, turno `CONFLICT` / cerrado / de otra caja / de otra tienda, permisos (cajero del turno con y sin permiso, otro cajero, supervisor con y sin permiso, dueño), pendiente de otra caja o tienda, no `PENDING`, `recordedAfterReveal`, motivo por defecto o escrito, evento; corregir y cancelar solo `PENDING`, también en "Sin cajas", sin tocar plata |
| `__tests__/features/cash-registers/lock-order/supplier-payments-lock-order.test.ts` | 18 | §9.1: asignar sin aporte, con aporte y turno, con aporte y caja libre, con solo un `CONFLICT` (el modo se lee después de la tienda); corregir; cancelar; pagar (el turno se lee con `status = 'OPEN'` solamente; con un `CONFLICT` y un `OPEN` va al `OPEN`; solo `CONFLICT`: sin turno); anular un egreso vinculado (tienda → turno SHARE → movimiento → pendiente → lectura de `deletedAt` → anula → reabre → desvincula), con la caja archivada rechaza antes de escribir, sin pendiente no cambia, turno cerrado con ajuste. Invariantes: los bloqueos nunca bajan de nivel y ninguna consulta usa `FOR UPDATE`. La excepción documentada (el `update` que desvincula, `unlinkCashMovementSupplierPaymentData`) está nombrada y verificada: corre después del `NO KEY UPDATE` del movimiento y del pendiente, sobre esa misma fila |
| `__tests__/features/cash-registers/dispatch-cash-alert.test.ts` (ampliado, lo existente no se tocó) | +16 (51 en total) | `SUPPLIER_PAYMENT_PAID`: monto igual no avisa (ni lee el contexto), ruido de float no avisa, distinto avisa con la diferencia con signo, el monto y el proveedor, un centavo avisa, nunca al actor, nunca `LARGE_EXPENSE`, contexto nulo; los otros tres eventos no avisan; `notifyCashEvent` registra las cuatro acciones del Historial con su metadata y nunca lanza |
| `__tests__/features/cash-registers/supplier-payment-messages.test.ts` | 29 | Paridad de claves y de parámetros de `store.cashRegisters.supplierPayments.*` en es y en; todas las claves que leen los cinco componentes existen en los dos idiomas; las cuatro acciones del Historial tienen texto; errores y éxitos de la etapa resuelven; el aviso `SUPPLIER_PAYMENT_DIFFERENCE` con `supplier` y la diferencia con signo, y sin proveedor (`?`) |
| `__tests__/features/cash-registers/supplier-payment-components.test.tsx` | 31 | Lista ("Pagar" solo con `canPay`, línea de "reservados" solo si se conoce el efectivo); diálogo de pagar (arranca en el monto asignado, "Pagás $X más" / "Sobran $X", manda lo escrito, cierra y recarga al pagar, queda abierto y muestra el error si falla, "que" y "www" en el motivo llegan completos); diálogo de asignar y corregir (línea de aporte según la caja libre o en uso, el id de la caja viaja, corregir sin aporte); cancelar con motivo obligatorio; tabla ("Pagar" solo con permiso y caja en uso) |
| `__tests__/features/cash-registers/supplier-payment-surfaces.test.tsx` | 21 | Pantalla de cajas: "Asignar" solo para quien supervisa, no en "Sin cajas", no en una caja bloqueada por el plan, línea "reservados", tabla solo para supervisores y lo que abre cada botón; panel del POS: "Pagar" solo con "Movimientos de caja" y turno del servidor (no con `clientReferenceId`); paso 1 del cierre: "Pagar" solo en el POS (no desde la pantalla de cajas), en turno del servidor y con permiso |
| `__tests__/features/sales/pos-page-content-shortcuts.test.tsx` | 10 | `PosPageContent` con el `useKeyboardShortcuts` REAL y el diálogo de pagar real: con el panel, apertura, cierre, movimiento o pagar abiertos, "q" y "w" no se interceptan (control: sin diálogo sí); escribir "que" y "www" tecla por tecla en el motivo del diálogo deja el texto completo y llega así a la acción; pagar limpia el diálogo y recarga el turno |

Test de base (39 casos):

- `__tests__/features/cash-registers/supplier-payments.dbtest.ts` (nombre exacto). Servicios reales, `notifyCashEvent` y el mail mockeados, dueño y tienda propios (`cash-supplier-payments-owner@test.com`, id de la bandera como los demás dbtests de cajas), limpieza filtrando por el mail del dueño, sin `afterEach`, errores con try/catch, concurrencia con `Promise.allSettled` más la invariante (4 rondas cada una):
  - asignar sin aporte (caja libre y con turno); con aporte y turno abierto (ingreso en el turno, y al cerrar contando el aporte no hay diferencia); con la caja libre (ingreso sin turno, `lastClosedCash` sube, el próximo turno abre con diferencia 0); con un `CONFLICT` y un `OPEN` (va al `OPEN`); con solo un `CONFLICT` (la caja es libre y el aporte sube `lastClosedCash`);
  - rechazos: "Sin cajas" con y sin aporte (nada escrito), caja bloqueada por el plan (FREE) con y sin aporte, caja archivada, caja inexistente;
  - asignar y archivar la caja a la vez (nunca un pendiente en una caja archivada; gana uno, el otro rechaza con su error);
  - pagar: sin turno, camino feliz, monto distinto (`paidAmount` y egreso con lo pagado, `assignedAmount` intacto), motivo con "que" y "www", `recordedAfterReveal` después de "Ver diferencia", permisos (cajero sin "Movimientos de caja", otro cajero, supervisor, dueño), `CONFLICT` + `OPEN`, solo `CONFLICT`, pendiente de otra caja (`SUPPLIER_PAYMENT_NOT_FOUND`), inexistente, ya pagado o cancelado, turno ya cerrado;
  - a la vez: pagar dos veces (un solo egreso), pagar y cancelar (uno solo gana; `PAID` si y solo si hay un egreso), pagar y anular el egreso (nunca más de un egreso vinculado ni un error de la base);
  - corregir y cancelar solo en `PENDING` (pagado, cancelado, inexistente), también en "Sin cajas", sin mover plata;
  - anular el egreso: reabre a `PENDING` (sin monto ni quién), desvincula y se puede pagar otra vez; en un turno cerrado por el dueño con su ajuste; con la caja archivada rechaza con `SUPPLIER_PAYMENT_REGISTER_ARCHIVED` sin cambiar nada; un egreso común se anula igual que antes;
  - archivar con un pendiente (`REGISTER_HAS_SUPPLIER_PAYMENTS`), y cancelado se puede;
  - `cash_movements.supplier_payment_id` es único (`P2002`).

## Corridas

1. Unitarios, archivo por archivo con `timeout 120 bun test <archivo>`: los 9 archivos nuevos y el ampliado, todos verdes (cifras arriba).
2. Regresión, los 70 archivos de unitarios de `cash-registers/` (incluidos los 8 `lock-order/*.test.ts` y los 9 archivos nuevos), más `features/notifications/__tests__/fire-notification.test.ts`, `pos-page-content-sale-event.test.tsx` y el nuevo de atajos, uno por uno: 70 de 70 archivos con código de salida 0, 1237 pasan y 0 fallan. Siguen pasando `cash-registers-screen.test.tsx`, `pos-cash-movements.test.tsx`, `pos-cash-shift-components.test.tsx`, todos los `lock-order/*.test.ts`, `fire-notification.test.ts` y `pos-page-content-sale-event.test.tsx`. No corrí ningún `*.integration.test.ts` ni `bun run test cash-registers` completo. No quedó ningún proceso `bun` colgado.
3. Base de pruebas: `docker ps` listaba `lanzate-testdb` (healthy, 54322). Con el comando exacto `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db supplier-payments`: 39 de 39, tres corridas seguidas (sin intermitencias). El runner imprimió `1 files against 127.0.0.1/lanzate_test`. Regresión con el mismo comando y el filtro `cash-registers/`: 19 de 19 archivos de base en verde (`balance`, `branch-store-lifecycle-blockers`, `cash-registers-admin`, `cash-shift-close-race`, `cash-shift-close`, `cash-shift-history`, `drawer-scope`, `employee-lifecycle-blockers`, `lock-timeout-real-error`, `main-register-on-branch`, `mp-reversal-adjustment`, `offline-shifts`, `open-cash-shift`, `order-detail-cash-context`, `payment-changes-and-refunds`, `sale-to-shift`, `stale-shift-alert`, `store-expenses` y `supplier-payments`). La línea `prisma:error ... Unique constraint failed on supplier_payment_id` que se ve en la salida es la esperada del test de la restricción única.
4. `bunx tsc --noEmit`: 0 errores (corrido después del último cambio de tests). `bunx eslint` sobre los 11 archivos de test tocados o nuevos: 0 errores, 0 avisos.

Sin ejecutar: nada. Lo que ningún test cubre y queda para la prueba manual: lo visual, la impresión del ticket, el mail, varios dispositivos, sin conexión real del navegador y cómo muestra el Historial de actividad el antes y el después (los tests verifican lo que se guarda, no la pantalla del Historial).

## Hallazgos

Ninguno bloqueante ni importante. Dos observaciones menores, para anotar en `HALLAZGOS.md` si se quiere:

1. **Menor.** `messages/es.json`, `store.cashRegisters.supplierPayments.payDialog.morePaid` / `lessPaid`, y `pay-supplier-payment-dialog.tsx` (el texto sale siempre que el monto difiere). El diálogo dice "Se avisa al dueño" también cuando quien paga ES el dueño, y el aviso nunca llega al actor (`dispatch-cash-alert.service.ts`, `excludeUserId`, verificado en los tests). Si paga el dueño, nadie recibe el aviso y el texto promete uno. Propuesta: decir "Queda registrada la diferencia" o no mostrar la frase para el dueño. No bloquea. Decisión de producto o de redacción, no de código.
2. **Menor, informativo.** `pay-supplier-payment.service.ts:58`. La revisión de código 1 dejó como menor 1 que el servicio comparaba la caja del turno con `input.registerId` y no con la del pendiente. En el código actual ya compara las dos cosas (`:47` turno contra `input.registerId`, `:58` pendiente contra `input.registerId`), así que un pendiente de otra caja que la del turno se rechaza con `SUPPLIER_PAYMENT_NOT_FOUND`. Lo cubren un unitario y un test de base. Nada que hacer.

Notas de lo que se probó y no es obvio:
- El test de atajos ejerce el `react-hotkeys-hook` real: con ningún diálogo abierto, la tecla "q" y la "w" se interceptan (`preventDefault`) y escribir "que www" en un campo deja `ue `; con el diálogo de pagar abierto (o cualquiera de los cuatro diálogos de cajas) se escribe todo. Es la prueba de que se cerró el hallazgo de `HALLAZGOS.md:345-349`.
- El orden de bloqueos se verifica por el orden de las consultas; el `FOR UPDATE` implícito del `update` de `supplier_payment_id` (índice único) no se ve en el texto SQL y por eso el test lo nombra y lo ubica (después de los dos `NO KEY UPDATE`, sobre la misma fila).

## Preguntas para el usuario

Ninguna de producto que bloquee. Una de redacción, opcional: la observación 1 (si el dueño paga con un monto distinto, qué debe decir el diálogo). Recomendación: dejar el texto como está para la prueba manual y decidir después, junto con la pasada de tono de textos.

## Prueba manual (para el usuario, en su servidor ya levantado)

**Precondición de cuentas y de entorno**
- Tienda `test` de Arturo. En la copia local, sin commitear: `CASH_REGISTERS_RELEASED = true` en `features/cash-registers/constants/cash-registers-release.constants.ts` (`CASH_REGISTERS_PREVIEW_STORE_IDS` no se toca). Modo de la tienda: "Opcional", cambiado desde la pantalla de cajas (nada de SQL ni de scripts: la base es la de producción). No se prueba en `lo-de-mauri`, que es una tienda real de Horacio en la base compartida.
- Dos cuentas: el **dueño** de `test`, y un **cajero**, que tiene que ser empleado de `test` con "Operar caja" y "Movimientos de caja", **sin** "Supervisar cajas".
- Con "Cierre ciego" apagado en los ajustes de cajas si querés ver la línea "De los $X en caja, $Y están reservados..." en el panel del cajero (con cierre ciego el cajero no ve el efectivo y esa línea no aparece; eso es lo esperado).
- Tener un segundo dispositivo o una pestaña de incógnito para el paso de "varios dispositivos" de más abajo.
- La Caja principal arranca **libre** y con $0 (o con lo que tenga: ajustá los montos si no).

**1. Asignar con aporte, caja libre (dueño).** Ir a `/stores/test/operations/cash-registers`. En la fila de "Caja principal" (Libre), tocar el ícono de recibo ("Asignar pago a proveedor en Caja principal"). Proveedor "Arcor", Monto asignado 90000, tildar "La plata entra ahora" (debajo dice "Sube el efectivo de la caja."), "Asignar". Tiene que verse el aviso "Pago a proveedor asignado", el efectivo de la caja subir $90.000 y la fila decir "$ 90.000,00 reservados". Debajo de las cajas de la sucursal aparece la tabla "Pagos pendientes a proveedor" con Arcor, la caja y $90.000.

**2. Corregir (dueño).** En esa tabla, el lápiz ("Corregir el pago a Arcor"): monto 91000, "Guardar"; la tabla muestra $91.000. Volver a corregir a 90000. En el Historial de actividad (`/stores/test/history`) tienen que estar las dos entradas "Pago a proveedor corregido". Mirar si el detalle de cada una muestra el antes y el después (los tests solo prueban lo que se guarda; si el detalle no los muestra, anotalo como menor de la vista del Historial).

**3. Abrir como cajero.** Con la cuenta del cajero, ir al POS (`/new-sale`) y abrir turno en la Caja principal. El diálogo dice "En el cierre anterior quedaron $90.000,00": contar 90000 y abrir **sin que pida motivo**. Tocar la barra del turno: el panel lista "Arcor · $90.000,00" con el botón "Pagar" (y, con cierre ciego apagado, la línea de reservados). El cajero **no** ve "Asignar" en ningún lado (ni en el panel ni en la pantalla de cajas si entra).

**4. Pagar con un monto distinto, escribiendo "q" y "w" (cajero).** En el panel, "Pagar" en Arcor. El diálogo "Pagar a Arcor" arranca en $90.000. Cambiar a 92000: aparece "Pagás $ 2.000,00 más de lo asignado. Se avisa al dueño." En "Motivo" escribir una frase con "q" y "w", por ejemplo "que quedó pagado con la factura de www" y comprobar que cada letra se escribe (no se abre el selector de tienda ni de sucursal). "Pagar". Tiene que aparecer el aviso "Pago a proveedor registrado", el egreso en los movimientos del panel (con el motivo completo) y Arcor desaparecer de la lista. Con la cuenta del dueño: la campana tiene el aviso "Se pagó a Arcor desde Caja principal (...): +$ 2.000,00 respecto de lo asignado (se pagaron $ 92.000,00), en el turno de ...". Si lo paga el dueño y no el cajero, el aviso no le llega a él (es lo esperado).

**5. Anular el egreso y pagar otra vez (cajero).** En el panel, "Anular" sobre ese egreso, con motivo. El egreso queda tachado con su motivo y Arcor **vuelve** a la lista de pendientes. Pagarlo por 90000 (el monto de arranque): se registra y **no llega ningún aviso** al dueño.

**6. Aporte en un turno abierto (dueño).** Con el turno del cajero abierto, asignar $10.000 a "Quilmes" con "La plata entra ahora" (la línea dice "Queda como ingreso en el turno abierto."). En el panel del cajero (cerrarlo y volver a abrirlo para recargar) aparece un ingreso "Aporte del dueño" de $10.000 en su turno, y Quilmes en pendientes.

**7. Asignar sin aporte y cancelar (dueño).** Asignar otro pago (por ejemplo "Coca", $500) sin tildar "La plata entra ahora". En la tabla, la X ("Cancelar el pago a Coca"): pide un **motivo obligatorio** (probar con vacío: no deja) y avisa que la plata sigue en la caja. Confirmar: el pago deja de figurar en la tabla y en el panel del cajero; el Historial tiene "Pago a proveedor cancelado".

**8. Cerrar con un pendiente vivo (cajero).** Dejar "Quilmes" pendiente. En el POS, "Cerrar caja": el paso 1 ("¿Registraste todos los pagos y gastos...?") lista Quilmes con el botón "Pagar" (en el POS sí; abre el diálogo de pagar encima del de cerrar). **No** pagarlo. Contar y cerrar (contar lo que corresponda: efectivo de apertura + aportes − egresos). Verificar el **ticket** (impresión) y el **mail** de cierre al dueño: los dos tienen que listar "Pagos pendientes a proveedor" con Quilmes y su monto (los pendientes ya salían desde las etapas 12 y 15; acá se comprueba con un pendiente creado por la acción nueva).

**8b. Retirar y archivar (dueño).** Con el turno cerrado, en la Caja principal "Retirar efectivo" por todo lo que quedó. Con "Quilmes" todavía pendiente, "Archivar" la caja (necesita permiso de configurar, el dueño lo tiene): se rechaza con "Resolvé o cancelá los pagos pendientes a proveedor de esta caja antes de archivarla." Cancelar a Quilmes y volver a archivar: ahora se puede (o falla por "última caja activa" si es la única de la sucursal, que es otra regla: ese mensaje es normal; en ese caso crear una segunda caja antes).

**9. "Sin cajas" (dueño).** Sin ningún turno abierto, pasar la tienda a "Sin cajas" en el panel de modo. El ícono "Asignar pago a proveedor" **ya no aparece** en ninguna fila. Con un pendiente existente (asignar uno antes de cambiar el modo, o dejar uno que no se haya cancelado): "Corregir" y "Cancelar" siguen funcionando. Volver a "Opcional".

**Lo que los tests no cubren (hacerlo a mano)**
- **Visual y celular:** abrir los cuatro diálogos y la tabla en una pantalla angosta (los diálogos son un cajón desde abajo en el celular; la tabla oculta la columna de caja y de monto y los muestra bajo el proveedor). Revisar que los botones de la tabla (check, lápiz, X) tengan su texto al pasar el mouse y se lean bien en tema claro y oscuro.
- **Varios dispositivos:** con dos pestañas del cajero (o cajero y dueño), pagar el mismo pendiente desde las dos. La segunda tiene que mostrar "Este pago a proveedor ya no está pendiente: alguien lo pagó o lo canceló. Actualizá la pantalla." y el diálogo queda abierto. Lo mismo al cancelar desde el dueño un pendiente que el cajero ya tiene abierto en el diálogo de pagar.
- **Sin conexión (modo avión del navegador):** abrir el turno sin conexión (turno local): el panel y el paso 1 del cierre **no** ofrecen "Pagar" en los pendientes. Con el turno ya abierto y conectado, apagar la red y tocar "Pagar > Pagar": tiene que mostrar un error (no se encola) y el diálogo queda abierto; al volver la red y reintentar, paga.
- **Mail e impresión:** el paso 8 (ticket impreso y mail).
- **Anular con la caja archivada (carrera con el archivado):** no es práctico a mano; lo cubre el dbtest. Si querés verlo: pagar un pendiente, cerrar el turno contando justo lo que corresponda, retirar el efectivo sobrante y archivar la caja (con una segunda caja activa en la sucursal); después, como dueño, anular ese egreso desde el detalle del turno cerrado: tiene que decir "La caja de este pago a proveedor está archivada. Corregilo con un movimiento contrario." y no cambiar nada.

Al terminar, **no commitear** `CASH_REGISTERS_RELEASED = true`: la bandera tiene que volver a `false`.

## Archivos tocados

Nuevos:
- `__tests__/features/cash-registers/supplier-payment.schema.test.ts`
- `__tests__/features/cash-registers/supplier-payment-actions.test.ts`
- `__tests__/features/cash-registers/supplier-payment-actions-flag.test.ts`
- `__tests__/features/cash-registers/supplier-payment-services.test.ts`
- `__tests__/features/cash-registers/supplier-payment-messages.test.ts`
- `__tests__/features/cash-registers/supplier-payment-components.test.tsx`
- `__tests__/features/cash-registers/supplier-payment-surfaces.test.tsx`
- `__tests__/features/cash-registers/lock-order/supplier-payments-lock-order.test.ts`
- `__tests__/features/cash-registers/supplier-payments.dbtest.ts`
- `__tests__/features/sales/pos-page-content-shortcuts.test.tsx`
- `agent-os/specs/2026-11-10-cajas/reviews/stage-16-tests-1.md` (este informe)

Modificados:
- `__tests__/features/cash-registers/dispatch-cash-alert.test.ts` (16 casos nuevos y el encabezado)
- `agent-os/specs/2026-11-10-cajas/tasks.md` (etapa 16: `Estado: lista para QA manual`)

Código de la app: ninguno.
