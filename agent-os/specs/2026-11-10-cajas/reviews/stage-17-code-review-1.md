# Etapa 17 (Balance general): revisión de código, vuelta 1

Fecha: 2026-11-15. Rama `feature/cash-balance-report`, todavía sin commits: el cambio es el árbol de trabajo comparado con `dev` (v0.107.14).
Revisé los archivos que informó el implementador y los que importan: `compute-explained-difference.ts`, `list-cash-shifts.data.ts`, `list-cash-shift-cashiers.data.ts`, `get-analytics-kpis.data.ts`, `features/product-import/utils/{csv-text,download-csv-file}.ts`, `time-zone.ts`, `ErrorState` y el esquema de Prisma.

Verificación: `bunx tsc --noEmit` da 0 errores y `bunx eslint` sobre los archivos de la etapa no marca nada. Las claves de `store.analytics.balance.*` son las mismas en `es.json` y en `en.json`, y todas las claves que usa `useBalanceLabels` existen (`orders.paymentMethod`, `store.cashRegisters.categories`, `store.cashRegisters.movementTypes`).

## 1. Resultado

`CON OBSERVACIONES`: no hay bloqueantes. Hay un importante, que es chico de arreglar, y siete menores.

## Lo que está bien (resumen)

- **Seguridad.** La página chequea el acceso a la tienda, que no esté cerrada, la bandera y `can_view_reports` (o que sea el dueño), en ese orden. Las siete funciones de `data/balance/` filtran por `storeId`: un `branchId`, un `registerId` o un `cashierUserId` de otra tienda escrito a mano en la URL devuelve vacío y no filtra datos de otra tienda. No hay acción de cliente que haya que proteger.
- **Transacciones y bloqueos.** La etapa solo lee: no lleva bloqueos ni transacción. Las lecturas en paralelo no forman una foto coherente, pero para un reporte no importa.
- **Caminos de escritura.** La etapa no escribe ni exige ningún campo nuevo.
- **Convenciones.** Prisma está solo en `*.data.ts` (el servicio no lo importa). Los imports usan `@/`, los tipos están en `types/` y las constantes en `constants/`. Se usan los componentes globales del catálogo (`IndustrialCard`, `IndustrialTable*`, `SelectableChip`, `OptionSelect`, `EmptyState`, `ErrorState`, que reintenta por defecto, y `Badge`). Los filtros de fecha usan `Input type="date"`, igual que Analíticas y el historial de turnos.
- **Diferencias.** Leen lo mismo que el historial: los ajustes `CASH` de cualquier fecha, la última corrección del conteo y `computeExplainedDifference`, con los mismos días argentinos. Las tres cifras de un turno coinciden con las de `listCashShiftsData`.
- **P4 (a).** Sale de `RESULT_CATEGORY_TREATMENT`: restan gastos del local, adelanto de sueldo y "Otro"; pago a proveedor y los tres retiros van a "Información (no resta)" con su aclaración; los ingresos no entran. "Retirar efectivo" de una caja libre es `OWNER_WITHDRAWAL` sin turno (`withdraw-register-cash.service.ts:54`) y sale en su propia línea.
- **Los puntos que pidió evaluar el coordinador:**
  - **(2) Base del resultado.** Es la misma que el ingreso de Analíticas (`get-analytics-kpis.data.ts`: órdenes `COMPLETED` por `createdAt` y reembolsos `SUCCEEDED` de esas órdenes, por la fecha de la orden). Cumple S10: ventas sin impuestos (`total − taxTotal`), reembolsos, costo sin lo que volvió al stock y aviso de costos estimados. **Una corrección al resumen que trajo el coordinador:** el código **sí** descuenta el impuesto de cada reembolso en proporción al de su orden (`r.amount * o.tax_total / o.total`, en `get-balance-sales-and-costs.data.ts`), y así lo dice el spec. Hay dos cosas para tener en cuenta. Una línea sin costo cargado guarda `costSnapshot = unitPrice` (comentario del esquema, en `OrderItem`), así que su margen sale cerca de 0; el aviso lo cubre. Además, en pantalla conviven dos cifras de reembolsos (la del flujo, por `processedAt`, y la del resultado, por la fecha de la orden), y la aclaración `result.basis` explica la diferencia.
  - **(2) "Los números cierran con los del historial de turnos".** Las diferencias cierran exactas. El efectivo cobrado "en cajas" coincide con la suma de los turnos solo si todos los turnos del período se abren y se cierran dentro de él. El balance cuenta cada cobro por `paidAt`, y el historial cuenta cada turno por `closedAt`. Un turno que cruza la medianoche del primer o del último día, o uno todavía abierto, deja una diferencia esperable. No es un error: es lo que pide el requisito ("cada pago cuenta en su día"). El tester debería elegir para el paso 2 de la prueba manual una semana sin turnos que crucen el borde.
  - **(3) Sucursal del turno para los cobros y las devoluciones con turno.** Es lo correcto para el flujo, porque la plata entró o salió de ese cajón (4.9 permite cobrar en el mostrador una orden de otra sucursal). Para el resultado se usa la sucursal de la orden. Las dos decisiones son coherentes y están anotadas en el spec.
  - **(4) `notFound()` sin permiso.** Lo acepto. El botón solo aparece dentro de Analíticas, que ya pide `can_view_reports`, así que por la interfaz nadie llega a la ruta sin el permiso. Además, las otras rutas de cajas hacen lo mismo y así la ruta no deja ver que existe la bandera. Está anotado en "Lo que cambió al implementar".
  - **(5) Volumen.** Ver el menor 1.
  - **(6) CSV con `buildCsvText` / `downloadCsvFile`.** Está bien reusarlos y no duplicarlos: escapan las fórmulas (`=+@`), separan con `;` y codifican en Windows-1252. Los negativos (`-1234,56`) no se escapan y Excel los lee como números. Ver el menor 5 sobre la dependencia entre módulos.

## 2. Hallazgos

### 1. (importante) El CSV no dice qué filtros tiene ni lleva los avisos del resultado

`features/cash-registers/utils/build-balance-csv.ts:27` y `:87`

El encabezado del CSV solo trae el título y el período. No dice la sucursal, la caja ni el cajero que se filtraron. Tampoco trae ninguna de las aclaraciones que la pantalla pone debajo del resultado (`result.estimatedCosts`, `result.mpFees`, `result.basis`, `result.scopeIgnored`). En cambio, la sección "Resultado" del archivo sí sale. Por ejemplo: con el filtro "cajero: Ana", el archivo trae un flujo que es solo de Ana y, debajo, un "Resultado con costos y gastos" que es de toda la tienda, sin decir ninguna de las dos cosas. Tampoco avisa que hay costos estimados ni que no se descuentan las comisiones de MP (S9). El CSV es justamente lo que se le manda al contador, lejos de la pantalla.

**Qué tiene que cambiar el implementador:**
- Después de la línea del período, agregar una línea por cada filtro activo (sucursal, caja y cajero, con su nombre). `BalanceCsvExportButton` ya tiene las listas de opciones a mano por `BalancePageContent`, o se pueden pasar los nombres.
- Debajo del total del resultado, agregar las aclaraciones que correspondan: costos estimados si `result.hasEstimatedCosts`, siempre la de las comisiones de MP y la de la base de las ventas, y la de `scopeIgnored` si `report.hasCashScope`.
- Usar las claves que ya existen; no hace falta sumar textos salvo, quizás, una etiqueta "Filtros" en `csv.*`.
- Si Horacio elige la opción (b) de la pregunta 1, la sección del resultado no se exporta cuando hay filtros de caja o de cajero.

### 2. (menor) El período no tiene tope y una fecha imposible se corre sin avisar

`features/cash-registers/services/get-balance-report.service.ts:28-30` y `features/cash-registers/schemas/balance-filters.schema.ts:23`

Cobros, devoluciones, movimientos y turnos se traen fila por fila y se agrupan en JavaScript, sin tope de período. Con `?from=2000-01-01`, una tienda grande trae todos sus pagos históricos en un solo render. Hoy no es un problema, pero el campo de fecha permite cualquier rango. Además, `Date.parse('2026-02-31')` es válido y `startOfDayInTimeZone` lo pasa al 03/03, mientras que el encabezado y el CSV muestran "31/02/2026".

**Propuesta:** en `resolveBalanceFilters`, acotar el rango a 366 días (si `to − from` supera ese tope, mover `from` y decirlo en pantalla) y validar el día de verdad, armando la fecha y comparándola con el texto, como hace `parseDateOnly`. Pasar los cobros a un `groupBy` en SQL queda para cuando haga falta.

### 3. (menor) `dl > div > div > dt` no es HTML válido

`features/cash-registers/components/balance/balance-flow-view.tsx:50` y `:118`

En "Cobrado por método" y en "Movimientos", cada grupo es un `<div>` dentro del `<dl>`, y adentro van los `BalanceLine`, que son otro `<div>` con `dt`/`dd`. Un `dl` admite `div > dt/dd`, pero no dos niveles de `div`. Los lectores de pantalla pueden perder la relación entre la etiqueta y el monto.

**Propuesta:** usar un `<dl>` por grupo (el `<div>` de afuera queda como contenedor sin semántica) o dejar los subtotales fuera del `dl`.

### 4. (menor) Una fila de diferencias con todos sus turnos sin conteo muestra "$0"

`features/cash-registers/components/balance/balance-differences-table.tsx:75` y `:83`

Si todos los turnos de una fila (día, caja, cajero) se cerraron sin conteo, `closingDifference` y `explainedDifference` quedan en 0 y se ven como "$0", que parece un cierre perfecto. La insignia "sin conteo" ayuda, pero el número engaña.

**Propuesta:** si `uncountedShifts === shiftsCount`, mostrar "—" en las dos columnas (y en la línea corta del celular), como ya se hace con los ajustes en 0.

### 5. (menor) El balance depende de `features/product-import` para el CSV

`features/cash-registers/utils/build-balance-csv.ts:2` y `features/cash-registers/components/balance/balance-csv-export-button.tsx:11`

Reusar es lo correcto, pero queda una dependencia de cajas hacia la importación de productos (R-17, de Arturo). Si esa parte cambia el delimitador o la codificación para el importador, el balance cambia sin que nadie lo note.

**Propuesta:** no cambiarlo en esta etapa. Anotarlo en `HALLAZGOS.md` para mover `buildCsvText`, `downloadCsvFile` y `encodeWindows1252` a `features/global/utils/csv/` en un PR chico, avisándole a Arturo.

### 6. (menor) Se repite la búsqueda de nombres de cajeros

`features/cash-registers/data/balance/get-balance-shift-differences.data.ts:53`

El bloque `prisma.user.findMany` → `nameById` (con anonimizados en `null`) es igual al de `list-cash-shifts.data.ts` y al de `list-cash-shift-cashiers.data.ts`. Ya son tres copias.

**Propuesta:** extraer `getCashierNamesData(userIds): Map<string, string | null>` en `features/cash-registers/data/` y usarla en los tres lugares. También puede ir en `HALLAZGOS.md`, si no se quiere tocar código de la etapa 13 ahora.

### 7. (menor) Un reembolso del dueño "sin caja" sale como "Efectivo de la caja"

`features/cash-registers/utils/summarize-balance-flow.ts:46`

`CASH_DRAWER` sin `cashShiftId` es el caso del dueño sin turno ("Queda sin caja", 6.2). Se suma a "Efectivo de la caja" aunque no salió de ningún cajón. Con el filtro de caja ya no aparece (bien), pero sin filtro se mezcla con los de caja. Respeta la lista de medios de 4.14, así que no es un desvío del plan.

**Propuesta:** opcional. Distinguirlo como "Efectivo, sin caja" (otro medio o una nota con la cantidad) o dejarlo así y anotarlo en `HALLAZGOS.md`.

### 8. (menor, ya corregido por mí) Una oración de la etapa 13 había quedado pegada al final de la etapa 17 en el spec

`spec.md`, "Lo que cambió al implementar"

Al agregar la etapa 17, la segunda mitad del último punto de la etapa 13 ("La primera vuelta los dejó opcionales; …") había quedado al final del punto "Nuevo gasto" de la etapa 17. La devolví a su lugar. Agregué además una línea sobre los nombres "Retirar/Aportar efectivo (caja libre)", que 4.17 decía que figurarían como "Retiro/Aporte del dueño". La implementación sigue a 4.14, que los nombra aparte.

## 3. Preguntas para el usuario

1. **¿Qué hace el "Resultado" cuando se filtra por caja o por cajero?** Una orden es de una sucursal, no de una caja, así que no hay un resultado "por cajero" que tenga sentido.
   - (a) Como está: el resultado sigue siendo el de la tienda o el de la sucursal, con la aclaración en pantalla (y en el CSV, después del hallazgo 1).
   - (b) Esconder el chip "Resultado" (o dejarlo deshabilitado con una explicación) mientras haya un filtro de caja o de cajero, y no exportar la sección del resultado.
   - (c) Prorratear ventas y costos por lo cobrado en cada caja.

   **Recomendación: (a).** Ya está hecho, el número es verdadero y la aclaración lo explica; con el hallazgo 1, el CSV también lo dice. (b) es la alternativa si Horacio prefiere que no haya nada que malinterpretar. (c) no: el número que daría sería inventado (una orden cobrada en dos turnos, o cobrada sin caja) y no lo pide ningún requisito.

## 4. Archivos tocados

- `agent-os/specs/2026-11-10-cajas/reviews/stage-17-code-review-1.md` (este informe).
- `agent-os/specs/2026-11-10-cajas/tasks.md`: línea `Estado` de la etapa 17. Sigue en revisión; las casillas están verificadas.
- `agent-os/specs/2026-11-10-cajas/spec.md`: "Lo que cambió al implementar". Devolví la oración de la etapa 13 a su lugar y agregué la línea sobre "Retirar/Aportar efectivo (caja libre)".
- `agent-os/refactor-log.md`: una fila de historial para `feature/cash-balance-report` (etapa 17).

Busqué en `agent-os/audits/*.md` y `docs/*.md` notas que dependieran del balance general de cajas y no encontré ninguna: "balance" solo aparece por el saldo de la cuenta de MP, que no tiene nada que ver. No hubo que actualizar nada ahí.
