# Etapa 3, revisión de código, vuelta 1

## Resultado

LISTO. Sin bloqueantes ni importantes. `bunx tsc --noEmit` y `bunx eslint` sobre los tres archivos: limpios. Estado de la etapa: `en tests`.

## Matriz de permisos (leída en `require-store-access.service.ts` y `get-store-access-context.data.ts`)

`requireStoreAccessForActionBySubdomain(sub, userId, perm?)`: busca la tienda por subdominio con los empleados activos de ese usuario. Sin relación devuelve `null` y lanza NOT_FOUND. Un no dueño con tienda deshabilitada lanza DISABLED. Si hay `perm` y el no dueño no lo tiene, lanza NO_PERMISSION. Una tienda cerrada lanza CLOSED. Sin `perm`, devuelve el contexto con `isOwner` y `permissions` (`null` para el dueño, el registro completo para el empleado). Los nombres `can_update_products` y `can_manage_stock` existen en `StoreEmployeePermissions` (`employee.types.ts:46-47`).

| Quién | Activación | Vista previa |
|---|---|---|
| Dueño | pasa | pasa, ambos flags verdaderos |
| Empleado con ambos | pasa | pasa, ambos flags |
| Solo `can_update_products` | NO_PERMISSION en la segunda llamada | pasa, `canActivateDirect` sí, `canDeclareLots` no, sin resumen de pedidos |
| Solo `can_manage_stock` | NO_PERMISSION en la primera llamada | pasa, `canDeclareLots` sí, `canActivateDirect` no |
| Empleado sin ninguno | NO_PERMISSION | NO_PERMISSION (acción:27) |
| Empleado inactivo o de otra tienda | NOT_FOUND (no se revela nada) | NOT_FOUND |
| Empleado con tienda deshabilitada | DISABLED | DISABLED |
| Tienda cerrada (todos) | CLOSED | CLOSED |

El dueño tiene `permissions: null` y el código siempre evalúa `isOwner ||` antes de leerlo, así que no hay error de null. La segunda llamada de permiso de la activación repite la consulta, pero está dentro de `cache()` y no cuesta una consulta más.

## Verificaciones puntuales

2. IDOR: ninguna de las dos acciones usa un `storeId` del cliente. Salen de `accessContext.store.id`. El `productId` se valida con Yup y el servicio lo compara con `storeId` (BATCH_NOT_FOUND si es ajeno).
3. OWNER_PENDING_DELETION: la activación lo chequea después de los permisos y antes de validar y de tocar datos, igual que `declare-untracked-stock.action.ts:24`. La vista previa es de solo lectura y no lo necesita.
4. Registro de actividad: `fireLog` va solo después del éxito del servicio. Usa `PRODUCT_UPDATED`, `PRODUCT` y `toFieldsChangedDetail(['tracksExpiry'])`, como pide spec 4.2.2 (D-6). La cantidad de lotes NO se pide en el spec (4.2.2 solo nombra `tracksExpiry`), así que no falta. Es una mejora opcional (ver Sugerencia 1).
5. Revalidación: `revalidatePath(..., 'layout')` es idéntico a `declare-untracked-stock.action.ts:40`. `revalidateStorefront({ storeId })` va con `await` y solo en éxito, como `update-product.action.ts`.
6. Respuesta: la clave `success.productExpiry.expiryActivatedWithLots` existe en `messages/es.json:1243` y `messages/en.json:1214`, con plural ICU sobre `{lotsCreated}`. El cliente la traduce con `messageValues`, y el payload `{ lotsCreated }` coincide con el valor del plural. `formatSuccess('', preview)` tiene precedente en `check-pos-mp-payment.action.ts`. El payload tiene solo booleanos, strings, números y arrays de filas planas (`today` es string), sin Date, bigint ni Decimal.
7. Errores: `actionWrapper` devuelve `formatError(error.message, error.messageValues)`, así que `BatchStockError` llega con `{expected, received}`. Los errores de Yup devuelven el primer mensaje. Un 55P03 (`lock_timeout` de 10 s, fijado en el runner de la transacción) lo detecta `isLockTimeoutError` y el usuario ve `errors.cashRegisters.busy` ("probá de nuevo en unos segundos"). Un P2028 (la transacción se pasó del tiempo) no tiene caso propio en `normalizePrismaError` y cae en `OPERATION_FAILED` ("la operación falló"). Es poco probable, porque el runner usa `STOCK_TRANSACTION_OPTIONS` con más margen que los 5 s por defecto. Es igual que en las demás acciones de stock; ver Sugerencia 2.
8. Convenciones: los nombres y el sufijo `.action.ts` son correctos. Ambos archivos son `'use server'` y exportan solo una función async (los `import type` no cuentan). Los imports usan `@/`, no hay Prisma y `index.ts` solo agrega dos reexports iguales a los demás. Ningún import viene de `features/sales`.
9. El warning de ESLint de `get-nearest-expiry-batch.action.ts` es previo y no es de la etapa.

## Hallazgos

Ninguno bloqueante ni importante.

Sugerencias (menores, no bloquean):
1. `activate-expiry-with-lots.action.ts:54`: el detalle del log no dice cuántos lotes se crearon (el spec no lo pide). Si se quiere, se podría sumar sin cambiar el tipo de actividad. No se recomienda tocar la zona compartida.
2. `action-wrapper.ts` (compartido, fuera de etapa): P2028 se ve como "la operación falló". Se puede dejar como está.
3. Las acciones usan `Record<string, unknown>` para `input`, igual que `declareUntrackedStockAction`; la validación Yup con `stripUnknown` cubre campos de más.

## Preguntas

Ninguna.

## Documentación

- `tasks.md`: casillas de la etapa 3 ya tildadas por el implementador (verificadas); `Estado: en tests`.
- `spec.md`: sin diferencias con el plan, no hay sección nueva que agregar.
- `refactor-log.md`: sin componentes de UI en esta etapa, no corresponde.
- `agent-os/audits/*.md` y `docs/*.md`: nada citado cambia con esta etapa.

## Archivos tocados

- `C:\dev\lanzate\features\product-expiry\actions\activate-expiry-with-lots.action.ts` (nuevo)
- `C:\dev\lanzate\features\product-expiry\actions\get-expiry-activation-preview.action.ts` (nuevo)
- `C:\dev\lanzate\features\product-expiry\actions\index.ts`
- `C:\dev\lanzate\agent-os\specs\2026-11-30-expiry-activation-with-lots\tasks.md` (Estado: en tests)
