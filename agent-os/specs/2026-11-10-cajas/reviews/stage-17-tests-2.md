# Etapa 17 (Balance general): tests, vuelta 2

Fecha: 2026-11-15. Rama `feature/cash-balance-report`, sin commits (el cambio es el árbol de trabajo). Revisión de código 3: `LISTO`, con su hallazgo 1 para el tester.

## 1. Resultado

`LISTO`. Ajusté el test que pasaba `-0` a mano y sumé los casos que pidió la revisión 3. Todo pasa: los unitarios de cajas (47/47 archivos, 741 tests), `balance.dbtest.ts` (27/27) contra la base de pruebas, `tsc` y ESLint. La etapa pasa a `lista para QA manual`.

## 2. Tests escritos o cambiados en esta vuelta

Todos en `__tests__/features/cash-registers/`. El resto de los tests de la etapa sigue igual que en la vuelta 1 (`reviews/stage-17-tests-1.md`, sección 2).

| Archivo | Cambio |
|---|---|
| `balance-components.test.tsx` | **Rehecho:** "un período con ventas y sin reembolsos ni costo: esas líneas no se leen '-$ 0,00'". Ya no arma el `BalanceResult` a mano con `amount: -0`. Ahora usa `computeBalanceResult` (ventas 1.210 con 210 de impuestos, sin reembolsos ni costo, `withCosts: true`) y renderiza eso en `BalanceResultView`, así cubre el camino real: util más vista. Verifica que no haya ningún "-$ 0,00" y que haya exactamente dos "$ 0,00" (Reembolsos y Costo de lo vendido). Corregí el comentario: el `-0` venía de `-(0 - 0)` y ahora `round2` lo normaliza. |
| `compute-balance-result.test.ts` | **2 nuevos.** (1) "con ventas y sin reembolsos ni costo: dan 0, no -0": `toBe(0)` en `REFUNDS` y `COST_OF_GOODS` con costos, y en `REFUNDS` sin costos. El `toBe` de Bun usa `Object.is`, así que distingue `-0`. (2) "el costo que volvió al stock igual al vendido": `COST_OF_GOODS` da `toBe(0)`. Ajusté el comentario del caso vacío (decía que el signo se miraba solo en la vista) y el encabezado del archivo. |
| `build-balance-csv.test.ts` | **1 nuevo:** "una fila con todos los turnos sin conteo deja vacías las dos diferencias". Fija `2026-11-10;Centro;Caja 2;Beto;2;;0,00;;0`: turnos y ajustes escritos, las dos diferencias vacías. Lo compara con una fila con un turno contado y otro no, que sí escribe `0,00;50,00;-50,00`. También actualicé el encabezado del archivo. |
| `balance-flow.test.ts` (`summarizeBalanceFlow`) | **No aplica, no lo agregué.** Con montos reales, `summarizeBalanceFlow` no puede dar `-0`, ni antes ni después de la corrección. Las diferencias y los ajustes le llegan ya en centavos exactos, por `computeExplainedDifference`. Cada suma se redondea en el momento, así que una suma que da cero es `a + (-a)`, y eso es `+0` en JS. La línea arranca en `+0`, y `+0 + -0` da `+0`. Las devoluciones, los movimientos y los gastos suman montos positivos desde `0`. La única forma de llegar a un `-0` sería un monto de menos de un centavo, que la base no tiene (decimales con 2 cifras). Un test con esa entrada fijaría algo que no puede pasar. |

## 3. Corridas

| Comando | Resultado |
|---|---|
| `bun run test cash-registers` | **47/47 archivos, 741 tests, 0 fallas** (19 s). En la vuelta 1 fueron 737 que pasaban más 1 que fallaba. Ahora pasa ese, más los 3 nuevos. El filtro toma solo las rutas que contienen `cash-registers` (47 archivos). Los dos `*.integration.test.ts` de cajas están en `__tests__/features/sales/` y no entran. Los de la etapa 13 siguen pasando. |
| `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db cash-registers/balance` | 1/1 archivo, **27/27**, 81 `expect` (1,6 s). |
| `bunx tsc --noEmit` | 0 errores. |
| `bunx eslint` sobre los 7 archivos de test de la etapa | Sin avisos. |

No volví a correr `bun run test analytics` ni `test:db cash-shift-history`. En esta vuelta no cambió código de la app que los toque: solo tests.

## 4. Hallazgos

### 1. (menor, ajeno a la etapa, sigue igual) `analytics-top-products.test.tsx` falla desde antes

`__tests__/features/analytics/analytics-top-products.test.tsx:57`. Es el hallazgo 3 de la vuelta 1: falta `afterEach(cleanup)`, y fallan tres tests con "Found multiple elements… 'Ver más'". Es zona de Arturo (Analíticas) y no frena la etapa. **Propuesta:** anotarlo en `HALLAZGOS.md` o avisarle a Arturo.

No hay hallazgos nuevos. Los dos de la vuelta 1 que eran de la etapa (el `-0` y las celdas del CSV) quedan corregidos y fijados con tests.

## 5. Prueba manual

Copiada completa de la vuelta 1. Cambian el paso 4 (los ceros ya no llevan signo menos) y el paso 10 (las celdas de diferencias sin conteo salen vacías en el CSV).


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
   - una semana sin reembolsos (o una sucursal sin ventas) muestra "Reembolsos $ 0,00" y "Costo de lo vendido $ 0,00", **sin** el signo menos (hallazgo 1 de la vuelta 1, ya corregido).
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
    Repetir con "Sin costos ni gastos": el título de la sección cambia y no aparecen ni el costo ni los gastos. En "Diferencias por día de cierre", una fila con todos sus turnos sin conteo deja **vacías** las columnas "Diferencia al cierre" y "Diferencia explicada" (como el "—" de la pantalla); "Ajustes posteriores" y "Turnos" sí se escriben. Una semana sin reembolsos: la fila de reembolsos del resultado dice `0,00`.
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

## 6. Preguntas para el usuario

Ninguna.

## 7. Archivos tocados

- `__tests__/features/cash-registers/balance-components.test.tsx` (test del `-0` rehecho con `computeBalanceResult`)
- `__tests__/features/cash-registers/compute-balance-result.test.ts` (2 tests nuevos, comentarios)
- `__tests__/features/cash-registers/build-balance-csv.test.ts` (1 test nuevo, encabezado)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-17-tests-2.md` (este informe)
- `agent-os/specs/2026-11-10-cajas/tasks.md` (línea `Estado` de la etapa 17: `lista para QA manual`)
