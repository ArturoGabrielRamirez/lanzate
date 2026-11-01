# Gestión de producto: qué se puede hacer y qué tan claro es (informe de UX)

Fecha: 2026-10-31, `dev` v0.105.51. Solo lectura: no se cambió código. Está hecho **leyendo el código** de la lista y del detalle de producto; no abrí cada pantalla en el navegador para este informe, así que lo que dice sobre cómo se *ve* en celular es lo que el código indica (breakpoints y clases), a confirmar con capturas.

## 1. La pregunta

Hoy casi todo cambio sobre un producto pasa por el formulario de 4 pasos (Info, Multimedia, Opciones/variantes, Configuración). El usuario quiere ir pensando en **resolver cosas puntuales sin atravesar el formulario** (agregar una imagen, ajustar stock, agregar una variante) desde el detalle del producto o desde la tarjeta/fila, **sin sumar dificultad**, y que sea **intuitivo en celular y en escritorio** (por ejemplo: ¿la flecha de "ver detalles" invita a pensar que es el detalle?).

## 2. Mapa de lo que hay hoy

**Lista de productos** (`product-card-row.tsx`, una fila por producto):
- **Escritorio ancho (xl)**: seis botones de solo ícono, sin texto: lápiz (editar), duplicar, ⇄ (transferir stock), papelera, **↗** (ver detalles) y un chevron (expandir variantes). Los nombres solo aparecen en un tooltip al pasar el mouse.
- **Menos de xl** (tablets y celulares): un botón "⋯" que abre un menú con texto (Ver detalles, Editar, Duplicar, Transferir stock, Eliminar), más **↗** y el chevron siempre visibles.
- El **nombre del producto** también es un enlace al detalle. O sea que hay **tres formas** de llegar al detalle: el nombre, el ↗ y "Ver detalles" del menú.

**Detalle del producto** (`product-admin-detail-content.tsx`):
- Tarjeta de **Detalles** con un lápiz chico por sección (tipo, estado, marca, precio, inventario...) que abre el formulario **directo en el paso que corresponde**. Esto ya es "editar donde lo ves", y es la mejor idea que hay hoy.
- Tarjeta de **Imágenes** (galería de escritorio y grilla de celular) y de **Precios**: solo se ven, sin ninguna acción.
- Pestañas: **Variantes**, Envío, Sucursales, Actividad, Lotes y Vencimientos. **Tres de las cinco (Envío, Sucursales, Actividad) dicen "Próximamente"**.
- Cada variante tiene su fila con ver / editar (diálogo con SKU, precio, costo, código de barras) / eliminar.

## 3. Qué tarea se puede hacer dónde

| Tarea | Fuera del formulario | Dentro del formulario |
|---|---|---|
| Ver el detalle | Sí (nombre, ↗, menú) | – |
| Cambiar nombre, estado, marca | Sí: lápiz de la tarjeta de Detalles (abre el paso correcto) | Paso 1 |
| Cambiar precio, SKU, costo de **una variante** | Sí: lápiz de la fila de variante | Paso 3 |
| **Agregar o quitar una imagen** | **No** (la tarjeta de Imágenes no tiene acción) | Paso 2 |
| **Cambiar el stock** (sumar, restar, fijar) | **No** en pantalla. Solo "Transferir stock", que mueve entre sucursales sin cambiar el total | Paso 3 (stock de la variante) o pestaña de lotes si vence |
| **Agregar una variante** | **No** | Paso 3 (opciones, y se regeneran las variantes) |
| Duplicar, eliminar | Sí | – |

## 4. Hallazgos (con evidencia en el código)

1. **El ícono ↗ ("ver detalles") no comunica "detalle".** `ArrowUpRight` es, por convención, "abrir en otra pestaña / sitio externo", pero acá navega dentro de la misma app. Además es redundante con el nombre (que ya es un enlace) y con el chevron. En escritorio, por falta de texto, una persona nueva no tiene cómo saberlo salvo pasando el mouse. Se confunde fácil con el chevron de "expandir", que está pegado.
2. **Seis botones de solo ícono en una fila** (xl). Editar y eliminar se reconocen; **duplicar** y sobre todo **⇄ (transferir stock)** no: ⇄ puede leerse como "mover", "ordenar" o "intercambiar". Los tooltips no existen en celular.
3. **Imágenes: no hay acción en el detalle.** La tarjeta incluso tiene el título "Images" **escrito en inglés a mano** en `product-hero-card.tsx` (se ve en toda la app en español). Para agregar una foto hay que abrir el formulario y llegar al paso 2.
4. **Stock: la pantalla no deja ajustarlo.** Existe `updateInventoryAction` (con servicio y permiso), pero **la usa solo el asistente Navi** (`ai-tools.service.ts`), no ninguna pantalla. O sea que Navi puede cambiar stock y una persona no puede, salvo por el formulario. Lo que se llama "Transferir stock" no cambia el total, solo lo mueve.
5. **Variantes: "Agregar variante" no existe de verdad.** El botón "Agregar variante" está en `product-identity-card.tsx` y **enlaza a la misma página del producto** (`/products/{id}`), o sea a donde ya estás; y **ese componente no se usa en ninguna pantalla** (código muerto). Las variantes solo se crean tocando las opciones en el paso 3 del formulario. El diálogo de editar variante tampoco incluye el stock.
6. **Pestañas "Próximamente"** (3 de 5): ocupan espacio y cada clic en una promete algo que no hay. Bajan la confianza en el resto.
7. **Tres lápices del detalle apuntan a un paso que no existe.** En `product-details-card.tsx` los lápices de "Controlar inventario", "Permitir promociones" y "Destacado" abren el formulario con `initialStep` 5, pero el formulario tiene **4 pasos** (`CREATE_PRODUCT_TOTAL_STEPS = 4`), y `useOpenAtStep` ignora un paso inválido: el formulario se abre en el **paso 1**, no en Configuración (4). Probable error de numeración; a confirmar en el navegador.
8. **Celular y tablet: lo más usado está escondido en "⋯".** Editar, duplicar y transferir stock están dentro del menú; solo ↗ y el chevron quedan a la vista. El menú sí tiene texto (bien), pero hay que adivinar que "⋯" lo contiene. Los botones `icon-sm` además probablemente quedan por debajo de los ~44 px recomendados para tocar (a medir).

## 5. Principios para mejorar sin sumar dificultad

- **Editar donde lo ves.** Es lo que ya hace el lápiz de las secciones de Detalles; extenderlo a Imágenes, Stock y Variantes, sin inventar pantallas.
- **Una acción, un lugar, un nombre.** Un solo camino principal al detalle (el nombre del producto y un botón "Ver"), y que cada ícono se parezca a lo que hace.
- **Texto donde haya duda.** Los íconos solos se reservan para lo universal (editar, eliminar, cerrar); lo demás lleva texto o va en un menú con texto. Es lo que hicimos con las imágenes (barra siempre visible + menú ⋯ con nombres).
- **Misma lógica en celular y escritorio**, cambiando solo el contenedor (popover en escritorio, hoja inferior en celular: `PopoverDrawer`), no las acciones.
- **No mostrar lo que no existe** (pestañas "Próximamente").
- **Reusar lo que ya hay**: `EditProductForm` con `initialStep`, `MediaManagerDialogs` y `replaceItem`, `updateInventoryAction`, `PopoverDrawer`.

## 5b. ¿Hace falta recorrer el formulario hasta el final para guardar?

Hoy sí: en `stepper.tsx` el botón de guardar solo aparece con `isLastStep`, y el indicador de pasos no deja saltar hacia adelante (`disabled: stepNumber > currentStep`). Abrir el formulario en el paso 2 con `initialStep` no alcanza: habría que pasar por los pasos 3 y 4. No se puede adivinar la intención de la persona, pero **la intención se conoce por dónde entra**: el lápiz de una sección dice qué quiere cambiar. Tres opciones:

1. **"Guardar" en cualquier paso (al editar).** Es lo más barato: un botón Guardar siempre visible junto a Siguiente cuando el producto ya existe. Cuidado: la validación de "todos los pasos" (`validateAllSteps`) hoy mira los pasos 1 y 3, que no están montados si se entró por el 2; hay que partir de los datos cargados como válidos.
2. **Modo "una sección".** El lápiz de una sección abre el mismo diálogo mostrando **solo ese paso**, con título propio ("Imágenes del producto"), Cancelar y **Guardar**, y guarda **solo esa sección** (`updateProductAction` ya acepta cambios parciales: `images`, `basicInfo`...). Es el que mejor encaja con "no llevar al usuario hasta el final": entrar desde una sección = hacer solo esa cosa. Bonus: al mandar solo lo que cambió, no se pisan otras secciones si dos personas editan a la vez. El "Editar" general de la lista sigue abriendo el formulario completo.
3. **Edición directa, sin diálogo de formulario** (el destino a mediano plazo). Imágenes: cada acción (agregar, reemplazar, quitar, hacer principal) se guarda sola, como ahora el logo de la tienda; Stock: un diálogo "Ajustar stock" con su propio Guardar; Variantes: diálogo propio. Es lo más cómodo, pero es el que más lógica nueva pide (por ejemplo guardar imágenes sueltas y borrar los archivos viejos después de guardar).

**Recomendación:** empezar por la opción 2 (más la etapa A de §6), porque se apoya en piezas que ya existen y cambia el flujo sin cambiar la pantalla; la opción 1 puede ir adentro como mejora menor; la 3 queda como dirección para imágenes y stock.

## 6. Propuesta por etapas (ramas chicas, de menor a mayor esfuerzo)

**A. Arreglos rápidos, sin diseño nuevo** (una rama):
- Cambiar el ícono ↗ por uno que diga "ver" y ponerle texto en celular/tablet (menú y botón); dejar el nombre como enlace.
- Corregir el paso de los tres lápices (`editTrigger(5)` → el paso de Configuración).
- Traducir el título "Images" de la tarjeta.
- Ocultar las pestañas "Próximamente" hasta que existan.
- Borrar `ProductIdentityCard` (código muerto con el botón roto).

**B. Imágenes desde el detalle** (una rama):
- Un botón "Editar imágenes" en la tarjeta de Imágenes que abre el formulario **directo en el paso 2** (`initialStep={2}`): casi sin código nuevo.
- Más adelante, editar en el lugar sobre esa misma tarjeta (reusando las acciones por imagen y `replaceItem`), sin abrir el formulario.

**C. Ajustar stock** (una rama):
- Acción "Ajustar stock" (sumar, restar o fijar, con motivo) en el detalle de la variante y en el menú de la fila, usando `updateInventoryAction` y el permiso de stock que ya existen. Aclarar en pantalla la diferencia con "Transferir" (mueve entre sucursales).

**D. Agregar variante** (rama más grande, hay que decidir el modelo primero; ver §7):
- Un "Agregar variante" real en la pestaña Variantes.

**E. Barra de acciones unificada por ancho** (después de A–C, con lo aprendido):
- Una sola definición de las acciones de la fila/tarjeta que se muestre como botones con texto, ícono + texto o menú según el ancho, igual en lista y detalle.

## 7. Decisiones que necesito del usuario

1. **Ícono y nombre de "ver detalles"**: ¿"Ver" con ojo, o solo dejar el nombre como enlace y quitar el botón? (Recomiendo ojo + texto en celular, y mantener el nombre clicable.)
2. **Stock**: ¿ajustar es "sumar/restar" con motivo (auditable) o también "fijar cantidad"? Define si hace falta un historial de movimientos.
3. **Variantes**: hoy las variantes salen de combinar opciones (talle, color). ¿"Agregar variante" suelta debe poder crear una combinación nueva sobre las opciones existentes (lo simple), o también una opción nueva (más complejo)?
4. **Pestañas "Próximamente"**: ¿ocultarlas ya o las querés mostrar por una razón de producto?
5. **Orden**: mi recomendación es A, B, C, y recién ahí D y E.

## 8. Cómo validar que mejoró

Medir **cantidad de pasos** de estas tareas antes y después, en celular y escritorio, y probarlas con una persona que no conozca la app: "cambiar el precio", "agregar una foto", "sumar 10 unidades de stock", "agregar un talle nuevo", "ver el detalle". Si una persona nueva duda más de unos segundos antes de encontrar el botón, el ícono o el lugar no es claro.

## 9. Lo que este informe no cubre

- No verifiqué en el navegador (solo código); falta confirmar el hallazgo 7 y el tamaño real de los botones táctiles.
- No analicé el panel de **Inventario** (`/inventory`) ni la **tienda pública** (la restila otra persona).
- No mide tiempos ni uso real: es una revisión de diseño, no un estudio con usuarios.
