# Etapa 5: tests, vuelta 1

Resultado: todo pasa. Sin hallazgos bloqueantes. Estado de la etapa: lista para QA manual.

## Tests escritos o cambiados

| Archivo | Casos |
|---|---|
| `__tests__/features/stores/components/first-product-callout.test.tsx` (nuevo, 7) | con 0 productos: título, mensaje y botón; con 1, 2 y 50: no dibuja nada (`container` vacío, sin formulario); `CreateProductForm` recibe `storeId` e `isFirstProduct` y el botón es su `trigger`; `onCreated` llama `router.refresh` una vez (router espía por `NavigationHarness`); al re-renderizar con `productCount` 1 desaparece |
| `__tests__/features/products/components/product-list-container-empty.test.tsx` (nuevo, 8) | sin filtros y total 0: título y descripción nuevos, botón; sin permiso: texto nuevo sin botón; filtro de búsqueda o estado, o sort distinto del de siempre: texto de siempre; página vacía con total > 0: texto de siempre; `products.ui.noProducts` conserva su texto en es y en (lo usa `product-data-table`); claves nuevas en es y en, distintas de las viejas |
| `__tests__/features/onboarding/guides-messages.test.ts` (nuevo, 8) | paridad completa de `onboarding.guides` es/en (mismas claves, textos no vacíos, mismos `{placeholders}` y `<tags>`, sin Markdown); claves de `firstProduct`; claves nuevas de `products.ui`; sin restos de `onboarding.intro` / `onboarding.firstStore` |
| `__tests__/features/products/components/create-product-form-dialog-on-created.test.tsx` (nuevo, 3) | con `CreateProductForm` real y fases simuladas: al crear, se llama el `onCreated` de quien lo montó una vez; sin `onCreated` no falla; `isFirstProduct` sigue llegando al formulario junto con `onCreated`. El cableado `CreateProductFormContent` → `onCreated` ya lo cubre `create-product-form-content.test.tsx` (etapa 4) |
| `__tests__/features/onboarding/guides/concept-explainer.test.tsx` (editado, 15) | se quitó la prop `size` (15 errores de tsc, no 30: era el único archivo que la pasaba). Los casos que repetían por tamaño pasaron a uno solo y se eliminaron 3 que solo probaban «full es el valor por defecto» |

No hay tests de base: la etapa no toca servidor ni Prisma.

## Corridas

Cada archivo con `bun test <archivo>`, uno por uno (nunca `bun run test` con filtro).

- Archivos nuevos y editado: 7 + 8 + 8 + 3 + 15 pass, 0 fail.
- Regresión, 43 archivos uno por uno, 0 fail en todos (471 casos pass): `__tests__/features/onboarding/guides/*`, `__tests__/features/onboarding/*.test.*`, `dashboard/dashboard-welcome-dialog`, `dashboard/welcome-to-store-model`, `products/components/*.test.tsx` (incluye `product-list-container-first-product`, `product-model-dialog`, `create-product-form-content`, `add-product-button-gate`, `product-created-callout`), `stores/create-store-*.test.tsx`, `stores/components/*.test.tsx` (incluye `store-model-dialog`, `first-store-cta`), `stores/stores-list-shortcut-store-model`, `layout/private-shell`. Ningún `*.integration.test.ts` ni `*.dbtest.ts`.
- `bunx tsc --noEmit`: limpio (0 errores; antes 15, todos de `size` en `concept-explainer.test.tsx`).
- `bunx eslint` sobre los 5 archivos de test: limpio.
- `dbtests`: no hay archivos nuevos; `TEST_DATABASE_URL` no está definida y no se corrió nada de base.

## Hallazgos

- Ninguno bloqueante.
- `bunx eslint features/products/components/create-form/steps/options-variants-step.tsx` da 2 errores `react-hooks/immutability` (`updateInitialBatch` declarada después de usarse). **Son preexistentes**: el archivo no tiene cambios en el árbol de trabajo (`git status` vacío) y no figura en el diff de la rama. No son de la etapa 5.
- Nota menor: el informe de código 2 hablaba de ~30 errores de tipo; eran 15, todos en un solo archivo.

## Pasos de prueba manual (los hace el usuario, en su servidor)

Usuarios: **dueño** de una tienda sin productos («dueño A»); **dueño** de una tienda con productos («dueño B»); un **empleado** con permiso de ver Operaciones pero sin permiso de crear productos, si existe en tu entorno.

### 1. Tarjeta en Operaciones con 0 productos (escritorio, `es`)
1. Entrar como dueño A a `/es/stores/<subdominio>/operations`.
2. Ver, entre las tarjetas de turnos vencidos (si las hay) y la fila principal, una línea a todo el ancho con ícono de paquete: «Cargá tu primer producto», «Todavía no cargaste productos, y es lo que le falta a tu tienda para empezar a vender.» y el botón «Crear producto». No se puede descartar (no tiene X).
3. Recargar: sigue ahí (no guarda ninguna marca).

### 2. Crear el primer producto desde la tarjeta y que desaparezca sola
1. Apretar «Crear producto» en la tarjeta. Si es la primera vez en esa cuenta, sale primero el diálogo «Antes de empezar» (pestañas Producto simple / Con variantes): apretar «Crear mi primer producto». Con la marca puesta, abre el diálogo de crear directo.
2. Elegir «Ingresar manualmente», completar nombre y precio y crear.
3. Qué tiene que pasar, **sin recargar a mano**: el diálogo se cierra, sale el toast con «Ver producto» y la tarjeta de Operaciones desaparece sola.
4. En el toast, apretar «Ver producto»: va al detalle del producto, que sigue funcionando (el toast no se pierde porque la tarjeta se desmontó).
5. Volver a Operaciones: la tarjeta no está.
6. Variante a mirar: cerrar el diálogo de crear con Esc o «Cancelar» sin crear: la tarjeta sigue ahí.

### 3. Estado vacío de la lista de productos
1. Como dueño A (0 productos), abrir `/es/stores/<subdominio>/products`.
2. Ver el texto nuevo: «Todavía no cargaste productos» y «Acá van a estar todos los productos que vendés. Cargá el primero y tu tienda ya puede empezar a vender.» con el botón «Crear producto».
3. Con el empleado sin permiso de crear: mismo texto y **sin** botón.

### 4. El vacío de filtros no cambió
1. Como dueño B, en la lista de productos buscar un texto que no existe (por ejemplo `zzzz`).
2. Ver el vacío de siempre: «No se encontraron productos», el texto de filtros y el botón para limpiar filtros. No aparece el texto nuevo.
3. Probar también un filtro de estado sin resultados: igual.

### 5. Dueño con productos
1. Como dueño B, entrar a Operaciones: no hay tarjeta.
2. En la tabla de productos de la tienda (vista de tabla, si existe en tu pantalla) con filtros sin resultado: «No se encontraron productos», sin cambios.

### 6. Idioma `en`
1. Repetir 1, 3 y 4 en `/en/...`: «Add your first product» / «You haven't added any products yet, and that's all your store needs to start selling.» / «Create product»; lista vacía «You haven't added any products yet» y «Every product you sell will live here. Add the first one and your store can start selling.»; filtros: «No products found».

### 7. Móvil y tema
1. En el celular (o DevTools en modo móvil): la tarjeta entra sin cortes, el botón queda visible y el diálogo de crear abre como hoja inferior.
2. Tema claro y oscuro: esquinas rectas, contraste del ícono y del texto.

### 8. Recorrido completo con cuenta nueva (escritorio y móvil, `es` y `en`)
1. Cuenta nueva sin tienda: bienvenida → «Crear mi tienda» → diálogo «Antes de crear tu tienda» → formulario → «Tu tienda está lista» → Administrar mi tienda → Operaciones con la tarjeta de producto → «Crear producto» → diálogo «Antes de empezar» → crear el producto → la tarjeta desaparece sola.
2. Repetir con una cuenta con datos (tienda con productos): no debe aparecer ninguna guía (ni bienvenida, ni diálogos, ni tarjeta, ni cartel).

### 9. Sin conexión (modo avión del navegador)
1. Con la página del dashboard guardada y sin conexión: el hero y el diálogo de bienvenida se ven; el botón de crear tienda está deshabilitado.
2. Sin conexión en Operaciones con 0 productos: la tarjeta se ve, pero crear el producto no puede completarse (esperable). Al volver la conexión, crear funciona y la tarjeta se va.

### 10. Cosas que los tests no miran
- Que el ícono, el espaciado y el color informativo de la tarjeta coincidan con las otras líneas del checklist de sucursal.
- Que `router.refresh` re-dibuje Operaciones sin parpadeo raro ni perder el scroll.
- Que el toast con «Ver producto» no quede tapado por el diálogo que se cierra.
