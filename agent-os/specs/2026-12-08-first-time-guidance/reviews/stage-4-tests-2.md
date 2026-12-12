# Etapa 4 (G3: producto vs variante): tests, vuelta 2

Resultado: **LISTO**. 0 bloqueantes, 0 importantes, 2 menores. dbtests: no aplican y `TEST_DATABASE_URL` no está definida; no se corrió `test:db`.

Cambios que cubre esta vuelta: la tarjeta pasó a un primer diálogo con pestañas (`ProductModelDialog`), `GuideDialog` pone el foco en el botón principal, el «?» pasó a un panel en línea (`ConceptHelpToggle` / `ConceptHelpPanel`, `max-h-[30dvh]`), Esc con el panel abierto cierra solo el panel, y el toast del primer producto lleva un `Button` global como acción.

## Tests escritos o actualizados

| Archivo | Casos |
|---|---|
| `__tests__/features/products/components/product-model-dialog.test.tsx` (nuevo, 19) | Con el `CreateProductFormDialog` real (phases reemplazadas por un marcador con `next/dynamic`; «diálogo de crear abierto» se lee de `isOpen` del contexto real): con `isFirstProduct`, sin marca y sin borrador el clic en el trigger muestra la guía y NO abre el de crear (y no escribe la marca solo por mostrarse); `isFirstProduct` falso o sin la prop (caso del botón de la barra) abre directo; con la marca puesta abre directo; con borrador no aparece; un nombre en blanco no es borrador. «Crear mi primer producto»: cierra la guía y abre el diálogo de crear UNA vez, después del cierre, y escribe la marca; el siguiente clic ya va directo. «Ahora no», Esc, X y clic afuera: se cierra, NO abre el de crear (se espera 700 ms), la marca queda escrita; tras cerrar, el siguiente clic abre el de crear y la guía no vuelve. Diálogo suelto: título, intro y dos pestañas (simple primero); pestaña simple con una frase de apoyo por elemento y `rounded-none`; pestaña «Con variantes» con producto, tres variantes, frases de apoyo y `rounded-none`; el botón principal tiene el foco al abrir; `onDismiss` antes y `onStart` una sola vez después del cierre; «Ahora no» nunca llama a `onStart` |
| `__tests__/features/onboarding/guides/product-model-explainer.test.tsx` (nuevo, 4) | dos pestañas en orden, empieza en simple; la segunda cambia el diagrama; vuelta a la primera; frase de apoyo por elemento y esquinas rectas en las dos |
| `__tests__/features/onboarding/guides/concept-explainer.test.tsx` (ampliado, +6) | `productSimple` en `full` y `compact` (producto, variante única, una frase por elemento); `full` por defecto; no hay lista de variantes y dice que la crea Lanzate; esquinas rectas; no se mezcla con `productVariants` ni `storeBranch` |
| `__tests__/features/onboarding/guides/guide-dialog.test.tsx` (ampliado, +2) | el botón principal tiene el foco al abrir; con el foco ahí el primer Esc cierra (un `onDismiss`, ningún `onClick`) |
| `__tests__/features/dashboard/dashboard-welcome-dialog.test.tsx` (ampliado, +2) | la bienvenida 2A abre con el foco en «Crear mi tienda» (no en «Ahora no»); el primer Esc la cierra y escribe la marca |
| `__tests__/features/onboarding/guides/concept-help-button.test.tsx` (nuevo, 9) | `ConceptHelpToggle`: nombre accesible, `aria-expanded` falso al inicio, sin tooltip; abre y cierra con `aria-expanded` acompañando; controlado (pide, no abre solo) y con estado del padre. `ConceptHelpPanel`: `storeBranch` un diagrama sin pestañas; `productModel` con las dos pestañas; `max-h-[30dvh]` + `overflow-y-auto` + `min-w-0`; en línea (sin portal); nada dibujado cerrado |
| `__tests__/features/products/components/create-product-dialog-header.test.tsx` (reescrito, 21) | Polyfill de `requestAnimationFrame`/`cancelAnimationFrame`. Títulos del 1 al 4; «?» solo en el paso 3; el «?» abre un panel en línea con pestañas (`aria-expanded`, dentro del encabezado); empieza en la pestaña simple y la otra muestra el diagrama de variantes; el toggle cierra; tope de 30dvh; sin tooltip; badge solo en el paso 1. `helpOpen` controlado (true muestra, false oculta), `onHelpOpenChange` con el valor siguiente (y no abre solo), con estado del padre, sin props funciona solo y el panel se cierra al cambiar de paso (y al volver al 3 está cerrado) |
| `__tests__/features/products/components/create-product-form-content-escape.test.tsx` (nuevo, 9) | Con el hook de teclado real y el `DialogContent` real (Radix) y el encabezado reemplazado por un stub que refleja `helpOpen`: con el panel abierto Esc cierra SOLO el panel (sin `setStep`, sin `closeDialog`, el diálogo sigue; se espera con `waitFor` por el timeout); el segundo Esc retrocede (`setStep(2)`); con el panel cerrado en el paso 3 Esc retrocede; el toggle sigue andando y luego Esc vuelve a retroceder; abrir y cerrar con Esc dos veces seguidas sin salir del paso; cambiar de paso con el panel abierto lo cierra y al volver al 3 está cerrado; en el paso 1 Esc llama a `closeDialog`; en el 2 vuelve al 1 |
| `__tests__/features/products/components/create-product-form-content.test.tsx` (actualizado, 13) | El toast ahora recibe un elemento React: se renderiza la acción y se hace click. «Ver producto» navega a `/stores/{subdomain}/products/{id}`; usa el subdomain de la ruta y el id devuelto; es un `<button type="button">` con clases (el `Button` global); al apretarla hace `toast.dismiss(<id del toast>)` y navega; sin `isFirstProduct` (omitido y `false`), sin subdomain, sin `payload.id` o sin payload: toast sin acción; mismo mensaje con y sin acción; mensaje con sucursal + acción; `isFirstProduct` se captura al apretar Crear (en los dos sentidos); error: toast de error y el diálogo sigue |
| `__tests__/features/products/components/create-product-method-selection-content.test.tsx` (reescrito, 6) | Se quitaron los 6 casos de la tarjeta. Quedan: las 5 opciones (5 radios), «Continuar» con manual por defecto y con la opción elegida, «Cancelar», y que la pantalla ya no tiene la tarjeta ni «Crear mi primer producto» ni escribe la marca |
| `__tests__/features/products/components/product-model-card.test.tsx` | **Borrado** (importaba el archivo que ya no existe); lo reemplaza `product-model-dialog.test.tsx` |
| `__tests__/features/stores/create-store-steps-guidance.test.tsx` (actualizado, 6) | Polyfill de `requestAnimationFrame`; el «?» ahora se prueba con `aria-expanded` falso/verdadero, panel en línea (sin portal) y que el mismo botón lo cierra |

Barra de la tienda (`store-header-toolbar`): `grep isFirstProduct features/stores` no encuentra nada, o sea el botón no recibe la prop y nunca muestra la guía. Queda cubierto por el caso «sin la prop» de `product-model-dialog.test.tsx`.

## Corridas

- Uno por uno con `bun test <archivo>` (nunca con filtro ni `*.integration.test.ts`): **73 archivos, 652 tests, 0 fallas**. Entran los de las etapas 1, 2A, 2B, 3 y 4 (todo lo que toca guías/onboarding, dashboard, tienda, `build-onboarding-steps`, `private-shell`, `floating-nav-bar`, etc.) y los de products relacionados (`add-product-button-gate`, `product-card-row`, `create-form/*`, `edit-form/*`, `admin-detail/*`, `shared/*`, `store-header*`).
- Fallas encontradas antes de arreglar los tests (todas del test, no del código): `create-store-steps-guidance` (4 casos) por `requestAnimationFrame` no definido al montar el `Collapsible` del «?» de la creación de tienda (se agregó el polyfill); `product-model-explainer` (4) por lo mismo con las pestañas de Radix.
- `bunx tsc --noEmit`: sin errores (salida vacía).
- `bunx eslint` sobre los 11 archivos de test tocados o nuevos: sin errores (un aviso de orden de imports corregido con `--fix`).
- `test:db`: no corrido (falta `TEST_DATABASE_URL`; además la etapa no tiene dbtests).

## Hallazgos

1. **menor** — `features/products/components/create-form/create-product-form-content.tsx:30`: `useParams()` se desestructura sin guarda; si devolviera `null` (fuera de una ruta del App Router, como un test sin `PathParamsContext`) revienta. Los tests le dan el contexto. Igual que en la vuelta 1: no hace falta tocarlo ahora.
2. **menor** — Límite de lo que se puede probar en happy-dom: «Enter activa Crear mi tienda» se prueba por el foco en el botón principal (el navegador convierte Enter en click sobre el botón enfocado; happy-dom no). Y que el clic fuera de la guía y el Esc anden con el foco real, el scroll del panel a 30dvh y el aspecto con los estilos del sitio quedan en la prueba manual de abajo.

Sin bloqueantes: ningún test se acomodó para pasar.

## Prueba manual (la hace el usuario)

Cuenta: la de pruebas (dueño, con su tienda ya creada, 0 productos para los pasos A a D). Las marcas viven en el navegador (`localStorage`), claves `onboarding-tour-completed-guide-product-model-dialog-<userId>`, `...guide-product-created-callout-<userId>` y `...guide-welcome-dialog-<userId>`.

### 0. Preparación

1. Abrir `/es/stores/<subdomain>/products`: tiene que verse el estado vacío con «Crear producto». Si hay filas, usar otra tienda sin productos o saltear A a D. **No borrar nada ajeno.**
2. En la consola del navegador, limpiar solo las marcas de esta cuenta y recargar con F5:
   `Object.keys(localStorage).filter(k => k.includes('guide-product-model-dialog') || k.includes('guide-product-created-callout')).forEach(k => localStorage.removeItem(k))`

### A. Primer diálogo con pestañas

Ruta `/es/stores/<subdomain>/products`, dueño, 0 productos. Apretar «Crear producto».
- **Antes** del diálogo de crear aparece «Antes de empezar: producto y variantes» con la frase de arriba y dos pestañas: «Producto simple» (abierta) y «Con variantes».
- Pestaña simple: Lámpara → «Variante única (lo que se vende)», con una frase por elemento. Pestaña «Con variantes»: Remera → tres variantes (S · Rojo, M · Rojo, M · Azul) con precio y stock y sus frases. Esquinas rectas en todas las cajas.
- Al abrir, el foco está en «Crear mi primer producto» (se ve el anillo de foco).
- **«Crear mi primer producto»**: la guía se cierra y enseguida se abre el diálogo de crear (el de las cinco opciones), **una sola vez** (sin parpadeo ni dos diálogos).
- Cerrar el de crear, volver a apretar «Crear producto»: **ya no sale la guía**, abre directo.

### B. Las otras formas de cerrar

Limpiar las marcas (paso 0.2) y recargar. Repetir con cada una, en tandas:
- «Ahora no»; **Esc**; la **X**; un clic **afuera** del diálogo.
- En las cuatro: la guía se cierra y **no** se abre el diálogo de crear. Apretar «Crear producto» otra vez: abre el de crear directo (la marca quedó escrita).

### C. Casos donde no tiene que aparecer

- Con 1 o más productos (otra tienda), «Crear producto»: sin guía.
- Con la marca puesta: sin guía.
- Empezar a crear un producto (escribir un nombre en el paso 1), cerrar el diálogo sin crear y volver a abrirlo: sin guía, vuelve el borrador.
- **Botón de la cajita de la barra de la tienda** (con 0 productos y la marca borrada): abre el diálogo de crear **sin** la guía. Anotar si sale.
- Búsqueda sin resultados en una tienda con productos: «Limpiar filtros», sin guía.

### D. «?» del paso 3 (panel en línea) y Esc

Borrar marcas si hace falta; elegir «Ingresar manualmente», poner nombre y seguir hasta el paso 3 «¿Cómo lo vendés?».
- Junto al título está el «?» (nombre «¿Qué es una variante?»). No está en los pasos 1, 2 ni 4.
- Apretarlo: se despliega **dentro del diálogo, debajo del subtítulo**, un panel con las dos pestañas (Producto simple / Con variantes). No flota ni se recorta. Cambiar de pestaña. Apretar el «?» de nuevo: se cierra.
- **Esc con el panel abierto**: se cierra **solo el panel**; el diálogo sigue en el paso 3. **Segundo Esc**: retrocede al paso 2. Con el panel cerrado, Esc retrocede. En el paso 1, Esc cierra el diálogo (puede preguntar si cancelar).
- Abrir el panel y apretar «Siguiente»/«Atrás»: al cambiar de paso el panel se cierra; al volver al 3 está cerrado.
- **Pantallas bajas**: achicar la ventana a unos 500-600 px de alto, con el panel abierto: el panel no pasa de ~30% de la altura de la pantalla y se desplaza por dentro; el título, el botón «?» y los botones de abajo siguen a la vista.
- **Móvil** (modo dispositivo, ~390 px): el diálogo es una hoja inferior; el panel entra sin cortarse, las pestañas se leen y no hay scroll horizontal.
- Igual en «Crear tienda» (paso 1, nota de la sucursal principal): el «?» abre el diagrama en línea bajo la nota y se cierra con el mismo botón.
- Repetir con «Escanear producto», «Crear con IA» y «Código de barras» (los que llegan al formulario).

### E. Toast del primer producto

Con la tienda en 0 productos, terminar de crear el primer producto.
- Toast verde de éxito con el botón **«Ver producto»**, con los estilos del sitio (mismo botón que el resto de la app, no un botón gris de Sonner). Mirar en claro y en oscuro.
- Apretarlo: el toast se cierra y se va a `/es/stores/<subdomain>/products/<id>`. En el detalle, banner «Ya cargaste tu primer producto» (se descarta con la X; al recargar no vuelve).
- Crear un **segundo** producto: el toast sale **sin** «Ver producto» y su detalle **sin** banner.

### F. Bienvenida del dashboard (2A) con el foco en «Crear mi tienda»

Con una cuenta sin tiendas y sin la marca `guide-welcome-dialog` (borrarla de `localStorage` y recargar), en `/es/dashboard`:
- Al abrir la bienvenida, el foco está en **«Crear mi tienda»**. Apretar **Enter**: la bienvenida se cierra y se abre el formulario de crear tienda.
- Repetir; con el foco ahí, **Esc**: cierra (un solo Esc) sin crear nada.
- «Ahora no» y la X siguen cerrando sin abrir el formulario.

### G. Idiomas y tema

Repetir A, D y E en `/en/...` (textos en inglés, sin claves crudas) y en modo claro y oscuro (contraste de pestañas, diagramas, panel y botón del toast).

### Casos que los tests no cubren

- **Visual**: esquinas rectas, contraste, foco visible, que el panel en línea no empuje los botones fuera de la vista en pantallas bajas.
- **Impresión del ticket y mail**: no aplican a esta etapa.
- **Varios dispositivos**: la marca es por navegador; la misma cuenta en otro navegador sin marca vuelve a mostrar la guía (esperado, no toca la base).
- **Sin conexión (modo avión del navegador)**: el formulario de crear producto no se usa sin conexión; comprobar solo que, con la página ya cargada y sin red, abrir «Crear producto» no deja diálogos rotos ni errores en la consola.
- **Importar productos y editar un producto**: sin cambios; abrirlos y ver que se ven igual.

### Cómo repetir con la misma cuenta

1. Marcas: borrar solo las claves del paso 0.2 (y `guide-welcome-dialog` para F) y recargar.
2. Volver a 0 productos: borrar **solo los productos creados en la prueba**, uno por uno desde la lista de la tienda de pruebas. Nunca sin filtrar por tienda.
