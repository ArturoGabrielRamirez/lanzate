# Etapa 12 · Tests, vuelta 1

Rama `feature/cash-pos-last-orders-and-ticket`, cambios sin commitear (2026-11-14). No se tocó código de la app ni
`supabase/.temp/`.

## Resultado

**BLOQUEADO**, solo por la base de pruebas: Docker está apagado (`failed to connect to the docker API`) y
`drawer-scope.dbtest.ts` no conecta (`P1001 DatabaseNotReachable`, contra `127.0.0.1:54322`). Ese dbtest quedó escrito
pero no se ejecutó, y tampoco se pudo correr la regresión `later-payments.dbtest.ts`. Todo lo demás pasa:

- los 11 archivos unitarios nuevos o actualizados (99 tests);
- la regresión pedida: 45 archivos y 628 tests;
- `tsc` en 0 y ESLint en 0 sobre los archivos de test.

Los tests no encontraron ningún error en el código de la etapa.

**Para destrabar:** levantar la base con `E:\personal-dev\lanzate-testdb\start-test-db.ps1` y correr:

```bash
TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db drawer-scope
TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db later-payments
```

(`drawer-scope` agarra un solo archivo: `__tests__/features/cash-registers/drawer-scope.dbtest.ts`.)

## Tests escritos

### Unitarios

1. **`__tests__/features/sales/actions/get-last-orders-for-drawer.action.test.ts`** (actualizado, 9 casos). Mockea
   `getPosOrdersScopeData`. `todayStart` sale de `startOfArgentineToday()`, no de `setHours(0, 0, 0, 0)`.
   - Solo las órdenes de hoy de la tienda: deja afuera las de ayer y las de otra tienda.
   - Una orden de las 23:30 del día anterior (hora argentina) no aparece. El corte que llega a la base es la medianoche
     argentina (03:00 UTC).
   - Sin turno, el `where` no tiene filtro de sucursal.
   - El alcance se pide para el usuario autenticado (la pantalla no manda un id de turno).
   - Con turno: el `OR` de pago del turno o creada por el cajero desde la apertura, sin corte de día.
   - Métodos de los pagos vigentes (punto 13).
   - Sin sesión: error, y no se consulta el alcance.
   - **Con reloj fijo** (`setSystemTime`):
     - a las 22:30 hora argentina sigue mostrando la venta de la mañana y la de las 22:00;
     - a las 02:00 ya no muestra la de las 23:30 del día anterior.

   Con esto, el test pasa a cualquier hora.
2. **`__tests__/features/sales/actions/get-last-orders.action.test.ts`** (nuevo, 3). El widget:
   - sin turno: `{ storeId }`, sin corte de día ni sucursal, `take = POS_LAST_ORDERS_COUNT`;
   - con turno: el `OR` del turno;
   - sin sesión: no consulta nada.
3. **`__tests__/features/sales/build-pos-orders-where.test.ts`** (nuevo, 9).
   - `buildPosOrdersWhere`:
     - "tienda" sin `since`;
     - "tienda" con `since` (`createdAt.gte`, sin `branchId`);
     - "turno", con su `OR`;
     - "turno" ignora `since` aunque se lo pasen;
     - siempre lleva `storeId`.
   - `startOfArgentineToday`:
     - a las 22:00 y a las 02:00 (hora argentina) devuelve la medianoche argentina de ese día (03:00 UTC);
     - 23:59:59 y 00:00 cambian justo a las 03:00 UTC;
     - sin argumento, nunca cae en el futuro.
4. **`__tests__/features/cash-registers/get-pos-orders-scope.data.test.ts`** (nuevo, 6, Prisma mockeado).
   - Fuera de la bandera: "tienda", sin ninguna consulta (aunque haya un turno abierto).
   - "Sin cajas" con un turno viejo abierto: "tienda".
   - Sin fila de ajustes (valores por defecto): "tienda".
   - Sin turno propio: "tienda".
   - Con turno: "turno", con `cashierUserId` = quien pregunta.
   - El turno se busca por `storeId + openedByUserId + OPEN`.
5. **`__tests__/features/cash-registers/can-view-cash-shift-receipt.test.ts`** (nuevo, 8).
   - `canViewCashShiftReceipt`:
     - el cajero, quien cerró y un supervisor pueden verlo;
     - un tercero sin permiso no;
     - en un cierre automático sin quien cierre, solo el cajero;
     - el dueño sí, vía `getCashActorContext`.
   - `formatReceiptDateTime`: hora argentina con año, con fecha y con texto ISO.
6. **`__tests__/features/sales/pos-last-orders-hooks.test.tsx`** (nuevo, 16). Las acciones están mockeadas y hay un
   error boundary de verdad alrededor del hook.
   - **`usePosLastOrders`:**
     - carga al montarse;
     - recarga con `POS_SALE_COMPLETED_EVENT`;
     - cambiar `cashShiftId` recarga (la acción recibe solo `storeId`);
     - descarta una respuesta vieja;
     - si la acción rechaza ("Failed to fetch"), no llega nada al boundary y conserva las filas;
     - con `hasError`, conserva las filas;
     - si la primera carga rechaza, la lista queda vacía sin lanzar;
     - sin tienda no llama a la acción;
     - al desmontarse deja de escuchar.
   - **`usePosLastOrdersDrawer`:**
     - cerrado no pide nada, ni al montarse ni con el evento;
     - abierto carga y recarga con el evento;
     - al cerrarlo deja de escuchar y al reabrirlo vuelve a cargar;
     - cambiar `cashShiftId` recarga si está abierto y no si está cerrado;
     - descarta una respuesta vieja;
     - si la acción rechaza o da `hasError`, no lanza y conserva las filas.

   Para que el caso del rechazo pruebe algo, verifiqué en un archivo temporal (ya borrado) que un hook igual al de
   antes, sin `.catch`, sí manda el error al boundary.
7. **`__tests__/features/sales/offline-order-sync-sale-event.test.tsx`** (nuevo, 6). La cola de IndexedDB, el dueño de la
   cola y el barril de acciones (con `mock-barrel-exports`) están mockeados. Un Web Lock falso: happy-dom trae
   `navigator.locks = null`.
   - Si sube dos ventas, el evento sale una vez.
   - Si sube una y rechaza otra, sale igual.
   - Cola vacía: no sale.
   - Todas rechazadas por el servidor: no sale.
   - Sin respuesta del servidor: no sale, y la venta vuelve a "failed".
   - Sin conexión: no se manda nada y no sale.
8. **`__tests__/features/sales/pos-page-content-sale-event.test.tsx`** (nuevo, 4). Monta `PosPageContentBody` con todos
   los hijos y hooks reemplazados por stubs.
   - `onSuccess(result)` dispara el evento una vez.
   - `onSuccess()` sin `result` (venta encolada) no lo dispara, pero vacía el carrito y pide el número siguiente.
   - Con turno, el id llega al widget y al cajón. Sin turno, llega `null`.
9. **`__tests__/features/sales/components/pos-last-orders-shift.test.tsx`** (nuevo, 8). Textos reales.
   - Cajón vacío: "Todavía no hay ventas en este turno" con turno, "No hay ventas hoy" sin turno.
   - El cajón le pasa `storeId`, `open` y `cashShiftId` a su hook.
   - Widget: esqueletos solo en la primera carga. Al recargar con filas, las filas quedan.
   - Widget cargado y vacío: muestra su texto. Le pasa `cashShiftId` a su hook.
10. **`__tests__/features/cash-registers/cash-shift-receipt.test.tsx`** (nuevo, 19, con `render-with-intl`).
    - **`CashShiftReceipt`, cierre contado:**
      - encabezado (tienda, sucursal · caja, título);
      - cajero, apertura y cierre en hora argentina, efectivo inicial;
      - "Cerró" solo si cerró otra persona;
      - tabla por método: cobrado, reembolsado, esperado y declarado; "MercadoPago (verificado por MP)" con "—" en
        declarado;
      - reembolsos en efectivo;
      - movimientos por tipo y categoría, con los egresos en negativo;
      - esperado, contado, diferencia (con signo + si es positiva), motivo, retiro y "Quedó en la caja";
      - pagos pendientes a proveedor;
      - un método personalizado muestra su propia etiqueta.
    - **`CashShiftReceipt`, cierre automático:**
      - "Sin conteo";
      - el texto de cada `closeKind` (los tres);
      - sin "Diferencia" ni "Cerró";
      - los tres estados vacíos;
      - un cierre contado no muestra texto de `closeKind`.
    - **`CloseStepDone`:**
      - con `receiptHref`, "Imprimir ticket" abre `window.open(href, '_blank', …)`;
      - sin `receiptHref` o con `null`, no hay botón.
    - **`PrintPageShell`:**
      - con `orderNumber`, "Comprobante #42" (como antes);
      - con `title`, el título;
      - abre el diálogo de impresión solo.
11. **`__tests__/features/cash-registers/cash-shift-print-page.test.tsx`** (nuevo, 11). La página del ticket con
    `notFound()` real de Next (se reconoce por el `digest` 404).
    - `notFound()` en estos casos:
      - sin acceso;
      - tienda borrada;
      - fuera de la bandera (sin leer el turno);
      - turno de otra tienda (`getCashShiftReceiptData` con `storeId` devuelve `null`);
      - turno abierto;
      - empleado que no es el cajero, ni cerró, ni supervisa.
    - Renderiza para:
      - el cajero (también con cierre ciego, decidido por Horacio);
      - quien cerró;
      - un supervisor;
      - el dueño;
      - el cajero de un cierre automático.

### De base (escrito, no ejecutado)

12. **`__tests__/features/cash-registers/drawer-scope.dbtest.ts`** (21 casos). Usa
    `getPosOrdersScopeData` y las funciones de datos reales, con la tienda de `CASH_REGISTERS_PREVIEW_STORE_IDS[0]` y
    otra fuera de la bandera, del mismo dueño (`drawer-scope-owner@test.com`). Limpia siempre filtrando por las tiendas
    de ese dueño. No usa `expect().rejects` ni hace consultas en `afterEach`.
    - **Con turno:**
      - el alcance es el turno propio;
      - el cajón trae la venta pagada en el turno, la sin pagar creada desde la apertura y la de otro cajero cobrada en
        este turno;
      - no trae la del otro cajero en su turno, la de otra tienda ni la del cajero de antes de la apertura;
      - el widget usa el mismo alcance;
      - el otro cajero ve las suyas;
      - el dueño sin turno ve la tienda.
    - **Turno abierto ayer:** su venta de anoche aparece (sin corte de día).
    - **Sin turno:**
      - el alcance es la tienda;
      - aparecen las dos sucursales de hoy;
      - la de las 23:30 del día anterior (hora argentina) y la de otra tienda no aparecen;
      - el widget sigue sin corte de día (trae la de anoche, como antes);
      - en la tienda fuera de la bandera, con un turno abierto ahí, el alcance es igual la tienda.
    - **"Sin cajas" con un turno viejo abierto:** la tienda entera.
    - **`getCashShiftReceiptData`:**
      - caja, sucursal, cajero, quién cerró, horas y efectivo inicial;
      - métodos de `CashShiftMethodTotal` **sin recalcular**: el pago del turno es de $99.999 y el ticket dice lo
        congelado, con el efectivo primero;
      - los números del cierre;
      - movimientos sin los anulados ni el retiro de cierre;
      - solo los pendientes de esa caja (no los pagados, ni los cancelados, ni los de otra caja);
      - un turno de otra tienda da `null`;
      - un turno abierto trae `closedAt` en `null`;
      - una persona anonimizada sale sin nombre.

## Corridas

Antes de usar cada filtro listé qué archivos agarra. **Ninguno es `.integration.`**. No usé `pos-` (agarra
`branch-payment-methods.pos-integration.test.ts`).

| Comando | Resultado |
|---|---|
| `bun run test cash-registers last-orders build-pos-orders-where offline-order-sync-sale-event pos-page-content-sale-event pos-close-cash-shift-dialog cash-shift order-detail-payments-cash` | `45/45 files passed · 628 tests passed, 0 failed · 20.4s` |
| `TEST_DATABASE_URL=…127.0.0.1:54322/lanzate_test bun run test:db drawer-scope` | **No conecta:** `DriverAdapterError: DatabaseNotReachable`, `P1001`; `0 pass, 21 fail` (todos por la conexión, ninguno llegó a una aserción). `docker ps`: el daemon no corre |
| `later-payments.dbtest.ts` | No se corrió: misma base |
| `bunx tsc --noEmit` | 0 errores |
| `bunx eslint` sobre los 12 archivos de test | 0 errores, 0 avisos (corregí `import/order`, componentes como función y el nombre de un helper que el linter tomaba como hook) |

Los 45 archivos de la regresión incluyen los 11 nuevos y estos que ya existían:

- toda la carpeta `__tests__/features/cash-registers/`, con `lock-order/` y `pos-close-cash-shift-dialog.test.tsx`;
- `pos-last-orders-drawer.test.tsx`;
- `pos-cash-shift-branch-and-scan.test.tsx`;
- `order-detail-payments-cash.test.tsx` (usa `formatShiftOpenedAt`).

Las fallas de la primera vuelta fueron todas de los tests, no del código:

- el texto esperado era "Mercado Pago" y la app dice "MercadoPago";
- happy-dom no trae `navigator.locks`.

## Hallazgos

1. **bloqueante (entorno, no código)** · `__tests__/features/cash-registers/drawer-scope.dbtest.ts`
   - **Qué:** dbtests escritos, no ejecutados: la base de pruebas está apagada (Docker no corre). Tampoco se corrió
     `later-payments.dbtest.ts`, que llama a `getLastOrdersForDrawerData(storeId)` sin alcance.
   - **Qué propone:** levantar la base (sección 5 de `feature-pipeline.md`) y correr los dos comandos de arriba. Si
     pasan, la etapa queda `lista para QA manual`.
2. **menor** · `features/sales/components/checkout-form/pos-checkout-form-content.tsx:352, :438`
   - **Qué:** ningún test unitario cubre que `queueSale` llame a `onSuccess()` sin resultado y que la venta en línea
     lo llame con `result`. La revisión 2 lo verificó leyendo el código. Montar el formulario de cobro entero es
     mucho armado para un test.
   - **Qué propone:** dejarlo para la prueba manual (pasos 6 y 7). La otra mitad (qué hace la página con o sin
     `result`) está cubierta en `pos-page-content-sale-event.test.tsx`.
3. **menor (ya existía)** · `features/sales/hooks/use-pos-last-orders-drawer.ts` y `pos-last-orders-drawer.tsx:156`
   - **Qué:** si la **primera** carga del cajón falla (por ejemplo, se abre sin conexión), muestra "No hay ventas hoy"
     o "Todavía no hay ventas en este turno", que no es cierto: no se pudo cargar. Antes de la etapa pasaba lo mismo
     (vaciaba la lista). Ya no rompe nada.
   - **Qué propone:** nada en esta etapa. Si molesta, un estado de error con "Reintentar".
4. **menor (ya existía, no es de la etapa)** · `__tests__/features/sales/components/pos-last-orders-drawer.test.tsx:11`
   - **Qué:** mockea `next-intl`, contra la regla de `AGENTS.md`. No lo toqué: los casos nuevos del cajón están en un
     archivo aparte con los textos reales.
5. **menor (de criterio)** · el evento `POS_SALE_COMPLETED_EVENT`
   - **Qué:** el evento es de la ventana. Una segunda pestaña o un segundo dispositivo con el POS abierto no se entera
     de una venta hecha en otro lado. Se actualiza con su propia venta, con "Actualizar" o al recargar. Ver la
     pregunta 1.

## Preguntas para el usuario

1. Con dos POS abiertos a la vez (dos pestañas, o la compu y el celular del mismo cajero), ¿alcanza con que cada uno
   actualice sus listas con sus propias ventas?
   - (a) Sí: cada POS se actualiza con lo que vende él. El otro, con "Actualizar" o con su próxima venta. Es lo que
     hace hoy.
   - (b) No: que se avisen entre pestañas del mismo navegador (`BroadcastChannel`). Entre dispositivos haría falta
     consultar cada tanto o tiempo real (Supabase).

   Recomendación: **(a)** para esta etapa. Es lo que pide R-11 ("se actualizan solas después de cada venta" en ese
   POS), y (b) es trabajo aparte.

## Prueba manual (para Horacio)

Servidor ya levantado. Rutas en `lo-de-mauri`:

| Pantalla | Ruta |
|---|---|
| POS | `/es/new-sale`, con la tienda lo-de-mauri elegida |
| Cajas | `/es/stores/lo-de-mauri/operations/cash-registers` |
| Empleados | `/es/stores/lo-de-mauri/employees` |
| Órdenes | `/es/stores/lo-de-mauri/orders` |

- El widget "Últimas órdenes" está abajo a la izquierda del POS, solo en pantalla ancha. El cajón "Últimas ventas" se
  abre con "Ver más" o con el atajo del POS. En el celular, con el botón del encabezado.
- **Turnos que quedaron de pruebas anteriores.** Antes de empezar, mirá cuáles siguen abiertos, con una consulta de solo
  lectura en el SQL editor de Supabase:

  ```sql
  select s.id, u.email, r.name as caja, s.status, s.close_kind, s.opened_at, s.closed_at
  from cash_shifts s join users u on u.id = s.opened_by_user_id join cash_registers r on r.id = s.register_id
  where s.store_id = 'cmva86xjc001hbsj6uowcj0t2' order by s.opened_at desc limit 20;
  ```

  Cerrá en el POS los turnos abiertos que no sirvan ("Cerrar caja", contando el esperado, sin retiro).

### 0. Preparación (dueño, en lo-de-mauri)

- En Cajas, ajustes: **Modo Opcional**, **cierre ciego prendido**, tolerancia $0.
- Dos cajas en dos sucursales distintas (por ejemplo, "Caja principal" en Centro y otra en una segunda sucursal). Si
  hay una sola sucursal, dos cajas en la misma también sirven para los pasos 1 y 5.
- Empleados:
  - "A": Operar caja, Movimientos de caja y Crear órdenes, **sin** Supervisar cajas.
  - "B": igual que A.
  - Cada uno en su navegador o en una ventana privada.

### 1. Con turno, cada cajero ve solo lo suyo

1. A abre la Caja principal en el POS.
2. B abre la otra caja.
3. A vende $1.000 en efectivo. B vende $2.000 con tarjeta.
4. En el POS de A:
   - el widget muestra la venta de A **sin recargar la página**, y no la de B;
   - el cajón muestra solo la venta de A.
5. En el POS de B: solo la de B.
6. Como A, vendé algo "sin pagar" (o con el pago pendiente): también aparece en las listas de A (fue creada por A
   desde la apertura).
7. Como dueño, sin turno, abrí el POS: el cajón muestra las ventas de hoy de **los dos** (toda la tienda).
8. Con un turno recién abierto y sin ventas, el cajón dice "Todavía no hay ventas en este turno".

### 2. Sin turno, toda la tienda con el día argentino

1. A y B cierran sus turnos (pasos 5 y 6 de la etapa 10).
2. Sin turno, vendé una vez en cada sucursal (cambiando la sucursal en el POS).
3. El cajón muestra las dos ventas, como antes de la etapa. El cajón vacío sin turno dice "No hay ventas hoy".
4. **Después de las 21:00 (hora argentina):** el cajón sigue mostrando las ventas de la mañana.
   - Antes de la etapa, a esa hora el día "cambiaba" y desaparecían.
   - Si podés, mirá también pasada la medianoche: las de ayer ya no están.
   - El widget (sin turno) nunca tuvo corte de día: sigue mostrando las 3 últimas aunque sean de ayer.

### 3. El widget se actualiza solo

1. En lo-de-mauri, vendé y mirá el widget: la venta nueva aparece arriba, sin recargar la página.
2. Mientras recarga gira el ícono, pero las filas no parpadean a esqueletos.
3. Con el cajón abierto, vendé otra vez: el cajón también se actualiza solo.

### 4. Venta sin conexión (F12 → Network → Offline)

1. Con A con turno abierto y el widget con ventas a la vista, abrí DevTools (F12) → Network → "Offline".
2. Vendé $500 en efectivo. Tiene que pasar todo esto:
   - el cobro termina como venta encolada (aviso de venta pendiente o banner de la cola);
   - **el POS no se tapa con la pantalla de error** ("Algo salió mal" o similar);
   - el widget **sigue mostrando las filas que tenía** (no se vacía);
   - no aparece la venta encolada todavía.
3. Con el cajón abierto y sin conexión, tocá "Actualizar": no se rompe y las filas quedan.
4. Volvé a "No throttling". En unos 5 segundos la cola sube la venta:
   - el banner de pendientes desaparece;
   - **el widget se actualiza solo** con la venta nueva;
   - si el cajón estaba abierto, también.
5. Repetí sin turno (como dueño): mismo resultado.
6. Variante "servidor sin respuesta": en Network elegí "Slow 3G" o bloqueá la URL del POS mientras cobra. Si la venta
   queda encolada, mismo resultado que el punto 2, y se actualiza al sincronizar.

### 5. Ticket de cierre, con cierre ciego, como cajero

1. A, con turno y cierre ciego, hace en el turno:
   - una venta en efectivo;
   - una con Mercado Pago verificado (QR o Point);
   - una con tarjeta;
   - un ingreso de cambio;
   - dos pagos a proveedor;
   - un movimiento que después anula;
   - un reembolso en efectivo desde la caja (desde el detalle de la orden, "Efectivo de la caja").
2. A cierra la caja. Cuenta un poco menos que el esperado, escribe el motivo y hace un retiro.
3. En el paso 5 aparece **"Imprimir ticket"**. Tocalo: se abre otra pestaña
   `/es/stores/lo-de-mauri/cash-shifts/<id>/print` y, sola, el diálogo de impresión del navegador.
4. Revisá cada dato de S12 en el ticket:
   - **Encabezado:** tienda, "Sucursal · Caja", "Cierre de caja" y la fecha y hora del cierre en hora argentina, con
     año.
   - **Turno:** cajero (nombre de A); apertura y cierre; "Efectivo inicial". No aparece "Cerró" (cerró A).
   - **"Ventas y cobros por método":**
     - Efectivo primero;
     - "MercadoPago (verificado por MP)" con "—" en Declarado;
     - Tarjeta;
     - cobrado, reembolsado, esperado y declarado de cada uno.
   - **"Reembolsos en efectivo":** el monto del reembolso.
   - **"Movimientos por categoría":**
     - "Ingreso · Ingreso de cambio (1 movimiento)";
     - "Egreso · Pago a proveedor (2 movimientos)", en negativo;
     - **no** figura el anulado ni el "Retiro de cierre".
   - **"Efectivo":**
     - Esperado, Contado, Diferencia (negativa) y "Motivo: …";
     - Retiro;
     - "Quedó en la caja".
   - **Coincide con el paso 5 del cierre.** A ve todo esto aunque el cierre fue ciego: lo decidió Horacio.
   - **"Pagos pendientes a proveedor":** "No hay pagos pendientes a proveedor en esta caja" (los pendientes llegan con
     la etapa 16).
5. Impresión:
   - en la vista previa no sale la barra de arriba;
   - probá "Guardar como PDF" y, si hay, la impresora térmica: que no se corte el ancho y se lea.
6. La barra de arriba dice "Cierre de caja · <caja>". "Cerrar" cierra la pestaña.
7. **Permisos del ticket.** Copiá la URL del ticket.
   - Como B (sin Supervisar cajas), pegala: "no encontrado".
   - Como dueño: se ve.
   - Dale "Supervisar cajas" a B y recargá: se ve. Después sacáselo.
8. **Con un supervisor que cierra el turno de otro:** cuando exista (etapa 13), el ticket dice "Cerró: <supervisor>".
   Hoy solo se puede ver con la URL del turno de un cierre automático (ver el paso B.2 de la sección siguiente).
9. **Turno abierto:** con el `id` de un turno abierto (de la consulta SQL), entrá a
   `/es/stores/lo-de-mauri/cash-shifts/<id>/print`: "no encontrado".

### 6. Una tienda real (fuera de la bandera)

Una tuya sin cajas, por ejemplo `test`. Las ventas son reales: hacé una de monto chico y después cancelala.

1. En el POS, con esa tienda elegida, **no aparece nada de cajas**: ni barra de turno, ni "Abrir caja", ni panel.
2. Vendé: el widget se actualiza solo, sin recargar.
3. El cajón muestra las ventas de hoy de todas las sucursales.
   - Después de las 21:00 siguen las de la mañana (el día argentino también vale para las tiendas reales).
   - El texto vacío es "No hay ventas hoy".
4. Venta sin conexión, igual que el paso 4: el POS no se tapa y el widget se actualiza al sincronizar.
5. `/es/stores/<esa tienda>/cash-shifts/cualquier-cosa/print`: "no encontrado".

### 7. Varios dispositivos

1. A con turno en el celular y el mismo A en la compu.
2. Vender en el celular: el celular se actualiza solo.
3. La compu no se entera hasta que toques "Actualizar" o vendas ahí. Es lo esperado hoy (ver la pregunta 1).
4. En el celular: el cajón se abre desde el encabezado y muestra lo mismo que en la compu.
5. El ticket se abre e imprime desde el celular (o comparte el PDF).

### Lo que los tests no cubren

- Cómo se ve el ticket impreso.
- El mail del comprobante (etapa 15).
- La impresora térmica.

## Pendientes de la etapa 14a con turno abierto (para ver en lo-de-mauri)

De `reviews/stage-14a-manual-1.md` y `HANDOFF.md`: Arturo no pudo ver estos casos porque su tienda `test` no tiene
cajas. Ahora se pueden ver con el POS de las etapas 9 y 10. Tienda lo-de-mauri, **Modo Opcional**. Dejá la pantalla de
Cajas abierta en una pestaña del dueño durante todo esto.

El historial de turnos llega con la etapa 13. Hasta entonces, el cierre automático se ve de tres formas:

- en la pantalla de Cajas;
- en "En el cierre anterior quedaron $X" al volver a abrir la caja;
- en el ticket de ese turno, entrando con su `id` (de la consulta SQL de arriba) a
  `/es/stores/lo-de-mauri/cash-shifts/<id>/print`.

### B.1. Quitar a un empleado con turno abierto

1. Empleado "C" (Operar caja) abre una caja en el POS y vende $1.000 en efectivo. Contado de apertura $0, o lo que
   diga la caja.
2. Como dueño, en Empleados, "Quitar" a C. Confirmar. Sale el mensaje de éxito.
3. En la pestaña de Cajas, sin recargar a mano (o navegando a ella), la caja de C pasa a **"Libre"**:
   - "Efectivo que quedó" = efectivo inicial + $1.000 (el esperado);
   - sin cajero.
4. La consulta SQL muestra ese turno `CLOSED` con `close_kind = AUTO_EMPLOYEE_DEACTIVATED`.
5. El ticket de ese turno dice:
   - "Cerrado sin conteo: la persona dejó de ser empleada de la tienda.";
   - "Contado: Sin conteo";
   - sin "Diferencia" ni "Cerró";
   - "Quedó en la caja" = el esperado.
6. Como dueño, abrí esa caja en el POS: "En el cierre anterior quedaron $X" muestra el esperado. Contar eso no pide
   motivo.
7. En el POS de C (si quedó abierto): al recargar ya no entra a la tienda.

### B.2. Sacarle "Operar caja" a un empleado con turno

1. Empleado "D" abre una caja y vende.
2. Como dueño, "Editar" a D, sacale "Operar caja" y guardá. Sale el mensaje de éxito.
3. En Cajas: la caja de D queda "Libre", con el esperado en "Efectivo que quedó".
4. D sigue en el equipo (sigue en la lista de activos).
5. Consulta SQL: `close_kind = AUTO_PERMISSION_REMOVED`.
6. Ticket de ese turno, como dueño: "Cerrado sin conteo: se le quitó el permiso "Operar caja"."
7. **Como D:**
   - el ticket de su propio turno se sigue viendo (es el cajero del turno);
   - en el POS ya no tiene "Abrir caja" (o, si toca, le avisa que no tiene permiso).

### B.3. Renunciar con un turno abierto

1. Empleado "E" con **"Gestionar empleados"** (sin ese permiso no ve el botón de renunciar: hallazgo 1 de la prueba de
   Arturo) abre una caja y vende.
2. Como E, en Empleados, "Renunciar al equipo". Confirmar.
3. En Cajas (del dueño): la caja de E queda "Libre" con el esperado.
4. Consulta SQL: `close_kind = AUTO_EMPLOYEE_DEACTIVATED`.
5. E ya no ve la tienda.

### B.4. La pantalla de Cajas ya abierta

En B.1, B.2 y B.3, la pestaña de Cajas del dueño, abierta desde antes, deja de mostrar el turno como "En uso". Basta
con navegar a ella o volver a la pestaña: no hace falta recargar con F5 (`revalidatePath` de la etapa 14a).
- Si queda mostrando "En uso" hasta recargar con F5, anotalo como hallazgo.

### Qué no tiene que pasar en ninguno

- Que quede un turno abierto de alguien dado de baja.
- Que la baja falle con un error de bloqueo o de "tienda no encontrada".
- Que la caja quede con un monto distinto del esperado.

En una tienda real, quitar a un empleado sigue funcionando como antes (ya lo vio Arturo).

## Archivos tocados

- `__tests__/features/sales/actions/get-last-orders-for-drawer.action.test.ts` (actualizado)
- `__tests__/features/sales/actions/get-last-orders.action.test.ts` (nuevo)
- `__tests__/features/sales/build-pos-orders-where.test.ts` (nuevo)
- `__tests__/features/sales/pos-last-orders-hooks.test.tsx` (nuevo)
- `__tests__/features/sales/offline-order-sync-sale-event.test.tsx` (nuevo)
- `__tests__/features/sales/pos-page-content-sale-event.test.tsx` (nuevo)
- `__tests__/features/sales/components/pos-last-orders-shift.test.tsx` (nuevo)
- `__tests__/features/cash-registers/get-pos-orders-scope.data.test.ts` (nuevo)
- `__tests__/features/cash-registers/can-view-cash-shift-receipt.test.ts` (nuevo)
- `__tests__/features/cash-registers/cash-shift-receipt.test.tsx` (nuevo)
- `__tests__/features/cash-registers/cash-shift-print-page.test.tsx` (nuevo)
- `__tests__/features/cash-registers/drawer-scope.dbtest.ts` (nuevo, no ejecutado)
- `agent-os/specs/2026-11-10-cajas/tasks.md`: casilla del test de la acción marcada y nota en el `Estado` (sigue
  `en tests`)
- `agent-os/specs/2026-11-10-cajas/HALLAZGOS.md`: la entrada del test de la acción pasa a resuelta
- `agent-os/specs/2026-11-10-cajas/reviews/stage-12-tests-1.md` (este informe)
