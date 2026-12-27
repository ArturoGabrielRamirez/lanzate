# POS /new-sale: carga inicial rápida y búsqueda unificada: etapas

Plan aprobado: 2026-12-01. **Etapas 9a y 9b (precarga de los datos del cobro, Q12 a Q16) aprobadas: 2026-12-04** (revisiones 6 y 7 del plan: ver `reviews/plan-review-6.md` y `reviews/plan-review-7.md`; los 7 hallazgos menores de la revisión 7 se pasan al implementador como notas).

Leer primero `spec.md` (diseño) y `planning/requirements.md` (decisiones). Cada etapa se mergea por separado y deja la app funcionando. Las referencias "4.x", "6.x" son secciones de `spec.md`. Todas las rutas son desde la raíz del repo. Rama: `perf/pos-new-sale-fast-load`.

**Referencias de línea (revisión 6, 2026-12-04):** el commit `2374d48fc` (3/12, seña por defecto en el cobro) corrió líneas en `pos-checkout-form-content.tsx`, `checkout-single-step.tsx` y `pos-page-content.tsx` (desde `:290`, unas 8 líneas). Los números de este archivo y de `spec.md` para el checkout están al día; los de `pos-page-content.tsx` posteriores a `:290` (por ejemplo `onSuccess` en `:601-608`, proveedor de caja en `:695`, atajos en `:308`, `showBlueprintBar` en `:426`, puerta de venta en `:463`) pueden estar 8 líneas abajo: **confirmar siempre con `Grep` antes de editar**.

Reglas de este trabajo (además de `agent-os/standards/feature-pipeline.md`):
- Una etapa por vez (comparten `pos-page-content.tsx` y `messages/*.json`). **Orden de merge: 4, 3, 8 y 8b (la 8 y la 8b según Q8; la 8b después de la 8), y después 1 y 2 juntas en un PR aparte y revertible** (un solo commit de merge o squash; se revierte con `git revert`, y con merge commit `git revert -m 1 <commit>`); después 5, 6 y 7; la **9 (precarga del cobro) va partida en dos PR propios: 9a (servidor) después de la 1 y la 8b, y 9b (cliente) después de la 9a, la 2, la 3, la 8b y la 5 (por los archivos que comparte)**. Las etapas se numeran por tema, no por orden de merge.
- Imports con `@/`, Prisma solo en `*.data.ts` (el servicio de turno de caja que se extrae sigue el patrón de cajas), acciones con `actionWrapper`, Yup, componentes globales de `agent-os/refactor-log.md`.
- **Antes de proponer o usar una API de Next, leer la guía en `node_modules/next/dist/docs/`** (para este trabajo: `01-app/02-guides/lazy-loading.md`, `server-actions.md` y `01-app/03-api-reference/03-file-conventions/loading.md`).
- No tocar `createPosOrderAction`, `previewPosCartAction`, `use-offline-order-sync.ts` ni nada que escriba órdenes, pagos o reembolsos.
- No se edita ningún archivo de `features/products/`.
- Nunca correr un `*.integration.test.ts`. Los `*.dbtest.ts` se escriben y **no se corren** salvo que Horacio lo pida.
- Medir siempre con `bun run build` + `bun start` (no con `bun dev`: StrictMode duplica efectos y Turbopack compila a demanda).
- Decisiones del punto de control (2026-12-01): **Q1 a Q7 están contestadas** (Q1 acción desde el cliente; Q2 control de acceso a `getTopProductsAction` y `getLastSaleNumberAction`; Q3 "Top productos" recarga tras la venta con mínimo de 5 minutos; Q4 empleados con `can_create_orders` reciben los ajustes de checkout; Q5 etapas 4 y 3 antes del 10/12 y las 1 y 2 solo con la prueba manual en "Obligatorio" antes del 8/12; Q6 búsqueda sin acceso = lista vacía; Q7 umbral del índice con los números de la etapa 7). Ya no hay condiciones de entrada ni valores por defecto. **Q10** (2026-12-01, Arturo): también se corrigen los medios de pago por sucursal para el empleado con `can_create_orders` (etapa 8b). **Q11** (2026-12-01, Arturo): opción (i), decidida (error del servidor: sin medios, aviso y «Reintentar», sin confirmar un cobro con pago; rechazo: seis medios, cobro a la cola y aviso). **Q8** (Arturo, 2026-12-01, opción i): las etapas 8 y 8b se mergean antes del 10/12 con las etapas 4 y 3; si la prueba manual con empleado no se puede hacer antes del 8/12, pasan a ir con las 1 y 2. **Q9** (opción i): el detalle de orden solo se anota. **Q12 y Q13** (Horacio, 2026-12-04, ✅): el cobro precarga los medios y se refresca a los 10 minutos; ajustes y número salen del arranque (etapa 9). **Q14, Q15 y Q16** (Horacio, 2026-12-04, ✅ opción (i) las tres): el refresco y la recarga cubren los tres datos; tras un cobro a la cola el diálogo muestra el último número conocido; un refresco silencioso que falla conserva la última lista real de medios. Además: cache propio, no TanStack Query, y **una sola acción** para medios, ajustes y número por el despacho secuencial de acciones de Next (spec 10, D17 a D29). Ya no hay preguntas abiertas de la etapa 9.

## Cómo se mide (lo hace el usuario; el resultado va en `planning/measurements.md`)

**Cuándo se mide (revisión 1, hallazgo 13):** el "antes" **una sola vez**, antes de mergear la primera etapa (la 4), y el "después" **solo al cerrar las etapas 2, 3, 4, 6 y 7**. En las etapas 1 y 5 no se mide (la 5 solo mide M6, una vez antes y una después). **M1 (cantidad de pedidos) es la métrica estable y la que importa**: no depende de la máquina. Los milisegundos de M2 a M5 son orientativos, porque `bun start` local contra la base compartida mide con una latencia distinta a la de producción; se comparan "antes" y "después" en la misma máquina, no se leen como valores absolutos.

Chrome DevTools, pestaña Network, "Disable cache", red "Fast 4G" y CPU "4x slowdown", **3 repeticiones por medición, se anota la mediana** (5 solo si hay mucha dispersión). Servidor local con `bun run build` y `bun start`. Una cuenta con **dos o más** tiendas (la recordada no es la primera) en modo de cajas "Obligatorio" con turno abierto y otra pasada sin turno, en escritorio; M1 también en teléfono (modo móvil de DevTools). No se multiplican todas las combinaciones.

| Métrica | Qué se anota |
|---|---|
| M1 | Cantidad de pedidos `POST` con cabecera `Next-Action` desde que se pide `/new-sale` hasta que se ve la grilla de venta (filtro "Fetch/XHR", columna "Name" = `new-sale`). Una pasada en escritorio y una en un teléfono (DevTools, modo móvil) |
| M2 | Tiempo hasta ver el nombre de la tienda y de la sucursal en la barra (Performance → marcar en la línea de tiempo) |
| M3 | Tiempo hasta poder vender: grilla visible y el buscador acepta texto |
| M4 | Pedidos y tiempo de **una búsqueda**: de la última tecla al primer resultado, con 3 textos (uno con campaña, uno con stock vencido, uno sin resultados) |
| M5 | `TTFB` del documento `/es/new-sale` (Network → Timing), para la etapa 4. Orientativo: el ahorro esperado es de 1 a 2 idas a la base; el criterio es que no empeore |
| M6 | JS transferido en la carga inicial de `/new-sale` (Network → JS, "transferred") y los tamaños de ruta de la salida de `bun run build`, para la etapa 5 |

`planning/measurements.md` es una tabla "antes / después de la etapa N" por métrica. La **etapa 4** (la primera en mergearse) deja la plantilla; el usuario carga el "antes" antes de mergearla.

---

## Etapa 1. Servidor del arranque

Estado: implementada (2026-12-04), falta la prueba manual del usuario, avisar a Horacio (zona de cajas) y va en el mismo PR que la etapa 2
Prueba manual parcial (Horacio, 2026-12-04, como empleado con `can_create_orders`): «Top productos» y el número de venta cargan. Falta: tienda «Obligatorio» con y sin turno, empleado sin permiso.

**Depende de:** etapa 8 (el dato `findPosCheckoutSettingsData`). **Avisar a:** nadie (zona POS y cajas). Va en el PR de las etapas 1 y 2. La parte `checkoutSettings` usa la lectura de la **etapa 8** (que tiene que estar mergeada o ir en el mismo PR).

**Objetivo:** que existan `getPosStartupAction` y `getPosStoreDataAction` con sus reglas y tests, sin que ningún componente las use todavía.

**Tareas**
- [x] `features/sales/types/pos-startup.types.ts`: `PosSection`, `PosStoreSectionKey`, `PosStoreData`, `PosStartup` (3.1).
- [x] `features/sales/schemas/pos-startup.schema.ts`: esquemas Yup de las dos acciones (4.1, 4.2), con `localCashShiftReferenceSchema` de `features/cash-registers/schemas/offline-cash-shift-operation.schema.ts:55` (es `.required()`: confirmar con un test que `.nullable().default(null)` encadenado deja pasar `null`; si no, declarar el campo nuevo como `string().uuid().nullable().default(null)`).
- [x] `features/cash-registers/services/get-my-cash-shift.service.ts`: `getMyCashShiftService`, el cuerpo de `getMyCashShiftAction` (`:38-65`, con la envoltura de `actionWrapper`) movido sin cambiar nada de su lógica.
- [x] `features/cash-registers/actions/get-my-cash-shift.action.ts`: llama al servicio; misma firma y mismos errores.
- [x] `features/sales/data/get-pos-store-branches.data.ts`: `findMany` de sucursales no borradas por `createdAt` con `select` de cinco campos que ya es un `PosBranch` (4.2; no se usa `getStoreBranchesData` ni `mapBranchToPosBranch`, por el `Decimal`).
- [x] `features/sales/services/get-pos-store-data.service.ts`: `resolvePosStoreAccess(storeId, userId)` (`requireStoreAccessForAction(..., 'can_create_orders')` en `try/catch`; devuelve el contexto, o `null` **solo** si `error.message` es uno de `STORE_ERROR_MESSAGES.NOT_FOUND/DISABLED/NO_PERMISSION/CLOSED` (`features/stores/constants/messages.ts:47-51`); cualquier otro error se relanza) y `loadPosStoreSections(accessContext, sections, localShiftReference)` con las cuatro partes en paralelo con `Promise.allSettled` (4.2): sucursales, `getMyCashShiftService` solo con `isCashRegistersAvailable`, `findPosCheckoutSettingsData` (etapa 8) para dueño y empleado con `can_create_orders` (sin `upsert`, sin rama de dueño), `getLastSaleNumberData`. Registrar en el log del servidor el motivo de una parte fallida. La acción `getPosStoreDataAction` falla si no hay acceso.
- [x] `features/sales/services/get-pos-startup.service.ts`: `getUserPosStoresService` → `pickPosStore({ stores, currentStoreId: null, rememberedStoreId })` → probar el acceso de la candidata y, si falla, de las demás en el orden de la lista (`resolvePosStoreAccess`) → `loadPosStoreSections`; si ninguna da acceso, `dataError: true` y `data: null` (4.1, revisión 1 hallazgo 1). `localShiftReference` solo si la tienda usada es la recordada.
- [x] `features/sales/actions/get-pos-store-data.action.ts` y `get-pos-startup.action.ts`: `actionWrapper`, `requireAuth`, validación Yup (`abortEarly: false, stripUnknown: true`). Exportarlas de `features/sales/actions/index.ts` solo si el resto de las acciones del POS se exporta ahí.
- [x] **Q2 ✅:** `features/sales/actions/get-top-products.action.ts` y `get-last-sale-number.action.ts` con `requireAuth` + `requireStoreAccessForAction` (4.4). No tocar `getStoreBranchesAction`.
- [x] Anotar el hallazgo de `getStoreBranchesAction` (pública por la tienda pública, manda la fila entera de `Branch`) para la etapa 7 (`HALLAZGOS.md`); no se escribe fuera de la etapa 7.

**Criterio de terminado:** `bunx tsc --noEmit` y `bun lint` sin errores nuevos; los tests nuevos y `get-my-cash-shift.action.test.ts` pasan; la app se ve y anda exactamente igual (las acciones nuevas todavía no las llama nadie, salvo los dos controles de acceso de Q2).

**Tests de la etapa** (los escribe `feature-tester`; ver spec 9, etapa 1)
- `__tests__/features/sales/get-pos-startup.action.test.ts`, `get-pos-store-data.action.test.ts`.
- `__tests__/features/cash-registers/get-my-cash-shift.service.test.ts`; el test de la acción existente sin cambios.
- Caso nuevo (hallazgo 1): empleado con la tienda recordada deshabilitada y otra habilitada → el arranque devuelve la habilitada con sus datos; todas deshabilitadas → `dataError: true`.
- Caso nuevo (revisión 2, A): un error de Prisma (no de acceso) en el chequeo de acceso hace fallar la acción entera, sin `dataError`.
- Caso nuevo (revisión 2, F): `localShiftReference: null` y campo ausente pasan la validación en las dos acciones.
- Q2: control de acceso de `getTopProductsAction` y `getLastSaleNumberAction`.
- Caso nuevo (Q4): un empleado con `can_create_orders` recibe `checkoutSettings` con valores en las dos acciones, y la parte no llama a `getCheckoutSettingsData` ni a un `upsert`.
- `__tests__/features/sales/pos-startup.dbtest.ts` (escrito, no corrido).

**Prueba manual (la hace el usuario):**
1. Abrir `/new-sale` y comprobar que todo se ve y se comporta como siempre (esta etapa no cambia nada visible).
2. Entrar al POS y ver que "Top productos" y el número de venta cargan; abrir el checkout y ver el número de orden.

**Estimación:** 1,25 días (el acceso en orden y la consulta propia de sucursales suman medio cuarto de día sobre el plan anterior).

---

## Etapa 2. Cliente del arranque: proveedor, selectores y turno de caja

Estado: implementada (2026-12-04), falta la prueba manual del usuario (11 pasos de «Prueba manual» más los extras de `reviews/stage-2-tests-1.md`; obligatoria en una tienda «Obligatorio» antes de mergear, Q5). **Va en el mismo PR que la etapa 1.** **Aviso pendiente a Horacio (zona de cajas) antes de mergear:** se tocan `features/cash-registers/hooks/use-my-cash-shift.ts` (opción `seed` y `readLocalShift` exportada; sin `seed` el comportamiento es el de siempre), `context/pos-cash-shift-context.tsx` y `types/cash-registers.types.ts`. Abiertos: hallazgo menor `reloadBranches` con la tienda en error (stage-2-code-review-1) y 4 fallos sin confirmar en `supplier-payment-surfaces.test.tsx` (stage-2-tests-1).
Prueba manual parcial (Horacio, 2026-12-04): el POS funciona en escritorio como dueño y como empleado, y se siente más rápido (medido con límites de DevTools: ver `planning/measurements.md`). Falta: tienda «Obligatorio» con y sin turno, cambio de tienda con carrito, sin red, servidor caído y los extras de `reviews/stage-2-tests-1.md`.

**Depende de:** etapa 1 (van en el mismo PR) y etapa 8. **Avisar a:** quien trabaje en cajas (toca `use-my-cash-shift.ts` y el proveedor del turno). **Calendario (Q5 ✅):** no mergear sin la prueba manual en una tienda "Obligatorio".

**Objetivo:** que el POS pida una sola vez lo necesario para vender, que remontar los selectores no repita pedidos y que el turno recordado como "Obligatorio" no espere un pedido propio.

**Tareas**
- [x] `features/sales/context/pos-startup-context.tsx` y `features/sales/hooks/use-pos-startup.ts`: `PosStartupProvider` (6.1): lectura de `ownerId`, tienda recordada y `localShiftReference`; pedido dentro de `try/catch`; un lote de estados con `stores`, `storeData` y `setSelectedStore`; `requestRef`; cambio de tienda con `getPosStoreDataAction`; `reloadBranches` y `refreshSaleNumber` con `sections`; `rememberPosStoreId`; `setIsLoadingStore(false)`; **`rememberPosStoreId` solo cuando la persona elige tienda, no cuando el arranque la asigna ni salta de tienda** (6.1 paso 5; el efecto de `pos-store-selector.tsx:73-75` no se conserva tal cual); arranque con `dataError` y cambio de tienda fallido → `storeData.status = 'error'`, que se traduce a `result: null` en la semilla.
- [x] `features/cash-registers/hooks/use-my-cash-shift.ts`: exportar `readLocalShift` (`:23`) para que el proveedor lea la referencia local.
- [x] `features/cash-registers/hooks/use-my-cash-shift.ts`: opción `seed` (`'pending'` o `{ storeId, result, askedReference }`) según la **tabla de estados de 6.1**: `seedKey` en las dependencias del efecto (`:155-163`), `appliedSeedStoreRef` (una vez por tienda), descarte de una semilla con otro `storeId`, `refresh` y `setLocalShift` (`:165-168`) sin semilla. Sin `seed` el comportamiento es el de hoy.
- [x] `features/cash-registers/context/pos-cash-shift-context.tsx` y `features/cash-registers/types/cash-registers.types.ts`: `PosCashShiftProviderProps.seed?`, pasado al hook.
- [x] `features/sales/hooks/use-pos-selection-sync.ts`: elegir sucursal con `pickPosBranch`, fijar la del turno, `setSelectedBranch(null)` sin tienda, `setIsLoadingBranch` (6.1).
- [x] `features/sales/components/pos-page.tsx`: agregar `PosStartupProvider`.
- [x] `features/sales/components/pos-store-selector.tsx`: leer del contexto; borrar el `useEffect` de pedido, `ownerId` y `getPosStoresAction`; mantener el atajo `Q`, el evento `pos:requestStoreChange` y `useOptimistic`.
- [x] `features/sales/components/pos-branch-selector.tsx`: leer del contexto; borrar pedido y elección; mantener bloqueo por turno, atajo `W` y `rememberPosBranchId` al elegir.
- [x] `features/sales/components/pos-sale-number.tsx`: leer `nextSaleNumber` del contexto.
- [x] `features/sales/hooks/use-pos-branches.ts`: `usePosBranchesState` y `usePosBranches` leen del contexto sin cambiar su firma ni sus estados.
- [x] `features/sales/hooks/use-pos-sale-number.ts`: leer del contexto; `refresh` = `refreshSaleNumber`.
- [x] `features/sales/components/pos-page-content.tsx`: quitar el `useEffect` de ajustes (`:154-159`) y leerlos del contexto; llamar a `usePosSelectionSync`; pasar la semilla a `PosCashShiftProvider` en `PosPageContentBody`; **no cambiar** `onSuccess` ni el evento `pos:requestStoreChange`.
- [x] Confirmar con `Grep` que ya nadie llama a `getPosStoresAction`, `getStoreBranchesAction` (desde el POS), `getLastSaleNumberAction` (desde el POS; el checkout sí la usa) ni `getStoreCheckoutSettingsAction` (desde la página; el checkout sí la usa).
- [x] Q1 ✅ (a): la etapa está escrita para la acción desde el cliente; si en el camino aparece una razón para (b), parar y volver al plan.
- [x] Confirmar que la etapa 8 está mergeada (el efecto de ajustes de `pos-page-content.tsx` ya llama a `getPosCheckoutSettingsAction`; se borra en la tarea de `pos-page-content.tsx` de arriba).

**Criterio de terminado:** `bunx tsc --noEmit` y `bun lint` sin errores nuevos; la suite de `__tests__/features/sales/` y `__tests__/features/cash-registers/` pasa (con los tests reescritos de la lista); al abrir `/new-sale` el filtro `Next-Action` muestra **1 pedido de arranque** más los de los widgets (todavía no diferidos); remontar los selectores (pantalla completa, teléfono) no agrega pedidos.

**Tests de la etapa** (spec 9, etapa 2)
- Nuevos: `pos-startup-context.test.tsx` (incluye: el arranque que salta de tienda o con `dataError` no llama a `rememberPosStoreId`; la elección manual sí), `use-my-cash-shift-seed.test.tsx` (**un caso por fila de la tabla de la semilla**; `reloadBranches` y `refreshSaleNumber` no vuelven a poner la semilla en `'pending'`; incluye la puerta `REQUIRED` + falla del arranque y **`REQUIRED` + falla del cambio de tienda: la puerta se abre**; semilla usada una sola vez por tienda), `use-pos-selection-sync.test.tsx`.
- **Cambio de tienda con carrito (requisito 8):** en los tests de página reescritos (`pos-page-content-sale-event.test.tsx` o `pos-page-content-store-change.test.tsx` nuevo): con carrito, `pos:requestStoreChange` abre el confirmar; cancelar no pide nada; confirmar pide solo `getPosStoreDataAction`.
- Reescribir: `pos-cash-shift-branch-and-scan.test.tsx` (partes `PosBranchSelector` y `usePosBranchesState`), `pos-page-content-sale-event.test.tsx`, `pos-page-content-shortcuts.test.tsx`.
- Deben seguir pasando sin cambios: `use-my-cash-shift.test.tsx`, `use-my-cash-shift-device.test.tsx`, `pos-store-memory.test.ts`, `pos-last-orders-hooks.test.tsx`, `get-my-cash-shift.action.test.ts`.

**Prueba manual (la hace el usuario):**
1. Medir "después de la etapa 2": M1 a M3 (una cuenta, escritorio; M1 también en teléfono). Esperado: M1 pasa de 9 (hasta ~12 en teléfono) a 1 + 2 de widgets.
2. Cuenta con dos tiendas: elegir la segunda, recargar, ver que abre en la segunda y con su sucursal recordada.
3. Cambiar de tienda con el carrito vacío y con productos: con productos aparece el diálogo; al confirmar carga la otra tienda, con **un** pedido nuevo.
4. Tienda en modo "Obligatorio": sin turno aparece "Para vender, abrí una caja"; con turno se ve la grilla sin quedarse en el spinner.
5. Con un turno abierto, la sucursal queda fija y bloqueada; abrir el menú de sucursales con `W` no hace nada.
6. Pasar a pantalla completa y volver, y achicar la ventana a teléfono: sin pedidos nuevos en Network y sin parpadeo de la sucursal.
7. Cobrar una venta: el número de venta de la barra **y** el de la tarjeta suben (antes solo el de la tarjeta).
8. **Cambio de tienda en modo "Obligatorio" (M3, revisión 2 E):** con las dos tiendas en "Obligatorio", cambiar de una a otra y anotar cuánto tarda en verse la grilla (o "Para vender, abrí una caja"). Ahora la puerta espera la parte más lenta (sucursales, ajustes, número de venta y turno), no solo el turno: anotarlo en `planning/measurements.md` y, si la espera es notable frente a hoy, volver al plan (sacar la parte dominante a su propio pedido).
9. Cortar la red (DevTools → Offline) con el POS abierto y cobrar en efectivo: entra a la cola, igual que antes. Con un turno local abierto sin red, el turno sigue en la barra.
10. Recargar con la red apagada del servidor de pruebas (o bloquear `new-sale` en DevTools): ver que el POS muestra "Crear tienda" como hoy (hallazgo conocido) y que no queda un spinner eterno en una tienda "Obligatorio".
11. **Empleado (Q4):** entrar como un empleado con `can_create_orders` a una tienda con monto mínimo, fiado y pagos múltiples: el arranque trae los ajustes (el aviso de monto mínimo aparece sin abrir el cobro, y el cobro ofrece fiado y pagos múltiples); cambiar de tienda a otra suya y ver que también los trae. Como empleado de una tienda deshabilitada, el POS pasa a otra tienda con acceso o muestra el selector sin ajustes, sin spinner.

**Estimación:** 3 días (el mayor riesgo del trabajo: 12 archivos, el hook con semilla, un proveedor nuevo, un contexto de cajas ajeno y la reescritura de 3 tests de página muy acoplados; la prueba manual exige tienda "Obligatorio" con y sin turno, dos tiendas y sin conexión). Es el PR que se puede revertir.

---

## Etapa 3. Widgets diferidos y `loading.tsx`

Estado: implementada (2026-12-04), falta la prueba manual del usuario y la medición «después de la etapa 3»

**Depende de:** nada (se mergea antes que las etapas 1 y 2; la bandera de listo usa datos que `pos-page-content.tsx` ya tiene hoy). **Avisar a:** nadie.

**Objetivo:** que "Top productos" y "Últimas órdenes" no compitan con el arranque, que no se pidan donde no se ven, y que `/new-sale` muestre un skeleton del POS al navegar.

**Tareas**
- [x] `features/sales/hooks/use-deferred-ready.ts`: `useDeferredReady(ready: boolean)` que pasa a `true` después de que `ready` es `true`, en un callback de inactividad (`requestIdleCallback` con respaldo a `setTimeout`).
- [x] `features/sales/hooks/use-pos-top-products.ts`: parámetro `enabled`; disparadores (**Q3 ✅ (iii)**): el cambio de tienda siempre recarga; `POS_SALE_COMPLETED_EVENT` recarga **solo si pasaron al menos 5 minutos desde la última carga** (marca de tiempo en un ref; constante `POS_TOP_PRODUCTS_MIN_RELOAD_MS = 5 * 60 * 1000` en `features/sales/constants/pos.ts`); `.catch(() => null)` en `getTopProductsAction` igual que `use-pos-last-orders.ts:33` (hoy el rechazo dentro de `startTransition` llega al límite de error, `:20-27`).
- [x] `features/sales/hooks/use-pos-last-orders.ts`: parámetro `enabled`; los disparadores (tienda, `cashShiftId`, `POS_SALE_COMPLETED_EVENT`) se conservan (R-11).
- [x] `features/sales/components/pos-top-products.tsx` y `pos-last-orders.tsx`: prop `enabled`; mientras no estén habilitados muestran su skeleton actual (el de `PosLastOrders`; el de `PosTopProducts` ya muestra los huecos).
- [x] `features/sales/components/pos-page-content.tsx`: `enabled = useDeferredReady(!!selectedStore) && !isLargeScreenHidden` (sin `!isSaleGatePending`: los dos widgets ya se renderizan solo en la rama donde la puerta no está pendiente, `:455-475`), donde se importa **un segundo** `useIsMobile`, el de 1024 px (`@/features/global/hooks/use-mobile`) con alias (por ejemplo `useIsBelowLg`), porque el archivo ya importa el de 768 px (`:66`, `:77`). Ambos arrancan en `undefined`/`false` y corrigen en un efecto: en un teléfono el callback de inactividad corre después de esa corrección, así que no hay pedido de más. Con la etapa 2 mergeada después no hace falta tocar la bandera.
- [x] `features/sales/components/pos-page-skeleton.tsx`: `PosPageSkeleton` armado con `BlueprintFrame`, `Container`, `IndustrialCard`, `Skeleton` y `PosSearchResultSkeleton` (6.3).
- [x] `app/[locale]/(private)/new-sale/loading.tsx`: devuelve `PosPageSkeleton`.
- [x] Verificar contra el refactor-log que no hay un skeleton genérico nuevo.

**Criterio de terminado:** tsc y lint sin errores nuevos; los dos widgets piden recién cuando la grilla ya está lista; en un teléfono no piden; "Últimas órdenes" sigue recargando tras una venta, al cambiar de turno y al cambiar de tienda; "Top productos" recarga tras una venta con un mínimo de 5 minutos y un rechazo de red no llega al límite de error.

**Tests de la etapa** (spec 9, etapa 3)
- `use-deferred-ready.test.ts`, `pos-page-skeleton.test.tsx`; ajustar `pos-last-orders-hooks.test.tsx` para `enabled`.
- `use-pos-top-products` (nuevo o dentro de `pos-last-orders-hooks.test.tsx`): recarga con `POS_SALE_COMPLETED_EVENT` solo si pasaron 5 minutos (reloj simulado: a los 2 minutos no, a los 5 sí; el cambio de tienda no tiene mínimo) y el rechazo no lanza.
- `pos-page-content-sale-event.test.tsx` sigue pasando.

**Prueba manual (la hace el usuario):**
1. Medir "después de la etapa 3": M1 (la grilla se ve antes de que salgan los dos pedidos de widgets) y M3.
2. Navegar de `/dashboard` a `/new-sale` con el menú: se ve el skeleton del POS al instante y después el POS.
3. Cobrar una venta: "Últimas órdenes" muestra la nueva (R-11). Abrir el cajón de últimas ventas con `L`.
4. En un teléfono: no hay pedidos de "Top productos" ni "Últimas órdenes" (DevTools modo móvil).
5. Cambiar de tienda: los dos widgets muestran los datos de la nueva.
6. Cobrar una venta justo después de cargar: "Top productos" **no** se vuelve a pedir; esperar 5 minutos, cobrar otra y ver que sí.

**Estimación:** 0,75 día.

---

## Etapa 4. `PrivateShell` en paralelo

Estado: implementada (2026-12-04), falta que el usuario cargue el «antes» en `planning/measurements.md`, la prueba manual y avisar a Arturo antes de mergear

**Depende de:** nada. **Es la primera que se mergea.** **Avisar a Arturo antes** (`features/layout/components/private-shell.tsx` es de todas las pantallas privadas).

**Objetivo:** que el layout privado espere lo independiente a la vez, sin cambiar ninguna puerta ni su orden.

**Tareas**
- [x] `planning/measurements.md`: plantilla con M1 a M6 y el "antes" vacío (hecha; el «antes» lo carga el usuario); el usuario carga el "antes" (M1 a M5) **antes de mergear esta etapa**.
- [x] Verificar y anotar que `proxy.ts:102` ya redirige sin sesión (el costo de lanzar `getLegalContentService('TERMS')` y `getTranslations` antes de `requireAuth` solo se paga si la sesión vence entre el proxy y el layout).
- [x] `features/layout/components/private-shell.tsx`: lanzar al principio `getLegalContentService('TERMS')`, `headers()` y `getTranslations('onboarding')`; atender cada una con un `.catch(() => {})` aparte para que una redirección previa no deje un rechazo sin atender, y esperarlas después donde hoy se esperan; `requireAuth` y sus redirecciones primero, igual que hoy; las puertas (anonimizada → borrado pendiente → términos) en el mismo orden y con las mismas redirecciones; **después** de las puertas, `getUserSubscriptionData` y `getFirstStoreIdData` con `Promise.all` (6.3).
- [x] Mantener los comentarios de cada puerta (explican por qué existen).
- [x] Revisar con `Grep` que nada más cambia `PrivateShell` (`app/[locale]/not-found.tsx` lo reutiliza).

**Criterio de terminado:** tsc y lint sin errores nuevos; tests de la etapa pasan; el comportamiento de redirección es idéntico.

**Tests de la etapa** (spec 9, etapa 4)
- `__tests__/features/layout/private-shell.test.tsx` nuevo (puertas, orden de decisión, rechazo sin atender). Mockear las consultas, no la base. **Cuesta más de lo que parece**: el módulo importa muchos barrels de `@/features/...` y hay que usar `__tests__/helpers/mock-barrel-exports.ts`.

**Prueba manual (la hace el usuario):**
1. Medir "después de la etapa 4" (M5, TTFB de `/es/new-sale` y de `/es/dashboard`; orientativo, el criterio es que no empeore).
2. Sin sesión: `/new-sale` redirige al login.
3. Cuenta con borrado pendiente: solo deja las rutas permitidas y manda a `/profile/danger`.
4. Cuenta con términos desactualizados: manda a `/accept-terms?redirect=%2Fnew-sale`.
5. Una URL inexistente estando logueado: la 404 se ve dentro del shell (sin cambios).

**Estimación:** 0,75 día (el test del shell lleva más que 0,5).

---

## Etapa 5. Diálogos y cajones a demanda

Estado: implementada (2026-12-04), falta la prueba manual del usuario (10 pasos de `reviews/stage-5-tests-1.md`, incluido el caso de la red en los dos órdenes) y la medición M6 (excluyendo lo precargado en inactividad). Incluye la precarga en inactividad decidida por el usuario. **Riesgo residual:** si la red se corta antes de que corra la precarga y se abre el cobro, la descarga del componente falla y el error llega al límite de error de la página; la red de seguridad sería un límite de error local con aviso y «Reintentar» (no incluido). **Aviso a quien tome R-15 (link de pago):** el checkout ahora se monta como `{mountCheckout && <PosCheckoutFormDialog/>}` en `pos-page-content.tsx`.

**Depende de:** etapa 2. **Avisar a:** quien tome R-15 (link de pago): toca el montaje del diálogo de checkout (ahora `{mountCheckout && <PosCheckoutFormDialog/>}` en `pos-page-content.tsx`, vía `pos-lazy-dialogs.tsx`).

**Objetivo:** bajar el JavaScript de la carga inicial del POS sin romper el foco, los atajos ni la pantalla de éxito del cobro.

**Tareas**
- [ ] Medir M6 "antes" (el usuario; solo M6, una vez).
- [x] `features/sales/components/pos-lazy-dialogs.tsx`: `dynamic(() => import(...))` literales a nivel de módulo para `PosCheckoutFormDialog`, `OpenCashShiftDialog`, `CloseCashShiftDialog`, `CashMovementDialog`, `PaySupplierPaymentDialog`, `PosLastOrdersDrawer`, `PosOfflineQueueDrawer` y `PosCashShiftPanel` (6.4). Sin `ssr: false`.
- [x] `features/sales/components/pos-page-content.tsx`: usar esos componentes; los que hoy están siempre montados (checkout, cajones, panel) se montan en la primera petición y quedan montados (latch `hasOpened`); los condicionales siguen condicionales.
- [x] Verificar que `useKeyboardShortcuts` sigue recibiendo `disabled` por las mismas banderas (`pos-page-content.tsx:300-309`).

**Criterio de terminado:** tsc y lint sin errores nuevos; M6 baja; abrir el checkout, la caja, un movimiento, un pago a proveedor, el cajón de últimas ventas y el de la cola funciona igual; el overlay de éxito se ve después de cobrar.

**Tests de la etapa** (spec 9, etapa 5)
- Revisar `pos-page-content-sale-event.test.tsx` y `pos-page-content-shortcuts.test.tsx` (los módulos que mockean ahora se cargan de forma asíncrona).
- Test del latch de `PosCheckoutFormDialog`.

**Prueba manual (la hace el usuario):**
1. M6 antes/después (JS transferido y salida de `bun run build`). Anotar si el primer cobro tarda; solo entonces se plantea la precarga del chunk (Fuera de alcance, spec 12).
2. Primer cobro completo en una sesión recién abierta: el checkout abre sin demora notable; el foco queda en el primer campo; `Esc` lo cierra; los atajos de una letra no se disparan escribiendo adentro.
3. Cobrar y ver la pantalla de éxito hasta el final.
4. Abrir caja, mover plata, cerrar caja y pagar a un proveedor desde el POS (modo con cajas).
5. Cajón de últimas ventas (`L`) y cola sin conexión con una venta en cola.

**Estimación:** 1 día.

---

## Etapa 6. Búsqueda unificada

Estado: implementada (2026-12-04), falta la prueba manual del usuario (incluye M4 «después de la etapa 6») y el dbtest sin correr
Prueba manual parcial (Horacio, 2026-12-04, como empleado con `can_create_orders`): la búsqueda anda bien. Falta: M4 (1 pedido por búsqueda), empleado sin permiso (lista vacía), sin red, texto de más de 100 caracteres.

**Depende de:** etapas 1 y 2 mergeadas (comparte `pos-page-content.tsx`; en código es independiente). **Avisar a:** nadie (no se edita ningún archivo de productos). (Q6 ✅: lista vacía si falla el acceso.)

**Objetivo:** una sola acción de búsqueda con precio de campaña y stock vendible, con las mismas reglas que hoy, y un hook que la usa.

**Tareas**
- [x] `features/sales/types/pos-search.types.ts`: `PosSearchProduct`, `PosSearchVariant` (3.1).
- [x] `features/sales/schemas/pos-search.schema.ts` (**sin `max` en `query`**) y las constantes `POS_SEARCH_PAGE_SIZE = 20`, `POS_SEARCH_STATUS = 'ACTIVE'` y `POS_SEARCH_MAX_QUERY_LENGTH = 100` (el servicio trunca, no rechaza, con `query.slice(0, POS_SEARCH_MAX_QUERY_LENGTH).trimEnd()` después del `trim()` de Yup) en `features/sales/constants/pos.ts`.
- [x] `features/sales/data/search-pos-products.data.ts`: un `findMany` con `buildBaseProductWhere`, `select` mínimo, `take: 20`, `orderBy createdAt desc` (4.3). Sin `count`. `rawBranchStock` replica `branch: { deletedAt: null }` más `...(branchId ? { branchId } : {})` de `get-products.data.ts:92-95`.
- [x] `features/sales/services/search-pos-products.service.ts`: acceso, la consulta, y en paralelo `resolveEffectivePricesBatch` y `findActiveStoreBranchData` + `getStockAvailabilityBatchData` con `Promise.allSettled`; arma `PosSearchProduct[]` con los respaldos (`campaign: null`, `stock: null`, `rawBranchStock`).
- [x] `features/sales/actions/search-pos-products.action.ts`: `actionWrapper`, `requireAuth`, `requireStoreAccessForAction(..., 'can_create_orders')`, Yup.
- [x] `features/sales/utils/map-pos-search-results.ts`: `PosSearchProduct[]` → `PosVariantResult[]`, equivalente al `variantResults` de `pos-page-content.tsx:216-245` (precio de campaña solo si hay `campaign`; `totalStock` = `available + expired` o `rawBranchStock`; `trackInventory` del stock o `producto && variante`).
- [x] `features/sales/hooks/use-pos-product-search.ts`: una llamada tras los 300 ms; número de pedido para descartar respuestas viejas; `try/catch` (sin red → lista vacía, sin excepción); devuelve `{ query, setQuery, results: PosVariantResult[], isPending }`.
- [x] `features/sales/components/pos-page-content.tsx`: usar `results` ya mapeados (se borra la construcción de `variantResults` y los `prices`/`stock`).
- [x] No tocar `getProductsAction`, `getPosVariantPricesAction`, `getPosStockAvailabilityAction` ni sus tests.

**Criterio de terminado:** tsc y lint sin errores nuevos; una búsqueda es **1** pedido; el resultado es idéntico al de antes en precio, campaña, stock, vencido y sin control de stock.

**Tests de la etapa** (spec 9, etapa 6)
- `search-pos-products.service.test.ts` (incluye texto de más de 100 caracteres truncado con `slice(0, 100).trimEnd()`, caso con espacio en el carácter 100, y `rawBranchStock` con y sin sucursal), `map-pos-search-results.test.ts`, `use-pos-product-search.test.tsx`, `search-pos-products.action.test.ts` (sin acceso → error y lista vacía).
- `search-pos-products.dbtest.ts` (escrito, no corrido).
- Siguen pasando: `features/sales/__tests__/pos-pricing-actions-auth.test.ts`, `pos-page-content-*.test.tsx`.

**Prueba manual (la hace el usuario):**
1. M4 "después de la etapa 6" con los 3 textos (1 pedido por búsqueda, no 3). El "antes" es el de la plantilla, tomado una vez.
2. Buscar un producto con campaña activa: se ve el precio de campaña y su nombre; en el carrito el precio sale igual que en la vista previa del servidor.
3. Buscar un producto con un lote vencido: se ve "incluye N vencidas" y pide confirmación como siempre.
4. Buscar un producto sin control de stock y uno con stock 0: el primero se agrega, el segundo avisa "sin stock".
5. Buscar por SKU, por código de barras y por parte del nombre; escribir rápido (se ve solo el último resultado); borrar el texto.
6. Cambiar de sucursal y volver a buscar: el stock es el de esa sucursal.
7. Cortar la red y buscar: no se rompe la pantalla.
8. Pegar un texto de más de 100 caracteres: no queda la lista vacía por validación.

**Estimación:** 1,5 días.

---

## Etapa 7. Revisión de índices, medición final y documentación

Estado: pendiente

**Depende de:** etapa 6. **Avisar a Arturo antes** si hace falta una migración (zona compartida). **Migración:** el umbral se decide con los números de esta etapa (Q7 ✅) y se presenta junto al SQL final.

**Objetivo:** saber con números si la consulta de búsqueda necesita un índice, dejar la medición final escrita y la documentación al día.

**Tareas**
- [ ] Con la base de pruebas local (`TEST_DATABASE_URL`, estándar §4 y §5): sembrar 5.000 y 20.000 productos de una tienda con 1 a 3 variantes, y correr `EXPLAIN (ANALYZE, BUFFERS)` de la consulta de `search-pos-products.data.ts` con un texto común, uno raro y uno sin resultados. Escribirlo como un `*.dbtest.ts` o un script **que corra solo con `bun run test:db`** (nunca un script suelto contra la base real). Anotar tiempos y plan en `planning/measurements.md`.
- [ ] Medir también `getTopProductsByStoreData` con 20.000 órdenes y 60.000 líneas (solo se anota; no se cambia: Fuera de alcance).
- [ ] **Solo si la consulta real de búsqueda (todas las ramas del `OR`: `name`, `description`, `slug`, `sku`, `barcode`) pasa del umbral que el usuario decida con estos números (Q7 ✅; referencia: 50 ms con 5.000 productos):** diseñar el índice **sobre esa consulta completa** (3.2: un `BitmapOr` exige que todas las ramas sean indexables; el operador puede ir calificado como `extensions.gin_trgm_ops` en Supabase; `CREATE EXTENSION` sobre la base compartida con producción necesita permisos y aviso), llevarlo al usuario con el SQL final y, si exige cambiar qué campos busca el POS, preguntar aparte. Con la aprobación, preparar la migración con `prisma migrate status` → `--create-only` → revisar el SQL contra los `@map` reales → `migrate deploy` → `prisma generate` → aplicar también a la base de pruebas (leer que diga `127.0.0.1:54322`) → commitear el archivo el mismo día. Si la medición no lo pide, **no se hace nada** y se deja asentado.
- [ ] `planning/measurements.md`: tabla final "antes / después" de M1 a M6 (M1 es la métrica estable; los milisegundos son orientativos).
- [ ] `agent-os/refactor-log.md`: fila nueva en el historial (carga del POS, qué se reemplazó) y, si corresponde, en el catálogo ("si necesitás cargar los datos de arranque del POS, usá `usePosStartup`").
- [ ] `agent-os/audits/launch-roadmap-2026-11.md`: nota en R-11, R-12, R-16 y R-18 de qué cambió (**hoja de ruta compartida: avisar a Arturo**).
- [ ] `agent-os/specs/2026-11-10-cajas/HALLAZGOS.md` (existe; **zona de cajas: avisar a Horacio**): anotar los hallazgos abiertos (lista de tiendas dice "Crear tienda" si falla la red; `getStoreBranchesAction` pública; ajustes de checkout y medios de pago del detalle de orden solo dueño o `can_manage_branches` (Q9); `getCheckoutSettingsData` escribe al leer; los dos `useIsMobile`; `findUserPosStoresData` no filtra `isEnabled`).

**Criterio de terminado:** `measurements.md` completo; documentación al día; si hubo migración, aplicada a las dos bases y commiteada.

**Tests de la etapa:** si hay migración, un `*.dbtest.ts` que compruebe que la búsqueda devuelve lo mismo (escrito, no corrido). Si no, ninguno.

**Prueba manual (la hace el usuario):** repetir M1 y M4 y confirmar que los números de `measurements.md` se sostienen; probar la búsqueda con el catálogo grande si el usuario tiene uno cargado.

**Estimación:** 0,5 día (1 día con migración).

---

## Etapa 8. Ajustes de checkout para empleados (Q4)

Estado: implementada (2026-12-04), falta la prueba manual del usuario (pasos 1 a 7 de «Prueba manual»; incluye la tienda sin ajustes y el empleado con permiso) y avisar a Arturo antes de mergear
Prueba manual parcial (Horacio, 2026-12-04, como empleado con `can_create_orders`): el aviso de monto mínimo con el botón de confirmar bloqueado funciona (el mínimo se configura en Ajustes de la tienda → Envíos, tarjeta «Límites y envíos») y el cobro anda. Falta: tienda sin ajustes guardados (sin fila nueva en `store_checkout_settings`), cobro sin red, empleado sin permiso, y fiado y pagos múltiples si no se probaron.

**Depende de:** nada. Es independiente de las demás y **las etapas 1 y 2 dependen de ella** (usan `findPosCheckoutSettingsData`). Q8 ✅ opción (i): se mergea con las etapas 4 y 3 antes del 10/12; si la prueba manual con empleado no se puede hacer antes del 8/12, pasa a ir con las 1 y 2. **Avisar a:** Arturo (se deja de usar `getStoreCheckoutSettingsAction` en el POS y los valores por defecto quedan copiados; no se modifica ningún archivo de `features/stores/`) y a quien tome R-15 (toca `pos-checkout-form-content.tsx`). Diseño: spec 4.5.

**Objetivo:** que el empleado con `can_create_orders` reciba los ajustes de checkout de la tienda (monto mínimo, fiado, pagos múltiples, reservas) en el POS y en el diálogo de cobro, sin escribir en la base al leer.

**Tareas**
- [x] `features/sales/data/find-pos-checkout-settings.data.ts` (nuevo): `findPosCheckoutSettingsData(storeId)` con `findUnique` + `CHECKOUT_SETTINGS_SELECT` y `formatCheckoutSettingsRow` (importados de `features/stores/data/get-checkout-settings.data.ts`, sin editarlo); sin fila, la fila por defecto con los valores de `schema.prisma:672-691` (`id: ''`). Sin `upsert` ni `create`.
- [x] `Grep` de `checkoutSettings.id` / `settings.id` en `features/sales/`: confirmar que ningún consumidor del POS usa el `id` (la fila por defecto lo trae vacío). Si alguno lo usa, volver al plan.
  - Verificado en la revisión 4: sin usos. Esta tarea es solo la confirmación final.
- [x] La fila por defecto de `findPosCheckoutSettingsData` es un `CheckoutSettingsRow` ya formateado (números, no `Decimal`), con `storeId` igual al recibido y `id: ''`; el test del dato comprueba `storeId`.
- [x] `features/sales/actions/get-pos-checkout-settings.action.ts` (nuevo): `getPosCheckoutSettingsAction(storeId)` con `actionWrapper`, `requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED)`, `requireStoreAccessForAction(storeId, dbUser.id, 'can_create_orders')` y la lectura. Molde: `features/stores/actions/get-store-checkout-settings.action.ts`. Exportarla de `features/sales/actions/index.ts` solo si el resto se exporta ahí.
- [x] `features/sales/components/checkout-form/pos-checkout-form-content.tsx`: `:55` (import) y `:158` (llamada) pasan a `getPosCheckoutSettingsAction`. Nada más cambia en el efecto.
- [x] `features/sales/components/pos-page-content.tsx`: `:68` (import) y `:156` (llamada) pasan a `getPosCheckoutSettingsAction`.
- [x] `__tests__/features/sales/pos-page-content-sale-event.test.tsx` y `pos-page-content-shortcuts.test.tsx`: el módulo mockeado pasa de `get-store-checkout-settings.action` a `get-pos-checkout-settings.action`.
- [x] **No tocar** `features/stores/actions/get-store-checkout-settings.action.ts`, `getCheckoutSettingsData`, `order-detail-payments-fetcher.tsx` (Q9) ni las pantallas de ajustes.
- [ ] Anotar en la etapa 7 (`HALLAZGOS.md`): el detalle de orden tiene la misma restricción de dueño (Q9) para los ajustes **y para los medios de pago** (`order-detail-payments-fetcher.tsx:32-33`, `can_manage_branches`), y `getCheckoutSettingsData` sigue escribiendo al leer para los demás llamadores.

**Criterio de terminado:** `bunx tsc --noEmit` y `bun lint` sin errores nuevos; los tests de la etapa pasan; el dueño ve exactamente lo de siempre; un empleado con `can_create_orders` ve el aviso de monto mínimo, el fiado y los pagos múltiples si la tienda los tiene habilitados; no se crea ninguna fila al abrir el POS.

**Tests de la etapa** (los escribe `feature-tester`; spec 9, etapa 8)
- `get-pos-checkout-settings.action.test.ts`: **dueño** (recibe la fila), **empleado con `can_create_orders`** (recibe la fila), **empleado sin `can_create_orders`** (`noPermission`, no se lee el dato), **persona de otra tienda** (`notFound`, no se lee el dato), sin sesión, tienda cerrada; se verifica que se llama a `requireStoreAccessForAction` con `'can_create_orders'`.
- `find-pos-checkout-settings.data.test.ts`: con fila y sin fila; sin fila no llama a `upsert` ni `create`.
- `find-pos-checkout-settings.dbtest.ts` (escrito, no corrido): los valores por defecto coinciden con los que crea `getCheckoutSettingsData` y la lectura no deja una fila.
- Diálogo de cobro: con `fiadoEnabled` y `multiplePaymentsEnabled` en `true` se ofrecen fiado y pagos múltiples (si no hay un test montable del diálogo, se cubre en la prueba manual y se anota).
- Siguen pasando: `pos-page-content-sale-event.test.tsx`, `pos-page-content-shortcuts.test.tsx`, y los tests de `__tests__/features/stores/` de ajustes sin cambios.

**Prueba manual (la hace el usuario):**
1. Preparar: una tienda con monto mínimo (por ejemplo 5.000), fiado habilitado y pagos múltiples habilitados; un empleado **con** `can_create_orders` y otro **sin** (el segundo ni siquiera ve la tienda en el POS: confirmarlo).
2. Entrar al POS **como el empleado con permiso**: con un carrito por debajo del mínimo, el diálogo de cobro muestra el aviso de monto mínimo (antes no).
3. Como ese empleado, abrir el cobro: se ofrecen fiado y pagos múltiples (antes no). Cobrar una venta normal en efectivo: sale igual que siempre.
4. Como ese empleado, en la base de una tienda que **nunca guardó ajustes**: abrir el POS y el cobro; funciona con los valores por defecto y no aparece una fila nueva en `store_checkout_settings` (la mira Horacio en la base de pruebas).
5. Como el empleado **sin** permiso (o con la tienda deshabilitada): no puede entrar a vender (sin cambios).
6. Como **dueño**: el POS y el cobro se ven igual que antes; las pantallas de ajustes de la tienda abren y guardan como siempre.
7. Con la red cortada en el POS ya abierto: el cobro en efectivo sigue entrando a la cola, como antes.

**Estimación:** 0,75 día (2 archivos nuevos, 2 llamadas cambiadas, 2 tests de página con un ajuste de una línea, y la prueba con empleado).

---

## Etapa 8b. Medios de pago de la sucursal para empleados (Q10)

Estado: implementada (2026-12-04), falta la prueba manual del usuario (con empleado, ver «Prueba manual») y avisar a Arturo antes de mergear
Prueba manual parcial (Horacio, 2026-12-04, como empleado con `can_create_orders`): los medios de pago de la sucursal se ven bien. Falta: medio apagado por el dueño, error y sin red con «Reintentar», seña por defecto en «Reservar».

**Depende de:** etapa 8 (usa `findPosCheckoutSettingsData`, y las dos tocan `pos-checkout-form-content.tsx`: se mergea después, en un PR aparte). Independiente de las 1 y 2. **Avisar a:** Arturo (el POS deja de usar `getBranchPaymentMethodsAction` y `getMainBranchPaymentMethodsAction` en el cobro; se importan dos datos de `features/stores/data/` y un tipo, sin editarlos; tres claves nuevas en `messages/*.json`) y a quien tome R-15 (toca el checkout y `payment-item.tsx`). Diseño: spec 4.6 y 6.5. Decisión de fallas: Q11 ✅ opción (i).

**Objetivo:** que el empleado con `can_create_orders` reciba en el diálogo de cobro solo los medios de pago habilitados de la sucursal (o de la principal, según el ajuste), igual que el dueño, y que una falla de carga tenga un comportamiento definido.

**Tareas**
- [x] `features/sales/schemas/pos-payment-methods.schema.ts` (nuevo): `getPosPaymentMethodsSchema` con `storeId` y `branchId` requeridos.
- [x] `features/sales/data/find-pos-payment-methods.data.ts` (nuevo): `findPosPaymentMethodsData(storeId, branchId)`: `findPosCheckoutSettingsData(storeId)` → `perBranchPaymentMethods ? getBranchPaymentMethodsData(branchId) : getMainBranchPaymentMethodsData(storeId)` (importados de `features/stores/data/get-branch-payment-methods.data.ts` y `get-main-branch-payment-methods.data.ts`, sin editarlos) → `internalNote: null` en cada fila. Sin escritura.
- [x] `features/sales/actions/get-pos-payment-methods.action.ts` (nuevo): `getPosPaymentMethodsAction(input)` con `actionWrapper<BranchPaymentMethodRow[]>`: `requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED)` → validar con el esquema (`abortEarly: false, stripUnknown: true`) → `requireStoreAccessForAction(storeId, dbUser.id, 'can_create_orders')` → `findActiveStoreBranchData(prisma, branchId, storeId)` (si es `null`, `BRANCH_ERROR_MESSAGES.NOT_FOUND`, sin leer nada) → la lectura → `formatSuccess(BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES.FETCHED, methods)`. Molde: `get-pos-stock-availability.action.ts` y `features/stores/actions/get-branch-payment-methods.action.ts`. Exportar de `features/sales/actions/index.ts` solo si el resto se exporta ahí.
- [x] `features/sales/utils/resolve-pos-methods-load.ts` (nuevo): `resolvePosMethodsLoad` convierte éxito / `hasError` / rechazo en `{ status: 'ready' | 'error' | 'offline', methods }`, con `methods: null` en `error` y en `offline` (spec 4.6, Q11 (i)).
- [x] `features/sales/components/checkout-form/pos-checkout-form-content.tsx`: quitar los imports de `:53-54`; en el efecto de `:153-196` pedir `getPosPaymentMethodsAction({ storeId, branchId })` junto con los ajustes (`Promise.allSettled` o un `catch` por pedido, para que el rechazo de uno no pierda el otro), borrar la rama de `getMainBranchPaymentMethodsAction` (`:167-171`), guardar `methodsStatus` (`loading` al empezar cada pedido, incluido «Reintentar» por `methodsReloadKey`), **aplicar el resultado solo si es el del último pedido** (contador en un `useRef` o `cancelled` en la limpieza del efecto; el efecto hoy no tiene bandera) y dejar `branchPaymentMethods = null` en `error` y `offline` (el resultado de `resolvePosMethodsLoad` trae `methods: null`). Sumar `!(modeRequiresPayment && methodsStatus === 'error')` a `canSubmit` (`:272`). **`loading` NO bloquea `canSubmit`** (como hoy; el servidor valida al cobrar; no «arreglarlo»: trabaría las ventas a la cola con red lenta). La reconciliación de filas de pago (`:176-191`) conserva su regla, **pero lee las filas de `paymentsRef.current` y no de `values.payments`** (revisión 6: el commit `2374d48fc` agregó `paymentsRef` porque la seña por defecto puede re-proponer las filas mientras llega la respuesta; con `values.payments` capturado se pisaría). *(Aclaración de la revisión 8, sin cambiar lo implementado: ajustes y medios salen juntos en `Promise.allSettled`, pero Next despacha las acciones de a una por cliente, así que el servidor los recibe uno detrás del otro; «en paralelo» es solo aparente. La etapa 9 los reemplaza por un solo pedido.)*
- [x] `features/sales/components/checkout-form/steps/checkout-single-step.tsx` (`:306-314`, `:396`): `activeMethods` vacío en `error`; `isLoadingMethods` pasa a depender de `methodsStatus === 'loading'`; pasar `methodsStatus` a `PaymentItem`; **renderizar debajo de `PaymentItem` (fuera del `suffix`) un `Item` global con `role="alert"` y un `Button` global «Reintentar» (`onRetryMethods`) para `error` y para `offline`** (el aviso tiene que verse sin abrir el menú: con `activeMethods` vacío `payment-item.tsx` no renderiza el botón de edición ni el `DropDrawer`, `:94-99`). Texto de `offline` sin afirmar «sin conexión» (spec 6.5).
- [x] `features/sales/components/checkout-form/item-suffixes/payment-item.tsx` (`:71-74`, `:113`): `suffixLabel` usa `tPay('checkout.methodsError')` en `error` en vez de `noPaymentMethodsConfigured` (`:73-74`); `isLoadingMethods` viene de `methodsStatus`. El aviso **no** va en este archivo.
- [x] `features/sales/types/components.ts` (`PaymentItemProps`) y `features/sales/types/checkout-form.types.ts` (`CheckoutSingleStepProps`): sumar `methodsStatus` (`PaymentItemProps` y `CheckoutSingleStepProps`) y `onRetryMethods` (`CheckoutSingleStepProps`).
- [x] `messages/es.json` y `messages/en.json`: `checkout.methodsError`, `checkout.methodsOffline`, `checkout.methodsRetry` (en el espacio de nombres que usa `payment-item.tsx` con `tPay`). `methodsOffline`: «No se pudieron consultar los medios: se muestran todos y se validan al cobrar» (sin decir «sin conexión»).
- [x] Verificar con `Grep` (resultado en la nota del PR): la acción nueva solo llama a los dos datos de lectura (sin `create`, `update`, `upsert`, `delete`) y ningún otro llamador de `pos-checkout-form-content.tsx` depende de `getBranchPaymentMethodsAction`.
- [x] **No tocar** `features/stores/actions/get-branch-payment-methods.action.ts`, `get-main-branch-payment-methods.action.ts`, `getBranchPaymentMethodsData`, `getMainBranchPaymentMethodsData`, `order-detail-payments-fetcher.tsx` (Q9), `getPosOrderContextData` ni `check-payment-methods-allowed.ts`.

**Criterio de terminado:** `bunx tsc --noEmit` y `bun lint` sin errores nuevos; los tests de la etapa pasan; el dueño ve los mismos medios que antes (con la misma sucursal o principal); el empleado con `can_create_orders` ve solo los medios habilitados y los recargos; un medio apagado en la sucursal no aparece; con la acción fallando, el diálogo muestra el estado definido; el servidor sigue siendo la autoridad al cobrar (sin cambios en `createPosOrderAction`).

**Tests de la etapa** (los escribe `feature-tester`; spec 9, etapa 8b)
- `get-pos-payment-methods.action.test.ts`: **dueño** (recibe los medios), **empleado con `can_create_orders`** (los recibe), **empleado sin `can_create_orders`** (`noPermission`, no se busca la sucursal ni se lee el dato), **persona ajena** (`notFound`, no se lee), **sucursal de otra tienda** (`errors.branch.notFound`, no se leen medios), **sin sesión**, **tienda cerrada**, entrada sin `branchId`; se verifica `requireStoreAccessForAction(storeId, userId, 'can_create_orders')` y que `findActiveStoreBranchData` recibe el mismo `storeId`.
- `find-pos-payment-methods.data.test.ts`: por sucursal vs principal según el ajuste; sin fila de ajustes → por sucursal; `internalNote` siempre `null`; sin escrituras.
- `find-pos-payment-methods.dbtest.ts` (escrito, no corrido): dos tiendas, sin cruce de datos; apagar un medio lo saca; coincide con `getPosOrderContextData(...).branchMethods` en los dos valores de `perBranchPaymentMethods`.
- `resolve-pos-methods-load.test.ts`: éxito, éxito con `[]`, `hasError` (`methods: null`), rechazo (`methods: null`).
- Diálogo de cobro: **solo se ofrecen los medios que devuelve la acción** (efectivo y transferencia, sin tarjeta); `error` → sin medios, **el aviso y «Reintentar» visibles sin abrir el menú**, la fila sin «noPaymentMethodsConfigured» y confirmar deshabilitado en modo «Pagado»; rechazo → seis medios, aviso informativo (sin «conexión») visible sin abrir el menú y confirmar habilitado; «Reintentar» vuelve a pedir; **dos «Reintentar» seguidos resueltos en desorden: gana el último**; **en `loading` el confirmar NO está bloqueado**. Si el diálogo no se puede montar en un test, se cubre en la prueba manual y se anota.
- Caso (revisión 6): la reconciliación de filas tras cargar los medios usa las filas vigentes (`paymentsRef`) y no pisa una seña re-propuesta mientras el pedido estaba en curso (si el diálogo no se monta en test, prueba manual 8).
- Siguen pasando: `__tests__/features/stores/branch-payment-methods*.test.ts`, `__tests__/features/sales/branch-payment-methods.pos-integration.test.ts`, `custom-payment-methods.test.ts`, y los de la etapa 8.

**Prueba manual (la hace el usuario; con un empleado):**
1. Preparar: una tienda con dos sucursales; en la sucursal A, efectivo, transferencia y tarjeta habilitados; un empleado **con** `can_create_orders` y **sin** `can_manage_branches`, y otro empleado de **otra tienda**.
2. Como el empleado, abrir el POS en la sucursal A y el cobro: el menú de medios muestra los tres (antes quedaba en «Cargando…»); los recargos configurados aparecen en el total.
3. Como dueño, **apagar la tarjeta** en la sucursal A (pantalla de sucursales); como el empleado, cerrar y reabrir el cobro: **la tarjeta no aparece** (menú de un medio y modo de varios pagos).
4. Como dueño, apagar «medios por sucursal» en los ajustes de pagos: el empleado ve los medios de la sucursal principal; volver a prenderlo y comprobar de nuevo con la sucursal B.
5. Cobrar una venta en efectivo como el empleado: sale igual que siempre.
6. Como dueño, abrir el cobro: los mismos medios que antes de este cambio.
7. Cortar la red y abrir el cobro: se ven los seis medios con el aviso «No se pudieron consultar los medios…», se puede cobrar en efectivo a la cola; al volver la red, «Reintentar» carga la lista real.
8. **Seña por defecto (revisión 6):** con una tienda con seña por defecto, abrir el cobro en «Reservar» como empleado y como dueño: la seña propuesta no se pisa cuando llegan los medios, ni cuando la carga falla (`error` y `offline`), y los recargos no la desordenan.
9. (Opcional, si se puede armar) Quitarle `can_create_orders` al empleado con el POS abierto y abrir el cobro: aviso de error con «Reintentar» y el botón de confirmar deshabilitado.
10. El detalle de una orden como empleado sin `can_manage_branches` sigue igual que antes (Q9, sin cambios).

**Estimación:** 1 día (3 archivos nuevos de servidor, 1 de utilidades, 5 archivos de cliente y de tipos tocados, 3 textos, 5 archivos de test y la prueba con empleado).

---

## Etapa 9a. Servidor de la precarga del cobro: la sección de medios en `getPosStoreDataAction` (Q12 a Q16)

Estado: implementada (2026-12-04), falta la prueba manual del usuario (sin cambio visible: comprobar que el arranque de la etapa 1 no se rompió, ver `reviews/stage-9a-tests-1.md`) y el dbtest nuevo sin correr. Sin llamadores de cliente todavía: la usa la 9b.

**Depende de:** etapa 1 (`getPosStoreDataAction`, el servicio, el esquema y los tipos que se amplían) y 8b (`findPosPaymentMethodsData`, que se reusa sin tocar). Independiente del resto: no cambia nada visible, nadie llama todavía a la sección nueva. **Avisar a:** nadie nuevo (`features/stores/` no se toca y no se importa nada nuevo de él; ver spec 11). Diseño: spec 4.2 y 4.7 (servidor). Motivo: Next despacha las acciones de a una por cliente (`server-actions.md`, «Sequential dispatch on the client»), así que los medios, los ajustes y el número tienen que viajar en **un** pedido.

**Objetivo:** que `getPosStoreDataAction` pueda devolver los medios de pago de una sucursal como una parte más, con el mismo control de acceso y la misma verificación de sucursal que `getPosPaymentMethodsAction`, sin romper las reglas de la etapa 1.

**Tareas**
- [x] Antes de escribir código: leer `node_modules/next/dist/docs/01-app/02-guides/server-actions.md` (sección «Sequential dispatch on the client») y `Grep` de `loadPosStoreSections`, `POS_STORE_SECTION_KEYS` y `getPosStoreDataSchema` para confirmar que solo los usan `get-pos-store-data.action.ts`, `get-pos-startup.service.ts`, `pos-startup-context.tsx` y los tests (spec 4.7).
- [x] `features/sales/data/get-pos-payment-methods-section.data.ts` (nuevo): `getPosPaymentMethodsSectionData(storeId, branchId)`: `findActiveStoreBranchData(prisma, branchId, storeId)`; si es `null`, `throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND)` **sin leer nada**; si no, `findPosPaymentMethodsData(storeId, branchId)`. Sin escritura.
- [x] `features/sales/types/pos-startup.types.ts`: `PosStoreSectionKey` suma `'paymentMethods'`; `PosStoreData` suma `paymentMethods?: PosSection<BranchPaymentMethodRow[]>`.
- [x] `features/sales/schemas/pos-startup.schema.ts`: `POS_STORE_SECTION_KEYS` **sin cambios** (las cuatro: valor por defecto de `sections` y lo que pide el arranque); `POS_STORE_DATA_SECTION_KEYS` (las cuatro + `paymentMethods`) para el `oneOf` de `getPosStoreDataSchema`; campo `branchId: yup.string().nullable().default(null)` **obligatorio solo si `sections` incluye `paymentMethods`** (`.when('sections', …)`). Confirmar con un test que `.when` ve el valor por defecto de `sections`.
- [x] `features/sales/services/get-pos-store-data.service.ts`: `loadPosStoreSections(accessContext, userId, sections, localShiftReference, branchId = null)`; cuando `wants('paymentMethods')` suma una tarea con `Promise.allSettled` → `toSection('paymentMethods', r)` (sin `branchId` la parte sale `{ ok: false }`). No cambia nada de las otras cuatro partes ni del arranque.
- [x] `features/sales/actions/get-pos-store-data.action.ts`: pasa `data.branchId` al servicio; el comentario menciona la parte nueva. El control de acceso (`requireStoreAccessForAction(..., 'can_create_orders')`) **no cambia**.
- [x] `features/sales/utils/to-pos-methods-outcome.ts` (nuevo): `toPosMethodsOutcome(settled)` convierte el resultado de `getPosStoreDataAction` (promesa rechazada, `hasError`, parte `{ ok: true, value }`, parte ausente o `{ ok: false }`) en un `PosMethodsLoadOutcome` para `resolvePosMethodsLoad` (8b, sin modificarlo).
- [x] `features/sales/actions/get-last-sale-number.action.ts`: **solo el comentario** de `:14` («Called client-side by PosSaleNumber», falso desde la etapa 2): pasa a decir que hoy lo lee el arranque (`getPosStoreDataAction`) y que esta acción no tiene llamadores de cliente. No se toca nada más.
- [x] Tests existentes `get-pos-store-data.action.test.ts` y `get-pos-startup.action.test.ts`: solo se suma el `mock.module` del dato nuevo (ver «Tests de la etapa»); ninguna aserción existente cambia.
- [x] **No tocar:** `getPosPaymentMethodsAction` ni `findPosPaymentMethodsData` (8b), `resolve-pos-methods-load.ts`, el arranque (`get-pos-startup.*`), `features/stores/`, `features/cash-registers/`, `prisma/`, `messages/*.json`, ningún archivo de cliente.

**Criterio de terminado:** `bunx tsc --noEmit` y `bun lint` sin errores nuevos; los tests de la etapa pasan y siguen pasando los de la etapa 1 sin cambiar sus aserciones; `getPosStartupAction` y `getPosStoreDataAction` sin `sections` devuelven las mismas cuatro partes de siempre; pedir `['paymentMethods']` con `branchId` devuelve la lista de la 8b; una sucursal de otra tienda da `{ ok: false }` sin leer medios; un empleado sin permiso falla toda la acción.

**Tests de la etapa** (los escribe `feature-tester`; spec 9, etapa 9a)
- Ampliar `get-pos-store-data.action.test.ts`: sin `sections` siguen siendo las cuatro y no se pide `paymentMethods`; clave desconocida rechazada; `['paymentMethods']` con `branchId` trae la lista y solo se lee esa parte; sin `branchId` → error de validación y no se lee nada; con `branchId` y sin la sección se ignora; las tres partes juntas en un pedido; la parte de medios que rechaza (sucursal ajena) da `{ ok: false }` y las otras siguen; empleado sin permiso o ajeno → falla toda la acción sin llamar al dato de medios y el acceso se pide con `storeId`, usuario y `'can_create_orders'`.
- `get-pos-startup.action.test.ts`: el arranque nunca pide `paymentMethods` (solo el `mock.module`).
- `get-pos-payment-methods-section.data.test.ts` (nuevo): sucursal activa de la tienda → la lista; sucursal ajena, archivada o inexistente → `errors.branch.notFound` y ningún medio leído; mismo `storeId` y `branchId` en la verificación; sin escrituras.
- `to-pos-methods-outcome.test.ts` (nuevo): rechazo → `offline`; `hasError` → `error`; `{ ok: true, value: [] }` → `ready` con `[]`; parte ausente o `{ ok: false }` → `error`.
- `pos-startup.dbtest.ts` ampliado (escrito, **no corrido**): la parte coincide con `getPosPaymentMethodsAction`, la sucursal de otra tienda da `{ ok: false }` sin datos ajenos, y coincide con `getPosOrderContextData(...).branchMethods` en los dos valores de `perBranchPaymentMethods`.
- Siguen pasando: `get-pos-payment-methods.action.test.ts`, `find-pos-payment-methods.data.test.ts`, `resolve-pos-methods-load.test.ts`, `get-my-cash-shift*.test.ts`.

**Prueba manual (la hace el usuario):** ninguna visible: no cambia nada en pantalla. Comprobar que `/new-sale` carga y cobra igual que antes (el arranque y el cambio de tienda siguen pidiendo las mismas cuatro partes).

**Estimación:** 0,5 día (2 archivos nuevos de código y 5 tocados, 2 archivos de test nuevos y 3 ampliados).

---

## Etapa 9b. Cliente de la precarga del cobro (Q12 a Q16)

Estado: implementada (2026-12-04), falta la prueba manual del usuario (19 pasos de `reviews/stage-9b-tests-1.md`; los más importantes: cero pedidos al abrir el cobro tras la precarga, el medio apagado por el dueño, la seña por defecto, el efectivo apagado, sin red y la competencia con la búsqueda) y las mediciones de pedidos al abrir el cobro. **Aviso a quien tome R-15 (link de pago):** la 9b toca `pos-page-content.tsx`, `pos-checkout-footer.tsx`, `types/components.ts` y el diálogo de cobro. **Aviso a Arturo:** cambia de dónde se leen medios y ajustes, sin editar `features/stores/`.

**Depende de:** 9a (la sección de medios), 2 (`PosStartupProvider` y `storeData`), 3 (`useDeferredReady`) y 8b (los estados `loading`/`ready`/`error`/`offline` y el efecto de medios que se reemplaza). En el orden de merge va **después de la 5** solo porque comparte `pos-page-content.tsx` y sus tests de página (la 9b **no** reusa la inactividad ni el montaje a demanda de la 5: usa su propia segunda instancia de `useDeferredReady`). Sin servidor, sin esquema, sin textos. **Avisar a:** quien tome R-15 (toca `pos-checkout-form-content.tsx`, `pos-page-content.tsx` y `pos-checkout-footer.tsx`, los mismos archivos del link de pago) y Arturo (el POS deja de pedir los medios y los ajustes cada vez que se abre el cobro y los refresca cada 10 minutos; **no se edita nada de `features/stores/`**). Diseño: spec 4.7, 6.6 y 8.1. Requisito 14.

**Objetivo:** que el diálogo de cobro abra **sin pedir nada**: los medios de pago se precargan una vez en inactividad, se reusan, y medios, ajustes y número se refrescan juntos en un solo pedido; la carga la dispara el manejador que abre el cobro (y la intención sobre el botón), no un efecto del diálogo.

**Tareas**
- [x] Antes de escribir código: `Grep` de `getLastSaleNumberAction`, `getPosCheckoutSettingsAction` y `getPosPaymentMethodsAction` en `features/` y `app/` para confirmar que el diálogo (`pos-checkout-form-content.tsx`) es su único llamador de cliente; `Grep` de `openDialog` para confirmar que `handleCheckout` (`pos-page-content.tsx:276`) es el único camino que abre este cobro (botón y atajo `C`); confirmar que `setValues` de `usePosCheckoutContext` es estable (`useCallback` sin dependencias en `create-multi-step-form-provider.tsx`) y que `Button` pasa `onPointerEnter` y `onFocus` al DOM; `Grep` de `PosPageContentBody` en `__tests__/` para la lista de tests de página.
- [x] `features/sales/constants/pos.ts`: `POS_CHECKOUT_DATA_MAX_AGE_MS = 10 * 60 * 1000`.
- [x] `features/sales/utils/is-pos-checkout-data-stale.ts`: `isPosCheckoutDataStale(loadedAt, now)`: `null` → `false`; si no, `now - loadedAt > POS_CHECKOUT_DATA_MAX_AGE_MS` (estricto).
- [x] `features/sales/utils/reconcile-payment-rows.ts`: `reconcilePaymentRows(rows, methods, fiadoEnabled)`: el cuerpo del bloque de `pos-checkout-form-content.tsx:179-195` (`resolvePaymentMethods`, `paymentMethodKey`, `paymentRowMethod`) sin cambiar la regla; devuelve las filas nuevas o `null`; no muta, no agrega ni quita filas, no toca montos.
- [x] `features/sales/hooks/use-reconcile-payment-rows.ts`: `useReconcilePaymentRows(methods, fiadoEnabled)`: lee `usePosCheckoutContext()` y corre `reconcilePaymentRows(values.payments, …)` en un efecto con dependencias `[methods, fiadoEnabled, values.payments, setValues]` (idempotente: con las filas ya ofrecidas no escribe). Sin `paymentsRef` (spec 4.7, punto 4).
- [x] `features/sales/types/pos-payment-methods.types.ts`: `PosPaymentMethodsState`, `PosPaymentMethodsContextValue` (con `ensureFresh(reason?)` y `reload`) y `PosCheckoutFreshReason` (spec 4.7).
- [x] `features/sales/types/pos-startup.types.ts` y `features/sales/context/pos-startup-context.tsx`: `reloadSections` acepta un `branchId` opcional, lo pasa a `getPosStoreDataAction` y **devuelve** `PromiseSettledResult<ServerResponse<PosStoreData>> | null` (`reloadBranches` y `refreshSaleNumber` lo ignoran y siguen igual); `refreshCheckoutData({ storeId, branchId, withCheckoutData })`: un solo pedido (`['paymentMethods']` o `['paymentMethods', 'checkoutSettings', 'nextSaleNumber']`), aplica ajustes y número al estado (una parte que falla conserva la anterior), devuelve `toPosMethodsOutcome(settled)` o `null` si `storeId` no es el de `storeData`, y no toca `shiftSeed`.
- [x] `features/sales/context/pos-payment-methods-context.tsx`: `PosPaymentMethodsProvider`: clave solo si `storeData.storeId === storeId`, `status === 'ready'` y la sucursal está en `storeData.branches`; `load('blocking' | 'quiet', withCheckoutData)` con `refreshCheckoutData` y `resolvePosMethodsLoad`; **`inFlightRef` se limpia en cada respuesta, antes de cualquier `return`** (también la descartada y la silenciosa que no se publica); `requestIfMissing` (pide si no hay pedido en vuelo para la clave y el estado es de otra clave **o** `loading`); `ensureFresh(reason)` y `reload` con identidad estable (leen `keyRef`); precarga con `useDeferredReady(!!storeId && !!branchId)` (segunda instancia propia); una actualización silenciosa que falla **no degrada** una lista `ready` (Q16 ✅), un bloqueante sí; lectura derivada (otra clave o sin clave = `loading`); limpieza al pasar la clave a `null` y al desmontar. `ensureFresh` **nunca espera** y `'intent'` no reintenta `error`/`offline`.
- [x] `features/sales/hooks/use-pos-payment-methods.ts`: lee el contexto (lanza fuera del proveedor, como `usePosStartup`).
- [x] `features/sales/hooks/use-pos-checkout-data.ts`: `usePosCheckoutData(storeId)` → `{ checkoutSettings, orderNumber, branchPaymentMethods, methodsStatus, reloadMethods }`: **solo lectura, sin efectos ni pedidos**; ajustes y número de `usePosStartup().storeData` solo si es de esa tienda; `reloadMethods` es el `reload` del proveedor.
- [x] `features/sales/components/pos-page.tsx`: `PosPaymentMethodsProvider` entre `PosStartupProvider` y `PosCheckoutProvider`.
- [x] `features/sales/components/checkout-form/pos-checkout-form-content.tsx`: borrar `orderNumber`, `branchPaymentMethods`, `checkoutSettings`, `methodsReloadKey`, `methodsStatus`, `methodsRequestRef`, el efecto del número (`:145-152`), el efecto de ajustes y medios (`:154-200`) y los imports que dejan de usarse; usar `usePosCheckoutData(storeId)`; `:439` (rechazo de un medio) y `:576` («Reintentar») llaman `reloadMethods`; llamar `useReconcilePaymentRows(branchPaymentMethods, checkoutSettings?.fiadoEnabled)`. `paymentsRef` queda (lo usan `handleComplete` y `:431`). **No** tocar `canSubmit` (`loading` no bloquea; `error` sí), `handleComplete`, `queueSale` ni la vista de confirmación.
- [x] `features/sales/components/pos-page-content.tsx`: `const { ensureFresh } = usePosPaymentMethods()`; en `handleCheckout` (`:250-285`), **una línea** `ensureFresh('open')` justo después de `openDialog()` (`:276`) y antes de `pricing.refresh()`; `ensureFresh` suma a la lista de dependencias del `useCallback`; pasa `onCheckoutIntent={() => ensureFresh('intent')}` a `PosCheckoutFooter` (`:554`). **Nada más cambia en el archivo** (ni `onSuccess` ni `fetchNextSaleNumber`).
- [x] `features/sales/components/pos-checkout-footer.tsx` y `features/sales/types/components.ts` (`PosCheckoutFooterProps`, `:99`): `onCheckoutIntent?: () => void`, pasado a `onPointerEnter` y `onFocus` del `Button` de «Cobrar» (`:139-146`).
- [x] Fixtures: cinco tests que arman un `PosStartupContext.Provider` literal suman `refreshCheckoutData: async () => null` (`__tests__/features/sales/pos-cash-shift-branch-and-scan.test.tsx`, `pos-page-content-lazy-mount.test.tsx`, `pos-page-content-sale-event.test.tsx`, `pos-page-content-shortcuts.test.tsx`, `use-pos-selection-sync.test.tsx`); los tests de página (`pos-page-content-lazy-mount`, `-sale-event`, `-shortcuts`, `-store-change` y los que encuentre el `Grep`) mockean `@/features/sales/hooks/use-pos-payment-methods` con `ensureFresh` y `reload` falsos (el hook lanza fuera del proveedor).
- [x] Verificar con `Grep` que `pos-checkout-form-content.tsx` ya no importa ninguna acción de medios, ajustes ni número, que `ensureFresh` no se llama desde ningún efecto (solo desde `handleCheckout` y el pie), y que el número sigue subiendo tras cada cobro: `onSuccess` de `pos-page-content.tsx` (`fetchNextSaleNumber()`) queda como está.
- [x] Documentación: una línea en el catálogo de `agent-os/refactor-log.md` («medios, ajustes y número de venta del cobro: `usePosCheckoutData`; reconciliar filas de pago: `useReconcilePaymentRows`»); si la etapa 7 todavía no escribió su fila, va en la misma.
- [x] **No tocar:** `pos-checkout-form-dialog.tsx`, `checkout-single-step.tsx`, `payment-item.tsx`, `use-deposit-prefill.ts`, `calculate-deposit-prefill.ts`, `resolve-pos-methods-load.ts`, `use-deferred-ready.ts`, `pos-lazy-dialogs.tsx`, `getPosPaymentMethodsAction`, ninguna acción ni dato de servidor, `features/stores/`, `features/cash-registers/`, `prisma/`, `messages/*.json`. No borrar `getPosCheckoutSettingsAction`, `getLastSaleNumberAction` ni `getPosPaymentMethodsAction` (quedan sin llamadores de cliente; limpieza aparte).

**Criterio de terminado:** `bunx tsc --noEmit` y `bun lint` sin errores nuevos; los tests de la etapa pasan y siguen pasando los de 8b (`checkout-methods-status.test.tsx`, `resolve-pos-methods-load.test.ts`) y los de página; en `bun run build` + `bun start`, con la precarga ya hecha, abrir el cobro hace **0 pedidos** en Network y cerrarlo y reabrirlo también; la precarga y cada refresco son **un solo** pedido; cambiar de sucursal o de tienda pide los medios de nuevo y **nunca** con la combinación de tienda nueva y sucursal vieja; los estados `loading`, `error` y `offline` de 8b se ven y se comportan igual (`loading` no bloquea confirmar); un medio apagado no queda en la fila de pago aunque el re-precio de `handleCheckout` termine después; la seña por defecto no se pisa; el número de venta sube tras cada cobro.

**Tests de la etapa** (los escribe `feature-tester`; spec 9, etapa 9b; sin `*.dbtest.ts` nuevos)
- `pos-payment-methods-context.test.tsx`: no pide antes de `ready`, sin sucursal ni con la tienda en `loading`; una vez con `ready`; **clave solo con sucursal de esa tienda** (tienda nueva con sucursal vieja: cero llamadas con la combinación mezclada); `ensureFresh` con pedido en vuelo no duplica; antes de la inactividad lanza el pedido y la inactividad no lo repite; **`loading` sin pedido en vuelo se recupera y `inFlightRef` se limpia en cada respuesta (también la descartada y la silenciosa)**; menos de 10 minutos no pide, más de 10 pide una vez **sin pasar por `loading`** y con ajustes y número, a los 10 justos no; `ready` fresco con ajustes o número faltantes pide con ellos; `error`/`offline` se reintentan en silencio con ajustes y número y se recuperan; `'intent'` no reintenta `error`/`offline`; el refresco silencioso que falla conserva la lista y un bloqueante que falla no; cambio de sucursal y de tienda pide de inmediato, nunca expone la otra clave y descarta la respuesta vieja en los dos órdenes; `reload` conserva la lista y gana el último de dos; clave `null` o desmontaje con un pedido en vuelo no publica.
- `use-pos-checkout-data.test.tsx`: ajustes y número del arranque sin ninguna llamada a acciones; `storeData` de otra tienda no se lee; `methods`/`status` del proveedor; `reloadMethods` es el `reload`.
- **`use-reconcile-payment-rows.test.tsx`** (`PosCheckoutProvider` real junto con `useDepositPrefill`): efectivo apagado al montar (cambia el medio, no el monto), seña en «Reservar» sin cambio de monto ni escrituras de más, **escritura tardía con la fila vieja (el `.then` de `handleCheckout`) → se corrige sola**, lista nueva por un refresco, `fiadoEnabled`, `methods` en `null`, idempotencia sin lazo, y el caso residual documentado (lista nueva y cambio de total en el mismo render: converge el medio).
- `reconcile-payment-rows.test.ts` e `is-pos-checkout-data-stale.test.ts` (los casos de spec 9).
- Ampliar `pos-startup-context.test.tsx`: `refreshCheckoutData` con y sin `withCheckoutData` (secciones y `branchId` del pedido), devuelve el resultado de los medios (también el rechazo), mantiene el resto del estado, una parte que falla conserva la anterior, descarta ajustes y número si la tienda cambió (los medios igual se devuelven), `storeId` ajeno → `null` sin pedido, no pone el turno en `pending`; `reloadBranches` y `refreshSaleNumber` siguen igual.
- Tests de página: el atajo `C` abre el cobro y llama `ensureFresh('open')` una vez (`pos-page-content-shortcuts.test.tsx`); `pos-checkout-footer-intent.test.tsx` (nuevo): `onPointerEnter` y `onFocus` de «Cobrar» llaman `onCheckoutIntent`, deshabilitado no, sin la prop no falla.
- Si el contenido del diálogo se puede montar: cero llamadas con datos precargados; si no se puede, lo cubren los tests de arriba y se anota.
- Siguen pasando: `checkout-methods-status.test.tsx`, `resolve-pos-methods-load.test.ts`, `get-pos-payment-methods.action.test.ts`, `get-pos-checkout-settings.action.test.ts`, `use-deferred-ready.test.ts`, `use-deposit-prefill.test.tsx`, `use-my-cash-shift-seed.test.tsx` y los de página de las etapas 2, 5 y 8.

**Prueba manual (la hace el usuario; con `bun run build` + `bun start`, DevTools → Network, filtro «Fetch/XHR», «Disable cache»):**
1. Entrar a `/new-sale`, esperar unos segundos (la precarga corre en inactividad) y ver en Network **un** pedido de medios de pago (no tres). Después abrir el cobro con el botón: **0 pedidos nuevos**, y los medios, los ajustes (monto mínimo, fiado, pagos múltiples) y el número de venta se ven al instante, sin «Cargando…».
2. Cerrar el cobro (Esc) y reabrirlo dos veces, una de ellas con el atajo `C`: **0 pedidos** cada vez.
3. Abrir el cobro **apenas** carga la pantalla (antes de los pedidos diferidos): se ve «Cargando…» un instante y hay **un solo** pedido de medios, no dos.
4. Cambiar de sucursal (si el modo de caja lo permite, sin turno abierto): pide los medios de nuevo (un pedido). Abrir el cobro: ve los de la sucursal nueva. **Cambiar de tienda** (con el carrito vacío): en Network aparece el pedido de la tienda nueva (arranque de la tienda) y **después** uno de medios con la sucursal de la tienda nueva; **nunca** uno de medios antes de que llegue la tienda; el cobro no pide nada.
5. **Frescura (Q12):** como dueño apagar un medio (por ejemplo tarjeta) en la sucursal. En el POS, **sin recargar**: abrir el cobro antes de los 10 minutos y ver que la tarjeta sigue (es lo esperado). Pasados 10 minutos desde la última carga, abrir el cobro: abre al instante con la tarjeta todavía, aparece **un** pedido en segundo plano (medios, ajustes y número juntos) y, al llegar, la tarjeta desaparece del menú sin parpadeo ni «Cargando…». Variante por intención: pasados los 10 minutos, **solo pasar el mouse** por «Cobrar» (sin hacer clic): el pedido sale ahí; al hacer clic no sale otro. (Para no esperar, el implementador puede dejar la constante en 1 minuto **solo mientras prueba**; no se commitea.)
6. **Rechazo:** con la tarjeta todavía en el menú (antes de los 10 minutos), cobrar con tarjeta: el servidor rechaza, el diálogo vuelve a pedir (aparece «Cargando…» un instante, **un** pedido) y la tarjeta desaparece; la fila de pago que la usaba pasa al primer medio ofrecido.
7. **Sin red:** (a) con DevTools → Offline antes de entrar (o bloqueando la acción): abrir el cobro muestra los seis medios con el aviso «No se pudieron consultar los medios…» y «Reintentar»; volver la red y abrir el cobro de nuevo: el aviso desaparece solo y quedan los medios reales (y los ajustes y el número se refrescan). Pasar el mouse por «Cobrar» con la red cortada **no** dispara pedidos. (b) Con la lista ya cargada, cortar la red y abrir el cobro pasados 10 minutos: se ve la **última lista real**, sin aviso, y cobrar en efectivo entra a la cola.
8. **Seña por defecto:** con una tienda con seña por defecto, abrir el cobro en «Reservar»: la seña propuesta no cambia al abrir (con la precarga hecha) ni después de apagar un medio y volver a abrir; si la fila usaba el medio apagado, cambia el medio y **no** el monto.
9. **Efectivo apagado y fila de apertura (hallazgo 1):** como dueño apagar **efectivo** en la sucursal y esperar el refresco (o forzarlo con el rechazo); con el carrito con productos, abrir el cobro: la fila de pago **no** queda en efectivo (pasa al primer medio ofrecido) aunque el re-precio de la apertura termine después; confirmar un cobro con ese medio funciona.
10. **Fila con un medio apagado al reabrir:** dejar una fila con tarjeta, cerrar el cobro sin cobrar, apagar la tarjeta (dueño), esperar el refresco y reabrir: la fila pasa al primer medio ofrecido.
11. **Número de venta:** cobrar una venta (efectivo): el número del header y el del cobro siguiente **suben** (sin recargar). Con la red cortada, cobrar a la cola: el número no sube (es lo esperado, Q15).
12. **Competencia en la fila de acciones (D27):** recién cargada la pantalla, escribir una búsqueda mientras el pedido de medios de la precarga está en vuelo (Network): anotar cuánto espera el primer resultado frente a una búsqueda sin precarga en curso. Si molesta, se avisa para mover la precarga detrás de los widgets.
13. **Empleado con `can_create_orders` sin `can_manage_branches`:** repetir 1 y 2 (medios y ajustes sin pedidos al abrir) y confirmar que ve solo los medios habilitados.
14. Anotar en `planning/measurements.md` la cantidad de pedidos al abrir el cobro: antes 3, después 0; y la cantidad de pedidos de la precarga: 1.

**Estimación:** 1 día (7 archivos nuevos de código y 8 tocados: 15 en total, en el tope; más fixtures, 6 archivos de test nuevos y 2 ampliados, y una prueba manual con red y con empleado).

---

## Estimación total

| Orden de merge | Etapa | Días | Se mergea |
|---|---|---|---|
| 1 | 4. `PrivateShell` en paralelo | 0,75 | antes del 10/12 |
| 2 | 3. Widgets diferidos y `loading.tsx` | 0,75 | antes del 10/12 |
| 2 (o con 1 y 2, según Q8) | 8. Ajustes de checkout para empleados (Q4) | 0,75 | antes del 10/12 si Q8 (i) (recomendado); si no, antes que las 1 y 2 |
| 2b (PR aparte, después de la 8) | 8b. Medios de pago de la sucursal para empleados (Q10) | 1 | junto con la 8 si Q8 (i); si no, antes que las 1 y 2 |
| 3 (PR aparte, revertible) | 1. Servidor del arranque | 1,25 | antes del 10/12 solo si la prueba manual en una tienda "Obligatorio" se hace antes del 8/12 (Q5); si no, después del lanzamiento |
| 3 (mismo PR) | 2. Cliente del arranque | 3 | ídem |
| 4 | 5. Diálogos a demanda | 1 | después del lanzamiento |
| 5 | 6. Búsqueda unificada | 1,5 | después del lanzamiento, o antes si la búsqueda se siente lenta |
| 6 | 7. Índices y documentación | 0,5 a 1 | al final |
| 7 (PR aparte, después de la 1 y la 8b) | 9a. Servidor de la precarga del cobro: la sección de medios | 0,5 | después del lanzamiento (depende de la 1, que va en el PR de la 2) |
| 8 (PR aparte, después de la 9a, la 2, la 3, la 8b y la 5) | 9b. Cliente de la precarga del cobro (Q12 a Q16) | 1 | después del lanzamiento |
| | **Total** | **12 a 12,5** | |

**Supuestos:**
- Los días incluyen escribir, la revisión de código, los tests y los arreglos de revisión, pero no la espera de la prueba manual del usuario ni de las respuestas a Q1 a Q7.
- Unos 4 días productivos por semana (hoja de ruta): ~3 semanas calendario para todo; ~2 semanas para las etapas 4, 3, 8, 8b, 1 y 2.
- La etapa 2 puede crecer medio día más si los tests de página que se reescriben (`pos-page-content-*.test.tsx`) resultan más acoplados de lo que se ve.
- Sin migración. Con migración, +0,5 día y aviso a Arturo.
- La etapa 8b (Q10) suma 1 día: el servidor es chico (como la 8), pero el diálogo de cobro gana un estado de falla en cuatro archivos de cliente y tres textos, y la prueba manual necesita un empleado y apagar un medio en la sucursal. Si el diálogo no se puede montar en un test, el día no cambia (la cobertura pasa a la prueba manual).
- La etapa 8 (Q4) suma 0,75 día; la etapa 1 queda en 1,25 porque la parte de ajustes ya no tiene rama de dueño pero suma un caso de test de empleado.
- Las etapas 4 y 3 son independientes entre sí y de la 2: se pueden hacer primero para sacar una mejora temprana de bajo riesgo.
- La etapa 9 (Q12 a Q16) suma 1,5 días, partida en 9a (0,5: servidor, una sección más de `getPosStoreDataAction`, sin cambios visibles) y 9b (1: cliente): un proveedor con una pequeña máquina de estados (pedido en vuelo, descarte de respuestas viejas, refresco silencioso, recuperación de un estado trabado), un hook de reconciliación probado con el `PosCheckoutProvider` real, una sección más en el arranque, `ensureFresh` desde el manejador que abre el cobro y la intención sobre «Cobrar», y una prueba manual con red cortada y con empleado. Se partió porque, con el pedido único, la etapa llegaba a unos 22 archivos de código, más que el tope de 15. Si el contenido del diálogo no se puede montar en un test, el día no cambia (lo cubren el hook de reconciliación y los hooks de lectura). Q14, Q15 y Q16 ya están decididas (opción (i)): no cambian la estimación.

**Etapas mínimas por hito** (ver spec 11): para el lanzamiento (14 al 18/12), las etapas 4 y 3 (y la 8 y la 8b si Q8 se resuelve por (i); la 8b depende de la 8); las 1 y 2 solo si la prueba manual se hace antes del 8/12 (sin la 2, la 1 sola no cambia nada visible). Las 5 a 7 después, y la 9a y la 9b después de la 1, la 2, la 3, la 8b y la 5 (no son requisito de ningún hito). Cómo se revierte el PR de 1 y 2: `git revert` del commit de merge (`git revert -m 1 <commit>`) o del squash.
