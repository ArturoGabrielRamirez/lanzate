# Etapa 4 (G3: producto vs variante): tests, vuelta 1

Resultado: **LISTO**. 0 bloqueantes, 0 importantes, 2 menores. dbtests: no aplican (la etapa no toca transacciones ni base) y `TEST_DATABASE_URL` no está definida; no se corrió `test:db`.

## Tests escritos

Todos con `render-with-intl`, sin mockear `next-intl`, `nuqs` ni `@/i18n/navigation` (el fetcher, que es un server component, usa `createTranslator` sobre los mensajes reales para `next-intl/server`, como `appearance-page-metadata.test.tsx`). Los barriles que se mockean usan `mockBarrelExports`.

| Archivo | Casos |
|---|---|
| `__tests__/features/onboarding/guides/concept-explainer.test.tsx` (ampliado, +7) | `productVariants` en `full` y `compact`: nombres (Remera, «Variantes (lo que se vende)», tres variantes) y una frase de apoyo por elemento; `full` por defecto; las tres variantes son `<li>` con su detalle; las cajas de producto y de variantes tienen `rounded-none`; `productVariants` y `storeBranch` no se mezclan |
| `__tests__/features/products/components/product-model-card.test.tsx` (4) | abierta por defecto (`aria-expanded=true`, cuerpo y diagrama); contiene todo el diagrama; el trigger la pliega (queda el título) y la vuelve a abrir; esquinas rectas |
| `.../create-product-method-selection-content.test.tsx` (12) | tarjeta con `isFirstProduct` y sin marca, arriba de las opciones; no aparece con `false`/sin la prop ni con la marca puesta; «Continuar» marca y sigue con el método; «Continuar» con la tarjeta plegada también marca; «Continuar» sin tarjeta no escribe marca; **cancelar NO marca**; tras «Continuar» no vuelve; tras cancelar vuelve a salir; las cinco opciones (5 radios) con y sin tarjeta; elegir «Importar» + «Continuar» devuelve `import` |
| `.../create-product-dialog-header.test.tsx` (12) | título y subtítulo de los pasos 1 a 4; el del 3 es «¿Cómo lo vendés?»; el «?» solo en el paso 3 (ni 1, 2 ni 4); cerrado al inicio, abre el diagrama compacto dentro del encabezado (`portal={false}`); sin tooltip propio; el badge de estado solo en el paso 1 |
| `.../create-product-form-content.test.tsx` (11) | con `isFirstProduct` + `payload.id` + `subdomain` el toast lleva «Ver producto»; la acción navega a `/stores/{subdomain}/products/{id}` con el router de `@/i18n/navigation` (`NavigationHarness`); usa el subdomain de la ruta y el id devuelto; sin `isFirstProduct` (omitido y `false`), sin `subdomain`, sin `payload.id` o sin payload: toast sin acción; mismo mensaje con y sin acción; mensaje con sucursal + acción; **`isFirstProduct` se captura al apretar Crear** (cambia la prop mientras corre la acción, en los dos sentidos); resultado con error: toast de error, sin éxito, el diálogo sigue |
| `__tests__/features/products/add-product-button-gate.test.tsx` (ampliado, +5) | `isFirstProduct=true` con 0 productos; `false` con 1, 2 y 49; sin permiso de crear no dibuja nada aun con 0 |
| `.../product-list-container-first-product.test.tsx` (7) | estado vacío sin filtros y `total === 0` → `isFirstProduct=true`; filtro de búsqueda, de estado o de orden sin resultados NO cuenta (no hay formulario, sale «Limpiar filtros»); descripción de filtros intacta; página vacía con `total > 0` → `false`; sin permiso, sin formulario |
| `.../product-created-callout.test.tsx` (7) | se muestra con la marca sin poner (y mostrarla no escribe la marca); no con `isFirstProduct=false`; no con la marca puesta; no sin id de usuario; el dismiss marca y oculta; no vuelve en un montaje nuevo; usa marca propia (la de la tarjeta del diálogo no la oculta) |
| `.../product-admin-detail-page-fetcher.test.tsx` (7) | el fetcher se llama como función y se lee el elemento que devuelve (server component, sin render): `isFirstProduct` solo con `countStoreProductsData(storeId) === 1` (con el `storeId` del producto); 2, 3, 50 y 0 → `false`; sin `storeId` → `false` y no se cuenta; el resto de las props no cambió |
| `.../product-admin-variants-list.test.tsx` (4) | claves y texto «Variantes (lo que se vende)»; título en el detalle del producto; el mismo título en el detalle de variante (`excludeVariantId`, cuenta las otras); sin variantes restantes conserva el título |
| `.../product-card-row.test.tsx` (ampliado, +1) | la fila de la lista conserva «Variantes del producto · N» y no dice «lo que se vende» |

Nota de entorno: `Collapsible` de Radix pide `requestAnimationFrame`/`cancelAnimationFrame`, que happy-dom no trae; los dos tests que lo montan los definen al principio (mismo recurso que otros tests del repo).

## Corridas

- Uno por uno con `bun test <archivo>` (nunca con filtro ni `*.integration.test.ts`): **51 archivos, todos en verde, 0 fallas**. Entran los de las etapas 1, 2A, 2B y 3 (dashboard-welcome-dialog, store-stats-first-step, private-shell, build-onboarding-steps, guides/*, onboarding-auto-start, use-onboarding-tour, branches-list, first-store-cta, create-store-form-first-store, create-store-steps-guidance), los de la 4 (los de arriba) y los de products relacionados (`add-product-button-gate`, `create-product-form`, `product-expiry-toggle`, `list-pages-audit`, `products-list`, `edit-product-form-controlled`, `options-variants-expiry-pending-notice`, todo `components/create-form`, `edit-form`, `admin-detail`, `shared`).
- Tests nuevos: 11 + 4 + 12 + 12 + 11 + 7 (gate) + 7 + 7 + 7 + 4 + 8 (card-row, 1 nuevo) + 13 (explainer, 7 nuevos).
- `bunx tsc --noEmit`: sin errores (salida vacía).
- `bunx eslint` sobre los 11 archivos de test tocados: sin errores (se corrigieron 4 avisos de orden de imports, `any` y componente como función).
- Paridad `es`/`en` de las claves nuevas (`productModel`, `productCreated`, `concept.productVariants`, `dialogHeader.3`, `stepIndicator.optionsVariants`, `variantsSellTitle`): ver abajo (se comprobó con un script puntual; la prueba formal de paridad es de la etapa 5).
- `test:db`: no corrido (falta `TEST_DATABASE_URL`; además la etapa no tiene dbtests).

## Hallazgos

1. **menor** — `features/products/components/create-form/create-product-form-content.tsx:30`: `const { subdomain } = useParams()` revienta si `useParams()` devuelve `null` (cosa que no pasa dentro del App Router; sí en un test sin `PathParamsContext`). Los tests dan el contexto. Propuesta: `useParams<...>() ?? {}` si algún día se monta fuera de una ruta; no hace falta ahora.
2. **menor** — Cobertura no hecha a propósito: el pasaje de `isFirstProduct` por `create-product-form.tsx` y `create-product-form-dialog.tsx` (puro cableado, sin lógica propia) no tiene test de unidad; lo cubre la prueba manual (a) y (d). Tampoco se monta `ProductAdminDetailContent` entero (arrastra seis fetchers); se probó el banner y el fetcher por separado.

Sin bloqueantes: ningún test se acomodó para pasar.

## Prueba manual (la hace el usuario)

Cuenta: `qa-guias-nueva@yopmail.com` (dueño, con su tienda ya creada). Las marcas viven en el navegador: `localStorage`, claves `onboarding-tour-completed-guide-product-model-dialog-<userId>` y `onboarding-tour-completed-guide-product-created-callout-<userId>`.

### 0. Preparación: comprobar que la tienda tiene 0 productos

1. Entrar con la cuenta y abrir `/es/stores/<subdomain>/products`. Tiene que verse el estado vacío (sin filas) y «Crear producto». Si hay filas, la tienda no sirve para los pasos de 0 productos: **no borrar nada ajeno**; usar otra tienda o seguir solo con (b).
2. Limpiar las marcas en la consola del navegador (solo estas dos claves, de esta cuenta):
   `Object.keys(localStorage).filter(k => k.includes('guide-product-model-dialog') || k.includes('guide-product-created-callout')).forEach(k => localStorage.removeItem(k))` y recargar con F5 (la marca también vive en memoria hasta recargar).

### (a) Tarjeta «producto vs variante» al crear el primer producto

Ruta `/es/stores/<subdomain>/products`, dueño. Apretar «Crear producto» (estado vacío), y repetir abriéndolo desde el botón de la lista cuando exista.
- Arriba de las cinco opciones sale la tarjeta «Producto y variantes», **abierta**, con el texto «Cargás el producto una vez y vendés sus variantes.» y el diagrama (Remera → «Variantes (lo que se vende)» con S · Rojo, M · Rojo, M · Azul, cada una con precio y stock y su frase de apoyo).
- Esquinas rectas (sin bordes redondeados) en la tarjeta y en las tres cajas del diagrama.
- Apretar el título: se pliega (queda el título y la flecha gira); de nuevo: se abre.
- Las cinco opciones siguen (código de barras, escanear, IA, importar, manual).
- Apretar «Cancelar» y volver a abrir: **la tarjeta vuelve a salir**.
- Apretar «Continuar» y, al terminar o cancelar el diálogo, abrirlo otra vez: **ya no sale**.

### (b) Con productos no aparece

Con 1 o más productos creados (o con otra tienda que ya tenga), abrir «Crear producto»: sin tarjeta. En una tienda con productos, buscar algo que no existe en la lista: sale «Limpiar filtros», no el botón de crear con tarjeta.

### (c) Paso 3 «¿Cómo lo vendés?»

Elegir «Ingresar manualmente», completar el paso 1 (nombre), seguir hasta el paso 3.
- Título «¿Cómo lo vendés?» y el subtítulo nuevo; junto al título un «?» (nombre accesible «¿Qué es una variante?»). Solo en el paso 3: en el 1, 2 y 4 no está.
- Apretar el «?»: se abre el diagrama compacto dentro del diálogo. Mirar **si se recorta** en escritorio y en móvil (en móvil se abre como hoja inferior).
- **Esc**: el primer Esc cierra el diagrama y el diálogo sigue abierto; el segundo cierra el diálogo (preguntar por cancelar si corresponde). Anotar si no es así.
- Indicador de pasos: la etiqueta del paso 3 dice «Cómo lo vendés». **Entre 640 y 768 px de ancho se corta con puntos suspensivos** (aceptado en la revisión; anotar si molesta y, si molesta, se acorta a «Venta»).
- Repetir con «Escanear producto», «Crear con IA» y «Código de barras» (los que llegan al formulario): mismo título y «?» en el paso 3.

### (d) Crear el primer producto: toast y banner

Terminar de crear el producto (tienda con 0 productos).
- Toast verde de éxito con el botón **«Ver producto»**. Apretarlo: lleva a `/es/stores/<subdomain>/products/<id>`.
- Arriba del detalle, el banner «Ya cargaste tu primer producto» con el mensaje de que lo que se vende son las variantes; se puede descartar con la X. Recargar: **no vuelve**.
- Repetir creándolo desde el estado vacío y desde el botón de la lista (dos tiendas o dos pasadas con borrado de la marca): mismo toast.

### (e) Segundo producto

Crear un segundo producto: el toast sale **sin** «Ver producto». Abrir su detalle (y el del primero): **sin banner** (hay 2 productos).

### (f) Botón de la cajita de la barra de la tienda (D2)

Con 0 productos y la marca borrada, abrir el diálogo de crear producto desde el botón de la cajita de la barra de arriba de la tienda: **no** debe salir la tarjeta (D2: ese botón no la lleva). Anotar si sale.

### (g) Rótulos

En el detalle de un producto, la lista dice «Variantes (lo que se vende)». En el detalle de una variante, la lista de las otras variantes dice lo mismo (aceptado). En la lista de productos, abrir una fila con variantes: sigue diciendo «Variantes del producto · N».

### (h) Móvil

Con el ancho de un teléfono (o el modo dispositivo del navegador) y 0 productos: abrir «Crear producto». **¿La tarjeta abierta empuja demasiado las opciones?** Si hay que bajar para ver las cinco opciones y «Continuar», avisar: se pasa la tarjeta a cerrada por defecto. Probar plegarla y que las opciones queden a la vista.

### (i) Idiomas y tema

Repetir (a), (c), (d) y (g) en `/en/...` (textos en inglés, sin claves crudas) y en `es`; en modo claro y oscuro (contraste de la tarjeta, del banner y del diagrama).

### Casos que los tests no cubren

- **Visual**: esquinas, contraste, que el diagrama no se corte en el diálogo (c) ni en el panel del «?».
- **Varios dispositivos**: la marca es por navegador; abrir la misma cuenta en otro navegador sin marca vuelve a mostrar la tarjeta (esperado, sin tocar la base).
- **Sin conexión (modo avión)**: con la página del dashboard guardada, el formulario de crear producto no se usa sin conexión; comprobar solo que no aparece la tarjeta rota ni errores en consola al abrir el diálogo sin red.
- **Mail / impresión de ticket**: no aplican a esta etapa.
- **Importar productos y editar un producto**: sin cambios; abrirlos y ver que se ven igual (el título de edición «Opciones, variantes y tipo» no cambió).

### Cómo repetir con la misma cuenta

1. Marcas: borrar solo las dos claves del paso 0.2 (la consola) y recargar.
2. Volver a 0 productos: borrar **solo los productos creados en la prueba**, uno por uno, desde la lista de la tienda (menú de la fila → Eliminar), o por consulta acotada con `storeId` de la tienda de pruebas **y con la aprobación del usuario**. Nunca sin filtrar por `storeId`, ni en otras tiendas.
