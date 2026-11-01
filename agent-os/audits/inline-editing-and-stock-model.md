# Edición directa en tablas y modelo de stock ilimitado

Análisis del 2026-11-01. Solo código y base de datos en lectura; no se probó nada con usuarios. Sigue a `product-management-ux.md` (la etapa B de ese informe es el modo "una sección").

## 1. Lo que se encontró en el detalle de producto: "Sin stock" en una variante que no cuenta stock

**Síntoma.** En un producto simple (una sola variante), la tabla de variantes del detalle dice "Sin stock" mientras la lista de productos dice "Ilimitado".

**Causa.** El stock ilimitado no existe como dato: se *infiere*, y cada pantalla infiere distinto.

| Dónde | Regla que aplica |
|---|---|
| Lista de productos (`product-card-row.tsx:101`) | Ilimitado si `!trackInventory` **o** (stock 0 y sin filas de inventario) |
| Tabla de variantes (`variant-card-row.tsx:62`) | `getInventoryStatus(totalStock)` a secas: 0 = "Sin stock" |
| Tarjetas "Sin stock" del producto (`get-product-admin-detail.data.ts:103`) | `totalStock === 0` cuenta como sin stock |
| Detalle de variante (`variant-details-card.tsx:64`) | cuenta sucursales sin filas como sin stock |
| Venta (POS) | según el comentario de `options-variants-step.tsx:262`, "sin fila de inventario, pero la venta igual busca una": 0 disponible |

**Verificado en el navegador (2026-11-01, producto "CocaCola" de la tienda de prueba, variante única):**

| Pantalla | Qué muestra |
|---|---|
| Lista de productos | "Ilimitado" |
| Ficha del detalle | "Control Inv.: **Rastreado**" y "Stock total **0 u.**" |
| Tarjeta Resumen | "1 **Sin stock**" |
| Tabla de variantes | etiqueta roja **SIN STOCK** |
| Caja (Nueva venta, buscando "Coca") | etiqueta **SIN STOCK** y "**0 unidades**", con el botón "Agregar" atenuado |

Cuatro pantallas de cinco dicen "sin stock / 0"; la lista es la única que dice "Ilimitado". Es decir, el dato guardado dice "se controla y hay 0" y la caja se comporta en consecuencia: lo que está mal es el **dato** (se quiso crear ilimitado y quedó como controlado), no solo la inferencia de la lista.

**Los datos lo confirman.** En la tienda de prueba, los 20 productos tienen `track_inventory = true` y **cero** filas en `variant_inventory`. Es decir, el estado "ilimitado" quedó guardado como "controla inventario, pero nunca se cargó". Ese estado era el que dejaba el formulario antes de sincronizar el interruptor "Stock ilimitado" con `trackInventory` (el comentario del paso de opciones cuenta el arreglo). Los productos viejos quedaron en el estado ambiguo.

**Es un solo problema con tres síntomas**: la lista dice una cosa, el detalle otra, y la venta una tercera. Y es **requisito previo** para editar stock directo: no se puede poner un lápiz sobre un número que cada pantalla interpreta distinto.

**Propuesta.**
1. Una sola función `getStockMode(variant)` → `unlimited | tracked`, en `features/products/utils/`, usada por las cuatro pantallas y por la venta. La regla: ilimitado = `!trackInventory`.
2. Corregir los datos viejos (es el arreglo de fondo: mientras sigan como "controlado, 0", la caja no deja vender esos productos). Decidir cómo (`trackInventory = true` y sin filas): (a) tratarlos como ilimitados al leer (lo que ya hace la lista) o (b) una migración que los pase a `trackInventory = false`. La (b) es más limpia pero toca datos: pide revisar la lista y que lo apruebes. Mientras no haya clientes reales es barata.
3. Los contadores "Sin stock" y "Poco stock" del producto ignoran las variantes ilimitadas.

## 2. Edición directa: opinión

**Sí, conviene, con límites.** Lo que ya existe en el servidor lo hace barato:

| Qué se edita | Acción que ya existe | Permiso |
|---|---|---|
| Precio, SKU, costo de una variante | `updateVariantAction` | `can_update_products` |
| Stock de una variante en una sucursal | `updateInventoryAction` | `can_manage_stock` |
| Nombre, estado, marca del producto | `updateProductAction` | `can_update_products` |

Las tres validan el permiso en el servidor y escriben en el historial de actividad (verificado: las tres llaman a `fireLog`). Las de variante y producto guardan qué campos cambiaron; la de stock guarda solo la cantidad nueva.

**Lo que ya hace `updateInventoryAction` y hay que tener en cuenta (leído en el código, no supuesto):**
- **Pisa la cantidad**: fija el valor, no suma ni resta. No registra un `InventoryMovement` con la diferencia; el tipo `MANUAL_ADJUSTMENT` existe y lo usa el descarte de stock de una sucursal, pero este camino no lo usa. Para "llegó mercadería, sumá 10" hay que decidir si se calcula la diferencia y se registra un movimiento (con motivo), o si se acepta el comportamiento actual.
- **Rechaza productos con vencimientos** (`tracksExpiry`): su stock se mueve solo por lotes, para que `VariantInventory` y la suma de lotes no se separen. El formulario ya deshabilita el campo; una edición directa de stock tiene que hacer lo mismo (sin lápiz, con una explicación que lleve a Lotes).
- **Ya tiene control de concurrencia**: acepta `expectedUpdatedAt` y falla con conflicto si otra persona escribió esa fila en el medio. Es justo lo que necesita una edición directa en una tabla compartida; hay que mostrar el conflicto ("alguien lo cambió, recargá").

**Los permisos son dos distintos**: un empleado puede tener `can_update_products` sin `can_manage_stock`, o al revés. La interfaz tiene que resolverlo *por campo*: el lápiz del precio se ve con uno, el del stock con el otro, y sin permiso el valor se muestra sin lápiz (no deshabilitado). La lista ya calcula `canEdit` y `canManageStock`.

**Dónde sí y dónde no**
- **Tabla de variantes del detalle: sí, es el lugar natural.** Ahí viven el precio y el stock de cada variante, y cada fila es una sola cosa: no hay ambigüedad. Es donde pondría el primer lápiz.
- **Lista de productos: solo para productos simples.** En un producto con varias variantes, el precio de la lista es un *rango* ($950–$1.200) y el stock es una *suma*: no hay un valor que editar. Para esos, el lápiz debería llevar a la tabla de variantes. Para un producto simple (una sola variante) el lápiz edita directo.
- **Nombre y estado**: sí en el detalle (encabezado); en la lista, solo si hay lugar.
- **SKU, marca, tipo, vencimientos**: no. Son cambios raros o con consecuencias (el SKU es único y lo usa el código de barras); mejor en el formulario.

**Decisiones de diseño que hay que tomar (no es solo "poner un lápiz")**
1. **Stock: fijar o ajustar.** "Poner el stock en 40" y "sumar 10" son operaciones distintas, y la segunda es la que se usa en un negocio (llegó mercadería). Propuesta: el lápiz del stock abre un panel chico con "Sumar / Restar / Fijar en" y motivo opcional, no un campo editable en la celda. Hoy `updateInventoryAction` solo pisa la cantidad (ver arriba), así que "sumar/restar" requiere calcular la diferencia y decidir si se registra un movimiento.
2. **Escritorio y celular.** Campo editable en la celda en escritorio; en celular, un panel inferior (`PopoverDrawer`, ya existe). Un campo dentro de la celda en pantalla chica es incómodo con el dedo.
3. **Conflicto con la fila.** Las filas de la lista son clickeables y tienen navegación por teclado (`data-row-interactive`). El lápiz tiene que parar el clic de la fila y no romper el teclado: Enter confirma, Escape cancela, Tab sale.
4. **Una sola pieza**, `InlineEditField` global, en vez de un editor por pantalla. Con el mismo comportamiento (guardar al confirmar, error en la misma celda, vuelve al valor anterior si falla).
5. **Validación**: reusar las reglas del formulario (precio positivo, dos decimales), no reescribirlas.

**Riesgo**: es una pieza nueva de interacción en la pantalla más usada. Conviene empezar por la tabla de variantes (un solo campo, precio) y mirar cómo se siente antes de ponerla en la lista.

## 3. Lo que sigue sin resolverse en el detalle de producto

- **Producto simple = una variante "fantasma".** El detalle muestra una tabla de "Variantes" con una sola fila que en realidad *es* el producto. Para un producto simple la pestaña Variantes sobra; lo que el usuario espera ahí es precio y stock del producto. Decisión abierta (ya estaba como pregunta 3 del informe anterior): ocultar la pestaña en simples y mostrar precio y stock directamente en el encabezado, o dejarla pero con un texto que lo explique.
- **Tabla de variantes de un producto simple**, vista en el navegador: el nombre de la variante, su subtítulo y la columna SKU muestran **el mismo texto tres veces** ("SKU-7C54ED41"), porque la variante no tiene atributos y el nombre cae al SKU. Y el botón de "ver detalle" de cada fila de esa tabla sigue siendo una flecha, no el ojo que ya usan las listas.
- **Imágenes**: no se pueden quitar todas al editar (`images: undefined` conserva las viejas). Bug conocido, sin arreglar.
- **Textos en inglés a mano** en pantallas vecinas: "Branch's activity" (detalle de sucursal), tarjeta "Navi en WhatsApp" (en español a mano, sin i18n).

## 4. Orden propuesto

1. `fix/stock-unlimited-single-source`: `getStockMode`, las cuatro pantallas y los contadores; decidir lo de los datos viejos. Chica, arregla un error visible, destraba lo demás.
2. Etapa B del informe anterior: modo "una sección" desde los lápices del detalle y "Editar imágenes".
3. `InlineEditField` + precio en la tabla de variantes (piloto). Después stock, después lista.
4. Producto simple sin pestaña Variantes (según lo que decidas).
