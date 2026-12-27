# Tests, etapa 1, vuelta 1

Resultado: LISTO. Estado de la etapa: `lista para QA manual`.

## Tests escritos

| Archivo | Casos |
|---|---|
| `__tests__/features/product-expiry/utils/validate-initial-lots.test.ts` (57) | `computeDeclarableAmount` (D-2, 0, negativo, lotes > stock, igual). `computeBlockingCause`: las cinco causas, `null` y la prioridad. `validateInitialLots`: camino feliz (un lote, dividido, duplicados en la misma combinación, varios desfases, código de lote, no muta entradas), suma menor y mayor, D-2 (stock - lotes existentes), `NO_GAPS`, `MISSING_LOTS`, `UNEXPECTED_LOT` (otra variante y otra sucursal), `GAP_NOT_DECLARABLE` (stock 0, negativo, lotes > stock, antes que cualquier problema de lotes), cantidad 0, negativa, decimal, NaN, Infinity, fecha (hoy vale, ayer `DATE_IN_PAST`, `2026-02-30`, `2027-02-29`, mes 13, sin ceros, con hora; bisiesto válido; `today` explícito; cruce de mes y año), orden de las comprobaciones |
| `__tests__/features/product-expiry/utils/build-stock-lot-gap-rows.test.ts` (7) | una variante: etiqueta nula; varias: etiqueta por atributos; sin atributos: etiqueta con el SKU; variante no encontrada y sin variantes: nula; conserva campos y orden; lista vacía |
| `__tests__/features/product-expiry/schemas/activate-expiry-with-lots.schema.test.ts` (42) | constantes (`MAX_GAPS` y `MAX_LOTS >= IMPORT_MAX_VARIANTS_PER_PRODUCT * 4`, 1000, 50, 100); `getExpiryActivationPreviewSchema`; `activateExpiryWithLotsSchema`: obligatorios, tope exacto y +1 de lotes y de desfases, cantidad 0/-1/1.5/NaN, formato de fecha (regex), la fecha sigue siendo texto, código de lote trim y 100/101, `lots` vacío, `expectedGaps` vacío válido |
| `__tests__/features/product-expiry/activation-messages.test.ts` (17) | las 8 claves de error y la de éxito existen en es y en; las claves de las constantes y del mapa de códigos resuelven; ICU con `{expected}`/`{received}` y plural de `{lotsCreated}` (es y en) formateados con `createTranslator` real; `productHasUntrackedStock` ya no dice «a cero» y apunta al detalle; `initialLotsGapNotDeclarable` manda a «Ajustar stock» y nunca a «Igualar» |
| `features/product-expiry/__tests__/enable-expiry-tracking.guard.test.ts` (6) | guard de `enableExpiryTrackingService` con `@/features/core` simulado (`mockBarrelExports`) y `hasUndeclaredStockData` simulado: activa sin desfase; rechaza con `PRODUCT_HAS_UNTRACKED_STOCK` con desfase y no actualiza; producto de otra tienda e inexistente: `BATCH_NOT_FOUND` sin consultar desfases ni actualizar; búsqueda por id, tienda y no borrado |

Paridad es/en general: ya la cubre `__tests__/features/global/messages-parity.test.ts` (pasa); no se escribió otro.

Arreglado el preexistente: `__tests__/features/product-expiry/data/expiry-data-functions.test.ts` (mock de Prisma con `variantInventory.findMany`, `productBatch.groupBy` y `branch.findMany`). Su mock reemplaza `@/lib/prisma` entero, así que no toca la base.

## Corridas

Cada archivo por ruta exacta con `bun test <archivo>` (un proceso por archivo). No se usó ningún filtro amplio.

| Archivo corrido | Resultado |
|---|---|
| `__tests__/features/product-expiry/utils/validate-initial-lots.test.ts` | 57 pasan |
| `__tests__/features/product-expiry/utils/build-stock-lot-gap-rows.test.ts` | 7 pasan |
| `__tests__/features/product-expiry/schemas/activate-expiry-with-lots.schema.test.ts` | 42 pasan |
| `__tests__/features/product-expiry/activation-messages.test.ts` | 17 pasan |
| `features/product-expiry/__tests__/enable-expiry-tracking.guard.test.ts` | 6 pasan |
| `__tests__/features/product-expiry/data/expiry-data-functions.test.ts` | 6 pasan (antes fallaba 1) |
| `__tests__/features/global/messages-parity.test.ts` | 5 pasan |
| `__tests__/features/products/update-full-product-lock-order.test.ts` | 3 pasan (leído antes: mockea `@/lib/prisma` entero) |
| `__tests__/features/products/edit-product-form-controlled.test.tsx` | 6 pasan (leído antes: sin prisma) |

- `bunx tsc --noEmit`: 0 errores en total.
- `bunx eslint` sobre los 6 archivos de test tocados: limpio.
- Dos fallos propios, ya corregidos (eran del test): una prioridad mal planteada en `computeBlockingCause` (stock <= 0 se evalúa antes que lotes > stock, como el código y el spec) y una clave de las constantes sin texto (ver hallazgo 1).
- NO corridos: `enable-expiry-tracking.service.dbtest.ts` (contra la base), ni ningún `*.integration.test.ts`, ni `resolve-batch-hold`, `variant-inventory-lock-order` u otros que importan prisma real.

dbtests escritos y no corridos en esta etapa: ninguno.

## Hallazgos

1. **menor (preexistente, no es de esta etapa).** `features/product-expiry/constants/messages.ts:36`: `BATCH_ALREADY_REPORTED` apunta a `errors.productExpiry.batchAlreadyReported`, que no existe ni en `messages/es.json` ni en `messages/en.json`. `report-batch-for-review.service.ts:58` la lanza: el usuario vería la clave cruda o el texto genérico. Estaba así en `HEAD`. Propuesta: agregar el texto en ambos idiomas (ítem aparte). El test nuevo de mensajes lo evita a propósito y lo deja anotado.
2. **menor (aviso).** `GapRowVariant` sigue declarado en `utils/build-stock-lot-gap-rows.ts:5` y no en `types/` (hallazgo 2 de la revisión de código). No se tocó (no es código de tests).
3. **aviso.** El archivo viejo `features/product-expiry/__tests__/enable-expiry-tracking.service.dbtest.ts` ya figura renombrado como dbtest en el árbol; el nuevo de unidad se llama `enable-expiry-tracking.guard.test.ts`.

Sin bloqueantes ni importantes: el código de la etapa se comportó como el spec en todos los casos.

## Prueba manual (usuario, servidor ya levantado)

La etapa no cambia nada que se vea. Solo dos comprobaciones:

1. Dueño. Ruta `/es/stores/<subdominio>/products/expiry` (Vencimientos). Abrir la pantalla y revisar un producto que ya controla vencimientos y tenga un desfase (stock sin lote): la lista carga igual que antes y el aviso del desfase muestra la etiqueta de la variante (atributos, por ejemplo «M / Rojo»; sin etiqueta si el producto tiene una sola variante). Cambió cómo se arma esa etiqueta.
2. Dueño. Detalle de la «Remera» de `lo-de-mauri`, encender «Controlar vencimiento» (solo intentar, no tocar nada más). Tiene que rechazar con el texto nuevo: «En alguna sucursal, el stock de este producto no coincide con sus lotes. Activá el control desde el detalle del producto: ahí se cargan los lotes con sus fechas.», sin «ajustá a cero», y el switch vuelve a apagado.

No aplican: impresión de ticket, mail, varios dispositivos ni modo avión (no hay interfaz nueva).

## Archivos tocados

- `__tests__/features/product-expiry/utils/validate-initial-lots.test.ts` (nuevo)
- `__tests__/features/product-expiry/utils/build-stock-lot-gap-rows.test.ts` (nuevo)
- `__tests__/features/product-expiry/schemas/activate-expiry-with-lots.schema.test.ts` (nuevo)
- `__tests__/features/product-expiry/activation-messages.test.ts` (nuevo)
- `features/product-expiry/__tests__/enable-expiry-tracking.guard.test.ts` (nuevo)
- `__tests__/features/product-expiry/data/expiry-data-functions.test.ts` (mock ampliado)
- `agent-os/specs/2026-11-30-expiry-activation-with-lots/tasks.md` (estado de la etapa 1)
- `agent-os/specs/2026-11-30-expiry-activation-with-lots/reviews/stage-1-tests-1.md`
