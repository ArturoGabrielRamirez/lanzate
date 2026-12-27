# Revisión de código, etapa 2b (vuelta 1)

## Resultado

LISTO. Sin bloqueantes ni importantes. Estado de la etapa: `en tests`.
`bunx tsc --noEmit` limpio. `bunx eslint` sobre `features/product-expiry/{data,services,types}`: 0 errores y 1 warning que ya estaba, en `get-unresolved-batch-items-by-store.data.ts:20` (no es de esta etapa).

## Verificado con lectura real

1. IDOR: `get-expiry-activation-preview.service.ts:47-48` pide el producto con `findFirst({ id, storeId })` y lanza `BATCH_NOT_FOUND` antes de cualquier otra lectura; recién en las líneas 52 (desfases), 57 (sucursales) y 79 (pedidos y reservas) se consulta el resto. El resumen de pedidos filtra `o.store_id` y las reservas dependen de variantes del producto ya validado. Salen solo `sale_number` y `payment_status`. Producto borrado, `BATCH_TARGET_DELETED` (línea 49).
2. SQL: tablas y columnas coinciden con `schema.prisma` (`orders`, `order_items`, `product_variants`, `inventory_reservations`, `sale_number`, `payment_status`, `lifecycle_status`, `store_id`, `variant_id`, `order_id`). `lifecycle_status = 'OPEN'` excluye `QUOTE`. `EXISTS` evita duplicar pedidos con varios ítems. `COUNT(*) OVER ()` se evalúa antes del `LIMIT 5`, así que el total es el real. `Number()` sobre `total` y `reserved`. `LIVE_RESERVATION_SQL` (`status`/`expires_at` sin prefijo) sobre `inventory_reservations` sola: igual que `sum-active-reserved-quantity.data.ts`. Variantes archivadas incluidas en el `EXISTS`: correcto.
3. `computeBlockingCause` se aplica con el mismo orden de prioridad que el servidor. `tooManyGaps` devuelve listas vacías y `openOrders: null`. Faltaba escrito el aviso para el hook 5a: lo agregué en `spec.md` 6.2 paso (3) y en `tasks.md` etapa 5a (documentación).
4. Permisos como entrada: `includeOrders && gaps.length > 0` para el resumen; `alreadyTracking` devuelve el resto vacío.
5. Etiqueta de variante (ver hallazgo 1).
6. Los dos data nuevos: lecturas sin lock, correctas para una foto. `getStoreBranchesData` filtra las archivadas, no sirve. Desvío documentado en `spec.md` ("Lo que cambió al implementar", etapa 2b).
7. Sin Prisma en servicio, types ni utils; imports con `@/`; interfaces en `types/`.

## Hallazgos

1. Menor. `get-expiry-activation-preview.service.ts:74`: `buildStockLotGapRows` recibe todas las variantes, así que con una activa y una archivada las filas llevan etiqueta (Vencimientos usa solo las activas, `get-products-with-expiry-tracking.data.ts:21`). Es el comportamiento deseado (el desfase de la archivada necesita identificarse). No cambiar; documentado en el spec.
2. Menor. `__tests__/features/product-expiry/get-expiry-activation-preview.service.test.ts` y el dbtest `expiry-activation-open-orders.dbtest.ts` no existen todavía: son de la fase de tests (tasks 2b).
3. Menor. `tasks.md` pedía `COUNT(DISTINCT)`; la implementación usa `COUNT(*) OVER ()` con `EXISTS`. Equivalente, anotado.

## Preguntas

Ninguna.

## Archivos tocados (documentación)

- `agent-os/specs/2026-11-30-expiry-activation-with-lots/spec.md` (6.2 paso 3, sección de la etapa 2b)
- `agent-os/specs/2026-11-30-expiry-activation-with-lots/tasks.md` (estado 2b `en tests`, 5a con `tooManyGaps`)
- `agent-os/specs/2026-11-30-expiry-activation-with-lots/reviews/stage-2b-code-review-1.md`
