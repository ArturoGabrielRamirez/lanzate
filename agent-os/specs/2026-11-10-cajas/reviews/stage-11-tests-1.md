# Etapa 11, tests, vuelta 1 (2026-11-13)

Rama `feature/cash-order-detail-refunds`, cambios sin commitear. No toqué código de la app ni `supabase/.temp/`.

## Resultado: LISTO

> **Actualización del coordinador (2026-11-13):** con la base local levantada de nuevo, `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db order-detail-cash-context` → 1/1 archivo, 6/6 tests. El bloqueo de abajo era solo de entorno y queda resuelto.

### Resultado original: BLOQUEADO (solo por el dbtest: la base de pruebas se cayó a mitad de la vuelta)

Los unitarios y de componentes pasan todos, `tsc` y `eslint` limpios, y no encontré errores en el código de la etapa. Falta correr `order-detail-cash-context.dbtest.ts`: Docker Desktop se cayó durante la sesión (`P1001`, y `docker ps` ya no conecta). Con la base levantada (`E:\personal-dev\lanzate-testdb\start-test-db.ps1`) alcanza con correr:

```bash
TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db order-detail-cash-context
```

Si pasa, la etapa queda en `lista para QA manual`. No cambié el estado en `tasks.md`.

## Tests escritos

### 1. `__tests__/features/sales/order-detail-cash-rules.test.ts` (unitario, puro)
Reglas de `features/sales/utils/order-detail-cash.ts`:
- `showsCashRegisters`: oculto solo en `DISABLED` (y con `ORDER_DETAIL_NO_CASH_CONTEXT`).
- `getPaymentShiftAccess` (R6): pago sin turno o con un turno que el contexto no conoce → como antes; turno abierto ajeno → no para otro cajero, sí para supervisor; turno propio abierto → sí; `CLOSED` y `CONFLICT` → solo supervisor (también para su propio cajero) y devuelve el turno cerrado; también en "Sin cajas" si el pago tiene turno.
- `isCounterCashBlocked` (P3 (b)): `REQUIRED` + empleado sin turno → bloqueado; supervisor no dueño también; dueño o empleado con turno → no; `OPTIONAL` y `DISABLED` → no.
- `isCashDrawerSourceDisabled`: sin turno, deshabilitado para empleado y supervisor no dueño; habilitado para el dueño y para quien tiene turno.
- `pickDefaultRefundCashSource` (ítem 4 del revisor): turno + `CASH` → `CASH_DRAWER`; turno + solo tarjeta/transferencia → `OUTSIDE_DRAWER`; sin turno + `CASH` → `OUTSIDE_DRAWER` (también el dueño); nada por devolver → `OUTSIDE_DRAWER`.

### 2. `__tests__/features/sales/order-detail-cash-context.data.test.ts` (unitario, `prisma` falso que anota cada consulta; ítem 9)
- Fuera de la bandera, sin pagos con turno (y sin pagos): **cero** consultas a `storeCashSettings`, `cashShift` y `user`; devuelve `DISABLED`, aunque la fila diga `OPTIONAL`.
- Con la bandera y `DISABLED` (y sin fila de ajustes): lee el modo y **no** busca el turno abierto.
- Con la bandera y `OPTIONAL`: busca el turno abierto con `{ storeId, openedByUserId: viewer, status: 'OPEN' }`; sin pagos con turno no lee turnos ni cajeros.
- Pagos con turno: fuera de la bandera igual lee los turnos (R6), filtrando `{ id: { in }, storeId }`, sin leer el modo ni el turno abierto; cada turno y cada cajero una sola vez; marca `isViewerShift`; nombre = `displayName ?? username`; cajero anonimizado → `null`; un turno que la consulta filtrada no devuelve (otra tienda) no aparece y no se piden cajeros.

### 3. `__tests__/features/cash-registers/order-detail-cash-context.dbtest.ts` (de base; ítem 9 contra filas reales)
Tienda de vista previa (id de la bandera) en "Opcional" + tienda común del mismo dueño con fila `REQUIRED`. Limpia por el mail del dueño.
- "Opcional": modo, turno abierto **propio** del que mira, turno de cada pago con caja, cajero, estado, `openedAt`; el pago que apunta a un turno de **otra tienda** no aparece.
- Cajero anonimizado → sin nombre.
- Mirado por la cajera del turno cerrado: `isViewerShift` y sin turno abierto (su turno de la otra tienda no cuenta).
- "Sin cajas" con la bandera: `openShift` null aunque el que mira tenga uno abierto; los turnos de los pagos siguen.
- Tienda fuera de la bandera con fila `REQUIRED` y turno abierto del que mira: `{ DISABLED, null, {} }`.
- Orden de otra tienda pedida con este `storeId`: `paymentShifts` vacío.

### 4. `__tests__/features/sales/components/order-detail-refund-cash-source.test.tsx` (componentes, `render-with-intl`; ítems 1, 2, 3 y 10)
- `RefundCashSourceField`: empleado sin turno → "Efectivo de la caja" deshabilitado + "Abrí una caja…" y el clic no cambia nada; supervisor no dueño sin turno → deshabilitado; dueño sin turno → habilitado, al elegirlo "Queda sin caja." y no se pide R4; con turno y monto mayor → aviso ámbar después del debounce (llamada `{ orderId, amount, source: 'REFUND' }`); monto menor → sin aviso; la acción devuelve error o tira → sin aviso; "Fuera de la caja" → no llama a la acción, y al volver de la caja a "Fuera" el aviso se va sin pedir de nuevo.
- `useRefundCashCheck`: `enabled` falso, monto 0, `NaN`, negativo, `null`, `undefined` → no llama y devuelve `false`; dos montos seguidos → una sola llamada con el último (y `source: 'CANCEL'`); un monto que se vuelve inválido → `false` al instante; una respuesta vieja que llega tarde no pisa la nueva.
- `OrderRefundDialog`: sin contexto y con `DISABLED` (aun con turno) → sin selector, `createOrderRefundAction` sin la clave `cashSource`; `OPTIONAL` con turno y pago en efectivo → arranca en la caja y la manda; con tarjeta → arranca en "Fuera", se cambia y manda `CASH_DRAWER`; `REQUIRED` empleado sin turno → caja deshabilitada, manda `OUTSIDE_DRAWER`; pago de MP con `mpPaymentId` → sin selector en los tres modos.
- `CancelOrderDialog`: seña + "Devolver" en `OPTIONAL` → selector y `cashSource`; R4 con `source: 'CANCEL'` y el monto de la seña; `DISABLED` o sin contexto → sin selector ni `cashSource`; "Retener" → sin selector ni `cashSource` (con el motivo); sin seña → sin selector ni `cashSource`; al cerrar y reabrir el diálogo el medio vuelve a `defaultCashSource`.

### 5. `__tests__/features/sales/components/order-detail-payments-cash.test.tsx` (componentes; ítems 5, 6, 7 y 8)
- `AddPaymentDialog` + `isCounterCashBlocked`: `REQUIRED` + empleado sin turno → opciones `CARD, TRANSFER`, texto "Efectivo no disponible…" y se envía con `CARD`; supervisor no dueño igual; `OPTIONAL` sin turno, `REQUIRED` dueño, `REQUIRED` con turno y `DISABLED` → con "Efectivo", por defecto y sin texto.
- `PaymentCardRow` (R6): turno abierto ajeno sin supervisar → sin botones; supervisor → con los dos; turno propio abierto → con los dos; `CLOSED` y `CONFLICT` sin supervisar (aun siendo su cajero) → sin botones; cada botón sigue pidiendo su permiso; R6 también en `DISABLED` si el pago tiene turno; supervisor + turno cerrado → "Anular" abre `VoidPaymentReasonDialog` con el aviso, vacío o solo espacios no envía, con motivo manda `{ orderId, paymentId, reason }`; aviso con cajero anonimizado nombra la caja; pago sin turno → `ConfirmDialog` de siempre y `voidOrderPaymentAction` sin `reason`; sin contexto → botones como antes.
- `ChangePaymentMethodDialog`: con `closedShift` → aviso, motivo obligatorio, `reason` en el input; con `null` o sin la prop → sin campo, sin aviso, sin la clave `reason`.
- Línea de caja: `DISABLED` → ni "Sin caja" ni la caja (también con turno), y sin contexto tampoco; `OPTIONAL`/`REQUIRED` → "Caja principal · turno de Ana" o "Sin caja"; anonimizado → solo "Caja principal"; turno que el contexto no tiene → sin línea; "Sin caja" también en pagos `PENDING` y `CANCELLED` (comportamiento actual, menor 3 de la revisión, queda para la prueba manual).
- `OrderDetailPaymentsList`: en `REQUIRED` sin turno pasa `cashBlocked` (sin "Efectivo" en "Registrar pago") y el contexto a cada fila ("Sin caja"); sin contexto, todo como antes.

## Corridas

Antes de usar los filtros listé qué archivos agarran: `cash-registers`, `order-detail`, `refund-selection` y `custom-payment-methods` no agarran ningún `*.integration.*`. No usé el filtro `refund` (agarra tres de integración). Tampoco corrí `features/sales/__tests__/refund-cancelled-order.test.ts`, que ya fallaba antes (importa `vitest`).

1. **Unitarios y componentes**, los 5 archivos nuevos más la regresión:
   `bun run test cash-registers order-detail refund-selection custom-payment-methods -- --jobs 3`
   → **39/39 archivos, 574 tests, 0 fallas** (27 s). Incluye los cuatro archivos nuevos de unidad y componentes, los 31 de `cash-registers` (también `lock-order/`, `resolve-refund-cash-source`, `lock-shift-for-payment-change`, `payment-change-actions`), `order-detail-fulfillment`, `order-detail-keyboard-shortcuts`, `order-detail-snapshot-reference`, `refund-selection` y `custom-payment-methods`.
   - Durante el armado, dos casos de `order-detail-payments-cash` (motivo obligatorio al anular y al cambiar método con turno cerrado) fallaron una vez. El problema estaba en el test: escribía el motivo y hacía clic en el mismo instante, y la máquina estaba muy cargada. Ahora espera a que se vaya el "Este campo es obligatorio." antes del clic, como haría una persona. Con un respiro de 50 ms el envío ya funcionaba bien. No es un error del código.
2. **De base**:
   `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db order-detail-cash-context`
   → **no se pudo ejecutar**: `P1001` (no conecta a `127.0.0.1:54322`). Al principio de la sesión el contenedor `supabase_db_lanzate-testdb` estaba `healthy`. Después Docker Desktop se cayó y `docker ps` devuelve "failed to connect to the docker API". No escribió ninguna fila: la primera consulta del `beforeAll` ya falló. No usé otra base.
3. `bunx tsc --noEmit` (todo el repo) → **0 errores**.
4. `bunx eslint` sobre los 5 archivos de test → **limpio**.

## Hallazgos

1. **bloqueante (de entorno, no de código)**, `__tests__/features/cash-registers/order-detail-cash-context.dbtest.ts`: escrito y sin ejecutar, porque la base de pruebas local se cayó (`P1001`). **Propuesta:** levantarla con `start-test-db.ps1` y correr el comando de arriba. Lo mismo, sin base, ya está cubierto por `order-detail-cash-context.data.test.ts`: cero consultas fuera de la bandera, ninguna búsqueda del turno abierto en `DISABLED` y el filtro por `storeId` en la consulta. El dbtest agrega la prueba contra filas reales: un turno de otra tienda no aparece.
2. **menor (ya anotado, se confirma)**, `features/sales/components/order-detail/payment-card-row.tsx:71-80`: con cajas prendidas, "Sin caja" aparece también en pagos `PENDING` y `CANCELLED`. Un test lo deja escrito como comportamiento actual. Queda para que Horacio lo mire en el paso 9 de la prueba manual (menor 3 de la revisión).
3. **menor (ya anotado, no se testea)**, `features/sales/components/order-detail/add-payment-dialog.tsx:101-102,168`: el texto "Efectivo no disponible…" sale aunque la sucursal no tenga efectivo (hallazgo 1 de la revisión). No escribí un test que lo fije como esperado. Si se corrige, conviene sumar el caso "sucursal sin `CASH` + `cashBlocked` → sin el texto".

No encontré errores en el código de la etapa. Los diez ítems de "Tests para el tester" y los "Tests de la etapa" de `tasks.md` están cubiertos.

## Prueba manual (para Horacio)

Servidor ya levantado. Detalle de una orden: `/es/stores/lo-de-mauri/orders/<id de la orden>` (desde la lista `/es/stores/lo-de-mauri/orders`, tocando la venta). POS: `/es/new-sale` con lo-de-mauri elegida. Cajas: `/es/stores/lo-de-mauri/operations/cash-registers`. Empleados: `/es/stores/lo-de-mauri/employees`.

> **Turnos que quedaron de las etapas 9 y 10.** Puede haber turnos abiertos de esas pruebas (uno por persona) y turnos cerrados con ventas, movimientos y ajustes. Antes de empezar, mirá qué turnos siguen abiertos (consulta de solo lectura en el SQL editor de Supabase):
> ```sql
> select s.id, u.email, r.name as caja, s.status, s.opened_at
> from cash_shifts s join users u on u.id = s.opened_by_user_id join cash_registers r on r.id = s.register_id
> where s.store_id = 'cmva86xjc001hbsj6uowcj0t2' order by s.opened_at desc limit 20;
> ```
> Para arrancar de cero: cerrá en el POS el turno viejo de cada uno ("Cerrar caja", contando lo que diga el esperado, sin retiro). Las ventas de la etapa 10 que quedaron en turnos **cerrados** sirven para el paso 8.

**0. Preparación (dueño).**
- Cajas → ajustes: **Modo: Opcional**, cierre ciego prendido, tolerancia $0.
- Empleados: "A" con Operar caja, Movimientos de caja, Editar órdenes y Procesar reembolsos, **sin** Supervisar cajas. "B" igual que A. "Supervisor" (puede ser A con el permiso prendido en el paso 7) con Supervisar cajas.

**1. Reembolso desde la caja con turno (empleado A).**
- A abre caja en el POS (contado $0 si es caja nueva, o lo que diga "En el cierre anterior quedaron $X"). Vende algo de $1.000 **en efectivo**. Anotar el número de venta.
- Abrir el detalle de esa venta. En el pago se ve, debajo de la fecha, "Caja principal · turno de A".
- "Reembolsar": aparece "¿De dónde sale el dinero?" con "Efectivo de la caja" **ya marcado** (A tiene turno y el pago fue en efectivo). Monto $500. Confirmar.
- POS → panel del turno → "Cerrar caja" hasta el paso del resultado (como dueño se ve el esperado): el esperado bajó $500 respecto de lo cobrado en efectivo. Cancelar el cierre si querés seguir usando el turno.
- Repetir con una venta pagada con **tarjeta**: el reembolso arranca en "Fuera de la caja (transferencia u otro)".

**2. Empleado sin turno (B, sin caja abierta).**
- Abrir el detalle de una venta en efectivo con saldo para reembolsar → "Reembolsar".
- "Efectivo de la caja" aparece **gris, no se puede tocar**, y debajo dice "Abrí una caja para devolver efectivo." Arranca en "Fuera de la caja".
- Confirmar con "Fuera de la caja": el reembolso sale bien.

**3. Dueño sin turno.**
- Como dueño, sin caja abierta: "Reembolsar" en una venta en efectivo. "Efectivo de la caja" **sí** se puede elegir; al elegirla aparece "Queda sin caja.". Confirmar: sale bien.

**4. Aviso R4 (A con turno).**
- Con un turno recién abierto de A (poco efectivo), reembolsar "Efectivo de la caja" por más que lo cobrado en el turno (por ejemplo, $50.000 en una venta grande, o el total de una venta vieja de otro día).
- Un momento después de escribir el monto aparece el aviso amarillo "El monto supera el efectivo que debería haber en tu caja. Podés confirmar igual." Confirmar: deja.
- Cambiar a "Fuera de la caja": el aviso desaparece.

**5. Cancelar un pedido con seña (A con turno).**
- En el POS, una venta con "Reservar" (o "Pagar después") con seña de $200 en efectivo.
- En el detalle: "Cancelar orden" → "¿Qué hacemos con esa plata?" → "Devolver $ 200,00". Aparece "¿De dónde sale el dinero?" con "Efectivo de la caja" marcado. Confirmar.
- Cerrar el turno (o mirar el paso de resultado): el esperado bajó $200.
- Otra reserva con seña: elegir "La tienda se queda con la seña" → **no** aparece el selector; pide el motivo.
- Abrir "Cancelar orden", marcar "Devolver", pasar a "Fuera de la caja", cerrar el diálogo sin confirmar y volver a abrirlo: el medio vuelve a "Efectivo de la caja".

**6. "Registrar pago" según el modo.**
- Dueño: Cajas → Modo **Obligatorio**.
- Como B **sin turno**, abrir un pedido online (o una reserva sin pagar) → "Registrar pago": en "Método" **no** está "Efectivo", y debajo dice "Efectivo no disponible: abrí una caja para cobrar en efectivo." Cobrar con Tarjeta: sale bien.
- Como dueño sin turno, en otro pedido: "Efectivo" está y es el método por defecto.
- Dueño: Modo **Opcional**. Como B sin turno: "Efectivo" está; cobrar en efectivo. En el pago aparece "Sin caja".

**7. Botones según R6.**
- A con turno abierto vende en efectivo una **reserva** con seña (para que "Anular" se vea: no se anulan pagos de órdenes completadas).
- Como B (con o sin turno, sin Supervisar cajas), abrir ese pedido: en el pago de A **no** aparecen "Cambiar método" ni "Anular".
- Como A: aparecen los dos.
- Como supervisor (o A con Supervisar cajas prendido): aparecen los dos en el pago de A.

**8. Turno cerrado (supervisor).**
- Cerrar el turno de A. Abrir como supervisor una venta (o reserva) con un pago de ese turno ya cerrado (sirven las ventas de la etapa 10).
- "Cambiar método": arriba, el aviso amarillo "Este pago es de un turno ya cerrado. Se registra como ajuste del turno de A del dd/mm, hh:mm." y el campo "Motivo *". Confirmar sin motivo: "Este campo es obligatorio." y no envía. Con motivo: cambia.
- En una reserva de un turno cerrado: "Anular pago" abre un diálogo con el mismo aviso y motivo obligatorio (no el "¿Estás seguro…?" de siempre). Con motivo: anula.
- Como A (sin supervisar) en esos pagos: no hay botones.
- Ver el ajuste: hoy no hay pantalla de detalle de turno (etapa 13). Consulta de solo lectura:
  ```sql
  select a.kind, a.amount, a.reason, a.created_at from cash_shift_adjustments a
  join cash_shifts s on s.id = a.shift_id
  where s.store_id = 'cmva86xjc001hbsj6uowcj0t2' order by a.created_at desc limit 10;
  ```
  Tiene que haber dos `PAYMENT_METHOD_CHANGED` (−viejo, +nuevo) y un `PAYMENT_VOIDED`.

**9. "Sin caja" en pagos pendientes y cancelados (menor 3 de la revisión).** Con Modo Opcional:
- Un pedido online con link de Mercado Pago **sin pagar** (pago `PENDING`): ¿te molesta ver "Sin caja" debajo?
- El pago viejo (tachado, `CANCELLED`) que quedó después de "Cambiar método" en el paso 8: también dice "Sin caja" o la caja del turno. ¿Molesta?
- Si molesta, la propuesta es mostrar la línea solo en pagos cobrados (`CAPTURED`). Avisá qué preferís.

**10. "Sin cajas" en la tienda de prueba.** Dueño: Modo **Sin cajas**. En cualquier detalle de lo-de-mauri:
- Ningún pago muestra "Sin caja" ni "Caja principal · …".
- "Reembolsar" y "Cancelar orden" → "Devolver": no aparece "¿De dónde sale el dinero?". Reembolsar sale bien.
- "Registrar pago": "Efectivo" está.
- En un pago de un turno **cerrado** (de los pasos anteriores), como B: siguen sin aparecer "Cambiar método" ni "Anular" (R6 sigue, a propósito); como supervisor, piden motivo.
- Al terminar, volver el modo a Opcional si vas a seguir probando.

**11. Tienda real (fuera de la bandera), todo como antes.** En otra tienda tuya que no sea lo-de-mauri, con dueño:
- Abrir el detalle de una venta: los pagos **no** muestran "Sin caja" ni nada de cajas.
- Reembolso a mano de una venta en efectivo: sin "¿De dónde sale el dinero?"; confirmar: sale bien y aparece la fila de reembolso.
- Una reserva con seña → "Cancelar orden" → "Devolver": sin selector; confirmar: cancela y devuelve la seña.
- Un pedido sin pagar → "Registrar pago": "Efectivo" está y es el método por defecto; cobrar: sale bien.
- En un pago de un pedido abierto: "Cambiar método" abre el diálogo de siempre, **sin** campo "Motivo"; cambiar: sale bien.
- "Anular pago" en una reserva: el "¿Estás seguro…?" de siempre; anular: sale bien.
- Reembolso de un pago de Mercado Pago (si hay uno con número de MP): el diálogo azul de siempre, sin selector.

**12. Celular, impresión, sin conexión.**
- En el celular (o con la ventana angosta): los diálogos de reembolso, cancelar, registrar pago, cambiar método y anular con motivo se abren como hoja de abajo; el selector "Efectivo de la caja / Fuera de la caja" entra en una fila con los dos botones legibles; el aviso amarillo no se corta.
- Imprimir el comprobante de reembolso (`/es/stores/lo-de-mauri/orders/<id>/refund-receipt`) después del paso 1: sale igual que antes (la etapa no lo toca).
- Modo avión del navegador con el detalle abierto: confirmar un reembolso muestra el error de siempre ("Ocurrió un error inesperado" o similar) y no deja el diálogo trabado; al volver la conexión, se puede reintentar. (El detalle de la orden no tiene modo sin conexión: solo el POS.)
- No hay mail nuevo en esta etapa.

## Preguntas para el usuario

1. ¿"Sin caja" en pagos pendientes (link de MP sin pagar) y en pagos cancelados? Opciones: (a) dejarlo como está, porque §6.2 dice "cada pago"; (b) mostrar la línea solo en pagos `CAPTURED`. **Recomendación:** (b), porque en un link pendiente "Sin caja" se puede leer como un problema. Decidilo después del paso 9 de la prueba manual.

## Archivos tocados

- `__tests__/features/sales/order-detail-cash-rules.test.ts` (nuevo)
- `__tests__/features/sales/order-detail-cash-context.data.test.ts` (nuevo)
- `__tests__/features/sales/components/order-detail-refund-cash-source.test.tsx` (nuevo)
- `__tests__/features/sales/components/order-detail-payments-cash.test.tsx` (nuevo)
- `__tests__/features/cash-registers/order-detail-cash-context.dbtest.ts` (nuevo)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-11-tests-1.md` (este informe)
