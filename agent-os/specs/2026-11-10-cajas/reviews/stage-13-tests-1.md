# Etapa 13 · tests · vuelta 1

Fecha: 2026-11-15. Rama `feature/cash-shifts-history`, sin commits: working tree contra `HEAD`.
Tests escritos y corridos sobre lo que dejaron la revisión de código 1 y 2 (`LISTO` las dos).

## Resultado

**LISTO.** Todo lo nuevo pasa, también el `dbtest` contra la base de pruebas, que se levantó durante la vuelta. Sin
hallazgos bloqueantes ni importantes: dos menores del código y uno ajeno, ya conocido.

Lo que reflejan los tests (decisiones de Horacio):
- Solo el dueño y quien tiene `can_supervise_cash_registers` leen el detalle de un turno, abierto o cerrado. Cualquier
  otro recibe `null` → "no encontrado", incluido el cajero en su propio turno abierto. Hay un caso unitario y cinco de
  base.
- Quien cierra un turno ajeno desde Cajas siempre ve el esperado y nunca revela (S2). Lo cubren el test de la acción y
  el del diálogo.

## Tests escritos

### Unitarios (nuevos)

`__tests__/features/cash-registers/compute-explained-difference.test.ts`: 14 casos.
- Sin ajustes ni correcciones: todo en 0; faltante, y la explicada igual a la del cierre.
- Ajustes de efectivo:
  - P7: +20.000 al cierre y una venta sin conexión de 20.000 → explicada 0, original +20.000;
  - un ajuste negativo;
  - un cambio de método en par (−efectivo +tarjeta), donde solo cuenta la mitad en efectivo;
  - redondeo a centavos.
- MP no cuenta: un contracargo de MP deja los ajustes en 0. Mezclado con efectivo, tarjeta y transferencia, solo suma
  lo de efectivo.
- Con corrección:
  - reemplaza el conteo en la explicada y nunca en la del cierre;
  - corrección más ajustes;
  - una corrección a 0 es un conteo;
  - cerrado sin conteo y corregido después.
- Sin conteo, o sin esperado: las dos diferencias en `null`.

`__tests__/features/cash-registers/cash-shift-detail.test.tsx` (componente `CashShiftDetail`): 15 casos.
- "Primer conteo":
  - aparece si difiere del conteo final;
  - no aparece si es igual, si no hubo primer conteo ni en un cierre sin conteo.
- Los tres números, con el ajuste de MP marcado "informativo, no cambia el efectivo". "Sin conteo" en un cierre
  automático.
- Correcciones:
  - "Contado corregido" y cada corrección como "anterior → corregido";
  - "Sin conteo → $X";
  - sin correcciones, el texto vacío.
- Acciones:
  - "Corregir conteo" e "Imprimir" solo con supervisor y turno cerrado;
  - un turno abierto no muestra la tarjeta de cierre, las diferencias ni los botones.
- Diálogo de corrección:
  - manda `{ shiftId, correctedCountedCash, reason }` y se cierra;
  - sin motivo no manda;
  - un error del servidor lo deja abierto.

`__tests__/features/cash-registers/cash-shift-history-actions.test.ts`: 16 casos. Usa el guard real
`requireStoreAccessForAction`, alimentado por un contexto de acceso simulado.
- `listCashShiftsAction`:
  - el cajero queda rechazado sin lectura;
  - el supervisor pasa, con los filtros validados (vacío → `null`, página 1, tamaño 20);
  - el dueño pasa;
  - una tienda fuera de la bandera da `NOT_AVAILABLE`;
  - un `pageSize` de 500 se rechaza.
- `correctCashShiftCountAction`:
  - el cajero queda rechazado sin escritura;
  - con el supervisor, el servicio recibe la tienda del turno y un actor supervisor, y se revalidan el detalle y la
    pantalla;
  - el dueño pasa;
  - un turno inexistente da `SHIFT_NOT_FOUND`;
  - fuera de la bandera da `NOT_AVAILABLE`;
  - un motivo vacío o un conteo negativo no llegan al servicio.
- `getCashShiftForCloseAction`:
  - el cajero no lee el turno ajeno;
  - el supervisor recibe el resumen con `expected` aunque haya cierre ciego, y `isSupervisor` (S2);
  - el dueño pasa;
  - un turno cerrado da `SHIFT_NOT_OPEN`;
  - fuera de la bandera da `NOT_AVAILABLE`.

`__tests__/features/cash-registers/cash-shift-history-services.test.ts`: 15 casos.
- `getCashShiftDetailService`:
  - el supervisor lee;
  - **cualquier otro recibe `null` sin leer nada, también con un turno `OPEN`**;
  - un turno de otra tienda da `null`.
- `listCashShiftsService`:
  - "2026-11-10" a "2026-11-12" se convierte en 10/11 03:00Z a 13/11 02:59:59.999Z;
  - la página 3 de 20 da `skip` 40;
  - los filtros vacíos van como `null`, nunca `undefined`;
  - una página menor a 1 se lleva a la primera.
- `notifyCashEvent` `COUNT_CORRECTED` → `fireLog` con `CASH_SHIFT_COUNT_CORRECTED`, `correctionId` y los dos conteos.
- `correctCashShiftCountSchema`:
  - acepta 0 y el tope;
  - rechaza negativos, montos sobre el tope y más de dos decimales;
  - el motivo va de 1 a 500 caracteres;
  - el esquema del diálogo no pide el turno.
- `listCashShiftsSchema`:
  - lo vacío pasa a `null`;
  - rechaza una fecha mal formada, una página 0 y un tamaño sobre el tope;
  - la tienda es obligatoria.

`__tests__/features/cash-registers/close-foreign-cash-shift-dialog.test.tsx`: 9 casos.
- `CloseForeignCashShiftDialog`:
  - mientras carga, "Cerrar caja" y "Cargando el turno…";
  - si el turno ya no está abierto, avisa con un toast ("Este turno ya no está abierto."), llama a
    `onOpenChange(false)` y no muestra nada;
  - una lectura rechazada (sin red) también lo cierra;
  - con cierre ciego, el supervisor ve "Debería haber $2.500 en efectivo." y nunca revela;
  - el cierre sale con el id del turno ajeno, y el paso 5 queda en pantalla aunque la recarga responda `SHIFT_NOT_OPEN`;
  - un `SHIFT_NOT_OPEN` al cerrar cierra el diálogo.
- `useCloseCashShiftSource`:
  - en el POS, solo con `PosCashShiftContext`, el turno propio, como antes;
  - con los dos contextos montados, gana el de la pantalla;
  - sin ninguno de los dos, tira error.

`__tests__/features/cash-registers/cash-shifts-history.test.tsx` (componente `CashShiftsHistory`): 7 casos.
- Lee la primera página sin filtros.
- Cada fila muestra sus tres números, "Conteo corregido", "Cerrado sin conteo", "Sin conteo", "Cajero no disponible" y
  el link al detalle.
- El filtro "Desde" vuelve a leer desde la página 1, y "Limpiar filtros" vuelve a todos.
- Los dos textos de lista vacía, con y sin filtros.
- Un error del servidor muestra "Reintentar", que vuelve a leer. Una lectura rechazada no rompe la pantalla.

### Unitarios (sumados a archivos existentes)

`__tests__/features/cash-registers/lock-order/close-shift-lock-order.test.ts`: 8 casos de "corregir conteo".
- Camino feliz: `SET LOCAL lock_timeout`, después tienda `FOR KEY SHARE`, después turno `FOR NO KEY UPDATE`, después
  `cashShiftCountCorrection.findFirst`, después `cashShift.findUnique` y al final `cashShiftCountCorrection.create`.
  Nunca hay `cashShift.update` ni `cashRegister.update`, y el anterior es el conteo del cierre (1.450).
- Ya corregido: el anterior es la última corrección, sin releer el turno.
- Cerrado sin conteo: el anterior es `null`.
- `notifyCashEvent` va después de la transacción, con los datos exactos.
- Turno abierto: `SHIFT_NOT_CLOSED` justo después del bloqueo del turno, sin insert ni aviso.
- Otra tienda: `SHIFT_NOT_FOUND`.
- Quien no supervisa: `FORBIDDEN` sin abrir la transacción.
- Ninguna consulta usa `FOR UPDATE`.
- Para esto, la transacción falsa suma respuestas para `cashShiftCountCorrection.*` y `closingCountedCash`, y el mock
  de `notifyCashEvent` anota en una lista aparte. Los 7 casos que ya estaban no cambian.

`__tests__/features/cash-registers/cash-registers-screen.test.tsx`: 11 casos nuevos (los 5 de la etapa 6 siguen
igual).
- Pestañas:
  - el supervisor ve "Cajas" e "Historial de turnos";
  - quien solo configura no tiene pestañas y nunca lee el historial;
  - abrir "Historial de turnos" llama a `listCashShiftsAction` con la tienda.
- Tarjeta de turnos de más de 24 h:
  - el supervisor ve cada turno con caja, sucursal y cajero (o "Cajero no disponible") y "2 turnos";
  - sin turnos viejos, nada;
  - quien no supervisa no la ve aunque llegue la lista;
  - "Cerrar turno" abre el cierre ajeno de ese turno (`getCashShiftForCloseAction('stale-1')`).
- Fila en uso:
  - el supervisor ve "Ver el turno abierto en …", con link a `/stores/tienda/operations/cash-registers/shifts/shift-1`,
    y "Cerrar el turno abierto en …";
  - quien no supervisa no ve ninguno de los dos;
  - una caja libre tampoco los tiene;
  - desde la pantalla, "Cerrar turno" en la fila abre el cierre ajeno de `shift-1`.
- **`requestAnimationFrame`:** dejé el sustituto local como estaba (`setTimeout`). Corrí el archivo 16 veces solo, más
  la regresión en paralelo, y nunca pasó de 4 s. No se reprodujo el cuelgue de la revisión 2, así que no cambié el
  sustituto a la llamada directa. Si vuelve a pasar, el cambio es el de `private-header-nav-scroll-container.test.tsx`.

### De base

`__tests__/features/cash-registers/cash-shift-history.dbtest.ts`: 24 casos, ejecutado.
- Datos de prueba:
  - un dueño propio (`cash-shift-history-owner@test.com`);
  - la tienda de la bandera y otra fuera de ella;
  - tres empleados: cajero, otro cajero y supervisor, que trabaja en las dos tiendas.
- Limpieza:
  - siempre por `store.owner.email`;
  - los datos de cada bloque se cargan con `once()`, sin `beforeAll` anidados;
  - nada en `afterEach`;
  - los errores se toman con `rejectionOf` (`try/catch`).
- **Historial (8 casos):**
  - solo los cerrados de la tienda, el cierre más nuevo primero;
  - filtros por sucursal, por caja (con uno abierto en la misma caja) y por cajero;
  - **día argentino:** un cierre a las 23:30 ART (02:30Z del día siguiente) cae en el día 10 y no en el 11;
  - filtros combinados y filtros vacíos;
  - página 2 de tamaño 2, con el total en 3;
  - los tres números de la fila: solo ajustes en efectivo (uno de MP de −5.000 no cuenta) y la última de dos
    correcciones.
- **Corrección (9 casos):**
  - la primera guarda:
    - el anterior (14.000, el del cierre);
    - el corregido (15.000);
    - el motivo recortado;
    - quién la hizo;
  - el turno no cambia: mismo `closingCountedCash`, misma `closingDifference` y mismo `updatedAt`;
  - `lastClosedCash` de la caja no cambia;
  - la segunda, del dueño, encadena sobre la primera;
  - el detalle muestra el original y las dos correcciones en orden, con la explicada de −200;
  - quedan dos `CASH_SHIFT_COUNT_CORRECTED` en el historial de actividad;
  - un turno cerrado sin conteo se corrige con anterior `null`;
  - un turno abierto da `SHIFT_NOT_CLOSED`, otra tienda da `SHIFT_NOT_FOUND` y un cajero da `FORBIDDEN`, los tres sin
    escribir nada;
  - **dos correcciones a la vez** (`Promise.allSettled` de los dos servicios reales): entran las dos y una toma el
    corregido de la otra como anterior (invariante). Quedan cuatro filas y el conteo original sigue intacto.
- **Detalle por permiso (7 casos)**, con la misma cadena que la página (`getStoreAccessContextData` →
  `getCashActorContext` → `getCashShiftDetailService`):
  - **el cajero no lee su propio turno abierto**, ni su turno cerrado, ni el de otro;
  - el supervisor lee el abierto de otro y uno cerrado;
  - el dueño siempre lee;
  - un turno de otra tienda da `null` aunque el supervisor trabaje en las dos (desde su tienda, sí lo lee);
  - un id inexistente da `null`;
  - el detalle trae el primer conteo y solo los movimientos entre turnos de esa caja, entre el cierre anterior y la
    apertura. Uno anterior al cierre previo y uno de otra caja quedan afuera.

## Corridas

| Comando | Resultado |
|---|---|
| Lista de archivos de `bun run test cash-registers` | 41 archivos, ningún `*.integration.*` |
| `bun run test cash-registers` | **41/41 archivos, 617 tests, 0 fallos** (23,5 s) |
| `bun run test features/employees/__tests__ offline-queue-rules pos-order-schema pos-order-rules payment-methods-label get-last-orders-for-drawer.action delete-store-service fire-notification` (lista "tienen que seguir pasando"; ninguno es `.integration.`) | 12/13 archivos, 130 tests. Falla solo `fire-notification.test.ts`, ajeno (hallazgo 3) |
| `cash-registers-screen.test.tsx`, `close-foreign-cash-shift-dialog.test.tsx`, `cash-shift-detail.test.tsx` y `cash-shifts-history.test.tsx`, 8 veces cada uno, bajo `timeout 60` | 32/32 terminaron en 1 a 3 s, sin cuelgues. Antes, 8 corridas más de `cash-registers-screen.test.tsx`, todas de 1 a 4 s |
| `TEST_DATABASE_URL=… timeout 300 bun run test:db cash-shift-history` | **24/24** (3,4 s). Repetido: 24/24 (la limpieza deja la base lista) |
| `TEST_DATABASE_URL=… timeout 580 bun run test:db cash-registers` (regresión de base: la etapa tocó `getCashShiftSummaryData` y `listStoreCashRegistersData`) | **12/12 archivos, 210 tests, 0 fallos** |
| `bunx tsc --noEmit` | 0 errores |
| `bunx eslint` sobre los 9 archivos de test nuevos o cambiados | limpio |

La base de pruebas no respondía al empezar (`127.0.0.1:54322` rechazaba la conexión). La segunda verificación, con
los unitarios ya corridos, conectó: no hizo falta otra base ni dejar el `dbtest` sin correr.

## Hallazgos

1. **menor** · `features/cash-registers/hooks/use-foreign-cash-shift-for-close.ts:56-58` y
   `features/cash-registers/hooks/use-close-cash-shift.ts:127-130`.
   - **Qué pasa:** al abrir "Cerrar turno" desde Cajas, el turno se pide dos veces. La primera vez lo pide el hook al
     montarse. La segunda, `useCloseCashShift` cuando monta el diálogo, porque refresca al abrir, como en el POS.
   - **Impacto:** no es un error, el test lo muestra (al menos tres llamadas hasta el paso 5). Es una lectura de más,
     barata.
   - **Propuesta:** dejarlo así. Si se quiere ahorrar, que el hook no refresque cuando la fuente acaba de cargar.
2. **menor** · `features/cash-registers/actions/get-cash-shift-for-close.action.ts:20,52`.
   - **Qué pasa:** la acción importa `prisma` para pasárselo a `getStoreCashSettingsData(prisma, …)`. La regla de
     §4 de `feature-pipeline.md` pide la instancia del cliente solo en `*.data.ts`.
   - **Contexto:** `get-my-cash-shift.action.ts` y `get-refund-cash-check.action.ts` ya lo hacen igual, así que la
     etapa sigue un patrón existente.
   - **Propuesta:** anotarlo junto con esas dos en "Deuda técnica: convenciones sin verificar" y no tocarlo en esta
     etapa.
3. **menor (ajeno, ya conocido)** · `features/notifications/__tests__/fire-notification.test.ts:11,17`.
   - **Qué pasa:** usa `vi.mock` de vitest, y bun responde `vi.mock is not a function`.
   - **Contexto:** el archivo no cambió desde el 2026-10-20 (`f53562121`) y ya figura como hallazgo 2 de
     `stage-8a-tests-1.md`. No tiene que ver con la etapa.
   - **Propuesta:** la misma de la 8a: pasarlo a `mock.module` o sacarlo de la lista "tienen que seguir pasando" de
     §9.1.

Ningún test se acomodó para que pase: las 24 pruebas de base y los unitarios pasaron contra el código tal como está.

## Preguntas para el usuario

Ninguna.

## Prueba manual (para Horacio)

Servidor ya levantado. Rutas en `lo-de-mauri`:

| Pantalla | Ruta |
|---|---|
| POS | `/es/new-sale`, con la tienda lo-de-mauri elegida |
| Cajas | `/es/stores/lo-de-mauri/operations/cash-registers` |
| Detalle de un turno | `/es/stores/lo-de-mauri/operations/cash-registers/shifts/<id del turno>` |
| Empleados | `/es/stores/lo-de-mauri/employees` |

Turnos que quedaron de pruebas anteriores: los podés ver con una consulta de solo lectura en el SQL editor de Supabase.

```sql
select s.id, u.email, r.name as caja, s.status, s.close_kind, s.opened_at, s.closed_at
from cash_shifts s join users u on u.id = s.opened_by_user_id join cash_registers r on r.id = s.register_id
where s.store_id = 'cmva86xjc001hbsj6uowcj0t2' order by s.opened_at desc limit 20;
```

### 0. Preparación (dueño)

1. En Cajas, ajustes:
   - **Modo Opcional**;
   - **cierre ciego prendido**;
   - tolerancia en $0.
2. Dos cajas libres, por ejemplo "Caja principal" y "Caja 2".
3. Empleados, cada uno en su navegador o en una ventana privada:
   - **A (cajero):** Operar caja, Movimientos de caja y Crear órdenes, **sin** Supervisar cajas;
   - **S (supervisor):** Operar caja y **Supervisar cajas**, sin Gestionar sucursales;
   - **C (solo configura, opcional):** Gestionar sucursales, sin Supervisar cajas.

### 1. Pestañas y visibilidad de la pantalla de Cajas

1. Entrá como dueño a Cajas.
   - Arriba aparecen dos pestañas: **"Cajas"** (abierta) e **"Historial de turnos"**.
2. Repetí como S.
   - Se ven las mismas pestañas.
   - El panel de ajustes no está: en su lugar aparece "Modo de cajas" con el badge del modo.
3. Repetí como C.
   - Se ve la lista de cajas con el panel de ajustes, **sin pestañas**.
   - No hay tarjeta de turnos viejos.
   - En una caja en uso, no hay ojo ni candado.
4. Entrá como A a la misma URL.
   - Ve "no encontrado", igual que antes.

### 2. Cerrar el turno de otro desde Cajas (S2)

1. Como A, en el POS, abrí la Caja principal y vendé $1.000 en efectivo.
2. Como S, en Cajas, buscá la fila de la Caja principal.
   - Dice **"En uso"**, con A y la hora.
   - A la derecha hay un **ojo** ("Ver el turno abierto en Caja principal") y un **candado** ("Cerrar turno").
   - La "Caja 2" (libre) no tiene ninguno de los dos.
3. Tocá el candado.
   - Primero aparece un diálogo chico, "Cerrar caja · Cargando el turno…".
   - Después, el cierre en pasos del POS (Paso 1 de 5), con los movimientos de ese turno.
4. Avanzá al paso 2.
   - S **ve el esperado**, "Debería haber $… en efectivo.", aunque el cierre ciego esté prendido.
   - El botón dice "Siguiente", no "Revelar".
5. Contá $100 menos, escribí el motivo, retirá algo y cerrá.
   - El paso 5 dice "Turno cerrado en Caja principal", con el ticket.
6. Tocá "Listo".
   - La fila vuelve a "Libre", con el efectivo que quedó.
7. En el POS de A, recargá.
   - A quedó sin turno.

### 3. El turno ya no está abierto (dos pestañas)

1. Como A, abrí la Caja 2.
2. Como S, abrí Cajas en dos pestañas.
3. En la pestaña 1, cerrá el turno de A en la Caja 2 hasta el final.
4. En la pestaña 2, todavía con la caja "En uso", tocá el candado.
   - Aparece el aviso **"Este turno ya no está abierto."**.
   - No se abre ningún diálogo.
   - La lista se actualiza.

### 4. Detalle de un turno cerrado: los tres números y corregir el conteo

1. Como S, entrá a "Historial de turnos".
   - Arriba de todo está el turno cerrado en el paso 2: caja, sucursal, "A · abrió …", hora del cierre, diferencia al
     cierre (−$100), ajustes ("—") y diferencia explicada (−$100).
2. Tocá el ojo de esa fila.
   - Se abre el detalle con el título "Turno de Caja principal · <fecha>".
   - Las migas dicen Operaciones › Cajas › turno.
   - La tarjeta "Cierre" muestra los tres números.
   - Abajo se ven esperado, contado, motivo, retiro y lo que quedó.
   - "Cerró: S" aparece porque lo cerró otro.
   - Se ven los totales por método, los movimientos y los pagos, y cada pago tiene un ojo a su venta.
3. Tocá **"Corregir conteo"**.
   - El diálogo dice "Conteo vigente: $…".
4. Prueba sin motivo: cargá el conteo correcto (el esperado) y tocá "Guardar corrección" sin escribir el motivo.
   - Marca el motivo como obligatorio y no guarda.
5. Escribí "apareció un fajo" y guardá.
   - El diálogo se cierra con el aviso "Conteo corregido".
   - El contado original **sigue a la vista** y aparece "Contado corregido $…".
   - La diferencia al cierre sigue en −$100 y la explicada pasa a $0.
   - En "Correcciones de conteo" aparece "$X → $Y", el motivo, la hora y quién corrigió.
6. Corregí otra vez, a otro valor.
   - Aparece una segunda línea, cuyo "anterior" es el corregido de la primera.
7. Volvé a Cajas.
   - El efectivo de la Caja principal **no cambió** por la corrección.
8. Volvé al historial.
   - La fila muestra el badge "Conteo corregido".
9. Tocá **"Imprimir"** en el detalle.
   - Se abre el ticket de cierre en otra pestaña.
   - El ticket muestra el cierre original (las correcciones no van en el ticket).

### 5. Primer conteo (cierre ciego con recuento)

1. Como A, abrí un turno y hacé una venta en efectivo.
2. Cerrá vos mismo: en el paso 2, contá un número a propósito equivocado y tocá "Revelar".
3. En el paso 3 aparece la diferencia. Volvé al paso 2, contá el número correcto y terminá el cierre.
4. Como S, en el historial, abrí el detalle de ese turno.
   - Debajo del contado aparece **"Primer conteo: $<el equivocado>"**.
5. Abrí el detalle de un turno donde A contó una sola vez, o contó lo mismo las dos veces.
   - **No** aparece "Primer conteo".

### 6. Cajero por URL: "no encontrado" (opción (c))

1. Como A, abrí un turno en el POS. Como dueño, en una ventana aparte, copiá la URL del detalle de ese turno: es el ojo
   de la fila en uso, con la forma `/es/stores/lo-de-mauri/operations/cash-registers/shifts/<id>`.
2. Pegá esa URL en el navegador de **A**.
   - A ve **"no encontrado"**, aunque sea su propio turno abierto.
   - No ve pagos ni montos.
3. Cerrá ese turno como A desde el POS y pegá otra vez la URL en el navegador de A.
   - Sigue en "no encontrado".
   - El ticket, en cambio, sí lo puede abrir desde el paso 5 del cierre.
4. Como A, pegá también `/es/stores/lo-de-mauri/operations/cash-registers`.
   - Sale "no encontrado", sin historial.
5. Como S y como dueño, la misma URL del detalle.
   - Los dos la ven.
6. Pegá una URL de detalle con un id inventado (cambiá una letra).
   - Sale "no encontrado", igual que el cajero.

### 7. Filtros del historial

1. Como dueño o S, en "Historial de turnos", probá cada filtro:
   - sucursal (al elegirla, la lista de cajas se achica a las de esa sucursal);
   - caja;
   - cajero;
   - "Desde" y "Hasta".
   La lista se actualiza sola y vuelve a la primera página.
2. Filtrá "Desde" y "Hasta" por el día de hoy.
   - Aparece un turno cerrado esta noche después de las 21:00, si lo hay.
3. Elegí un filtro que no traiga nada.
   - Dice "No hay turnos cerrados con estos filtros.".
4. Tocá "Limpiar filtros".
   - Vuelve a mostrar todos.
5. Si hay más de 20 turnos, pasá de página y cambiá el tamaño de página.

### 8. Turnos abiertos hace más de 24 h

Hace falta un turno que lleve abierto más de 24 h. Lo más simple es dejar uno abierto de un día para el otro (por
ejemplo, A abre la Caja 2 hoy y no la cierra).

1. Al día siguiente, como S o dueño, entrá a Cajas.
   - Arriba aparece la tarjeta **"Turnos abiertos hace más de 24 h"**, con "1 turno".
   - Se ve la línea "Caja 2 · <sucursal>" y "A · desde <fecha>".
2. Tocá el ojo.
   - Abre el detalle (turno "Abierto"): sin tarjeta de cierre, sin "Corregir conteo" ni "Imprimir".
3. Tocá el candado.
   - Abre el mismo cierre del paso 2.
   - Al terminar, la tarjeta desaparece.
4. Como C, en el mismo momento.
   - No ve la tarjeta.

### 9. Lo que los tests no cubren

1. **Visual, en celular:**
   - las pestañas se pueden desplazar;
   - las filas del historial muestran debajo del nombre la hora del cierre y la explicada (las columnas se esconden);
   - el detalle se apila en una columna;
   - el diálogo de corrección y el de cierre se abren como hoja desde abajo.
2. **Carga del detalle:** mientras carga, el esqueleto tiene la forma del detalle, no la de la lista de cajas.
3. **Sin conexión** (F12 → Network → Offline):
   - en "Historial de turnos", cambiá un filtro: aparece "No se pudo cargar el historial de turnos." con "Reintentar";
   - volvé a Online y tocá "Reintentar": carga;
   - con la red cortada, tocá el candado de una caja en uso: aparece un error y no queda un diálogo colgado.
4. **Varios dispositivos:** con el detalle abierto en una compu, corregí el conteo desde otra y recargá la primera:
   aparece la corrección. Sin recargar no se actualiza sola (menor 3 de la revisión 1, aceptado).
5. **Mail y avisos:** corregir el conteo **no** manda aviso ni mail todavía (etapa 15). Solo queda en el historial de
   actividad de la tienda como "Conteo de turno de caja corregido".

## Archivos tocados

- `__tests__/features/cash-registers/compute-explained-difference.test.ts` (nuevo)
- `__tests__/features/cash-registers/cash-shift-detail.test.tsx` (nuevo)
- `__tests__/features/cash-registers/cash-shift-history-actions.test.ts` (nuevo)
- `__tests__/features/cash-registers/cash-shift-history-services.test.ts` (nuevo)
- `__tests__/features/cash-registers/close-foreign-cash-shift-dialog.test.tsx` (nuevo)
- `__tests__/features/cash-registers/cash-shifts-history.test.tsx` (nuevo)
- `__tests__/features/cash-registers/cash-shift-history.dbtest.ts` (nuevo)
- `__tests__/features/cash-registers/lock-order/close-shift-lock-order.test.ts` (casos de corregir)
- `__tests__/features/cash-registers/cash-registers-screen.test.tsx` (casos de la etapa 13)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-13-tests-1.md` (este informe)
- `agent-os/specs/2026-11-10-cajas/tasks.md` (estado de la etapa 13)
