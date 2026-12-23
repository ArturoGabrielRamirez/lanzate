# Etapa 3, tests, vuelta 1

## Resultado
Pasan (24 de 24). tsc y eslint limpios. Sin hallazgos. Sin QA manual (la etapa no tiene interfaz).

## Tests escritos
- `__tests__/features/product-expiry/activate-expiry-with-lots.action.test.ts` (14): dueño; empleado con ambos (pide los dos permisos en orden); solo update_products (NO_PERMISSION en la 2ª llamada, sin servicio); solo manage_stock (1ª llamada); ninguno; otra tienda/inactivo (NOT_FOUND); deshabilitada; cerrada (dueño y empleado); OWNER_PENDING_DELETION antes de validar; entradas inválidas sin servicio; stripUnknown (storeId del cliente no llega); llamada al servicio con storeId del contexto; fireLog/revalidatePath('layout')/revalidateStorefront/respuesta con lotsCreated; fallo con BatchStockError {expected, received} sin log ni revalidación.
- `__tests__/features/product-expiry/get-expiry-activation-preview.action.test.ts` (10): dueño, solo update_products, solo manage_stock, ambos, ninguno (NO_PERMISSION), una sola llamada de acceso sin permiso, errores del acceso propagados, storeId del contexto, productId vacío, respuesta = preview.

## Corridas
- `bun test <ruta exacta>` de cada archivo: 14 pass y 10 pass. Antes de correrlos releí los imports: todo lo que toca sesión, base, log, caché y servicios está mockeado (auth/utils, barriles global/utils y stores/services con mockBarrelExports, is-store-owner-pending-deletion.data, los dos servicios, revalidate-storefront, next/cache). Lo que carga real son constantes, Yup y action-wrapper (sin cliente de Prisma).
- `bunx tsc --noEmit`: sin errores. `bunx eslint` sobre los dos tests: sin salida.

## No corridos
- Ningún dbtest ni filtro amplio. dbtests escritos en esta etapa: ninguno. Hueco: ninguno; los servicios ya tienen `expiry-activation.dbtest.ts` y `expiry-activation-open-orders.dbtest.ts` (escritos antes, no corridos).
- Límite: el mock de acceso reproduce la matriz de la revisión; la lógica real de `requireStoreAccessForActionBySubdomain` no se ejercita aquí.

## Prueba manual
Ninguna.
