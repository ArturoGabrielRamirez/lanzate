# Revisión del plan, vuelta 1

Trabajo: POS /new-sale, carga inicial rápida y búsqueda unificada. Revisado: `planning/requirements.md`, `spec.md`, `tasks.md` contra el código de `perf/pos-new-sale-fast-load`.

## 1. Resultado

**BLOQUEADO** (sin bloqueantes en sentido estricto, pero con 5 hallazgos `importante` que hay que resolver en una vuelta 2 antes de implementar). El diseño es sólido y está bien verificado contra el código. Lo que más se cuidó (modo sin conexión, puerta del turno recordado, puertas del shell, reglas de precio y stock de la búsqueda) está bien resuelto salvo los puntos de abajo.

## 2. Cobertura de requisitos

| Requisito | Spec | Etapa | Estado |
|---|---|---|---|
| Alcance: solo carga inicial + búsqueda, sin réplica local | 1, 12 | todas | cubierto |
| Una sola llamada de arranque (tiendas, sucursales, turno, ajustes) con `Promise.all` | 4.1, 4.2 (usa `allSettled`, mejor) | 1 | cubierto |
| Req. 1: acción con `actionWrapper`, auth y acceso | 4.1, 4.2, 7 | 1 | cubierto, ver hallazgo 1 |
| Req. 2: contexto que reemplaza los pedidos de selectores, `usePosBranchesState`, `usePosSaleNumber`, `PosSaleNumber`, `useMyCashShift`, `useEffect` de ajustes | 6.1, 5 | 2 | cubierto, ver hallazgo 2 |
| Sin duplicados (sucursales, número de venta) | 2 (tabla), 6.1 | 2 | cubierto |
| Req. 3: cambio de tienda pide solo lo dependiente | 4.2, 6.1 | 2 | cubierto, ver hallazgo 2 |
| Req. 4: widgets diferidos | 6.1, 5 (etapa 3) | 3 | cubierto; la parte "Top productos se recarga tras cada venta" depende de Q3, ver hallazgo 3 |
| Req. 5: `PrivateShell` en paralelo sin cambiar puertas | 6.3 | 4 | cubierto |
| Req. 6: `loading.tsx` con globales | 6.3 | 3 | cubierto |
| Diálogos a demanda | 6.4 | 5 | cubierto |
| Req. 7: acción de búsqueda unificada + hook | 4.3 | 6 | cubierto, ver hallazgo 5 |
| Índices verificados | 3.2 | 7 | cubierto en forma, el contenido falla, ver hallazgo 4 |
| No cambia lo que se cobra | 5 (primer párrafo), 4.3 | todas | cubierto |
| Offline no empeora | 8 | 2 | cubierto, con el hueco del hallazgo 2 |
| Medir antes y después | tasks.md "Cómo se mide" | 1, 7 | cubierto |
| Req. 8: tests (sin conexión, **cambio de tienda con carrito**, modo recordado, caja obligatoria, campaña y vencido) | 9 | cada etapa | falta el test automático de cambio de tienda con carrito, ver hallazgo 6 |
| Req. 9: textos es/en | 6.2 | n/a | cubierto (ninguno nuevo) |
| Req. 10: sin esquema salvo índice aditivo | 3 | 7 | cubierto |
| Req. 11: documentación | 11, tasks etapa 7 | 7 | cubierto |
| 💡 Zonas compartidas listadas | 11 | n/a | cubierto, ver hallazgo 11 |

## 3. Hallazgos

### Importantes

**1. importante: el arranque entero falla si la tienda elegida está deshabilitada para un empleado (o el acceso falla por otra razón).**
- `spec.md` 4.1 (flujo) + 4.2 (permisos) y la fila "Empleado de una tienda deshabilitada" de la sección 8.
- `findUserPosStoresData` (`features/stores/data/find-user-pos-stores.data.ts:13-28`) no filtra `isEnabled`, así que un empleado ve en su lista una tienda deshabilitada. `requireStoreAccessForAction` (`require-store-access.service.ts:121`) la rechaza para no dueños. El arranque llama a `getPosStoreDataService` con la tienda que elige `pickPosStore` (la recordada o la primera por nombre), y 4.2 dice "toda la acción falla, no se devuelven partes". Resultado: un empleado cuya tienda recordada (o la primera) esté deshabilitada recibe `startup = 'error'` y ve "Crear tienda", sin poder cambiar a otra tienda que sí funciona. Hoy ve el selector y puede cambiar. La fila de la sección 8 dice "no se puede elegir sucursal", lo que no es lo que el diseño de 4.1 produce. Es peor que hoy.
- Propone: en `getPosStartupService`, un fallo de acceso de la tienda elegida no tira el arranque: devolver `stores` y `data: null` con un estado de error de esa tienda, o elegir la próxima tienda de la lista a la que sí hay acceso. Agregar un test (empleado con tienda recordada deshabilitada y otra habilitada).

**2. importante: la semilla del turno no define qué pasa cuando fallan los datos de la tienda en un cambio de tienda, y el hook queda sin especificar.**
- `spec.md` 6.1 "Semilla del turno", 8 (filas "Modo recordado REQUIRED..." y "Cambio de tienda sin conexión"); `use-my-cash-shift.ts:155-163`.
- La semilla es `'pending'` hasta que llegan los datos de esa tienda. Si `getPosStoreDataAction` rechaza o devuelve error (sin red, tienda sin acceso), la semilla debería pasar a `{ result: null }`, pero 6.1 solo lo dice para el arranque inicial. Si queda en `'pending'`, `status` queda en `loading` y, con modo recordado `REQUIRED`, `isCashShiftSaleGatePending` (`is-cash-shift-sale-gate-pending.ts:16`) oculta la grilla para siempre: es el spinner eterno que se pidió no empeorar. Hoy `getMyCashShiftAction` se captura y abre la puerta.
- También falta definir cómo el efecto de `useMyCashShift` (`[available, storeId, load]`) consume la semilla: debe depender de que deje de ser `'pending'`, usarla una sola vez por tienda (por ref, no por identidad del objeto), no volver a aplicarla en un `refresh` o `setLocalShift`, y descartar una semilla cuyo `storeId` no coincide.
- Propone: especificar la tabla de estados de la semilla (pending / result / null por error de arranque / null por error de cambio de tienda), con un test por fila. Agregar al test `use-my-cash-shift-seed.test.tsx` el caso "cambio de tienda falla con modo recordado REQUIRED: la puerta se abre". Hacer que `PosStartupProvider` traduzca cualquier `storeData.status === 'error'` a `result: null`.

**3. importante: la recomendación por defecto de Q3 contradice un requisito ✅ y `tasks.md` hace que rija sin respuesta.**
- `spec.md` Q3 (recomendación (i), mantener sin recarga), `tasks.md:13` ("Sin respuesta, rige la recomendación"), `requirements.md` req. 4 ("siguen recargándose tras cada venta").
- El requisito da por hecho algo que el código no hace (`use-pos-top-products.ts:23`, solo depende de `storeId`). Plantearlo como pregunta es correcto, pero la regla "sin respuesta rige la recomendación" hace que se implemente lo opuesto al texto del usuario sin que nadie lo decida. Lo mismo para Q2 (agrega control de acceso, que el requisito dejó al usuario) y Q4.
- Propone: cambiar `tasks.md:13` para que Q1, Q2, Q3 y Q4 sean una condición de entrada de su etapa (se contestan en el punto de control, no por omisión), y para Q3 dejar el comportamiento literal del requisito como valor por defecto hasta que el usuario elija (i).

**4. importante: el índice candidato de la etapa 7 no ayudaría a la consulta tal como está armada.**
- `spec.md` 3.2; `build-product-where.ts:44-52`.
- El `where` de búsqueda es un `OR` de cinco condiciones: `name`, `description`, `slug` (columnas del producto) y dos `EXISTS` sobre variantes (`sku`, `barcode`). Postgres solo usa un BitmapOr si **todas** las ramas son indexables. La candidata cubre `name`, `sku` y `barcode`, pero no `description` ni `slug`, y las ramas de variantes son semi-joins. Con esa mezcla el planificador seguiría haciendo un recorrido secuencial de la tienda. El umbral de 50 ms con 5.000 productos tampoco está justificado en ningún requisito.
- Además, en Supabase la extensión suele instalarse en el esquema `extensions` y el operador queda como `extensions.gin_trgm_ops`; el SQL de la candidata no lo contempla, y `CREATE EXTENSION` sobre la base compartida con producción necesita permisos y aviso.
- Propone: que la etapa 7 mida primero y, si hace falta un índice, lo evalúe sobre la consulta real (todas las ramas, incluidas `description` y `slug`), con el nombre calificado del operador. Si la solución exige cambiar qué campos busca el POS, es un cambio de regla y va a pregunta al usuario. Quitar el SQL candidato del spec o marcarlo como borrador que probablemente no sirve.

**5. importante: la acción de búsqueda cambia el comportamiento en dos bordes sin decirlo.**
- `spec.md` 4.3 (permisos y entrada).
- (a) Hoy, si falla el acceso (empleado de tienda deshabilitada, tienda cerrada), `getProductsAction` con `ACTIVE` igual devuelve productos y solo el precio y el stock degradan (`use-pos-product-search.ts:52-54` captura cada parte). La acción nueva falla toda la búsqueda. El spec lo menciona para "sin permiso" pero no para este caso, y el requisito dice "con las mismas reglas que hoy".
- (b) `query: ...max(100)`: hoy no hay límite. Un texto pegado o un código largo de más de 100 caracteres devolvía resultados y ahora la validación falla y la lista queda vacía en silencio.
- Reglas de precio y stock verificadas contra el código real y **sí se conservan**: precio por `resolveEffectivePricesBatch` (`get-pos-variant-prices.action.ts:30`), stock por `findActiveStoreBranchData` + `getStockAvailabilityBatchData` (`get-pos-stock-availability.action.ts:33,37`), `totalStock = available + expired`, y el respaldo a stock crudo de la sucursal. Un detalle a dejar explícito: `rawBranchStock` debe replicar `...(branchId ? { branchId } : {})` del `inventory` de `get-products.data.ts:92-95` (con sucursal = esa sucursal; sin sucursal = todas las no borradas), con un test para cada caso.
- Propone: truncar la consulta a 100 en vez de rechazarla, o subir el máximo a un valor que no corte entradas reales; decidir y documentar (a) (lo más simple es aceptarlo y anotarlo como cambio menor consciente).

**6. importante: falta el test automático de "cambio de tienda con carrito" que pide el requisito 8.**
- `spec.md` 9 (etapa 2); `requirements.md` req. 8.
- La lista de tests de la etapa 2 cubre "cambio de tienda pide solo `getPosStoreDataAction`" en el proveedor, pero no el diálogo de carrito (`pos-page-content.tsx:163-174`, que se queda sin cambios en el código pero sí cambia lo que dispara después). Solo está en la prueba manual.
- Propone: agregar un caso a los tests de página reescritos (`pos-page-content-sale-event.test.tsx` o uno nuevo): con carrito, `pos:requestStoreChange` abre el confirmar; al cancelar no se pide nada; al confirmar se pide solo `getPosStoreDataAction`.

### Menores

**7. menor: las estimaciones de la etapa 2 y el calendario son optimistas.** `tasks.md` etapa 2 (2 días) y Q5. La etapa toca 12 archivos, un hook con semilla, un proveedor nuevo, un contexto de caja ajeno y reescribe 3 tests de página muy acoplados (el propio plan admite medio día más). Además, la prueba manual exige cuentas con tienda "Obligatorio", con y sin turno, con dos tiendas y offline. Con las etapas 1 a 4 "antes del 10/12" y un congelamiento del 10 al 18/12, la 2 es el mayor riesgo y no tiene vía de marcha atrás. Propone: estimar 2,5 a 3 días, hacer primero las etapas 4 y 3 (bajo riesgo, independientes), y mergear 1 y 2 como un PR aparte y revertible (un solo commit de merge), diciendo en el spec cómo se revierte.

**8. menor: `PrivateShell` empieza consultas antes de saber si hay sesión.** `spec.md` 6.3. `getLegalContentService('TERMS')` y `getTranslations` se lanzan antes de `requireAuth`, así que una petición sin sesión paga una consulta a la base antes de redirigir al login (hoy no la paga). Probablemente `proxy.ts` ya corta las sesiones ausentes, por lo que casi no ocurre, pero conviene verificarlo y anotarlo. La estimación del beneficio ("de 5 esperas a 2 etapas") también merece un número realista: el ahorro es de unas 1 a 2 idas a la base (decenas a pocos cientos de ms según la latencia), y el plan no dice qué espera lograr en M5. La parte del orden de decisión de las puertas y el manejo del rechazo sin atender están bien. Hace falta saber cuánto cuesta mockear ese módulo en bun (muchos barrels de `@/features/...`): el test de la etapa 4 puede llevar más de 0,5 día.

**9. menor: `getStoreBranchesData` devuelve la fila con `Decimal` y `mapBranchToPosBranch` espera `SerializedBranch`.** `spec.md` 4.2 (`branches`), `features/sales/utils/map-branch-to-pos-branch.ts:5`, `get-store-branches.action.ts:19-22`. Hoy la acción convierte `deliveryFlatRate` y `deliveryFreeAbove` a número antes de mapear. Llamar a `mapBranchToPosBranch(getStoreBranchesData(...))` no compila sin ese paso. Propone: nombrar en la tarea de la etapa 1 que se serializa antes de mapear, o mejor, un `select` de cinco campos en un `*.data.ts` de ventas (menos columnas leídas, sin pasar por `SerializedBranch`).

**10. menor: el hook de "Top productos" no captura el rechazo y la etapa 3 lo toca igual.** `use-pos-top-products.ts:20-27` (sin `.catch`), `tasks.md` etapa 3. Una falla de red dentro de `startTransition` llega al límite de error. Hoy ya pasa, pero como la etapa edita ese hook, conviene sumar el mismo `.catch(() => null)` que ya tiene `usePosLastOrders` (`:33`). Además, `pos-page-content.tsx` importa el `useIsMobile` de 768 px (`:66`) y la etapa 3 pide el de 1024 px: dejar escrito que es un segundo import con alias y que el valor inicial `false` en teléfono queda cubierto por el callback de inactividad.

**11. menor: el plan agrega cosas que ningún requisito pide.**
- Precarga del chunk del checkout en inactividad (`spec.md` 6.4, `tasks.md` etapa 5): el propio spec dice que se puede sacar. Propone sacarla de la primera versión y agregarla solo si el "después" muestra demora en el primer cobro.
- `spec.md` Q1 dice que el proveedor "acepta un `initialStartup` opcional" para dejar lista la opción (b), pero ninguna tarea lo incluye: contradice la tarea y es código sin uso. Propone borrar la frase.
- La sección 11 de zonas ajenas no lista las notas que la etapa 7 escribe en `agent-os/audits/launch-roadmap-2026-11.md` (hoja de ruta compartida) ni en `HALLAZGOS.md` de cajas. Propone agregarlas a la tabla.

**12. menor: referencias `archivo:línea` desactualizadas.** La puerta `isSaleGatePending` está en `pos-page-content.tsx:455`, no `:453`. `use-my-cash-shift.ts:41` y `:154-168` (usados en 8 y 6.1) apuntan a `:53` y `:142-150`. `is-cash-shift-sale-gate-pending.ts` está en `features/cash-registers/utils/`, no en `features/sales/utils/` como dice la tabla de 2. Propone corregirlas para que el implementador no se pierda.

**13. menor: medición poco práctica.** `tasks.md` "Cómo se mide": 6 métricas × 5 repeticiones × 2 cuentas × 2 modos de caja × escritorio y teléfono, repetido al final de cada etapa, es mucho para una sola persona. Además `bun start` local contra la base compartida mide desde la máquina de desarrollo, con latencia distinta a la de producción. Propone medir el "antes" y el "después" solo al cerrar las etapas 2, 3, 4, 6 y 7, y aclarar que el valor útil es M1 (cantidad de pedidos, estable) y no los milisegundos absolutos.

## 4. Verificado y sin objeciones

- Cada archivo y función citados existen. `getPosStoresAction`, `getMyCashShiftAction`, `getLastSaleNumberAction`, `getStoreCheckoutSettingsAction`, los tres hooks de búsqueda y los componentes del POS se leyeron; los llamadores se rastrearon con `Grep` (`usePosBranches` también lo usa el checkout, `getStoreCheckoutSettingsAction` también el checkout y pantallas de tienda, el plan lo contempla).
- Ningún camino que escribe órdenes, pagos o reembolsos se toca. No hay escrituras nuevas: el `upsert` de ajustes ya existía.
- Sin migración obligatoria: no hay riesgo de datos. `Decimal` no aparece en tipos nuevos (precios como `number`, igual que hoy).
- Concurrencia: todo son lecturas, sin bloqueos; el máximo de 4 consultas paralelas cabe en el pool de 10.
- Puertas del shell: el orden anonimizada, borrado pendiente, términos queda igual; atrapar el rechazo de las promesas lanzadas antes de una redirección está bien pensado.
- Convenciones: Yup, `actionWrapper`, textos sin claves nuevas. Los servicios nuevos que usan `prisma` directo (el de búsqueda necesita `findActiveStoreBranchData(prisma, ...)`) siguen el patrón de ventas; mejor que sea un `*.data.ts` fino si el implementador puede.
- Zonas ajenas: `private-shell.tsx` está nombrado y con aviso a Arturo; no se editan archivos de productos.

## 5. Preguntas para el usuario

1. **Q3 (Top productos tras cada venta).** Opciones: (i) mantener como hoy (sin recarga), (ii) recargar tras cada venta, (iii) recargar con un mínimo de minutos entre recargas. Recomendación: (iii): cumple el espíritu del requisito 4 sin cargar el `groupBy` en cada venta. (El spec recomienda (i), que contradice el texto del requisito.)
2. **Hallazgo 5(a).** Si falla el acceso a la tienda durante la búsqueda, ¿el POS debe mostrar lista vacía (más simple, cambio menor) o seguir mostrando productos con precio de lista como hoy? Recomendación: lista vacía, y se anota; el empleado sin acceso no debería estar vendiendo.
3. **Calendario (Q5).** ¿Mergear 1 y 2 antes del congelamiento del 10/12 en un PR revertible, o dejar todo para después del lanzamiento y adelantar solo 3 y 4? Recomendación: adelantar 4 y 3, y 1 y 2 solo si la prueba manual en una tienda "Obligatorio" se hace antes del 8/12.

## 6. Archivos tocados

Solo `C:\dev\lanzate\agent-os\specs\2026-12-01-pos-new-sale-fast-load\reviews\plan-review-1.md` (este informe). No se editó `spec.md`, `tasks.md` ni código.
