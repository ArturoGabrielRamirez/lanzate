# Etapa 17 (Balance general): tests, vuelta 1

Fecha: 2026-11-15. Rama `feature/cash-balance-report`, sin commits (el cambio es el árbol de trabajo). Revisión de código 2: `LISTO`.

## 1. Resultado

`CON OBSERVACIONES`: hay un hallazgo **bloqueante** chico (de una línea), que un test deja a la vista. Todo lo demás pasa: 97 tests unitarios nuevos (falla 1, el del hallazgo) y 27 de base, todos en verde contra la base local. Los tests de la etapa 13 siguen pasando (24 de base y los unitarios de `cash-registers`).

La etapa **no** pasa a `lista para QA manual` hasta que se corrija el hallazgo 1. Igual dejo listos los pasos de prueba manual (sección 5).

## 2. Tests escritos

Todos en `__tests__/features/cash-registers/`.

### Unitarios

| Archivo | Tests | Qué cubren |
|---|---|---|
| `compute-balance-result.test.ts` | 12 | `computeBalanceResult`. **Con costos:** ventas sin impuestos, reembolsos sin su impuesto, costo menos lo que volvió al stock. **Sin costos:** solo dos líneas. Restan gastos del local, adelanto de sueldo y "Otro", de caja y fuera de caja, en el orden de las categorías y solo si tienen monto. **No restan** pago a proveedor, retiro del dueño, retiro de cierre ni "Retirar efectivo" sin turno: van al bloque de información con su aclaración y su origen (de caja, caja libre o fuera de caja), en las dos variantes. Los ingresos no aparecen nunca. "Costos estimados" sale solo con costos. Redondeo a centavos. |
| `balance-flow.test.ts` | 22 | `groupByArgentinaDay`: un pago a las 23:30 ART (02:30 UTC del día siguiente) cuenta en su día; las 00:00 ART ya son el día siguiente y las 23:59:59.999 todavía no; los días van ordenados, también al cruzar de mes. `classifyBalancePayment`: un pago con turno es "en cajas", aunque sea online; uno de MP con orden `STOREFRONT` es "cobros online"; un MP del POS sin turno es "sin caja". `classifyBalanceRefund`. `summarizeBalanceFlow`: cobrado por grupo y método (los métodos propios separados), por día, devoluciones en el orden de los medios, movimientos con "Retirar/Aportar efectivo" aparte y los filtros de caja y cajero, diferencias (tres cifras como en el historial, turnos sin conteo aparte, todos sin conteo, cajero anonimizado) y gastos fuera de caja (ocultos con filtro de caja o de cajero). |
| `build-balance-csv.test.ts` | 12 | `buildBalanceCsv`. **Formato:** `sep=;`, CRLF, coma decimal, negativos, escape de `;` y de `=`. **Encabezado:** título y período, sin filtros o con una línea por filtro debajo del período (corrección 1 de la revisión 1). Todas las secciones, en orden. La variante del resultado que recibe. Sin datos. **Aclaraciones debajo del total**, en las combinaciones posibles: costos estimados, filtro de caja o cajero, y siempre la base y las comisiones de MP (corrección 1). |
| `balance-filters.test.ts` | 22 | **`balanceFiltersSchema`** (el `cast` que usa la página): nunca rechaza. Descarta `2026-02-31`, el mes 13, `0050-01-01` y los formatos ilegibles (corrección 2). Acepta el 29/02 de un año bisiesto. Con una clave repetida toma la primera, recorta los ids e ignora las claves desconocidas. **`resolveBalanceFilters`:** los 7 días por defecto (con "hoy" en hora argentina, también a las 22:00 ART, y cruzando de mes), un solo día, días al revés, **tope de 366 días** (366 no se acota, 367 sí; desde el 2000 con un 29/02 en el medio; primero invierte y después acota) (corrección 2). **`getBalanceReportService`** con los `data` simulados: instantes argentinos, la misma consulta para los seis, `isEmpty`, `hasCashScope` y el resultado que ignora el filtro de caja. |
| `balance-components.test.tsx` | 20 | **`BalanceDifferencesTable`:** "—" en las dos columnas y en la línea del celular cuando todos los turnos de la fila son sin conteo (corrección 4); cifras con signo e insignias. **`BalanceResultView`:** líneas, total, bloque de información con su aclaración, avisos según el caso, texto vacío y **una línea en cero no se lee "-$ 0,00"** (falla: hallazgo 1). **`BalancePageContent`:** arranca en "Flujo de caja"; "Resultado" muestra los chips de costos y cambia de variante sin pedir de nuevo; avisa el período acotado; estado vacío en las dos vistas; gastos fuera de caja ocultos con filtro de caja; volver a Analíticas. **"Exportar CSV":** nombre del archivo; filtros por nombre (caja archivada marcada, cajero anonimizado "Sin nombre", un id desconocido tal cual); la variante que se está viendo. |
| `balance-page-guard.test.tsx` | 9 | **Permisos de la página, con el servicio real sobre los `data` simulados.** Responde `notFound()` sin leer nada en cuatro casos: sin acceso, tienda borrada, fuera de la bandera (aunque sea el dueño) y empleado **sin** `can_view_reports` (aunque supervise cajas y administre sucursales). Se muestra al dueño y al empleado con `can_view_reports`. Toma los filtros de la URL: acota un período largo y lo avisa, y descarta una fecha imposible. Si el reporte falla, muestra el `ErrorState` con "Reintentar". |

### De base: `balance.dbtest.ts` (27 tests)

Dueño propio (`cash-balance-owner@test.com`) y dos tiendas con id generado; el servicio no mira la bandera. La limpieza filtra siempre por las tiendas de ese dueño. Errores esperados: no hay (solo lee). Sin consultas en `afterEach`. Datos sembrados: tres turnos cerrados (uno sin conteo, de un cajero anonimizado), uno abierto, uno antes y uno después del período. Las órdenes son POS y online, de dos sucursales, una de Norte cobrada en un turno de Centro, una abierta, una de otra tienda y pagos justo en los bordes (23:59:59 ART del día anterior y 00:00 ART del siguiente). Además: un pago `PENDING`, devoluciones (de caja con una unidad devuelta al stock, fuera de caja, de MP de una orden anterior al período y una pendiente), movimientos (uno anulado, uno fuera del período y "Retirar efectivo" sin turno) y gastos fuera de caja (uno anulado y uno fuera del período).

- **Sin filtros:** cobrado por grupo y método (el turno abierto suma "en cajas"; no entran el pendiente, los de los bordes ni el de la otra tienda); por día (el de las 23:30 cuenta el 10); devoluciones por fecha de proceso y por medio; movimientos; diferencias; gastos fuera de caja; resultado con costos y sin costos, con números a mano (ventas 8.250, reembolsos −550 con el impuesto proporcional, costo −300, líneas P4 (a), información y costos estimados).
- **"Los números cierran con los del historial":** la suma de las tres cifras del balance es igual a la de `listCashShiftsData` para los mismos días.
- **Por sucursal:** Centro incluye el cobro de una orden de Norte hecho en su caja; el resultado de Centro no la incluye y no tiene costos estimados; Norte trae su turno, sus cobros online, su gasto y sus órdenes. Una sucursal de otra tienda como filtro no trae nada.
- **Por caja y por cajero:** Caja 1 trae sus cobros (del turno cerrado y del abierto), su devolución, sus movimientos y su fila; el filtro de caja **no** cambia el resultado. El cajero Beto no trae el "Retirar efectivo", que no tiene turno. Una caja ajena no trae nada.
- **Bordes:** un solo día; el 9 y el 13 traen solo lo de sus bordes; un período vacío da `isEmpty`; la otra tienda ve solo lo suyo.
- **Regresión del hallazgo 6 (`getCashierNamesData`):** nombre o usuario, anonimizado `null`, ids repetidos y un id sin usuario. Sin ids, mapa vacío. `listCashShiftsData` sigue poniendo los nombres. `listCashShiftCashiersData` lista cada persona una vez, ordenadas, y devuelve `[]` si no hay turnos.

Concurrencia: no aplica. La etapa solo lee, sin bloqueos ni transacción (revisión 1).

## 3. Corridas

| Comando | Resultado |
|---|---|
| `bun run test balance` (filtro revisado antes: 4 archivos nuevos de la etapa y `marketplace/utils/get-mp-account-balance.test.ts`; ningún `.integration.`) | 5/5 archivos, 70 tests (antes de sumar los componentes y la página) |
| `bun run test cash-registers` (47 archivos; ningún `.integration.`) | **46/47 archivos, 737 pasan, 1 falla:** `balance-components.test.tsx` › "un período con ventas y sin reembolsos ni costo: esas líneas no se leen '-$ 0,00'" (hallazgo 1). Todos los de la etapa 13 pasan (`cash-shifts-history`, `cash-shift-history-services`, `cash-shift-history-actions`, `cash-shift-detail`, etc.). |
| `bun run test analytics` (7 archivos; ningún `.integration.`) | 6/7. Falla `__tests__/features/analytics/analytics-top-products.test.tsx` (3 tests, "Found multiple elements with the role button and name 'Ver más'"): **ya fallaba antes de la etapa**. El componente y el test no se tocaron (último cambio: 2026-11-01). El test no limpia el DOM entre casos. Ver el hallazgo 3. |
| `TEST_DATABASE_URL=… bun run test:db cash-registers/balance` | 1/1 archivo, **27/27** contra `127.0.0.1/lanzate_test`. |
| `TEST_DATABASE_URL=… bun run test:db cash-shift-history` (regresión de la etapa 13) | 1/1 archivo, **24/24**. |
| `bunx tsc --noEmit` | 0 errores. |
| `bunx eslint` sobre los 7 archivos de test nuevos | Sin avisos. |

## 4. Hallazgos

### 1. (bloqueante) "Reembolsos" y "Costo de lo vendido" en cero se ven como "-$ 0,00"

`features/cash-registers/utils/compute-balance-result.ts:50` y `:56`

- **Entrada:** un período con ventas y sin reembolsos, como la mayoría de las semanas. También pasa con el costo cuando no hay costo de lo vendido (por ejemplo, "Resultado" con una sucursal sin ventas).
- **Esperado:** "Reembolsos $ 0,00".
- **Obtenido:** "Reembolsos -$ 0,00".

`-(refundsGross - refundsTax)` da `-0` cuando los dos valen 0, y `round2(-0)` sigue siendo `-0`. `formatSignedCash(-0)` llama a `formatCurrency(-0)`, e `Intl.NumberFormat` lo escribe "-$ 0,00" (lo comprobé con `bun -e`). React Flight conserva `-0` al pasar las props del servidor a `BalancePageContent`, así que esto sale en pantalla. El CSV no tiene el problema, porque `(-0).toFixed(2)` da `"0.00"`.

Test que lo muestra: `balance-components.test.tsx` › "un período con ventas y sin reembolsos ni costo: esas líneas no se leen '-$ 0,00'" (encuentra 2 textos "-$ 0,00").

**Propuesta (una línea cada una):** restar al revés, así el cero sale positivo.
- `amount: round2(salesAndCosts.refundsTax - salesAndCosts.refundsGross)`
- `amount: round2(salesAndCosts.restockedCost - salesAndCosts.soldCost)`

Otra opción es que `round2` devuelva `… || 0`. No conviene tocar `formatSignedCash`, porque la usan el ticket y el cierre.

Lo marco como bloqueante porque es lo primero que se ve en "Resultado" casi cualquier semana. Es cosmético y se arregla en un minuto.

### 2. (menor, ya anotado) El CSV escribe `0,00` en las diferencias de una fila sin conteo

`features/cash-registers/utils/build-balance-csv.ts:82`, `:84`. Es el hallazgo 1 de la revisión 2 y está abierto en `HALLAZGOS.md`. A propósito, no lo dejé fijado en un test, para no trabar la corrección. La pantalla muestra "—" y eso sí está cubierto.

### 3. (menor, ajeno a la etapa) `analytics-top-products.test.tsx` falla desde antes

`__tests__/features/analytics/analytics-top-products.test.tsx:57`. Tres tests fallan con "Found multiple elements… 'Ver más'": falta `afterEach(cleanup)`. Ni el componente ni el test cambiaron en esta rama. Es zona de Arturo (Analíticas). **Propuesta:** anotarlo en `HALLAZGOS.md` o avisarle a Arturo; no frena esta etapa.

## 5. Prueba manual

Con el servidor que ya está levantado. Tienda de prueba: `lo-de-mauri` (la única con la bandera). Las rutas, en `/es/...`.

**Antes de empezar: cómo elegir el período del paso 2.** "Cobrado en efectivo en cajas" cuenta cada cobro por la hora del pago. El historial de turnos, en cambio, agrupa cada turno por el día en que se cerró. Los dos números cierran **solo si** ningún turno del período está abierto todavía y ninguno cruza un borde: abierto antes de las 00:00 del primer día, o cerrado después de las 23:59 del último. Para elegir el período:
1. Entrar a `/es/stores/lo-de-mauri/operations/cash-registers`, pestaña del historial de turnos, y mirar las horas de apertura y de cierre.
2. Elegir días en los que todos los turnos empiecen y terminen adentro (por ejemplo, del lunes al viernes de una semana ya cerrada). Que no sea la semana actual si hay un turno abierto.
3. Si hace falta, abrir un turno, vender un par de cosas en efectivo y cerrarlo hoy mismo, y usar "hoy" como período.

### Dueño

1. **Botón y ruta.** Entrar con el dueño a `/es/stores/lo-de-mauri/analytics`. Arriba, al lado de "Exportar", aparece el botón "Balance" con el ícono de la balanza. Al tocarlo se abre `/es/stores/lo-de-mauri/analytics/balance` con el título "Balance general", el período "Del … al …" (los últimos 7 días con hoy) y "Analíticas" para volver. Mientras carga se ve el esqueleto.
2. **Cobrado vs. turnos.** Elegir el período según la regla de arriba ("Desde"/"Hasta") y una sucursal. En "Cobrado por método", grupo "En cajas", la línea "Efectivo" tiene que dar lo mismo que la suma del efectivo cobrado en esos turnos. Para comparar, abrir el detalle de cada turno desde el historial (o su ticket impreso) y sumar sus ventas en efectivo. "Cobrado por día" tiene que repartir esos montos por día. Un cobro de las 23:30 va en ese día, no en el siguiente.
3. **Diferencias.** En "Diferencias por día de cierre", cada fila (día · caja · sucursal) tiene que tener las mismas tres cifras que el historial de turnos para ese día: diferencia al cierre, ajustes posteriores y diferencia explicada. Si hay un turno cerrado sin conteo, se ve la insignia "1 sin conteo". Si **todos** los turnos de la fila son sin conteo, las cifras muestran "—", no "$ 0". En el celular, abajo del título, se ve "Explicada: …".
4. **Resultado.** Tocar "Resultado". Tiene que haber:
   - una línea por concepto: "Ventas sin impuestos", "Reembolsos", "Costo de lo vendido" y una línea por cada gasto que resta ("Gastos del local (de caja)", "Adelanto de sueldo (de caja)", "Otro egreso (de caja)"), con el total al pie;
   - a la derecha, "Información (no resta)": "Pago a proveedor (de caja)" con "Ya está en el costo de lo vendido", y "Retiro del dueño", "Retiro de cierre" y "Retirar efectivo (caja libre)" con "Es plata que sale de la caja, no un gasto";
   - debajo del total: la base de las ventas y "Las comisiones de Mercado Pago todavía no se descuentan". Si se vendió un producto sin costo cargado, también "Incluye costos estimados…" en amarillo.
   - Con el hallazgo 1 sin corregir, una semana sin reembolsos muestra "Reembolsos -$ 0,00". Después de la corrección tiene que decir "$ 0,00".
5. **Con y sin costos.** Tocar "Sin costos ni gastos": quedan solo ventas y reembolsos, el total cambia al instante (sin recargar) y el aviso de costos estimados desaparece. El bloque de información sigue igual. Volver a "Flujo de caja": los chips de costos desaparecen.
6. **Ventas vs. Analíticas.** Con el mismo período y la misma sucursal en Analíticas (período personalizado), los ingresos de Analíticas tienen que coincidir con "Ventas sin impuestos" más los impuestos.
7. **Filtro de caja o de cajero.** Elegir una caja: el flujo se achica a esa caja. "Gastos fuera de caja" dice "Los gastos fuera de caja no son de ninguna caja ni cajero…". En "Resultado" aparece "El resultado no se filtra por caja ni por cajero…" y el total es el mismo que sin el filtro. Probar lo mismo con un cajero. "Limpiar filtros" vuelve a todo.
8. **Período largo.** Editar la URL: `/es/stores/lo-de-mauri/analytics/balance?from=2020-01-01&to=2026-11-15`. Abajo del período tiene que decir "El período se acotó a 366 días: el balance empieza el 15/11/2025." y el campo "Desde" tiene que mostrar el 15/11/2025.
9. **Fecha imposible.** `/es/stores/lo-de-mauri/analytics/balance?from=2026-02-31&to=2026-03-05`: tiene que mostrar solo el 05/03/2026 ("Del 05/03/2026 al 05/03/2026"), sin error y sin correrse al 03/03.
10. **Exportar CSV.** Con una sucursal, una caja y un cajero elegidos, en "Resultado · Con costos y gastos", tocar "Exportar CSV". Se baja `balance-lo-de-mauri-<desde>-<hasta>.csv`. Abrirlo con Excel en castellano (doble clic):
    - las columnas salen separadas y los acentos bien (Windows-1252);
    - arriba: "Balance general", el período y una línea por filtro ("Sucursal;…", "Caja;…" con "(archivada)" si corresponde, "Cajero;…");
    - todas las secciones, con montos con coma decimal que Excel suma como números;
    - debajo del total del resultado: los avisos de la pantalla (costos estimados si los hay, "no se filtra por caja ni por cajero", la base y las comisiones de MP);
    - al final, la información con su aclaración en la tercera columna.
    Repetir con "Sin costos ni gastos": el título de la sección cambia y no aparecen ni el costo ni los gastos. Pendiente conocido (hallazgo 2): una fila de diferencias sin conteo sale `0,00` en el CSV.
11. **Sin datos.** Elegir un período sin actividad (un mes viejo): se ve "No hubo cobros, devoluciones, movimientos ni ventas en este período." en las dos vistas.

### Empleado

12. Con un empleado **sin** "Ver reportes" (aunque tenga "Supervisar cajas"): pegar `/es/stores/lo-de-mauri/analytics/balance` en la barra. Tiene que dar "no encontrado" (no "acceso denegado").
13. Darle "Ver reportes" desde Empleados y recargar: entra a Analíticas, ve el botón "Balance" y el balance carga igual que para el dueño.

### Tienda real (fuera de la bandera)

14. Con el dueño de otra tienda (cualquiera que no sea `lo-de-mauri`): en `/es/stores/<subdominio>/analytics` **no** aparece el botón "Balance", y `/es/stores/<subdominio>/analytics/balance` da "no encontrado".

### Lo que los tests no cubren

15. **Visual y varios dispositivos.** En el celular (o con el modo responsive del navegador a 375 px):
    - los filtros se apilan sin desbordar;
    - los chips entran en una o dos líneas;
    - la tabla de diferencias muestra solo la primera columna, con la línea "Explicada";
    - "Exportar CSV" y "Analíticas" quedan a mano.

    En la tablet y en el escritorio, "Resultado" va en dos columnas (resultado | información). Revisar el modo oscuro: el aviso amarillo de costos estimados y el del período acotado se tienen que leer.
16. **Sin conexión.** Con el balance abierto, poner el navegador en modo avión (DevTools › Network › Offline):
    - "Exportar CSV" igual baja el archivo, porque se arma en el navegador;
    - cambiar un filtro no rompe la pantalla (queda el spinner "Actualizando el balance" o el error del navegador);
    - al volver la conexión y cambiar el filtro otra vez, carga.

    El balance no funciona sin conexión, y no se espera que lo haga.
17. **Impresión y mail:** la etapa no tiene ni ticket ni mail. No aplica.

## 6. Archivos tocados

- `__tests__/features/cash-registers/compute-balance-result.test.ts` (nuevo)
- `__tests__/features/cash-registers/balance-flow.test.ts` (nuevo)
- `__tests__/features/cash-registers/build-balance-csv.test.ts` (nuevo)
- `__tests__/features/cash-registers/balance-filters.test.ts` (nuevo)
- `__tests__/features/cash-registers/balance-components.test.tsx` (nuevo)
- `__tests__/features/cash-registers/balance-page-guard.test.tsx` (nuevo)
- `__tests__/features/cash-registers/balance.dbtest.ts` (nuevo)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-17-tests-1.md` (este informe)
- `agent-os/specs/2026-11-10-cajas/tasks.md`: línea `Estado` de la etapa 17 (sigue `en tests`, con el resultado de esta vuelta)
