# Tests — Etapa 9, vuelta 1

Fecha: 2026-11-12. Rama `feature/cash-pos-open-shift`, cambios sin commitear. No se modificó código de la app y no se hicieron commits. No se corrió ningún `*.integration.test.ts`. No se escribieron dbtests (no hay caminos de servidor nuevos con base: solo el campo `isOwner` de `getMyCashShiftAction`, cubierto con un test unitario).

## Resultado

**LISTO.** 81 tests nuevos en 5 archivos, más los 6 `toEqual` de `pos-screen-pricing.test.ts` puestos al día. Todos pasan. `bunx tsc --noEmit` queda en **0 errores** (antes eran 6, los de `pos-screen-pricing.test.ts`). `bunx eslint` sobre los archivos de test: limpio. No apareció ningún error de la app. La etapa queda **lista para QA manual**.

## Tests escritos

### `__tests__/features/cash-registers/pos-cash-shift-rules.test.ts` (24, puros)
- `isCashShiftSaleBlocked`:
  - `null` / `undefined` → no bloquea;
  - `DISABLED` y `OPTIONAL` sin turno → no bloquea;
  - `REQUIRED` con turno → no bloquea;
  - `REQUIRED` sin turno siendo dueño → no bloquea;
  - empleado con y sin `canOperate` → bloquea;
  - supervisor que no es dueño → bloquea.
- `buildPosLastBranchKey`: `pos:lastBranch:<userId>:<storeId>`, distinta por persona y por tienda.
- `readRememberedPosBranchId` / `rememberPosBranchId`:
  - escribe y lee con esa clave, y no se mezcla entre personas ni entre tiendas;
  - sin persona (`null`), ni lee ni escribe;
  - un valor vacío cuenta como nada guardado;
  - con un `localStorage` que lanza en `getItem` y `setItem`, lee `null` y la escritura no lanza.
- `pickPosBranch`, sus 5 pasos:
  1. el turno gana a todo;
  2. después, la ya elegida;
  3. después, la recordada;
  4. después, la principal o, si no hay, la primera;
  5. sin sucursales, `null`.
  - Además: la recordada archivada (no está en la lista activa) se descarta y queda la principal; una del turno o una elegida que ya no está se saltean.
- `resolvePosOrderErrorAction`:
  - `SHIFT_CHANGED` y `SHIFT_OTHER_BRANCH` → solo `reloadCashShift`;
  - `SHIFT_REQUIRED` → solo `openCashShift`;
  - `SHIFT_REQUIRED_FOR_CASH`, otro error, `null` o `undefined` → nada.
- `classifySyncError`:
  - las 4 claves de turno → `retry`;
  - **todas** las `errors.cashRegisters.*` → `retry`, ninguna a revisión.

### `__tests__/features/cash-registers/use-my-cash-shift.test.tsx` (19)
`getMyCashShiftAction` está simulada. La bandera también: solo `store-flag` y `store-flag-2` están adentro.
- `useMyCashShift`:
  - fuera de la bandera: `unavailable`, la acción **no se llama** y `refresh` devuelve `null` sin llamarla. Lo mismo sin tienda;
  - con la bandera: `loading` y después `ready`;
  - **la primera carga fallida** (con `hasError` o con una excepción de red) → `unavailable`, sin datos;
  - una recarga fallida con modo conocido `REQUIRED` → `error`, conserva `data` y el `shiftId`, y `refresh` devuelve `null`;
  - una recarga fallida con `DISABLED` conocido → se ignora (sigue `ready`);
  - `refresh` devuelve la respuesta nueva, y el estado la sigue;
  - una respuesta pisada por una más nueva se descarta (`refresh` devuelve `null` y el estado queda con la nueva);
  - al cambiar de tienda nunca muestra el turno de la anterior, y si la nueva está fuera de la bandera vuelve a `unavailable`.
- `PosCashShiftProvider`:
  - fuera de la bandera: `cashShiftId` `null` y nunca bloquea;
  - "Opcional" con turno: `cashShiftId` es el del turno;
  - "Sin cajas" con un turno en la respuesta: `shift` y `cashShiftId` quedan en `null`;
  - "Obligatorio" sin turno: bloquea a un empleado.
- `requestOpenDialog`:
  - con `canOperate`, abre el diálogo sin toast;
  - sin `canOperate`, no abre y muestra el toast `requiredState.noPermission`;
  - con una respuesta recién recargada, manda la recargada en los dos sentidos (sin permiso → toast; con permiso → abre);
  - con `null`, usa la del contexto.

### `__tests__/features/cash-registers/pos-cash-shift-components.test.tsx` (20, `render-with-intl`)
- `PosCashShiftBar`:
  - fuera de la bandera o con la primera carga fallida: vacía;
  - "Sin cajas": vacía;
  - mientras carga: esqueleto;
  - "Opcional" sin turno: "Sin turno" y "Abrir caja", que llama a `setOpenDialogOpen(true)`;
  - "Obligatorio" sin turno siendo dueño: "Sin turno" y "Abrir caja";
  - sin "Operar caja": "Sin turno", sin botón;
  - con turno, en Opcional y en Obligatorio: "Caja principal · desde 12/11, 09:12" (hora argentina);
  - con la recarga fallida: `role="alert"` y "No se pudo cargar la caja"; "Reintentar" llama a `refresh`.
- `PosCashShiftRequiredState`:
  - empleado con "Operar caja": título, descripción y botón;
  - empleado sin "Operar caja": el texto de "no tenés permiso", sin botón;
  - supervisor que no es dueño: bloqueado;
  - dueño: nunca;
  - con turno, en Opcional, en Sin cajas o con el modo desconocido: nada.
- `OpenCashShiftDialog`:
  - el `<select>` nativo de Radix tiene **solo** la caja libre; "Caja 2: en uso por otro turno" y "Caja 3: bloqueada por tu plan" van listadas aparte; aparece "En el cierre anterior quedaron";
  - sin cajas libres: "No hay cajas libres…" y el botón deshabilitado;
  - contar 0 contra 0: no pide motivo y llama a `openCashShiftAction` con `differenceReason: undefined`, y después a `onOpened`;
  - contar 900 contra 1000: aparece "Motivo de la diferencia" y, sin motivo, no llega al servidor;
  - `branchesStatus: 'error'` con lista vacía: "No se pudieron cargar las sucursales." y "Reintentar" llama a `onRetryBranches`, sin ruedita ni carga de cajas;
  - `branchesStatus: 'ready'` con lista vacía: "Esta tienda no tiene sucursales activas.";
  - mientras cargan las sucursales: "Cargando cajas…".

### `__tests__/features/sales/pos-cash-shift-branch-and-scan.test.tsx` (15)
- `PosBranchSelector` (con los contextos reales de tienda y sucursal; `getStoreBranchesAction` y `getQueueOwnerId` simulados):
  - con turno: fija la sucursal del turno por encima de la recordada, y el botón queda deshabilitado;
  - con turno: el atajo W no abre la lista;
  - sin turno: el botón está habilitado y W abre la lista;
  - sin turno: usa la recordada;
  - la recordada archivada → la principal;
  - elegir una sucursal la guarda en `pos:lastBranch:user-1:store-1`.
- `usePosBranchesState`:
  - `loading` y después `ready`;
  - sin tienda: `idle`, sin pedido;
  - error de la acción: `error`, con la lista vacía;
  - **la acción que lanza**: `error`, sin `unhandledRejection`, y `reload` reintenta y llega a `ready`;
  - una recarga fallida de la misma tienda conserva la lista;
  - al cambiar de tienda no muestra la lista anterior.
- `usePosBarcodeHandler`:
  - con `isSaleBlocked`: avisa con `scanBlockedByCashShift`, **no llama** a `getVariantByBarcodeAction` y no toca el carrito;
  - sin la prop: igual que antes (consulta y agrega);
  - al desbloquear, vuelve a agregar.

### `__tests__/features/cash-registers/get-my-cash-shift.action.test.ts` (3)
Sale del contexto de acceso, no del cliente:
- dueño: `isOwner`, `canOperate` e `isSupervisor` en `true`;
- supervisor que no es dueño: `isOwner: false`;
- empleado sin "Operar caja": `isOwner` y `canOperate` en `false`.

### `__tests__/features/sales/pos-screen-pricing.test.ts` (actualizado)
Los 6 `toEqual` de `resolvePosOrderErrorAction` (4 casos) suman `reloadCashShift: false, openCashShift: false`. Era lo que dejaba los 6 errores de tsc.

## Corridas

- Antes de usar los filtros, listé qué archivos agarra cada uno (`cash-registers pos-cash-shift offline-queue pos-screen-pricing checkout pos-order`): **ningún** `*.integration.test.ts`.
- `bun run test cash-registers pos-cash-shift offline-queue pos-screen-pricing checkout pos-order` → **43/44 archivos, 540 tests pasan, 1 falla**.
  - La que falla es `features/sales/__tests__/create-pos-order-notification.test.ts`: importa `vitest` (`vi.mock is not a function`). Ya estaba así: el archivo está commiteado sin cambios desde `5a6078d59` y no tiene que ver con la etapa (ver el hallazgo 2).
  - Entran todos los de `cash-registers` (incluidos los `lock-order/`), `offline-queue-rules`, `pos-screen-pricing`, los de checkout del POS y de la tienda, y `pos-order-rules`/`pos-order-schema`.
- Uno por uno:

  | Archivo | Pasan | Fallan |
  |---|---|---|
  | `pos-cash-shift-rules` | 24 | 0 |
  | `use-my-cash-shift` | 19 | 0 |
  | `pos-cash-shift-components` | 20 | 0 |
  | `pos-cash-shift-branch-and-scan` | 15 | 0 |
  | `get-my-cash-shift.action` | 3 | 0 |
  | `pos-screen-pricing` | 14 | 0 |
  | `offline-queue-rules` | 16 | 0 |
- `bunx tsc --noEmit` → **0 errores** en todo el repo.
- `bunx eslint` sobre los 6 archivos de test → limpio. Primero dio 3 errores de `react-hooks/immutability` en las sondas de los tests; los corregí pasando un callback.
- `bun run test:db`: no se corrió. No hay dbtests nuevos, y `TEST_DATABASE_URL` no está definida en esta sesión.

## Hallazgos

1. **menor (cobertura)**, `features/sales/components/checkout-form/pos-checkout-form-content.tsx:413-428`. Las ramas `openCashShift` y `reloadCashShift` del cobro no tienen test automático. Esas ramas son: cerrar sin `reset`, `requestOpenDialog(await refreshCashShift())`, y recargar y, si queda bloqueada, pedir caja. Además está `orderData.cashShiftId = cashShiftId` antes de `queueSale`. El componente tiene 634 líneas y no hay ningún arnés que lo monte. Las piezas sí están cubiertas: `resolvePosOrderErrorAction`, que `refresh` devuelve la respuesta nueva, `isCashShiftSaleBlocked` y `requestOpenDialog` con respuesta recargada. Lo que queda va en los pasos 6 y 9 de la prueba manual. **Propuesta:** si se quiere un test, extraer la decisión post-error a una función pura (`decidePosCashShiftAfterError(errorAction, fresh)`) en una etapa posterior. No bloquea.
2. **menor (previo, ajeno)**, `features/sales/__tests__/create-pos-order-notification.test.ts:14`. Usa `vitest`, no `bun:test`, así que falla en cualquier `bun run test` que lo agarre (el filtro `pos-order`). **Propuesta:** pasarlo a `bun:test` en una rama `fix/stale-tests-*`.
3. Sigue abierto el menor de la revisión 2: con la recarga fallida y sin respuesta previa, `requestOpenDialog(null)` muestra "no tenés permiso" también a quien sí lo tiene. Está anotado en `HALLAZGOS.md`. No lo reproduje con un test porque es una carrera de red ya documentada.

## Prueba manual (para Horacio)

Servidor ya levantado. POS en `/es/new-sale`, eligiendo la tienda **lo-de-mauri** en el selector de tienda. Cajas en `/es/stores/lo-de-mauri/operations/cash-registers`.

> **Ojo:** cerrar caja desde el POS llega en la etapa 10. Cada turno que abras en esta prueba **queda abierto**, uno por persona. Por eso los pasos van en este orden: primero todo lo que es "sin turno" y después lo que abre caja. Para ver a qué turno quedó cada pago, usá esta consulta de solo lectura en el SQL editor de Supabase:
> ```sql
> select o.sale_number, p.method, p.amount, p.cash_shift_id, p.created_at
> from order_payments p join orders o on o.id = p.order_id
> where o.store_id = 'cmva86xjc001hbsj6uowcj0t2'
> order by p.created_at desc limit 10;
> ```

**0. Preparación (dueño).** En Cajas, poner el modo en **Opcional** y anotar el efectivo de "Caja principal" (lo llamamos $X). Si el plan lo permite, crear una sucursal de prueba "QA Norte" en Operaciones → Sucursales. Se usa en el paso 2. Si no se puede crear, saltear la parte de archivar: la cubre el test unitario.

**1. Sin turno, Opcional (dueño).** Abrir `/es/new-sale`:
- Al lado del número de venta aparece un instante el esqueleto y después "Sin turno" (amarillo) y el botón "Abrir caja".
- El selector de sucursal está habilitado, y con **W** se abre la lista.

**2. Sucursal recordada (dueño, sin turno).**
- Elegir "QA Norte" y recargar con F5: el POS arranca en "QA Norte".
- Cerrar la pestaña y volver a entrar: sigue en "QA Norte".
- Archivar "QA Norte" en Sucursales y volver al POS: arranca en la principal.
- Entrar con otro usuario en el mismo navegador: no hereda la sucursal del dueño.

**3. Obligatorio, dueño sin turno.** En Cajas, pasar a **Obligatorio**. En el POS (F5):
- la barra muestra "Sin turno" y "Abrir caja", pero se ve el buscador y el carrito;
- vender en efectivo: la venta sale. En la consulta SQL, ese pago tiene `cash_shift_id` en **null**.

**4. Obligatorio, empleado sin "Operar caja".** Como dueño, sacarle "Operar caja" a un empleado de prueba. Entrar con él a `/es/new-sale`:
- en lugar del buscador y el carrito aparece "Para vender, abrí una caja" con el texto "…no tenés permiso para abrir una caja. Pedíselo al dueño.", **sin botón**;
- la barra dice "Sin turno", sin "Abrir caja".
- **Escaneo bloqueado** (con el lector USB): escanear un producto. Aparece el aviso "Abrí una caja para vender: el producto escaneado no se agregó." y el carrito sigue vacío (se comprueba en el paso 5, cuando el carrito vuelve a verse).
- **Cobrar con el carrito ya cargado:**
  - con el mismo empleado, pedirle al dueño que pase la tienda a **Opcional**, hacer F5 y agregar un producto;
  - en otra ventana, el dueño pasa a **Obligatorio**. El empleado **no** recarga;
  - el empleado toca "Cobrar" y confirma. Ve "Abrí tu caja antes de vender." y "…no tenés permiso…". El cobro se cierra, aparece el estado bloqueado y **no** se abre el diálogo de abrir caja;
  - con la tecla **C**: solo el toast de permiso.

**5. Obligatorio, empleado con "Operar caja" y sin turno.** Devolverle "Operar caja" y entrar con él:
- aparece "Para vender, abrí una caja" con el botón "Abrir caja";
- abrir el diálogo:
  - el desplegable "Caja" muestra solo las libres;
  - las que están en uso o bloqueadas por el plan aparecen abajo con su motivo;
  - se lee "En el cierre anterior quedaron $X".
- Contar un monto distinto de $X: aparece "Motivo de la diferencia" con el aviso de la diferencia. Sin motivo, no abre.
- Volver a contar **$X**: el motivo desaparece. Abrir:
  - sale "Caja abierta";
  - la barra se pone verde, con "Caja principal · desde dd/mm, hh:mm" y un tooltip con la caja y la sucursal;
  - vuelven el buscador y el carrito. Si en el paso 4 se escaneó algo, **no** aparece en el carrito.

**6. Selector fijo con turno (mismo empleado).**
- El selector de sucursal está deshabilitado y tiene un candado.
- Al pasar el mouse sale "Fija por tu turno en Caja principal. Cerrá el turno para cambiar.".
- **W** no abre nada.
- Entrar y salir de pantalla completa: sigue fijo y la barra sigue mostrando el turno, sin el esqueleto de nuevo.

**7. Vender con turno (mismo empleado).**
- Vender en efectivo y con tarjeta. En la consulta SQL, los dos pagos tienen el mismo `cash_shift_id`, que no es null.
- **Sin conexión:**
  1. F12 → Network → **Offline**;
  2. agregar un producto y cobrar en efectivo: aparece "Guardada offline. Se sincronizará al conectarse." y la venta queda en la cola;
  3. volver a **No throttling**: la venta se sincroniza sola (o con "Reintentar ahora" en el cajón de la cola);
  4. en la consulta SQL, el pago tiene el **mismo** `cash_shift_id`.
  - Repetir con el **modo avión** del sistema, si es una notebook.

**8. Dueño abre caja con diferencia (Opcional).** Pasar la tienda a **Opcional**. Como dueño, abrir caja en una caja libre contando $100 menos de lo que dice "En el cierre anterior quedaron":
- pide el motivo;
- se escribe uno y abre;
- la barra muestra el turno;
- en Cajas, esa caja figura "En uso".

**9. Carreras entre pestañas (otro empleado con "Operar caja" y sin turno, Opcional).**
- **Turno abierto en otra pestaña:**
  1. Pestaña A: POS sin turno, con un producto en el carrito.
  2. Pestaña B: abrir caja.
  3. Volver a A sin recargar y cobrar: aparece "Tu turno de caja cambió mientras vendías…";
  4. la barra de A pasa a mostrar el turno y el selector se fija;
  5. cobrar de nuevo: la venta sale y queda en ese turno.
- **Ya tenés un turno abierto:** con otro usuario sin turno, abrir el diálogo en A y no confirmar. Abrir caja en B. Confirmar en A: aparece "Ya tenés un turno abierto en esta tienda.", el diálogo se cierra y la barra muestra el turno.

**10. Celular (lo-de-mauri, con turno).**
- La barra se ve en el encabezado del POS y el selector está fijo.
- Con un usuario sin turno, "Abrir caja" se abre como panel desde abajo (drawer) y se puede contar y abrir.

**11. Ticket.** Imprimir el ticket de una venta con turno y de la sincronizada sin conexión: sale igual que antes (la etapa no cambia el ticket). No hay cambios de mail en esta etapa.

**12. Tienda real (dueño).** Elegir una tienda que no sea lo-de-mauri en el POS:
- no aparece nada de cajas: ni barra, ni estado bloqueado, ni candado;
- vende en efectivo y con tarjeta como antes;
- la única diferencia es que recuerda la última sucursal elegida (repetir lo del paso 2).
- Con F12 → Network (Fetch/XHR) y la búsqueda del panel (Ctrl+F, que busca en las respuestas), buscar `canOperate`: **no** aparece. En lo-de-mauri sí aparece, en la respuesta del turno.

**Al terminar:** volver lo-de-mauri al modo que prefieras. Los turnos abiertos quedan para la prueba de la etapa 10.
