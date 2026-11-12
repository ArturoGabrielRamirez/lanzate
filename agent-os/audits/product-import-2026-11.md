# Importar productos desde archivo (R-17 y R-64)

Escrito el 2026-11-11 sobre `dev` v0.107.0. Reúne las decisiones tomadas, lo que ya está hecho, lo que falta y lo que se sabe de la plantilla de Tienda Nube. La entrada de la hoja de ruta es `launch-roadmap-2026-11.md` (R-17, R-64).

## Estado

| Parte | Rama | Estado |
|---|---|---|
| Lectura de CSV, mapeo de columnas, variantes, SKU generado, errores por fila | `feature/product-import-parser` | Hecho (v0.106.3) |
| Servidor: crea por tandas, límites del plan, SKU repetido, registro y notificación | `feature/product-import-server` | Hecho (v0.107.0), con la migración `PRODUCTS_IMPORTED` aplicada |
| Pantalla: archivo, mapeo, vista previa, progreso, "Activar todos", entrada en el diálogo de crear producto | `feature/product-import-dialog` | Pendiente |
| Excel (`.xlsx`) | rama aparte, después de la pantalla | Diferido |
| Plantillas de otras plataformas (R-64) | `feature/product-import-templates` | Pendiente |

## Decisiones de R-17 (2026-11-11)

1. **Formatos:** CSV primero, con plantilla de Lanzate descargable. Excel (`.xlsx`) después, **leído en el navegador** para no usar en el servidor la versión de `xlsx` con avisos de seguridad.
2. **Variantes:** una fila por variante, agrupadas por nombre; columnas "Opción 1" y "Valor 1" hasta la 3. Una fila sin opciones es un producto simple. Una fila sin nombre y con opciones cuelga del producto anterior.
3. **SKU vacío:** se genera (`RA-001`) y se muestra en la vista previa. Nunca queda vacío.
4. **SKU que la tienda ya tiene:** se omite la fila y se informa. Actualizar productos existentes queda para una v2.
5. **Nombre repetido:** se importa con aviso, como la pista de R-35.
6. **Stock:** un solo selector de sucursal para todo el archivo (el de R-65); la columna "Stock" va ahí y vacío vale 0. No hay columna "Sucursal". Cualquier mejora futura del flujo de stock se adapta después.
7. **Estado:** todo entra como borrador. En la lista de productos va un aviso con "Activar todos", con el estilo del aviso de órdenes sin login.
8. **Campos de v1:** nombre, descripción, marca, precio, costo, SKU, código de barras, stock, opciones y medidas (peso en kg; ancho, alto y profundidad en cm). Quedan afuera categorías, precio promocional, vencimientos, digitales e imágenes.
9. **Filas con error:** se importan las válidas y se descarga un informe de errores en CSV.
10. **Tamaño:** hasta 5.000 filas por archivo (alineado con R-18).
11. **Plataformas:** empezar por Tienda Nube. Hace falta un export real; avisar a Arturo cuando haga falta.
12. **Estilo:** al probar las pantallas nuevas se decide caso por caso si queda en el estilo industrial o en el redondeado viejo.

Decisiones que se tomaron al implementar: máximo 3 opciones por producto (es el tope del plan FREE); un costo de 0 se lee como "sin costo", porque el esquema del alta solo acepta costos positivos; los precios van de 0,01 a 999.999,99 como en el formulario.

## Cómo funciona el servidor

- `getProductImportContextAction(storeId)`: devuelve los SKU, slugs y nombres que la tienda ya tiene, y cuántos productos más permite el plan (`remaining`), para que la vista previa avise antes de importar.
- `importProductsAction`: crea una tanda de hasta 50 productos como borrador, cada uno en su transacción, por `createProductService` (el mismo camino del alta). La sucursal del stock tiene que estar abierta y ser de la tienda; si no, no se crea nada. Una fila que falla no frena a las demás.
- **Tope del plan** (FREE 50, PRO 2.000, ENTERPRISE 20.000 productos por tienda): si se alcanza en medio de una tanda, se importan los que entran y el resto se informa como `PLAN_LIMIT` sin probarlos. Opciones por producto: FREE 3, PRO 15, ENTERPRISE 50.
- `finishProductImportAction`: una sola vez al terminar. Un único registro `PRODUCT_IMPORTED` y una única notificación `PRODUCTS_IMPORTED` al resto del equipo, más la revalidación de listas y tienda pública.
- El cliente manda tandas de 25 (máximo 50) y suma los resultados. El límite de cuerpo de las acciones es 3 MB y no hay `maxDuration`: si hace falta, la página de la pantalla lo declara.
- Tests: `__tests__/features/product-import/` (unitarios) y `import-products-chunk.dbtest.ts` (contra la base local).

## Tienda Nube (R-64)

Fuente: la página de ayuda "Cómo completar el Excel de carga masiva de productos" de Tienda Nube. Nombra las columnas por el título de su sección, no por el encabezado literal del archivo: **confirmar contra un export real**.

**Cómo representa las variantes:** una fila por variante, todas con el mismo "Identificador de URL". Lo que es del producto (nombre, categorías, descripción, marca) va solo en la primera fila; precio, costo, peso, medidas, stock y SKU van en cada fila. Hasta 3 pares "Nombre de propiedad" / "Valor de propiedad".

| Columna de Tienda Nube | Qué hacemos |
|---|---|
| Identificador de URL | Agrupa las variantes de un producto. Hoy el parser agrupa por nombre: agregar este campo para la plantilla |
| Nombre, Descripción, Marca | Se importan |
| Nombre de propiedad 1-3, Valor de propiedad 1-3 | Opciones y valores (ya reconocidos por el parser) |
| Precio | Se importa (decimales con punto) |
| Costo, SKU, Código de barras | Se importan |
| Peso (kg), Alto, Ancho, Profundidad (cm) | Se importan (aparecen solo si la tienda tiene un envío configurado) |
| Stock | Ver la decisión abierta de abajo |
| Precio promocional | No se importa: Lanzate tiene un solo precio por variante. Avisar en la vista previa |
| Categorías, Tags, Título y Descripción para SEO, Producto físico, MPN, Sexo, Rango de edad, Envío sin cargo, Mostrar en tienda, Visibilidad | No se importan (todo entra como borrador; categorías sigue siendo un stub) |

Valores especiales de su plantilla: en "Precio" y "Precio promocional", `-` borra el valor; en "Stock", vacío en un producto nuevo es **stock infinito**, `0` es sin stock y `-` es infinito. Formato: CSV con coma, UTF-8. La página no da un máximo de filas ni describe columnas de imágenes.

**Decidido (2026-11-11):** el stock vacío de la plantilla de Tienda Nube se importa como **ilimitado** (en Lanzate es un valor por variante), como dice su plantilla. En el importador genérico de Lanzate sigue valiendo 0.

**Probado con la plantilla real** (la que descarga Tienda Nube, `productos.csv`): el archivo viene separado por `;` (la página de ayuda dice "por comas") y con números con punto (`220.00`); el parser lo lee sin cambios (2 productos, 4 variantes, 0 errores). Lo que falta para R-64: agrupar por "Identificador de URL" y usarlo como slug, quitar las etiquetas HTML de la descripción (`<strong>`), marcar "Precio promocional" como no importado, y stock vacío igual a ilimitado.

## Google Sheets

No hay conexión directa con Google Sheets (pegar un enlace o usar su API pediría una autorización con Google y no está en el plan). Una hoja se importa igual descargándola desde Sheets: **Archivo → Descargar → Valores separados por comas (.csv)**, o como `.xlsx`. El CSV de Sheets sale con el formato de números de la hoja (en una hoja en español puede traer `1.234,56`), y el parser ya lee las dos formas.

## Pendiente y diferido

- **Excel (`.xlsx`):** convertir la hoja a filas en el navegador antes del parser. Rama aparte, después de la pantalla.
- **Mail de "creaste tu primer producto"** desde la importación: no se incluyó.
- **Actualizar productos existentes** por SKU: v2.
- **Imágenes por URL:** v2.
- **Test de la edición (D de R-66):** esperan a la limpieza de `fix/stale-db-tests-stores`.

## Ideas sueltas

- **Margen de ganancia en el formulario de producto** (idea de Arturo, 2026-11-11, vista en la pantalla de precio de Tienda Nube). Junto al campo "Costo", un campo de solo lectura "Margen de ganancia" con un "?" que explique la cuenta. En su ejemplo: precio 20.000, promocional 18.000, costo 15.000 y margen 17 %, que es `(18.000 - 15.000) / 18.000` (sobre el precio al que realmente se vende, no sobre el costo). Ya tenemos el campo costo (por variante); el margen no existe. Habría que decidir si se calcula sobre el precio de venta o sobre el costo (markup), y qué mostrar con varias variantes (rango). Solo idea: sin rama ni fecha.
