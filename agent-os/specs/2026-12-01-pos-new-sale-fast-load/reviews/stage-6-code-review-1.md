# Etapa 6, revisión de código 1 (2026-12-04)

Resultado: LISTO. Sin bloqueantes ni importantes. Estado de la etapa: `en tests`.

## Verificado

- `bunx tsc --noEmit`: sin errores en `features/sales`. `bunx eslint` sobre los 9 archivos: limpio.
- Equivalencia con el `variantResults` borrado (`map-pos-search-results.ts`): precio de campaña solo si hay `campaign` (antes `eventName` truthy); `totalStock` = `available + expired` o `rawBranchStock`; `expiredStock` `?? 0`; `trackInventory` del stock o `producto && variante`; imagen, digital y etiqueta iguales.
- `where`: `buildBaseProductWhere({ storeId, status: 'ACTIVE', search })`, sin atributos, así que el `matchingVariantWhere` de `get-products.data.ts:85` queda vacío y las variantes son las mismas (`deletedAt: null`). `rawBranchStock` usa `branch: { deletedAt: null }` más `...(branchId ? { branchId } : {})`, igual que `get-products.data.ts:92-95`. Orden `createdAt desc`, `take: 20`, sin `count`.
- Truncado: `slice(0, 100).trimEnd()` en el servicio, después del `trim()` de Yup; el esquema no tiene `max`.
- Fallas parciales: precios y stock con `Promise.allSettled`; precios fallidos dan `campaign: null`, stock fallido o sin sucursal da `stock: null`. Igual que antes (la acción vieja devolvía `{}`).
- Acceso: `requireAuth` y `requireStoreAccessForAction(..., 'can_create_orders')` en la acción, antes del servicio. Sin acceso la acción devuelve error y el hook muestra lista vacía (Q6). Todas las consultas filtran por `storeId`; la sucursal se valida contra la tienda con `findActiveStoreBranchData`.
- Prisma solo en `*.data.ts`. No se tocó `features/products/` (`git status` limpio ahí).
- Hook: un pedido por búsqueda tras 300 ms; el número de pedido descarta respuestas viejas, también cuando el texto queda vacío; `catch` deja la lista vacía sin excepción; `isPending` se apaga solo para el último pedido.
- Las diferencias informadas son razonables y quedaron anotadas en `spec.md` ("Lo que cambió al implementar").

## Hallazgos

1. menor, `__tests__/features/sales/pos-page-content-sale-event.test.tsx:151` y `pos-page-content-shortcuts.test.tsx:163`: los mocks del hook todavía devuelven `prices: {}, stock: {}`. No rompe nada (`results: []`). Para el tester: dejarlos con la forma nueva `{ query, setQuery, results, isPending }`.
2. menor, `features/sales/hooks/use-pos-product-search.ts`: no hay limpieza al desmontar que invalide el pedido en curso. Hoy es inocuo, porque un `setState` tras desmontar no hace nada en esta versión de React. No requiere cambio.

## Documentación

- `tasks.md`: casillas de la etapa 6 verificadas y `Estado: en tests`.
- `spec.md`: etapa 6 agregada a "Lo que cambió al implementar".
- `docs/product-edit-variants.md`: nota de que la búsqueda del POS ya no pasa por `get-products.data.ts`.
- `refactor-log.md`: sin fila, la etapa no agregó ni reemplazó componentes de UI.

## Archivos tocados por el revisor

`agent-os/specs/2026-12-01-pos-new-sale-fast-load/tasks.md`, `spec.md`, `reviews/stage-6-code-review-1.md`, `docs/product-edit-variants.md`.
