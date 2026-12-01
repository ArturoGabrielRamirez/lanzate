# Revisión del plan, vuelta 2

Trabajo: POS /new-sale, carga inicial rápida y búsqueda unificada. Revisado `spec.md` (con «Cambios por revisión 1»), `tasks.md` y `planning/requirements.md` contra el código de `perf/pos-new-sale-fast-load`.

## 1. Resultado

**BLOQUEADO** por 1 hallazgo `importante` nuevo (el `try/catch` de `resolvePosStoreAccess` contradice la regla que el propio spec escribe). Los 13 hallazgos de la vuelta 1 están resueltos. Lo demás son menores.

## 2. Verificación de los 13 hallazgos anteriores

| # | Tema | Estado | Evidencia |
|---|---|---|---|
| 1 | Arranque con tienda deshabilitada | Resuelto en el diseño, con un defecto nuevo (hallazgo A) | 4.1, fila de la sección 8, tests de etapa 1. `find-user-pos-stores.data.ts:13-28` no filtra `isEnabled` y `require-store-access.service.ts:121` la rechaza: el problema era real y el recorrido en orden lo cubre |
| 2 | Semilla del turno | Resuelto | Tabla de 6.1 con 7 filas, `seedKey`, ref por tienda, descarte por `storeId`, `refresh`/`setLocalShift` sin semilla. Coincide con `use-my-cash-shift.ts:155-168`. Caso `REQUIRED` + cambio de tienda fallido: la fila 5 abre la puerta (`is-cash-shift-sale-gate-pending.ts:16`) |
| 3 | Q3 y "rige la recomendación" | Resuelto | `tasks.md:13` y 10: Q1 a Q4 son condición de entrada; Q3 por defecto = literal del requisito 4 |
| 4 | Índice | Resuelto | 3.2 ya no trae SQL; `build-product-where.ts:44-52` confirma las 5 ramas del `OR` |
| 5 | Búsqueda: acceso y `max(100)` | Resuelto con un matiz (hallazgo C) | 4.3: sin `max` en Yup, truncado en el servicio, lista vacía por defecto (Q6), `rawBranchStock` con el filtro de `get-products.data.ts:92-95` y un test por caso |
| 6 | Test de cambio de tienda con carrito | Resuelto | Etapa 2 de `tasks.md` y 9 |
| 7 | Estimación y orden de merge | Resuelto | 4, 3, luego 1+2 en un PR revertible; etapa 2 a 3 días; cómo revertir |
| 8 | `PrivateShell` | Resuelto | `proxy.ts:102` redirige sin sesión (verificado); sin meta numérica en M5 |
| 9 | `Decimal` / `SerializedBranch` | Resuelto | `get-pos-store-branches.data.ts` con `select` de cinco campos. Verifiqué que `isMain`, `supportsDelivery` y `supportsPickup` existen en `Branch` (`schema.prisma:571-573`), que el orden `createdAt asc` y el `where` son los de `getStoreBranchesData`, y que el resultado ya es un `PosBranch` (`pos.types.ts:43-49`) |
| 10 | Hook de Top productos | Resuelto | `.catch(() => null)` y segundo `useIsMobile` con alias en la etapa 3 |
| 11 | Cosas no pedidas | Resuelto | Sin precarga del chunk ni `initialStartup`; zonas ajenas con las notas de la etapa 7 |
| 12 | Referencias | Resuelto en lo importante | `pos-page-content.tsx:455`, `use-my-cash-shift.ts:23/44/155-168`, `is-cash-shift-sale-gate-pending.ts` en `cash-registers/utils/`: correctos. Quedan dos desfases chicos (menor F) |
| 13 | Medición | Resuelto | Solo al cerrar las etapas 2, 3, 4, 6 y 7; M1 como métrica estable |

## 3. Cobertura de requisitos

| Requisito | Spec | Etapa | Estado |
|---|---|---|---|
| Alcance: sin réplica local | 1, 12 | todas | cubierto |
| Una sola llamada de arranque | 4.1, 4.2 | 1 | cubierto (usa `allSettled`, decisión D2) |
| Req. 1 acción con `actionWrapper`, auth y acceso | 4.1, 4.2, 7 | 1 | cubierto, ver A |
| Req. 2 contexto que reemplaza los pedidos | 6.1, 5 | 2 | cubierto |
| Sin duplicados | 2, 6.1 | 2 | cubierto |
| Req. 3 cambio de tienda pide solo lo dependiente | 4.2, 6.1 | 2 | cubierto |
| Req. 4 widgets diferidos y recarga tras venta | 5 (etapa 3), Q3 | 3 | cubierto; Q3 por defecto = literal del requisito |
| Req. 5 `PrivateShell` en paralelo | 6.3 | 4 | cubierto |
| Req. 6 `loading.tsx` con globales | 6.3 | 3 | cubierto |
| Diálogos a demanda | 6.4 | 5 | cubierto |
| Req. 7 búsqueda unificada y hook | 4.3 | 6 | cubierto |
| Índices verificados | 3.2 | 7 | cubierto |
| No cambia lo que se cobra | 5 | todas | cubierto |
| Offline no empeora | 8 | 2 | cubierto |
| Medir antes y después | tasks "Cómo se mide" | 4 y siguientes | cubierto |
| Req. 8 tests (incluido cambio de tienda con carrito) | 9 | cada etapa | cubierto |
| Req. 9 textos es/en | 6.2 | n/a | ninguno nuevo |
| Req. 10 sin esquema salvo índice | 3 | 7 | cubierto |
| Req. 11 documentación | 11, etapa 7 | 7 | cubierto |

No hay contradicciones con decisiones del usuario: lo que difiere de hoy (acceso en la búsqueda, truncado, recarga de Top productos, número de venta del header) está como pregunta o como cambio consciente.

## 4. Hallazgos

### Importante

**A. importante: `resolvePosStoreAccess` atrapa todos los errores, no solo los de acceso.**
- `spec.md` 4.1 (párrafo "Un fallo de acceso...") y `tasks.md` etapa 1, tarea de `get-pos-store-data.service.ts`.
- El spec dice que `resolvePosStoreAccess` "envuelve `requireStoreAccessForAction` en `try/catch` y devuelve el contexto o `null`", y en la misma sección que "un error que no es de acceso (falla de Prisma) sí hace fallar la acción entera". Las dos frases no pueden cumplirse a la vez con un `catch` sin filtro. `requireStoreAccessForAction` (`require-store-access.service.ts:87-94`) lanza `Error` con `STORE_ERROR_MESSAGES.NOT_FOUND/DISABLED/NO_PERMISSION/CLOSED` para acceso, pero también propaga cualquier excepción de `prisma.store.findFirst` (`get-store-access-context.data.ts:97`). Con el `catch` sin filtro, una caída de la base se convierte en "ninguna tienda dio acceso": `dataError: true` y turno `result: null`, en vez de `startup = 'error'`. El efecto práctico es que una falla transitoria de base muestra la lista de tiendas con la elegida vacía, sin turno, y en modo `REQUIRED` abre la puerta sin saber el turno (hoy un fallo de `getMyCashShiftAction` también abre la puerta, pero ahí no se esconde detrás de un estado de "sin acceso"). Además ningún test lo cubre.
- Propone: `resolvePosStoreAccess` solo devuelve `null` si el mensaje del error es uno de los cuatro de acceso (`STORE_ERROR_MESSAGES`); cualquier otro se relanza. Agregar un caso a los tests de etapa 1: un error de Prisma en el chequeo de acceso hace fallar la acción.

### Menores

**B. menor: el arranque pisa la tienda recordada cuando salta a otra.** `spec.md` 4.1 y 6.1 paso 5; `pos-store-memory.ts:25`. Si la recordada está deshabilitada y el servidor usa la siguiente, el cliente ejecuta `rememberPosStoreId` con la nueva y la recordada se pierde para siempre, aunque la tienda se rehabilite al día siguiente. También se recuerda la candidata inaccesible en el caso `dataError`. Propone: no llamar a `rememberPosStoreId` cuando el cambio vino del arranque sino solo cuando la persona elige (como hoy, donde solo se recuerda lo elegido o lo que resolvió `pickPosStore`), y dejar el criterio escrito en 6.1.

**C. menor: el truncado a 100 caracteres cambia el resultado de un texto largo, y no dice cómo se corta.** `spec.md` 4.3, tabla de 8, `tasks.md` etapa 6.
- Hoy un texto de más de 100 caracteres se busca entero (`use-pos-product-search.ts:39`, sin límite en `getProductsAction`) y casi seguro no da resultados; con el truncado busca un prefijo y puede devolver productos. Es lo que el spec quiere, pero la sección "Qué se conserva" dice "los cinco campos de búsqueda" sin mencionar que ese caso cambia. Además hay que decidir el orden: `trim()` (Yup) → corte a 100 → un corte puede dejar un espacio al final o partir un par sustituto (emoji), que cambiaría el `ILIKE`.
- Propone: anotar el cambio en "Qué cambia a propósito", cortar y volver a recortar espacios (`slice(0, 100).trimEnd()`), y sumar ese caso al test del servicio.

**D. menor: la tabla de permisos (sección 7) dice "cualquier acceso" para la parte `cashShift`, pero se pide con `can_create_orders`.** `spec.md` sección 7, `4.2` Permisos. `getPosStoreDataAction` exige `can_create_orders` a todo el que la llama y reutiliza ese contexto para el turno; `getMyCashShiftAction` (`get-my-cash-shift.action.ts:41`) pide solo acceso. Es consistente en la práctica (la lista de tiendas del POS ya exige `can_create_orders`) y los `refresh` siguen yendo a la acción vieja. Propone: aclarar en la fila de 7 que por el camino del arranque exige `can_create_orders` y que el `refresh` conserva la regla vieja.

**E. menor: el cambio de tienda deja la puerta `REQUIRED` esperando a la parte más lenta, no solo al turno.** `spec.md` 6.1 (tabla fila 1) y 8 (fila "Una parte lenta..."). Hoy la puerta espera `getMyCashShiftAction` sola; con `getPosStoreDataAction` espera el máximo de sucursales, ajustes (con su `upsert`), número de venta y turno. Ya está anotado como riesgo medido por la etapa 1, pero la etapa 2 no tiene M-métrica específica para el cambio de tienda. Propone: sumar a M3 una pasada "cambio de tienda" en modo `REQUIRED` en la prueba manual de la etapa 2 (hoy el punto 3 mira solo cuántos pedidos).

**F. menor: referencias `archivo:línea` con pequeños desfases.** `spec.md` 4.1 cita `localCashShiftReferenceSchema` en `:53` y está en `offline-cash-shift-operation.schema.ts:55` (además el esquema es `.required()`: el `.nullable().default(null)` encadenado después funciona en Yup 1.x, pero el implementador debe confirmarlo con un test de entrada nula). La tabla de 5 cita el cuerpo de `getMyCashShiftAction` en `:36-60` y es `:38-65` (la envoltura de `actionWrapper` incluida). `requestRef` de `use-my-cash-shift.ts` está en `:111`, no `:112`. Propone corregirlas.

**G. menor (simplicidad): la comprobación `!isSaleGatePending` de la bandera de la etapa 3 es redundante.** `pos-page-content.tsx:455-475`: `PosTopProducts` y `PosLastOrders` ya se renderizan solo en la rama donde `isSaleGatePending` es falso. Dejar `useDeferredReady(!!selectedStore)` alcanza y evita una dependencia. No cambia el resultado; es una simplificación opcional.

## 5. Puntos revisados que pedía el coordinador

- **`resolvePosStoreAccess` y tienda deshabilitada:** el orden (candidata de `pickPosStore`, luego el resto por nombre) coincide con `findUserPosStoresData` (`orderBy: name asc`); el `React.cache` de `getStoreAccessContextByIdData` evita repetir la consulta en `loadPosStoreSections`; el dueño siempre pasa y las tiendas cerradas ya salen de la lista (`deletedAt: null`). El único defecto es A (y B como efecto secundario). Probar tiendas en serie cuesta una consulta por tienda deshabilitada: aceptable.
- **Tabla de la semilla:** completa para los estados de 6.1; el efecto con `seedKey` + ref por tienda es compatible con el efecto actual (`:155-163`) y deja `refresh`/`setLocalShift` iguales. Sin hallazgos nuevos. Un detalle a tener en cuenta en los tests: `reloadBranches` y `refreshSaleNumber` no deben volver a poner la semilla en `'pending'` (solo un cambio de tienda lo hace, porque `storeData.storeId` sigue coincidiendo). El spec lo implica con `branchesStatus` aparte; conviene que el test de `use-my-cash-shift-seed` lo incluya.
- **`get-pos-store-branches.data.ts`:** correcta (campos, orden, `where`, tipos). Sigue la convención `*.data.ts` con Prisma.
- **Truncado a 100:** ver C. Sin `max` en Yup, así que la entrada nunca se rechaza.
- **Etapa 3 independiente de la 2:** verificado. La bandera usa `selectedStore` (`pos-page-content.tsx:78`) e `isSaleGatePending` (`:82`), que existen hoy. Con la etapa 2, `selectedStore` y los datos de la tienda se fijan en el mismo lote, así que la afirmación "sin otro cambio" es cierta para el arranque; en un cambio de tienda los widgets pueden pedir antes de que lleguen los datos de la tienda, lo que es inocuo (piden por `storeId`).
- **Orden de merge y etapas 5 y 6:** la 5 declara depender de la 2 y la 6 de las etapas 1 y 2 por compartir `pos-page-content.tsx`: coherente con el orden 4, 3, (1+2), 5, 6, 7. Cada etapa deja la app andando (la 1 no cambia nada visible).

## 6. Preguntas para el usuario

Ninguna nueva. Siguen abiertas Q1 a Q7 del spec, cada una con su valor por defecto y su etapa de entrada.

## 7. Archivos tocados

Solo este informe: `C:\dev\lanzate\agent-os\specs\2026-12-01-pos-new-sale-fast-load\reviews\plan-review-2.md`. No se editó `spec.md`, `tasks.md` ni código.
