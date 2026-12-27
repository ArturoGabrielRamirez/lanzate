# Revisión de código, etapa 1, vuelta 1

Resultado: LISTO (sin bloqueantes ni importantes; 3 menores). Estado de la etapa: `en tests`.

Verificado: `bunx tsc --noEmit` sin errores en los archivos de la etapa; `bunx eslint` limpio sobre utils, constants, schemas, types y el data modificado; `messages-parity` pasa; es y en tienen las 8 claves de error y la de éxito.

## Hallazgos

1. **menor (para el tester).** `features/product-expiry/__tests__/enable-expiry-tracking.service.test.ts` ya existe (el spec decía que no) y es un test contra la base real: importa `prisma`, crea y borra usuario, tienda y productos. Se llama `*.test.ts`, así que `bun run test` lo corre y escribe en la base. Propuesta: renombrarlo a `.dbtest.ts` (decisión del coordinador) y escribir el test de unidad del guard con otro nombre. No se corrió. Spec y tasks ajustados.
2. **menor.** `features/product-expiry/utils/build-stock-lot-gap-rows.ts:5`: `GapRowVariant` es un tipo declarado en un util. AGENTS.md pide tipos en `types/`. Propuesta: moverlo a `types/product-expiry.types.ts` y exportarlo desde `types/index.ts`.
3. **menor (aviso, sin cambio).** `__tests__/features/product-expiry/data/expiry-data-functions.test.ts` falla 1 test (`getProductsWithExpiryTrackingData`): su mock de Prisma no tiene `variantInventory`. Es preexistente: `getStockLotGapsData` se llama ahí desde el commit `ede720f1a` (M9) y el test no se tocó después; este cambio solo reemplazó el armado de `variantLabel`. Lo arregla el tester o queda anotado como deuda; no es de esta etapa.

## Lo revisado, sin hallazgos

- `validate-initial-lots.ts`: reglas completas del spec. Cantidad decimal, 0 o NaN dan `INVALID_QUANTITY`. `2026-02-30` da `INVALID_DATE` (se verifica con ida y vuelta por `Date.UTC`). Hoy mismo vale y ayer no (texto contra `today`, como `isBatchExpired`); `today` lo pasa quien llama, y el día de Argentina sale de `formatDateInTimeZone`, que usa `DEFAULT_TIME_ZONE`. La función no lee el reloj, así que 23:59 en Argentina contra UTC no la afecta. Lotes duplicados en la misma combinación se suman (válido). Exceso de lotes da `SUM_MISMATCH` con `expected` y `received`. Combinación sin desfase da `UNEXPECTED_LOT`; desfase sin lotes da `MISSING_LOTS`. Stock ≤ 0 o lotes > stock dan `GAP_NOT_DECLARABLE` antes de mirar los lotes. Suma exacta contra `stock − lotes existentes` (D-2).
- `computeBlockingCause`: orden archivada, sucursal cerrada, sin control de stock, stock ≤ 0, lotes > stock. Las cinco causas del spec; devuelve null si se puede declarar. Coherente con `computeDeclarableAmount` (que da 0 en los dos últimos casos).
- `buildStockLotGapRows` y `get-products-with-expiry-tracking.data.ts`: mismo filtro por producto y misma etiqueta (nula con una sola variante o sin variante encontrada), mismo `getVariantDisplayLabel`. Sin cambio de comportamiento.
- Esquemas: `MAX_GAPS` y `MAX_LOTS` salen de `IMPORT_MAX_VARIANTS_PER_PRODUCT * 4` (existe, línea 30 de `product-import.constants.ts`); regex de fecha, `quantity` entera ≥ 1, `batchCode` hasta 100.
- Mensajes: en el lugar del spec (junto a `stockLotGapChanged` y `untrackedStockDeclared`), ICU válido (`{expected}`, `{received}`, plural de `{lotsCreated}`), español rioplatense. `productHasUntrackedStock` ya no dice «ajustá a cero» y apunta al detalle.
- Comentarios de `has-undeclared-stock.data.ts`, `get-stock-lot-gaps.data.ts`, `enable-expiry-tracking.service.ts` y `update-full-product.data.ts`: el diff muestra solo comentarios; lo que dicen es cierto. No se tocó `features/sales`, ni Prisma, ni migraciones.
- Todos los caminos de escritura: la etapa no escribe ningún modelo ni campo nuevo.
- Convenciones: imports con `@/`, constantes en `constants/`, kebab-case, sin Prisma fuera de `*.data.ts`.

## Documentación

- `tasks.md`: casillas de la etapa 1 verificadas (todas marcadas); estado `en tests`; nota sobre el test existente.
- `spec.md`: corregidas las dos frases que decían que `enable-expiry-tracking.service.test.ts` no existe; sección nueva `## Lo que cambió al implementar` con tres líneas.
- `agent-os/refactor-log.md`: sin cambios (no hay UI). Las notas de `sales-full-audit-2026-10-28.md` y `navi-guide.md:137` («zerear stock») siguen en la etapa 6, cuando exista el camino completo.

## Preguntas para el usuario

Ninguna. Decisión del coordinador: ¿renombrar el test viejo a `.dbtest.ts`? Recomendado: sí, y el de unidad con otro nombre.

## Archivos tocados por esta revisión

- `agent-os/specs/2026-11-30-expiry-activation-with-lots/spec.md`
- `agent-os/specs/2026-11-30-expiry-activation-with-lots/tasks.md`
- `agent-os/specs/2026-11-30-expiry-activation-with-lots/reviews/stage-1-code-review-1.md`
