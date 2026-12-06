# Etapa 3a: tests, vuelta 1 (2026-12-05)

Resultado: LISTO. Estado de la etapa 3a: `lista para QA manual`. dbtests escritos, no ejecutados: falta TEST_DATABASE_URL.

## Tests escritos
- `__tests__/features/offline/get-offline-session.service.test.ts` (9 casos): `ownerId` de salida = id de Supabase; la lista se pide con el id de la base; solo las tiendas de la lista, solo `id/subdomain/name/role/canSell` (no se filtran otros campos); lista vacia; `role` OWNER/EMPLOYEE comparando con el id de la base (y no con el de Supabase); `canSell` segun `resolvePosStoreAccess` (null = false); devuelve las 8 tiendas sin tope (el tope de 5 es de 3b); un error que no es de acceso tira toda la llamada.
- `__tests__/features/sales/get-pos-offline-catalog.action.test.ts` (16 casos): dueño y empleado con `can_create_orders` reciben la pagina; empleado sin permiso, ajeno, tienda deshabilitada, tienda cerrada: rechazo y el servicio no se llama; sin sesion; acceso sobre la tienda recibida y el usuario autenticado; esquema (50 y 500 validos, 49 y 501 rechazados, no entero, `storeId` vacio, cursor, limite por defecto 300); el resultado no tiene la propiedad `cost` en ningun nivel (con un chequeo de que el helper no es vacuo).
- `__tests__/features/sales/get-pos-offline-catalog.service.test.ts` (13 casos): `Decimal` a numero; campos y `createdAt` ISO; imagen y barcode; `label` con " / " o null; stock por sucursal agrupado y sumado; producto sin variantes; nunca copia `cost` aunque la fila lo traiga (y claves exactas de la variante); `generatedAt` ISO; paginacion (vacia, menos que el limite, justo el limite, limite + 1 descarta la fila extra y `nextCursor` = id del ultimo devuelto); el servicio pasa los parametros y arma la pagina.
- `__tests__/features/sales/get-pos-offline-catalog.dbtest.ts` (9 casos, no ejecutado): tres paginas sobre activos, borrador, archivados y borrados (solo vendibles, cada uno una vez, orden por id, ultima sin cursor); tienda sin productos; variante borrada afuera, sucursal cerrada sin stock, sucursales abiertas sumadas, precio numerico; el `cost` guardado no llega al resultado; sin fuga de otra tienda (mismo nombre y SKU) y cursor de otra tienda; caso nuevo: el producto del cursor borrado (soft), archivado o borrado de verdad entre dos paginas, y la pagina siguiente trae los siguientes; recorrido real que archiva el producto que cerro la pagina 1 y sigue viendo todo lo restante. Dueño y tiendas propios (`pos-offline-catalog-owner@example.com`, subdominios `poc-a/b/c`), limpieza siempre por tienda, sin consultas en `afterEach`.

## Corridas
- Filtro revisado antes con la lista de archivos (ninguno `.integration.` ni `dbtest`): `bun run test get-offline-session get-pos-offline-catalog search-pos-products get-pos-startup`: 6 archivos, 93 tests, 0 fallos. Incluye los vecinos `search-pos-products.action/service.test.ts` y `get-pos-startup.action.test.ts` (que cubre `getUserPosStoresService`). No hay test de unidad propio de `findUserPosStoresData` (solo uno `.integration.`, no corrido).
- `bun run test:db`: no ejecutado, `TEST_DATABASE_URL` sin definir.
- `bunx tsc --noEmit`: sin errores en los archivos nuevos (incluido el dbtest). `bunx eslint` sobre los 4 archivos: sin errores.

## Hallazgos
Ninguno bloqueante. Notas:
1. menor: el dbtest comparte tienda A entre casos y usa `limit` bajo (2) a nivel servicio para forzar tres paginas (la accion exige 50 a 500, el servicio no); es deliberado.
2. menor: el dbtest nunca corrio. Cuando haya base, correr `get-pos-offline-catalog` y revisar el caso de "recorrido real" primero, que es el mas sensible a datos de otros casos del mismo archivo.

## Prueba manual (3a no tiene UI)
Con `bun run build && bun start` (o `bun dev`), en el navegador con sesion iniciada (DevTools, Console) o con un script con la sesion. Server Actions no se llaman por URL; lo mas simple es dejar la accion a mano desde una pagina temporal o el test de la etapa 3b. Si no, estos pasos sirven apenas exista el cliente 3b; hasta entonces, lo que se puede comprobar hoy es el dbtest.
1. Dueño con una tienda con varios productos: llamar `getOfflineSessionAction()`. Esperado: `payload.ownerId` = id de Supabase, `stores` con `role: 'OWNER'`, `canSell: true`, solo `id/subdomain/name/role/canSell`.
2. Mismo dueño: `getPosOfflineCatalogAction({ storeId, limit: 50 })`. Esperado: `products` con precios numericos, `stockByBranch`, `nextCursor` (si hay mas de 50); pasar ese cursor y repetir hasta `nextCursor: null`. Buscar la palabra `cost` en la respuesta (Network, pestaña Response): no debe aparecer.
3. `limit: 49` y `limit: 501`: error de validacion.
4. Empleado sin `can_create_orders` de esa tienda: `getPosOfflineCatalogAction` rechaza (sin permiso). En `getOfflineSessionAction`, esa tienda no aparece (o con `canSell: false`).
5. Empleado con `can_create_orders`: ambas acciones andan, `role: 'EMPLOYEE'`.
6. Sin sesion (cerrar sesion y llamar): ambas rechazan.
7. dbtest, con una base descartable (`agent-os/test-database.md`, seccion 4 y `feature-pipeline.md` seccion 4): `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db get-pos-offline-catalog`. Esperado: 1 archivo, 9 casos pasan.
