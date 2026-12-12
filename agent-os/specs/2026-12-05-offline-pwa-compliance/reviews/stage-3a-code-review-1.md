# Etapa 3a: revisión de código, vuelta 1 (2026-12-05)

Resultado: LISTO (sin bloqueantes ni importantes; 2 observaciones menores).

Verificado: `bunx tsc --noEmit` y `bunx eslint` sobre los archivos de la etapa, sin errores.

## Seguridad y fugas
- `cost` no está en el `select` (data), ni en los tipos, ni en la respuesta. Solo se seleccionan campos del spec 4.2.
- Acceso del catálogo: `requireAuth` y `requireStoreAccessForAction(storeId, dbUser.id, 'can_create_orders')`, en el mismo orden que `searchPosProductsAction`. El `where` incluye `storeId`, así que un cursor de otra tienda no devuelve filas ajenas.
- `getOfflineSessionAction`: solo sesión; las tiendas salen de `findUserPosStoresData` (dueño o empleado activo con `can_create_orders`, no borradas). Los datos de suscripción y Mercado Pago del `select` no llegan a la respuesta. `ownerId` agregado al `select` no lo mapea `getUserPosStoresService`, no se filtra a otros llamadores.
- Id: salida `ownerId = authUser.id` (Supabase), consistente con 4.1 y con `getQueueOwnerId`; `role` usa el id de la base. Correcto.

## Corrección
- "Vendible" = `buildBaseProductWhere({ status: POS_SEARCH_STATUS })` (activo, no borrado), igual que `searchPosProductsData`; variantes `deletedAt: null`, inventario de sucursales no borradas.
- `Decimal.toNumber()`, `label`, stock sumado por sucursal, `take: limit + 1`, `nextCursor` = último id de la página, orden `id asc` determinista. Esquema 50 a 500, default 300.
- Sin N+1: una sola consulta con selects anidados. En la sesión hay una consulta de acceso por tienda (como `getPosStartupService`).
- Las diferencias informadas están justificadas y anotadas en `spec.md`, "Lo que cambió al implementar".

## Hallazgos
1. menor, `features/sales/data/get-pos-offline-catalog.data.ts:16`: `cursor: { id }` con `skip: 1` devuelve una página vacía si el producto del cursor se borra o archiva entre dos páginas; la precarga la tomaría por la última y marcaría el catálogo `complete`. Propuesta: filtrar con `id: { gt: cursor }` dentro del `where` (sin `cursor`/`skip`), que no depende de que exista esa fila. Al implementar 3b, de todos modos conviene no marcar `complete` sin cuenta de productos coherente.
2. menor, `features/offline/services/get-offline-session.service.ts:30`: si `resolvePosStoreAccess` lanza un error que no es de acceso, falla la sesión entera (aceptable, la acción rechaza y el cliente conserva lo guardado). Solo nota; sin cambio pedido.

## Tests pendientes (para el tester)
Los de 3a de `tasks.md`: servicio de sesión, acción y servicio del catálogo (sin `cost` en el resultado) y el `dbtest` (tres páginas, archivados y borrados, otra tienda). Sumar el caso del hallazgo 1.

## Documentación
`tasks.md`: casillas de 3a verificadas, estado "bloque 3a en tests". `spec.md`: 4 líneas nuevas. Sin UI nueva (sin fila en refactor-log); sin notas en `audits/` ni `docs/` que cambiar.
