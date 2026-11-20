# Tests — Etapa 10, vuelta 1

Fecha: 2026-11-12. Rama `feature/cash-pos-close-and-movements`, cambios sin commitear. No se modificó código de la app ni se hicieron commits. No se corrió ningún `*.integration.test.ts`: antes de cada filtro listé qué archivos agarraba (abajo). Los dbtests corrieron solo contra la base local (`127.0.0.1:54322/lanzate_test`), con `bun run test:db`.

## Resultado

**LISTO.** 90 tests nuevos: 3 archivos nuevos y casos sumados a 5 archivos existentes. Pasan todos.
- Unitarios: los 33 archivos del área pasan (ver la corrida).
- dbtests: 8 de 8 archivos de `cash-registers`, 136 tests.
- `bunx tsc --noEmit`: 0 errores.
- `bunx eslint` sobre los 8 archivos de test tocados: limpio.

No apareció ningún error en el código de la app. La etapa queda **lista para QA manual**.

## Tests escritos

### `__tests__/features/cash-registers/pos-close-cash-shift-dialog.test.tsx` (nuevo, 30)
`CloseCashShiftDialog` con `useCloseCashShift` reales. Están simuladas `revealCashShiftCloseAction`, `closeCashShiftAction`, `createCashMovementAction`, `listCashSupplierNamesAction` y `sonner`. El contexto del turno se arma a mano, como en los tests de la etapa 9.
- **Cierre ciego de un cajero:**
  - el paso 2 muestra "El esperado lo ves en el paso siguiente…" y no muestra "Debería haber…", ni la diferencia en vivo, ni "Da exacto.", ni "Esperado: …" debajo de los declarados;
  - se ofrecen "Tarjeta" y "MercadoPago (sin verificar)" para declarar, y el MP verificado dice "verificado por MP", sin monto;
  - el botón dice "Ver diferencia";
  - al pasar al paso 3 se llama a revelar **una vez**, con `{ shiftId, countedCash: 900 }`, y el paso 3 muestra el esperado que devolvió el servidor (1.234). La diferencia se calcula con el conteo de la pantalla;
  - si vuelve al paso 2, sigue sin ver nada. Contar 1.000 y avanzar revela **otra vez**, con 1.000, y la caja da exacto;
  - si revelar falla (`BUSY`), queda en el paso 2;
  - sin conteo, no revela ni avanza ("Este campo es obligatorio.").
- **Quien ve el esperado (Q1):** no ciego; supervisor en su propio turno con cierre ciego; dueño con cierre ciego. En los tres casos:
  - el paso 2 muestra "Debería haber $ 1.000,00 en efectivo." y "Diferencia: -$ 100,00" mientras se escribe;
  - cada declarado muestra "Esperado: …", y el MP verificado, "verificado por MP: $ 300,00";
  - revelar **nunca** se llama.
  - Además, "Da exacto." con el conteo justo.
- **Motivo según la tolerancia:**
  - tolerancia 0 y $100 de menos: pide motivo, no avanza sin él (muestra el error) y con motivo pasa al paso 4;
  - caja exacta: "La caja da exacto.", sin campo de motivo, y avanza;
  - diferencia igual a la tolerancia (500 contra 500): "dentro de la tolerancia" y no pide nada;
  - cajero ciego pasado de la tolerancia: el motivo aparece después de revelar;
  - `CLOSE_REASON_REQUIRED` del servidor, para quien ve el esperado: vuelve al paso 3, con el campo y el error a la vista, recarga el turno y no revela. El segundo envío lleva el motivo;
  - lo mismo para el cajero ciego, que vuelve a revelar (2 llamadas).
- **Retiro:**
  - arranca en 0, con "Quedan en la caja $ 1.000,00", y con 400 se recalcula a $ 600,00;
  - un retiro mayor al conteo, escrito y sin confirmar, muestra "No podés retirar más de lo que contaste." y el error del esquema, y **no llama** al servidor;
  - confirmado (con blur), el campo lo recorta al conteo: se manda `withdrawal: 1000`, nunca más (ver el hallazgo 2);
  - `WITHDRAWAL_EXCEEDS_COUNT` del servidor se muestra en el campo y queda en el paso 4.
- **Lo que manda el cierre:**
  - `declared` nunca lleva el MP verificado ni un monto vacío. Con tarjeta en 480 y MP sin verificar vacío, va solo `[{ method: 'CARD', amount: 480 }]`;
  - el cajero ciego declara con la misma regla;
  - el MP sin verificar escrito sigue ahí después de ir al paso 3 y volver, también cuando `otherMethods` lo trae **antes** que el verificado (hallazgo 4 de la vuelta 1). Se manda con su monto.
- **Turno que se va, permisos viejos, paso 5:**
  - `SHIFT_NOT_OPEN` al revelar, y también al cerrar: recarga y cierra el diálogo;
  - `REVEAL_REQUIRED`: espera la recarga antes de volver al paso 2 (sigue en el 4 mientras no termina). Con la respuesta nueva (cierre ciego, no supervisa), el siguiente avance revela;
  - el paso 5 muestra lo que guardó el servidor (retirado $ 400, queda $ 600), también después de que la recarga deja el POS sin turno;
  - abierto sin turno: se cierra solo y no muestra nada.
- **Paso 1:**
  - lista los movimientos y los pagos pendientes a proveedor;
  - "Ingreso", "Egreso" y "Anular" aparecen solo con `canRecordMovements`;
  - cargar un movimiento desde el paso 1 (diálogo anidado) no llama a revelar ni a cerrar, y el paso sigue en 1. El control: en el paso 2, el envío del cierre sí avanza.

### `__tests__/features/cash-registers/pos-cash-movements.test.tsx` (nuevo, 32)
Están simuladas `createCashMovementAction`, `voidCashMovementAction`, `listCashSupplierNamesAction` y `sonner`.
- **`CashMovementDialog`:**
  - Ingreso ofrece Ingreso de cambio, Aporte del dueño, Devolución de proveedor y Otro ingreso. Egreso ofrece Pago a proveedor, Gastos del local, Adelanto de sueldo, Retiro del dueño y Otro egreso. "Retiro de cierre" no aparece nunca;
  - al cambiar de tipo, una categoría que ya no corresponde se borra: vuelve el texto "Elegí una categoría" y el envío la pide;
  - "Pago a proveedor" sin proveedor muestra "Ingresá el nombre del proveedor." y no envía. Con "  Distribuidora Sur " envía el nombre recortado;
  - "Devolución de proveedor" también pide proveedor;
  - otra categoría no manda proveedor, aunque se haya escrito antes de cambiar;
  - monto y motivo obligatorios;
  - guardado: recarga y cierra, con el payload exacto;
  - `SHIFT_NOT_OPEN` y `SHIFT_NOT_FOUND`: recarga y cierra;
  - `FORBIDDEN`: recarga y sigue abierto;
  - otro error (`AMOUNT_INVALID`): ni recarga ni cierra.
- **`CashSupplierNameField`:**
  - a los 150 ms todavía no pidió nada; después pide una vez, con el texto recortado;
  - lista las sugerencias, y elegir una la escribe en el campo;
  - la que coincide exacto con lo escrito deja de ofrecerse, y la otra sigue;
  - un texto vacío no pide nada, y un pedido que falla no muestra sugerencias.
- **`CashMovementList`:**
  - sin movimientos, dice "Todavía no hay movimientos…";
  - un anulado aparece tachado (categoría y monto), con "Anulado" y "Anulado: <motivo>", y sin "Anular";
  - "Registrado al cierre" aparece solo con `recordedAfterReveal`. El proveedor va antes del motivo;
  - "Anular" aparece en un egreso y en un ingreso vigentes; no en un anulado ni en un `CLOSING_WITHDRAWAL`; y nunca con `canVoid = false`;
  - "Anular" pide motivo (sin él, no llama), anula con `{ movementId, reason }`, avisa a quien la usa y se cierra.
- **`VoidCashMovementDialog`:**
  - `MOVEMENT_ALREADY_VOIDED`, `FORBIDDEN`, `SHIFT_NOT_OPEN` y `SHIFT_NOT_FOUND`: recarga y cierra;
  - `MOVEMENT_NOT_VOIDABLE`: ni recarga ni cierra.
- **`PosCashShiftPanel`**, con el `PosCashShiftDialogsProvider` real:
  - cajero ciego (sin `expected` ni `movementsTotal`): sin "Efectivo esperado", "Ingresos" ni "Egresos", y cada movimiento con su monto. Al abrirse, recarga el turno;
  - con las sumas: muestra el esperado y los totales;
  - "Ingreso", "Egreso" y "Anular" solo con `canRecordMovements`. "Cerrar caja" siempre;
  - "Cerrar caja" cierra el panel y abre el cierre. "Egreso" cierra el panel y abre el movimiento con `EXPENSE`;
  - sin turno: "No tenés un turno abierto.", sin acciones.
- **`PosCashShiftBar`:**
  - con turno, un clic en "Ver el turno de Caja principal" abre el panel;
  - fuera del proveedor, el clic no hace nada y no falla.

### `__tests__/features/cash-registers/pos-form-schemas.test.ts` (nuevo, 11)
- **`cashMovementFormSchema`:**
  - un egreso y un ingreso válidos pasan;
  - `INCOME` con categoría de egreso, `EXPENSE` con categoría de ingreso y `CLOSING_WITHDRAWAL` dan `MOVEMENT_CATEGORY_INVALID` **en `category`**;
  - `SUPPLIER_PAYMENT` y `SUPPLIER_REFUND` sin proveedor, con espacios o sin el campo dan `SUPPLIER_NAME_REQUIRED` **en `supplierName`**. Con proveedor pasan;
  - otra categoría sin proveedor pasa;
  - el monto es obligatorio, mayor que 0 y con 2 decimales como máximo; el motivo es obligatorio.
- **`closeCashShiftFormSchema`:**
  - pasa con solo el conteo, con un declarado vacío y con el retiro vacío;
  - el conteo es obligatorio;
  - un retiro de 1.000,01 contra un conteo de 1.000 da `WITHDRAWAL_EXCEEDS_COUNT`. Igual al conteo, pasa;
  - un declarado negativo es inválido.

### Casos sumados a archivos existentes
- **`apply-blind-visibility.test.ts` (+3):**
  - el cajero ciego recibe `paidMethods` con exactamente `method`, `customKey`, `methodLabel` y `mpVerified`, sin `expected`, `collected` ni `refunded`. Ningún monto de los medios aparece en lo que se manda (`JSON.stringify`);
  - con solo efectivo, la lista viene vacía;
  - sin cierre ciego, o para quien supervisa, no hay `paidMethods` y llega todo.
- **`get-my-cash-shift.action.test.ts` (+3):**
  - manda `closeTolerance` como número (500), también a un empleado que no supervisa;
  - `canRecordMovements` es `true` con el permiso y `false` sin él;
  - el dueño siempre lo tiene en `true`.
- **`use-my-cash-shift.test.tsx` (+1):** `requestOpenDialog()` y `requestOpenDialog(null)` sin ninguna respuesta conocida (la primera carga falló) no abren el diálogo ni muestran un toast. Es el arreglo de la etapa 9.
- **`lock-order/movement-lock-order.test.ts` (+6):** el permiso para anular (hallazgo 1 de la vuelta 1).
  - Turno abierto:
    - el cajero del turno sin el permiso da `FORBIDDEN`, después de los tres bloqueos y sin `update` ni aviso;
    - el cajero con el permiso anula;
    - el dueño y un supervisor sin el permiso anulan, sin ajuste;
    - otro cajero con el permiso, que no supervisa, da `FORBIDDEN`.
  - Turno cerrado:
    - un supervisor sin el permiso anula y escribe `MOVEMENT_VOIDED`;
    - el cajero del turno, con el permiso, da `FORBIDDEN`.
- **`payment-changes-and-refunds.dbtest.ts` (+4, contra la base):** un `describe` nuevo, "anular un movimiento: permiso…". Los movimientos los carga el supervisor.
  - Turno abierto:
    - el cajero del turno sin el permiso da `FORBIDDEN`: el movimiento sigue vigente y no hay ajustes;
    - el cajero con el permiso, el dueño y un supervisor sin el permiso anulan, cada uno su movimiento. Queda `voidedByUserId` de cada uno, sin ajustes;
    - otro cajero con el permiso da `FORBIDDEN`.
  - Turno cerrado:
    - el cajero del turno da `FORBIDDEN`;
    - un supervisor sin el permiso anula y queda un solo ajuste `MOVEMENT_VOIDED` en efectivo, de −101 (anular un ingreso baja el esperado).
  - Usa el dueño, la tienda y los empleados propios del archivo. La limpieza ya filtra por el mail del dueño. No hay consultas en un `afterEach` y los errores se capturan con `errorOf`.

## Corridas

Archivos que agarra cada filtro, listados antes de correr:
- `cash-registers`: los 30 `*.test.*` de `__tests__/features/cash-registers/` (incluye `lock-order/`). Ningún `.integration.`.
- `pos-cash-shift`: `__tests__/features/sales/pos-cash-shift-branch-and-scan.test.tsx` (y `pos-cash-shift-components`, `pos-cash-shift-rules`, que ya estaban en el anterior).
- `pos-screen-pricing` y `offline-queue`: un archivo cada uno, `__tests__/features/sales/`.
- `test:db payment-changes-and-refunds` y `test:db __tests__/features/cash-registers`: solo `*.dbtest.ts` de esa carpeta.

1. `bun test <archivo>`, uno por uno, mientras escribía:
   - `pos-close-cash-shift-dialog`: 30/30, tres corridas seguidas;
   - `pos-cash-movements`: 32/32, dos corridas;
   - `pos-form-schemas`: 11/11;
   - `apply-blind-visibility`: 7/7;
   - `get-my-cash-shift.action`: 6/6;
   - `use-my-cash-shift`: 20/20;
   - `movement-lock-order`: 19/19.
2. `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db payment-changes-and-refunds`: **41 pass, 0 fail** (37 anteriores + 4 nuevos).
3. `… bun run test:db __tests__/features/cash-registers`: **8/8 archivos.**
   - `cash-registers-admin`: 17;
   - `cash-shift-close-race`: 2;
   - `cash-shift-close`: 9;
   - `main-register-on-branch`: 6;
   - `mp-reversal-adjustment`: 21;
   - `open-cash-shift`: 12;
   - `payment-changes-and-refunds`: 41;
   - `sale-to-shift`: 28.
4. `bun run test cash-registers pos-cash-shift pos-screen-pricing offline-queue`:
   - **Primera corrida** (6 en paralelo y con `eslint` corriendo al mismo tiempo): 31/33 archivos y 5 fallas. Todas fueron por tiempo: el primer test de cada bloque se pasaba de los 5 s de bun mientras hacía el `import` dinámico. Tres eran míos (`pos-cash-movements`) y dos de la etapa 9 (`pos-cash-shift-branch-and-scan`, "with an open shift pins…" se cortó a los 21 s). Corridos solos, pasan los dos: 32/32 y 15/15 en 3,4 s. En mis dos archivos de componentes subí el tiempo por defecto a 30 s (`setDefaultTimeout`). En el de la etapa 9 no toqué nada: ver el hallazgo 3.
   - **Segunda corrida**, `--jobs 3` y sin otra carga: **33/33 archivos, 497 tests, 0 fallas, 26,3 s.**
5. `bunx eslint` sobre los 8 archivos de test tocados: 0 errores.
   - La primera pasada marcó 2 `react-hooks/immutability`: un `Probe` que asignaba a un objeto de afuera.
   - Lo cambié al patrón `onValue` que ya usan los tests de la etapa 9.
6. `bunx tsc --noEmit`: **0 errores.** La primera pasada dio 1 error en mi test, un tipo mal puesto en un `as` de `pos-close-cash-shift-dialog`. Lo corregí y volví a correr el archivo: 30/30.

## Hallazgos

1. **menor**, `features/sales/components/checkout-form/pos-checkout-form-content.tsx:422-427`. Sin test automático propio.
   - **Qué falta.** La rama del checkout ante `CASH_SHIFT_REQUIRED` (recarga fallida → cierra y pide abrir; recarga bloqueada → ídem; recarga con turno → queda abierto) está escrita dentro de `handleComplete`, en un componente de 640 líneas.
   - **Por qué no lo cubrí.** Probarla así obliga a montar el checkout entero: el barril de `sales/actions`, los medios de pago, los ajustes, el stock por sucursal, el precio y la vista de confirmación. Sería un test frágil.
   - **Qué sí está cubierto.** Cada pieza que usa:
     - `resolvePosOrderErrorAction` → `openCashShift` (`pos-cash-shift-rules`);
     - `isCashShiftSaleBlocked` (ídem);
     - `requestOpenDialog` con respuesta nueva, con `null` y sin datos (`use-my-cash-shift`).
   - **Prueba manual.** Los tres casos están en el paso 9.
   - **Propuesta.** En una etapa futura que toque el checkout, sacar la decisión a una función pura (por ejemplo, `shouldAskToOpenAfterShiftRequired(fresh)`) y testearla.
2. **menor**, `features/cash-registers/components/pos/close-step-withdrawal.tsx:31` (`max={countedCash}`). Observación de interfaz, no un error.
   - **Qué pasa.** El `NumberField` de react-aria recorta el valor al máximo cuando se sale del campo. Si el cajero escribe $1.500 con $1.000 contados, mientras escribe ve "No podés retirar más de lo que contaste.". Al salir del campo, el valor pasa **solo** a $1.000 ("Quedan en la caja $ 0,00") y se puede confirmar un retiro de todo lo contado.
   - **Lo que se cumple.** Nunca se manda más que el conteo. El servidor también lo rechaza.
   - **El riesgo.** Que alguien confirme sin mirar que el valor cambió.
   - **Propuesta.** Si se prefiere que el error quede a la vista hasta que lo corrija, sacar `max` del campo y dejar que el esquema lo bloquee. Si no, dejarlo como está. Es criterio de producto (ver las preguntas).
3. **menor**, `__tests__/features/sales/pos-cash-shift-branch-and-scan.test.tsx` (etapa 9, test).
   - **Qué pasa.** Su primer test hace el `import` dinámico y se pasa de los 5 s por defecto cuando el runner está cargado (6 en paralelo más `eslint`). Corrido solo, pasa: 15/15 en 3,4 s. No es un error de la app.
   - **Propuesta.** `setDefaultTimeout(30000)` en ese archivo, como hice en los dos nuevos. No lo toqué porque no es de esta etapa.
4. Siguen abiertos los dos menores nuevos de `reviews/stage-10-code-review-2.md`, ya anotados en `HALLAZGOS.md`:
   - el diálogo de movimiento ante `errors.store.notFound` (permiso sacado) solo muestra el toast;
   - el cierre queda con el cuerpo vacío si el turno se va estando en el paso 1.

   No escribí tests que fijen ese comportamiento, porque está pendiente de decisión. La prueba manual los recorre (pasos 6 y 10) para que Horacio vea cómo se ven hoy.

## Prueba manual (para Horacio)

Servidor ya levantado. POS en `/es/new-sale`, con la tienda **lo-de-mauri** elegida en el selector. Cajas en `/es/stores/lo-de-mauri/operations/cash-registers`. Empleados en `/es/stores/lo-de-mauri/employees`.

> **Turnos de la etapa 9.** Quedaron turnos abiertos de esa prueba (uno por persona). Esta etapa permite cerrarlos desde el POS: al entrar con cada usuario, si la barra ya muestra "Caja principal · desde …", ese es su turno viejo. Para arrancar de cero, cerralo primero con "Cerrar caja", contando lo que diga el esperado (como dueño se ve) y sin retiro. Para ver qué turnos siguen abiertos, usá esta consulta de solo lectura en el SQL editor de Supabase:
> ```sql
> select s.id, u.email, r.name as caja, s.opened_at, s.expected_revealed_at
> from cash_shifts s join users u on u.id = s.opened_by_user_id join cash_registers r on r.id = s.register_id
> where s.store_id = 'cmva86xjc001hbsj6uowcj0t2' and s.status = 'OPEN';
> ```

**0. Preparación (dueño).**
- En Cajas → ajustes de cajas:
  - **Modo:** Opcional;
  - **Cierre ciego:** prendido;
  - **Tolerancia al cerrar:** $0.
- En Empleados, el empleado de prueba "A" va con "Operar caja" y "Movimientos de caja" prendidos y "Supervisar cajas" apagado.
- Hace falta un segundo empleado "B" con "Operar caja", **sin** "Movimientos de caja" y sin supervisar. Si no tenés otro usuario, usá el mismo A y cambiale el permiso en el paso 6.
- Con A, si tiene un turno viejo, cerrarlo (ver la nota de arriba) y abrir caja de nuevo. Anotá lo que dice "En el cierre anterior quedaron $X".

**1. Movimientos con turno abierto (empleado A).** En el POS:
- Tocar el badge verde "Caja principal · desde …". Se abre el panel a la derecha, con "Ventas del turno" y "Movimientos" ("Todavía no hay movimientos…").
  - **No** aparecen "Efectivo esperado", "Ingresos" ni "Egresos", porque es cierre ciego y A no supervisa.
- Tocar "Egreso": el panel se cierra y se abre "Registrar movimiento", con "Egreso" marcado.
  - En "Categoría" están Pago a proveedor, Gastos del local, Adelanto de sueldo, Retiro del dueño y Otro egreso. **No** está "Retiro de cierre".
  - Elegir "Pago a proveedor": aparece "Proveedor". Registrar sin completarlo: muestra "Ingresá el nombre del proveedor." y no guarda.
  - Cambiar a "Gastos del local": "Proveedor" desaparece. Monto $1.000, motivo "Bolsas", Registrar.
  - Sale "Movimiento registrado".
- Abrir el panel de nuevo: aparece "Gastos del local", "Bolsas", "− $ 1.000,00", con "Anular".
- Tocar "Ingreso": en "Categoría" están Ingreso de cambio, Aporte del dueño, Devolución de proveedor y Otro ingreso.
  - Elegir "Ingreso de cambio" y pasar a "Egreso": la categoría vuelve a "Elegí una categoría".
  - Volver a "Ingreso", elegir "Ingreso de cambio", $5.000, motivo "Cambio" y registrar.
- **Autocompletado de proveedor:**
  - cargar un egreso "Pago a proveedor" a "Distribuidora Sur" por $10 (motivo "prueba");
  - en otro egreso "Pago a proveedor", escribir "Dis": a los pocos instantes aparece "Distribuidora Sur" como sugerencia debajo del campo;
  - tocarla: queda escrita, y la sugerencia desaparece;
  - cancelar.

**2. Vender y empezar el cierre (empleado A).**
- Vender $10.000 en efectivo, y algo con tarjeta.
- Si la tienda tiene Mercado Pago, cobrar también un QR (queda verificado) y un MP manual (queda sin verificar).
- Panel → "Cerrar caja": el panel se cierra y se abre "Cerrar caja", "Caja principal · <sucursal>. Paso 1 de 5.".
- El paso 1 pregunta "¿Registraste todos los pagos y gastos…?" y lista los tres movimientos. Si la caja tiene pagos pendientes a proveedor, también los lista.
- Desde el paso 1, tocar "Egreso": se abre el diálogo de movimiento **encima** del cierre. Cancelar: el cierre sigue en el paso 1.
- "Sí, contar la caja" → Paso 2 de 5:
  - se lee "Contá el efectivo de la caja. El esperado lo ves en el paso siguiente…" y **no** aparece "Debería haber…";
  - al escribir en "Efectivo contado", **no** aparece "Diferencia: …";
  - en "Otros medios de pago" está "Tarjeta" (y "MercadoPago (sin verificar)" si hubo), **sin** "Esperado: …" debajo;
  - el MP verificado figura como "verificado por MP", sin monto;
  - el botón dice "Ver diferencia".

**3. Diferencia y motivo (tolerancia $0).**
- El esperado es $X + 10.000 + 5.000 − 1.000 − 10 = E. Contar E − 100 y tocar "Ver diferencia". Paso 3:
  - aparecen "Esperado E", "Contado" y "Diferencia −$ 100,00" en rojo;
  - pide "Motivo de la diferencia", con el aviso de la tolerancia;
  - "Siguiente" sin motivo: muestra "La diferencia supera la tolerancia: explicá el motivo." y no avanza.
- "Volver" al paso 2: **sigue sin mostrarse** el esperado. Contar exactamente E y "Ver diferencia": "La caja da exacto.", sin motivo.
- En la consulta SQL, ese turno ahora tiene `expected_revealed_at` con fecha.
- **Igual a la tolerancia:** como dueño, en otra pestaña, poner la tolerancia en $100. En el cierre de A, volver al paso 2, contar E − 100 y "Ver diferencia": "La diferencia está dentro de la tolerancia de la tienda.", sin motivo.
  - Volver la tolerancia a $0.

**4. "Registrado al cierre" (empleado A).**
- Con el cierre en el paso 3, "Volver" dos veces hasta el paso 1. "Egreso" → "Otro egreso" $200, motivo "Taxi". Registrar.
- En la lista del paso 1, ese egreso aparece con el aviso amarillo **"Registrado al cierre"**. Al pasar el mouse: "Se cargó después de ver el esperado del cierre.".
- "Sí, contar la caja", contar E y "Ver diferencia": ahora el esperado es E − 200 y la diferencia es +$ 200,00. Es el egreso nuevo.

**5. Retiro y cierre (empleado A).**
- Con motivo si hace falta, "Siguiente" → Paso 4 de 5: "Contaste $…", "Cuánto retirás" en 0 y "Quedan en la caja $…".
- Escribir más de lo contado **sin salir del campo**: aparece "No podés retirar más de lo que contaste.". Salir del campo (Tab): el valor se recorta a lo contado, y queda "Quedan en la caja $ 0,00" (ver el hallazgo 2).
- Poner un retiro menor, por ejemplo $5.000. "Quedan en la caja" se recalcula. "Cerrar caja".
- Paso 5 de 5: "Turno cerrado en Caja principal", con esperado, contado, diferencia, retirado y "Quedó en la caja $Q". La barra del POS ya dice "Sin turno", pero el diálogo sigue mostrando el resumen. "Listo".
- Abrir caja de nuevo: dice "En el cierre anterior quedaron $Q".
- No hay botón de imprimir ticket ni aviso de mail: llegan con las etapas 12 y 15.

**6. Anular (empleados A y B).**
- Con A y el turno nuevo, cargar un egreso de $300. Panel → "Anular" en ese egreso: pide motivo. Sin motivo no deja; con "Lo cargué mal", "Anular".
  - El movimiento queda **tachado**, con "Anulado" y "Anulado: Lo cargué mal", y sin botón "Anular".
- **Sin "Movimientos de caja" (B):**
  - entrar con B, que tiene "Operar caja" pero no "Movimientos de caja", y abrir caja;
  - en el panel **no** aparecen "Ingreso", "Egreso" ni "Anular", y en el paso 1 del cierre tampoco.
  - Hoy no hay forma, desde la pantalla, de que otro le cargue un movimiento al turno de B, y probar "llamar a la acción a mano" no es un paso de QA. Ese caso lo cubren el dbtest y el test de servicio: `FORBIDDEN`, sin escribir nada. Alcanza con verificar que no hay botón.
- **Permiso sacado con el diálogo abierto (hallazgo nuevo 1 de la revisión 2):**
  - con A, abrir "Registrar movimiento" y completarlo sin registrar;
  - como dueño, sacarle "Movimientos de caja" a A;
  - registrar: hoy sale un toast de error ("tienda no encontrada" o similar) y el diálogo **no** recarga. Anotá el texto exacto que aparece.
  - Devolverle el permiso.

**7. Anular en dos pestañas (empleado A).**
- Abrir el POS de A en dos pestañas, cargar un egreso de $50 y, en las dos, abrir el panel (en la segunda, "Actualizar" si no aparece).
- Pestaña 1: anularlo.
- Pestaña 2, sin recargar: "Anular" en el mismo, con motivo. Sale el error de "ya anulado", el diálogo se cierra y la lista lo muestra tachado.

**8. Dueño y supervisor con cierre ciego.**
- **Dueño:**
  - abrir caja en una caja libre y tocar el badge: el panel **sí** muestra "Efectivo esperado", "Ingresos" y "Egresos";
  - "Cerrar caja" → paso 2: "Debería haber $… en efectivo." desde el principio, y "Diferencia: …" mientras escribe;
  - cada medio muestra "Esperado: …", y el MP verificado, "verificado por MP: $…";
  - el botón dice "Siguiente", no "Ver diferencia".
  - Cerrar. En la consulta SQL, ese turno **no** tiene `expected_revealed_at`: nunca reveló.
- **Supervisor:** darle "Supervisar cajas" a A (o a otro empleado con turno). En su propio turno ve el esperado en vivo, igual que el dueño. Después, sacárselo.

**9. El checkout ante "Obligatorio" (arreglo de la etapa 9).**
- **Recarga con un turno ya abierto en otra pestaña:**
  1. Pasar la tienda a **Obligatorio**. Con A sin turno, pestaña 1: el POS bloqueado. Para tener un carrito cargado, pedir al dueño que pase a Opcional, F5, agregar un producto y volver a Obligatorio sin recargar.
  2. En la pestaña 2, abrir caja con A.
  3. Pestaña 1: "Cobrar" y confirmar en efectivo. Sale el toast "Abrí tu caja antes de vender.", pero el cobro **queda abierto**, sin el diálogo de abrir caja, y la barra pasa a mostrar el turno.
  4. Confirmar de nuevo: la venta sale y queda en el turno.
- **Recarga fallida:** repetir el paso 1 sin abrir caja. Antes de confirmar, F12 → Network → **Offline** solo durante la recarga.
  - Difícil de reproducir a mano: si la venta se encola offline, es lo esperado por la cola. Si no se puede forzar, saltearlo.
  - Lo esperado: el cobro se cierra y, si A tiene "Operar caja", se abre el diálogo de abrir caja; nunca el toast "no tenés permiso".
- **Sigue bloqueado:** sin abrir caja en otra pestaña, confirmar. El cobro se cierra y se abre el diálogo de abrir caja (con "Operar caja"), o aparece "no tenés permiso" (sin "Operar caja").
- Volver a **Opcional**.

**10. Turno cerrado por otro mientras el cierre está abierto (hallazgo nuevo 2 de la revisión 2).**
- Con A con turno, abrir "Cerrar caja" y quedarse en el paso 1.
- Desde otra pestaña de A, cerrar ese mismo turno hasta el paso 5.
- En la primera pestaña, cargar un egreso desde el paso 1: el diálogo de movimiento da error y se cierra, y el cierre queda con el título y el pie, **sin cuerpo**.
- "Sí, contar la caja" → "Ver diferencia": da error y el cierre se cierra. Anotá si te molesta ese estado intermedio.

**11. Pantalla completa y celular (con turno, cierre ciego).**
- **Pantalla completa del POS:**
  - tocar el badge: el panel se abre **por encima** del POS;
  - "Cerrar caja" y sus 5 pasos se ven encima de todo;
  - desde el paso 1, "Egreso": el diálogo de movimiento queda **encima** del cierre;
  - desde el panel, "Anular" sobre un movimiento: su diálogo queda encima del panel;
  - salir de pantalla completa con el cierre abierto: no se pierde el paso.
- **Celular** (o F12 → modo dispositivo, iPhone 12):
  - el badge está en el encabezado del POS y abre el panel;
  - "Cerrar caja" se abre como hoja desde abajo, y se avanza por los 5 pasos con el teclado numérico;
  - desde el paso 1, "Egreso" abre otra hoja **encima**, y al cerrarla vuelve al paso 1;
  - "Anular" desde el panel abre su hoja encima del panel;
  - el autocompletado de proveedor se ve debajo del campo, sin taparse con el teclado.
- **Sin conexión:** con turno abierto, F12 → Network → **Offline** y tocar "Registrar" en un movimiento. Sale un error y nada queda guardado ("sin conexión" no está soportado para movimientos ni para el cierre; la cola offline es solo de ventas). Volver a "No throttling" y registrar: entra. Repetir con el modo avión del sistema si es una notebook.

**12. Tienda real (dueño).**
- Elegir otra tienda en el POS: no aparece el badge ni nada de cajas.
- En F12 → Network (Fetch/XHR), al abrir el POS y vender, no hay llamadas de turno, de movimientos ni de cierre.

**Al terminar:**
- cerrar los turnos que quedaron abiertos;
- volver la tienda al modo y la tolerancia que prefieras;
- dejarle a A sus permisos.
