# Editar imágenes ya subidas — análisis (rama 3 del plan de imágenes)

> **Estado: terminado** (revisado el 2026-11-25). Implementado en las ramas 3a (v0.105.43, permisos de subida y borrado) y 3b (v0.105.45, editar imágenes ya subidas). Ver §7.

Fecha: 2026-10-31, `dev` v0.105.42. Continúa `agent-os/audits/media-unification.md`. Solo lectura: no se cambió código ni datos.

## 1. Cómo funciona hoy

| Lugar | Qué se puede hacer con una imagen ya subida |
|---|---|
| Producto (alta y edición, `MediaStep`) | Solo **re-recortar** (recorte no destructivo por coordenadas). El lápiz del editor (recorte + quitar fondo) aparece **solo si el ítem tiene `file`**, o sea una foto recién elegida en esta sesión. Un producto que se abre para editar viene de la base sin `file`, así que **no se le puede quitar el fondo ni recortar de nuevo "de verdad"**. |
| `MediaField` genérico | Igual: `handleOpenEditor` exige `item.file`. |
| Logo de tienda | El botón "editar" baja la imagen con `fetchAsFile` y abre el editor (recorte + quitar fondo). Funciona. Al guardar sube la nueva pero **nunca borra la vieja**. |
| Banner de tienda | Solo recorte no destructivo (correcto: no lleva quitafondos). |
| Avatar / banner de perfil | Fuera de alcance (usan el selector de medios propio). |

## 2. Hallazgos

**H1 — Reemplazar hoy pierde posición, principal y recorte.** `handleEditorComplete` (en `MediaStep`, `MediaField` y `EditStoreImagesButton`) hace `removeItem(viejo)` y después `addFiles([nuevo])`. El nuevo se agrega **al final**, no es principal aunque el viejo lo fuera (queda principal "la primera", otra imagen), y pierde `altText` y `cropCoords`.

**H2 — En edición de producto, borrar al instante rompe el producto si se cancela.** `removeItem` borra del storage en el momento (`deleteMediaAction`), pero la fila `product_images` sigue apuntando al archivo hasta que se guarda el formulario. Si la persona quita o reemplaza una imagen y cierra el diálogo sin guardar, **el producto queda con una imagen rota**. Es un problema que ya existe con "quitar" y que reemplazar agravaría.

**H3 — Se acumulan archivos huérfanos.** Medido hoy en la base (solo lectura):

| Bucket | Archivos | En uso | Huérfanos |
|---|---|---|---|
| `product-images` | 86 | 4 (+1 imagen externa) | 82 |
| `store-logos` | 21 | 4 | 17 |
| `store-banners` | 42 | 5 | 37 |

Ninguna referencia a un archivo propio está rota (0 en logos, 0 en banners, 0 en productos propios; la única "rota" es una imagen de Open Food Facts, que es una URL externa). Los huérfanos vienen de: reemplazos sin borrar lo viejo (logo/banner), subidas canceladas, y la doble subida de desarrollo (audit media §9).

**H4 — `removeItem` borra dentro de un updater de estado.** Captura `urlToDelete` dentro de `setItems(prev => …)` y lo usa después. Funciona solo cuando React ejecuta el updater en el momento; si lo pospone, `urlToDelete` sigue en `null` y no se borra nada (y en StrictMode el updater corre dos veces). El borrado es probabilístico. Para reemplazar hay que sacarlo de ahí.

**H5 — `deleteMediaAction` no valida dueño para tienda/producto.** Solo verifica pertenencia para avatar/banner de usuario; para el resto dice que lo hace la action de la feature, pero hoy cualquiera con sesión puede pedir borrar cualquier URL de esos buckets si la conoce. Es una brecha de seguridad previa; conviene cerrarla antes de que más pantallas la llamen (ver §5).

**H6 — Imágenes externas.** Productos creados con el escaneo de código de barras guardan la URL de Open Food Facts u otros. Descargarlas desde el navegador (`fetch`) falla por CORS, y tampoco hay nada que borrar del storage al reemplazarlas.

## 3. Diseño propuesto

**Reemplazar = conservar el ítem, cambiar su archivo.** Nueva función pura `replaceMediaItem(items, itemId, newFile)` (con tests): el ítem mantiene `id`, `position`, `isPrimary` y `altText`; cambia `file`, `url` (blob), `status: 'local'`, `cropCoords: null` y guarda `replaces: urlVieja` (solo si la vieja estaba subida a nuestro storage). Después sube como cualquier ítem local.

1. **Subir primero, borrar después.** Si la subida falla, el ítem **vuelve a la imagen vieja** (se restaura `url`/`status` anteriores) y se muestra el error; nunca se borra la vieja.
2. **Borrado fuera del updater** (corrige H4): el efecto que sigue a "subida OK" llama a `deleteMediaAction(viejo)`.
3. **Borrado diferido en edición de producto** (corrige H2): el manager lleva una lista `pendingDeletes` (URLs reemplazadas o quitadas que ya estaban guardadas). En modo inmediato (alta, tienda) se borra al terminar la subida; en modo diferido (edición de producto) se borra **después de guardar con éxito**. Si se cancela, se borran en cambio los archivos **nuevos** subidos en la sesión (así no quedan huérfanos ni se rompe el producto).
4. **Origen del archivo a editar**: `fetchAsFile` (ya existe en `features/stores/utils/`) se mueve a `features/global/utils/media/` y se usa para bajar la imagen desde la URL pública. Solo para URLs de nuestro storage (H6): para URLs externas el lápiz no aparece.
5. **UI**: el lápiz del `MediaItem` pasa a aparecer también en ítems subidos (hoy exige `file`); al tocarlo se descarga la imagen (spinner mientras tanto) y se abre `ImageEditorDialog`. Quitar fondo solo para producto y logo de tienda; el banner queda con recorte no destructivo.
6. **Tienda**: el logo reutiliza lo mismo, de modo que al guardar el nuevo logo se borra el anterior (arregla los 17 huérfanos futuros); lo mismo para el banner al subir uno nuevo.

## 4. Decisiones que necesito del usuario

1. **Borrado diferido en edición de producto** (H2): ¿lo hacemos en esta rama? Recomendado: sí; sin eso, reemplazar en edición puede dejar productos con imagen rota.
2. **Imágenes externas** (H6): recomendado ocultar el lápiz (solo se pueden quitar/reemplazar subiendo otra). Alternativa: proxy en el servidor (más trabajo y superficie de seguridad).
3. **Recorte al reemplazar**: el nuevo archivo llega ya recortado, así que `cropCoords` se reinicia a null. ¿De acuerdo?
4. **Seguridad de `deleteMediaAction`** (H5): recomendado arreglarlo primero en una rama chica aparte (`fix/delete-media-ownership`), porque esta rama agrega más llamadas a esa action.
5. **Limpieza de huérfanos** (H3): recomendado dejarla para la rama 4 como script con "dry run" (lista, no borra) y que lo revises antes de ejecutar; no se toca el storage en esta rama.

## 5. Plan de ramas actualizado

| # | Rama | Qué incluye |
|---|---|---|
| 3a | `fix/delete-media-ownership` | `deleteMediaAction` valida dueño (tienda/producto) + tests. |
| 3b | `feature/edit-uploaded-images` | Diseño de §3: `replaceMediaItem`, subir-primero/borrar-después, borrado diferido, lápiz en ítems subidos, logo/banner borran el anterior. |
| 4 | `refactor/media-editing-unification` | Doble subida en dev (updater con efectos), tres canvases, script de huérfanos con dry-run, limpieza al cancelar el alta. |
| 5 | `refactor/banner-crop-guide` | Guía "zona siempre visible" en el recorte del banner. |

## 6. Tests previstos (3b)

- `replaceMediaItem`: conserva posición/principal/alt, reinicia recorte, guarda `replaces` solo si estaba subida, no hace nada con ítem inexistente.
- Planificador de borrados: inmediato vs diferido, descarta duplicados, no incluye URLs externas ni blobs.
- Revertir a la imagen vieja si falla la subida.
- Prueba en navegador: editar una imagen subida de un producto (quitar fondo), verificar posición/principal, que la vieja se borra solo tras guardar, y que cancelar deja el producto intacto.

## 7. Implementación (rama 3b, 2026-10-31)
Hecho según §3 y las decisiones de §4 (1, 2, 3 aprobadas; 4 resuelta en las ramas 3a y 3a-bis). Sorpresa que apareció al implementar: la edición de producto usa el id del **producto** como carpeta (el alta usa el de la tienda), que rompió la validación de la rama 3a y se corrigió en `fix/media-ownership-product-folders`. Pendiente de probar en el navegador: editar una imagen subida de un producto (quitar fondo), ver que conserva lugar y principal, que el archivo viejo se borra recién al guardar, y que cancelar deja el producto intacto. Hallazgo aparte: al **quitar todas las imágenes** de un producto, `mapFormStateToUpdateInput` manda `images: undefined` y la base conserva las filas anteriores, así que no se puede dejar un producto sin imágenes (no se tocó).
