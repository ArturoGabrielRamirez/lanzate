# Auditoría de imágenes: edición, quitafondos y recorte

Informe del 2026-10-31, sobre `dev` v0.105.40. Nació de varios pedidos del 2026-10-29 y 2026-10-30: editar imágenes ya subidas, restaurar y pincel en el quitafondos, progreso real, y el banner que se ve estirado.

**Cómo se hizo.** Lectura del código de `features/global/{components,hooks,utils}/media`, de los cinco lugares que lo usan y de la API de `@imgly/background-removal` 1.7.0 instalada. El banner se midió en la app real (2026-10-31). Sin cambios de código todavía.

## 1. Mapa de lo que hay

| Pieza | Qué hace |
|---|---|
| `useMediaManager` | Lista de `MediaItem` (local, subiendo, subido, error). Valida, sube cada archivo apenas se agrega (`uploadMediaAction`), borra del storage al quitar, reordena, marca principal. |
| `ImageEditorDialog` | Dos caminos. **Destructivo** (recibe un `File`): recortar y quitar fondo, devuelve un archivo nuevo. **No destructivo** (recibe una URL): solo recorte por coordenadas, guarda `x/y/width/height/scale` y no toca el archivo. |
| `useBackgroundRemover` + `BackgroundRemoverView` | `@imgly/background-removal` en el navegador. Después del resultado hay pestañas "Comparar" y "Editar". |
| `useCanvasEditor` + `CanvasEditorView` | Pincel con modos borrar y restaurar, deshacer y rehacer, zoom. |
| `getCropStyle` | Convierte las coordenadas guardadas a CSS para mostrar el recorte. Lo usan avatar, banner, grilla y galería de producto, tarjeta de producto. |

Dónde se usa: pasos de medios al crear producto (`media-step`) y al crear tienda (`store-media-step`), `edit-store-images-button`, `media-field`, `store-header-visual` (reimplementa el flujo completo por su cuenta) y `payment-method-config-dialog` (sin editor).

## 2. Hallazgos

### H1. Una imagen ya subida no se puede editar de verdad
`openEditor` solo abre el editor si el item tiene `file` (`i.file != null`). Una subida tiene solo `url`, no `file`. Lo que sí existe para subidas es el recorte no destructivo (coordenadas). **No** se pueden quitar el fondo, ni recortar destructivamente, ni retocar con pincel una imagen que ya está en la tienda: hay que borrarla y volver a subir el archivo original. Los cuatro lugares con editor tienen el mismo `if (item?.file) manager.openEditor(itemId)`.

### H2. El pincel "restaurar" no restaura lo que el modelo borró de más
`useCanvasEditor` documenta: restaurar copia píxeles desde `history[0]`, que es **la imagen ya procesada** (con el fondo recortado), no la original. Entonces, si el modelo borró de más una parte del producto (un borde, un reflejo, una mano), "restaurar" no la trae de vuelta: esos píxeles ya son transparentes en el resultado. Para recuperarlos hay que descartar todo y volver a empezar. Restaurar debería copiar desde la imagen original.

### H3. El progreso del quitafondos es simulado
`useBackgroundRemover` anima un contador de 0 a 90 % con un temporizador (1 punto cada 100 ms), espera, corre el modelo (que puede trabarse un rato) y salta a 100 %. `@imgly/background-removal` 1.7.0 acepta `progress: (key, actual, total) => void` en su configuración, con el avance real de la descarga del modelo y de la inferencia. Hoy la barra miente: en la primera vez descarga el modelo (decenas de MB) y llega a 90 % mucho antes de que termine.

### H4. El banner de la tienda se ve estirado (medido)
Imagen 2133×815 (2,6:1, no es chica), recorte guardado 3:1 (`MEDIA_CONFIGS['store-banner'].aspectRatio = 3`), banda dibujada de ~2117×112 (≈17–19:1) con `object-fit: fill`. Resultado: estirada ~6× en horizontal. `getCropStyle` solo es correcto si el contenedor tiene la misma proporción que el recorte; el banner del encabezado nunca la tiene, y cambia con el ancho de la ventana. En las tarjetas (≈3:1) se ve bien.

### H5. Lógica de medios repetida en cinco lugares
`media-step`, `store-media-step`, `edit-store-images-button` y `media-field` combinan `useMediaManager` + `ImageEditorDialog` + estado del diálogo con variaciones mínimas. `store-header-visual.tsx` (~400 líneas) reimplementa además selector de método, cámara, observadores de subida, recorte del logo y del banner. Cualquier mejora (H1, H2, H3) tendría que repetirse en cada uno.

### H6. Reemplazar una imagen no es atómico
`removeItem` borra del storage en cuanto se quita. Para editar una subida hay que bajar el archivo, editarlo, subir la nueva y recién ahí borrar la vieja, conservando posición y principal. Si se borrara primero y la subida fallara, se pierde la imagen.

### H7. Menores
- `useMediaManager` deja `console.log` de depuración en cada subida.
- El progreso de subida (`UPLOAD_PROGRESS_START/PROCESSING`) también es fijo, no real (la server action no informa avance).
- Los tests de medios no cubren el flujo de edición.

## 3. Propuesta: cuatro ramas chicas, en este orden

| # | Rama | Qué incluye | Tamaño |
|---|---|---|---|
| 1 | `refactor/banner-crop-render` | Arreglar H4. Mostrar el recorte sin deformar (comportamiento "cover" con la franja que corresponde) y decidir la proporción del banner. Prueba en banner de tienda, perfil, avatar, tarjetas. | M |
| 2 | `fix/background-remover-restore-and-progress` | H2 y H3: restaurar desde la imagen original, y progreso real con el callback `progress`. | S–M |
| 3 | `feature/edit-uploaded-images` | H1 y H6: "Editar" sobre una imagen subida (recortar, quitar fondo, retocar). Baja el archivo desde la URL, abre el editor, **sube la nueva y recién después borra la vieja**, conservando posición y principal. | M–L |
| 4 | `refactor/media-editing-unification` | H5 y H7: un solo hook y componente para el flujo "item → editar → reemplazar", y adelgazar `store-header-visual` y los tres pasos que lo duplican. | L |

Por qué este orden: la 1 es lo más visible y la usa todo el mundo; la 2 corrige algo que falla hoy sin cambiar el flujo; la 3 es la funcionalidad nueva, y se apoya en la 2; la 4 limpia al final, cuando ya sabemos qué comparten todos.

## 4. Decisiones que necesito

1. **Banner** (rama 1). Dos caminos:
   - **A.** Mantener el recorte 3:1 y mostrar una franja fina centrada de lo recortado, sin deformar. Lo ya guardado sigue valiendo. Contra: se ve poco de la imagen (una franja de ~15 % de alto).
   - **B.** Cambiar la proporción del recorte del banner a una más ancha (por ejemplo 8:1 o 10:1), para que lo que elegís al recortar se parezca a lo que se ve. Contra: los recortes ya guardados (3:1) quedarían con otra proporción y habría que decidir si se re-encuadran o se muestran con A.
   Mi recomendación: A primero (no rompe nada) y B solo si la franja queda muy pobre.
2. **"Restaurar"** (rama 2): entiendo que significa traer píxeles de la imagen **original** (con fondo), como un pincel de "devolver lo que borró el modelo". ¿Es lo que querés?
3. **Reemplazo** (rama 3): la imagen editada se sube como **archivo nuevo** (URL nueva) y la vieja se borra después. Cualquier caché del navegador se evita sola. ¿OK?
4. **Dónde se permite quitar fondo** (rama 3): hoy es para productos y para el logo de la tienda, no para el banner. ¿Lo mantenemos así al editar subidas?
5. **Alcance de la rama 4**: ¿la hacemos en este mismo ciclo o la dejamos para después de lanzar, si sale muy grande?

## 5. Riesgos
- **CORS** al bajar la imagen del storage para editarla: los editores ya cargan con `crossOrigin = 'anonymous'`; hay que confirmar que el bucket público responde las cabeceras.
- El modelo del quitafondos se descarga del CDN de IMG.LY la primera vez (`publicPath` por defecto): vale la pena evaluar alojarlo nosotros si el progreso real muestra que tarda mucho.
- Calidad: el quitafondos corre en el navegador con WebAssembly; en celulares lentos puede tardar. El progreso real ayuda, no lo resuelve.

## 6. Decisiones tomadas (2026-10-31)
1. **Banner: opción A** (franja centrada sin deformar, el recorte sigue siendo 3:1 y se guarda por coordenadas). Hecha en `refactor/banner-crop-render`.
2. **Restaurar**: desde la imagen original, que el editor conserva en memoria durante la sesión (no se guarda nada extra en el servidor).
3. **Reemplazo**: archivo nuevo, y la vieja se borra después de guardar. Si la subida o el guardado fallan, se limpia el archivo nuevo y no se toca la vieja.
4. **Quitar fondo**: se mantiene solo para productos y el logo de la tienda (no tiene sentido en portada, avatar, QR ni comprobantes).
5. **Rama 4** (unificación): en este ciclo.

## 7. Pendiente: el recorte del banner no muestra qué parte se ve (2026-10-31, a estudiar)
Después de `refactor/banner-crop-render` el banner ya no se deforma, pero queda una desconexión: el diálogo de recorte muestra la selección 3:1 entera y la banda del encabezado muestra solo una franja central de ella, que cambia con el ancho de la pantalla (medido en la tienda de prueba: en una banda de 2117×112 se ve el ~16 % central del alto del recorte). Uno recorta los cohetes enteros y en el encabezado ve solo los ojos.

| Pantalla | Proporción de la banda | Qué se ve del recorte 3:1 |
|---|---|---|
| Celular | ~3,5:1 | casi todo |
| Tablet | ~7:1 | la mitad central |
| Notebook | ~12:1 | un cuarto central |
| Monitor ancho | ~17:1 | el 16 % central |

Opciones a estudiar (no se resolvió; el usuario pidió analizarlo con más calma):
- **C. Guía de zona visible en el diálogo de recorte** (recomendada como primer paso): mantener 3:1 y marcar sobre la selección la franja que siempre se ve ("Zona siempre visible"), como las zonas seguras de las portadas de redes. Solo una superposición para el banner; no cambia lo guardado.
- **B. Proporción de recorte más ancha** (por ejemplo 12:1): se parece más a lo que se ve en notebooks, pero se elige una tira muy fina y en celulares se corta de los costados.
- **Vista previa en vivo** de la banda a distintos anchos dentro del diálogo (más trabajo, más claro).
- Decidir si la altura de la banda del encabezado (112 px) o su ancho máximo se pueden acotar para que la proporción varíe menos entre pantallas.

Cualquiera de estas va en una rama aparte (`refactor/banner-crop-guide`), después de la rama 4 o entre medio si molesta mucho.

## 8. Hallazgo nuevo al probar la rama 2 (2026-10-31): el pincel no pintaba
Al probar en el navegador, ni "Borrar" ni "Restaurar" cambiaban nada. `useCanvasEditor.drawOnCanvas` calculaba la posición del mouse con `getBoundingClientRect()` del canvas de trabajo (`compareCanvasRef`), que está dentro de un contenedor `hidden` y mide 0×0: la escala daba infinito y el trazo caía fuera del canvas. Además el canvas que se ve en la pestaña "Editar detalles" es una tercera copia que solo se redibuja al re-renderizar. Se corrigió en `fix/background-remover-restore-and-progress` (el mouse se mide contra el canvas sobre el que se dibuja y se refresca ese canvas en cada trazo). Conviene tenerlo en cuenta en la rama 4: tres canvas para una sola imagen es frágil.

## 9. Lo que mostró la verificación de punta a punta (2026-10-31)
Probado en el alta de producto real (subir → recortar → quitar fondo → "Usar imagen" → quitar). Funciona, y salieron tres cosas para las próximas ramas:
1. **Cada archivo se sube dos veces en desarrollo.** El log del servidor muestra dos `uploadMediaAction` por imagen, con ~1 s de diferencia. `useMediaManager.addFiles` dispara las subidas **dentro** del actualizador de `setItems`; con `reactStrictMode` (modo desarrollo) React ejecuta los actualizadores dos veces, se crean dos juegos de items con ids distintos y se suben ambos, pero solo uno se queda en la lista. La subida del otro termina sin ningún item que la reciba y **el archivo queda huérfano en el storage**. En producción no hay doble ejecución, pero tener efectos secundarios dentro de un actualizador de estado es un error latente. Rama 3 o 4: mover el disparo de las subidas a un efecto o a un manejador, fuera del actualizador.
2. **Los archivos cancelados quedan huérfanos** (RESUELTO en la rama 4c, `feature/media-orphans-cleanup`: el alta de producto y de tienda borran lo subido si se cierran sin crear) (ya anotado): la imagen se sube al elegirla, aunque después se cancele la creación. Sin limpieza general.
3. **El borrado se ve como "no borrado" por el caché del CDN**: la URL pública responde 200 hasta una hora después de borrar (`cache-control: public, max-age=3600`), aunque el archivo ya no exista (con un parámetro nuevo responde 400). No es un fallo, pero conviene saberlo al probar.
4. **El pincel no respondía al toque** (solo `onMouseDown/Move/Up`): resuelto en la misma rama con eventos de puntero (`onPointerDown/Move/Up/Cancel`), captura del puntero y `touch-action: none`. Probado con eventos de toque simulados; falta probarlo en un teléfono real.

En la prueba se generaron 4 archivos de prueba en `product-images/` (2 duplicados por el punto 1); los 4 se borraron al terminar (dos por la interfaz y dos con `deleteMediaAction`), verificado en `storage.objects`.

## 10. Ajustes tras probar la rama 2 (2026-10-31)
El quitafondos se sentía trabado porque la inferencia corre en el hilo de la página: ahora va en un Web Worker y la barra avanza sola durante ese tramo. "Editar detalles" ya no scrollea (el canvas se adapta al alto del diálogo) y el pincel dibuja su tamaño sobre el cursor. Pendiente de probar en el diálogo real de alta de producto (620 px de alto) y en un teléfono.

## 11. Rama 4 partida en tres (2026-10-31)
Por tamaño se divide: **4a** `fix/media-upload-side-effects` (el punto 1 de §9: efectos fuera del actualizador, hecho), **4b** `refactor/media-editor-flow` (H5: un solo flujo ítem → editar → reemplazar para `media-step`, `media-field`, `store-media-step` y `edit-store-images-button`, adelgazar `store-header-visual`, y los tres canvases de `useCanvasEditor`) y **4c** `feature/media-orphans-cleanup` (punto 2 de §9: limpieza al cancelar el alta, y un script de huérfanos con modo "solo listar" que se revisa antes de borrar nada).
