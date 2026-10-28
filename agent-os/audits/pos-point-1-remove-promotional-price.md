# Punto 1 — Sacar el precio promocional

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **implementado (2026-10-25), sin commit**.

## Resultado

- **Tests:** `bun test` antes daba 978 pass / 394 fail / 124 errors. Después da 981 pass / 394 fail / 124 errors: los 3 pass nuevos son de `__tests__/features/sales/get-variant-prices.data.test.ts` y no hay fallas nuevas.
- **Test de integración** "should charge the regular price even when a legacy promotional price is stored": pasa cuando se corre solo su archivo. En la suite completa ese archivo entero ya fallaba antes, por la DB compartida (fallas previas, no relacionadas).
- **`tsc --noEmit`:** 0 errores, antes y después.
- **eslint de los archivos tocados:** sin errores nuevos. Los 4 errores de `create-pos-order.data.test.ts` (variables sin usar y `any`, líneas 15, 17, 261 y 421) son previos.
- **Menciones que quedan, a propósito:**
  - la serialización de la sección E;
  - el código muerto de la decisión 4;
  - el comentario de `get-variant-prices.data.ts`;
  - el fixture de `features/storefront/__tests__/mapping.test.ts`, que imita la fila de la DB.
- **Vista previa del editor de la tienda:** los 2 productos de ejemplo que tenían precio promocional ahora muestran una campaña de ejemplo ("Hot Sale").
- **`refactor-log.md`:** la fila del historial se agrega cuando se mergee la rama.

## Objetivo

Que el "precio promocional" de la variante deje de existir para el usuario y para el sistema de ventas:
- no se puede cargar;
- no se muestra en ningún lado;
- no cambia ningún precio.

Los precios especiales se manejan solo con campañas. **La DB no se toca**: la columna `promotional_price` (y `is_on_sale`, ver la pregunta 1) sigue existiendo, pero nada la lee para cobrar ni la muestra.

## Qué encontré

- **Dónde está:** 201 menciones en 79 archivos. Descartando backups, specs viejas y migraciones, quedan unos **45 archivos de código**.
- **Dónde se carga:** **solo en un lugar**, el formulario de editar variante. El de crear producto no tiene el campo.
- **Dónde cambia el precio cobrado:**
  1. el servidor del POS (`get-variant-prices.data.ts`), que cobra el promocional;
  2. la orden de la tienda online, que usa esa misma función como "precio de lista" (de ahí sale el descuento negativo).
- **Dónde se muestra:** el panel (listado, detalle de variante, fila de variante), el POS (resultados de búsqueda) y la tienda online (tarjeta y ficha de producto). Además, en el panel, en mobile, **la fila de variante muestra el promocional como precio principal**.
- **Datos:** en la base de desarrollo ninguna variante tiene precio promocional. **Producción no la puedo ver** (ver la pregunta 3).
- **Código muerto que también lo usa** (nadie lo importa):
  - `ProductVariantSection`;
  - la cadena `StoreTabs` → `ProductGrid` → `ProductCard` de `features/products`.

---

## Qué se hace

### A. Que no se pueda cargar más
| Archivo | Cambio |
|---|---|
| `features/products/components/variant-form/edit-variant-form.tsx` | sacar el campo "Precio Promo"; el de precio queda solo, en una columna |
| `features/products/schemas/edit-variant.schema.ts`, `product.schema.ts`, `productFields.ts`, `schemas/index.ts` | sacar `promotionalPriceField` y su validación |
| `features/products/types/edit-variant-form.types.ts` | sacar el campo de los valores del formulario |
| `features/products/data/update-variant.data.ts` | dejar de escribirlo |
| `features/products/data/update-full-product.data.ts` (l.151, 163) | dejar de escribirlo al editar producto |
| `features/products/data/create-full-product.data.ts` (l.67) | dejar de escribirlo al crear (hoy siempre llega vacío) |
| `features/products/data/duplicate-full-product.data.ts` (l.113) | dejar de copiarlo al duplicar |
| `features/products/types/product.types.ts` (l.134) | sacarlo del input de creación |

### B. Que no cambie ningún precio
| Archivo | Cambio |
|---|---|
| `features/sales/data/get-variant-prices.data.ts` | devolver **solo `price`** |

Efecto: el POS cobra el precio normal. En la tienda online, el "precio de lista" pasa a ser `price`, y el descuento por campaña se calcula bien (nunca negativo). El archivo de la tienda no se toca.

Las campañas siguen funcionando igual que hoy. La regla "nunca más caro que el normal" es del punto 2.

### C. Que no se muestre en ningún lado
| Lugar | Archivo | Cambio |
|---|---|---|
| Panel — listado de productos | `features/products/components/product-card-row.tsx` (l.543) | mostrar solo `price` |
| Panel — fila de variante | `features/products/components/admin-detail/variant-card-row.tsx` (l.161 mobile, l.195 desktop) | mostrar solo `price` |
| Panel — detalle de variante | `features/products/components/admin-detail/variant-details-card.tsx` (l.128) | sacar la línea "Promo" |
| POS — resultados de búsqueda | `features/sales/components/pos-search-results.tsx` (l.152) | mostrar solo `price` |
| POS — armado de resultados | `features/sales/components/pos-page-content.tsx` (l.146), `features/sales/types/pos.types.ts` (l.87) | sacar el campo |
| Tienda — tarjeta de producto | `features/storefront/components/storefront-variant-card.tsx` | precio = campaña o normal; tachado solo si hay campaña |
| Tienda — ficha de producto | `features/storefront/components/product-add-to-cart-section.tsx` (l.112-125) | sacar la rama "promocional" |
| Tienda — datos de la ficha | `app/[locale]/s/[subdomain]/products/[slug]/page.tsx` (l.136), `features/storefront/utils/mapping.ts`, `features/storefront/types/storefront.types.ts` | sacar el campo |
| Tienda — vista previa del editor | `features/storefront/constants/preview-mock-data.ts` | sacar los ejemplos con promo |
| Storybook | `stories/product-card-row.stories.tsx` | sacar el ejemplo con promo |

### D. Que no viaje en las consultas donde se pide explícitamente
Estas consultas piden el campo por nombre y se le saca:
- `features/products/data/get-store-inventory.data.ts` + `services/get-store-inventory.service.ts`;
- `features/products/data/get-variant-by-barcode.data.ts` + `actions/get-variant-by-barcode.action.ts`;
- `features/stores/data/get-store-products-preview.data.ts`.

### E. Lo que **no** se toca a propósito (ver la pregunta 2)
Hay unos 12 archivos que convierten el campo de `Decimal` a número antes de mandarlo a la pantalla, por ejemplo `get-product-admin-detail.data.ts`, `get-products.data.ts`, `get-product-for-edit.data.ts`, `product-expiry/...` y los tipos `Omit<…, 'promotionalPrice'>`. Esas consultas traen **la fila entera** de la variante, así que si saco la conversión, el valor crudo de la DB viaja igual y **rompe la página** con un error de serialización.

Esos archivos se dejan como están hasta que se borre la columna de la DB. No muestran nada y no cambian precios.

### F. Traducciones y constantes
- **Se borran en `es.json` y `en.json`:**
  - `products.validation.promotionalPriceLessThanRegular`;
  - `products.ui.promotionalPrice`;
  - `products.variantDetail.promotionalPriceLabel`;
  - `products.editVariant.promotionalPriceLabel`.
- **Se borran en `features/products/constants/messages.ts`:**
  - `PROMOTIONAL_PRICE_LESS_THAN_REGULAR`;
  - `PROMOTIONAL_PRICE`;
  - `PROMOTIONAL_PRICE_LABEL`.
- **Si se aprueba la pregunta 1, también:**
  - `products.create.steps.configurations.onSaleLabel/Description` (ya sin uso);
  - `storefront.product.saleBadge` y `SALE_BADGE`.

### G. Tests
- `__tests__/features/sales/create-pos-order.data.test.ts` ("should use promotional price"): pasa a comprobar que, **aunque la variante tenga promocional cargado en la DB, se cobra `price`**. Lo escribo primero.
- `features/storefront/__tests__/mapping.test.ts`: actualizar el fixture.
- Nuevo test de la tienda online: con promocional cargado en la DB, la orden graba `unitPrice = price` y `lineDiscount = 0` cuando no hay campaña.
- Antes de empezar corro `bun test` y anoto cuántos pasan y cuántos fallan. Al final tienen que fallar los mismos tests, no más. También corro `bun typecheck` y `bun lint` sobre lo tocado.

### H. Documentación
Una fila en el historial de `agent-os/refactor-log.md` y una nota en `docs/inventory-availability.md` (menciona el badge `isOnSale`).

---

## Cambios de comportamiento que vas a notar

1. Ya no aparece el campo "Precio Promo" al editar una variante.
2. **Si alguna variante en producción tiene precio promocional cargado**, a partir de esto se vende a su precio normal, tanto en el POS como online. Eso equivale a una suba de precio sin aviso (ver la pregunta 3).
3. En la tienda online desaparece el precio tachado rojo de "promocional". El tachado sigue apareciendo cuando hay una campaña activa.

## Cómo lo probás vos después

1. Panel → un producto → editar una variante: no aparece "Precio Promo".
2. Panel → listado de productos y detalle de variante: solo se ve el precio normal.
3. Crear una campaña del 20% sobre un producto:
   - en el POS, al agregarlo al carrito se ve el descuento;
   - en la tienda online, la tarjeta y la ficha muestran el precio tachado y el de la campaña.
4. Sin campaña: el POS y la tienda online muestran y cobran el precio normal.

---

## Decisiones (2026-10-25)

1. **`isOnSale` se saca.** Un producto "está en oferta" cuando tiene una campaña vigente, y para eso ya existe el cartel de la campaña con su nombre en la tarjeta y en la ficha de la tienda. Se sacan la lectura del campo, el cartel "Oferta", los textos sin uso y el filtro `isOnSale` de `GetProductsFilters` (`product-listing.types.ts:33`). La columna queda en la DB.
   Archivos que se tocan por `isOnSale`:
   - **Formulario de producto:**
     - `features/products/utils/map-product-to-form-state.ts`
     - `map-form-state-to-action-input.ts`
     - `map-form-state-to-update-input.ts`
     - `constants/create-product-form.ts`
     - `types/create-product-form.types.ts`
   - **Datos del producto:**
     - `data/create-full-product.data.ts`
     - `update-full-product.data.ts`
     - `duplicate-full-product.data.ts`
     - `get-product-admin-info.data.ts`
     - `types/product-detail.types.ts`
   - **Tienda online:**
     - `features/storefront/utils/mapping.ts`
     - `types/storefront.types.ts`
     - `components/storefront-variant-card.tsx`
     - `constants/preview-mock-data.ts`
     - `constants/messages.ts`
   - **Tests:**
     - `__tests__/features/products/create-product-form.test.ts`
     - `product-limits.test.ts`
     - `features/storefront/__tests__/mapping.test.ts`

   `models.test.ts` queda igual: comprueba el valor por defecto de la columna, que sigue existiendo.
2. **Sección E:** queda como está hasta que se borre la columna.
3. **Producción:** la revisa el usuario. Fuera del alcance de este punto.
4. **Código muerto: no se toca**, porque otro compañero está limpiando archivos y puede que ya los haya borrado. Como los tipos de la sección E se mantienen, estos archivos siguen compilando sin cambios. Sus referencias al precio promocional quedan pendientes para esa limpieza:
   - `features/products/components/product-variant-section.tsx` (y su export en `features/products/components/index.ts`, más el tipo `ProductVariantSectionProps`)
   - `features/stores/components/store-tabs.tsx`
   - `features/products/components/product-grid.tsx`
   - `features/products/components/product-card.tsx` (lee `promotionalPrice` para el color del precio)

## Preguntas (respondidas, se dejan como referencia)

**1. El badge "Oferta" (`isOnSale`).**
- **Qué es:** además del precio promocional, cada producto tiene una marca "En oferta" que en la tienda online muestra un cartelito rojo "Oferta" en la tarjeta.
- **El problema:** **no hay ningún lugar en el panel donde se pueda prender.** El interruptor no existe en el formulario, aunque los textos sí. Es un resto viejo: si en la DB está prendido, el cartel aparece y no hay forma de apagarlo.
- **Mi propuesta:** sacarlo en este mismo punto. Las campañas ya muestran su propio cartel con el nombre de la promo. La columna queda en la DB, igual que el precio promocional.
- ¿Lo saco?

**2. Lo que queda "escondido" hasta borrar la columna (sección E).**
Hay unos 12 archivos donde el campo sigue viajando por dentro, sin mostrarse ni usarse. Si los toco ahora, tengo que cambiar cómo arman los datos varias páginas del panel, con riesgo de romperlas, y sin ningún beneficio visible.
- **Mi propuesta:** limpiarlos el día que se borre la columna de la DB. Ese día el propio sistema de tipos marca cada lugar y no se escapa ninguno.
- ¿Te parece bien dejarlo así?

**3. Productos con precio promocional en producción.**
Yo solo veo la base de desarrollo, donde no hay ninguno. Corré esta consulta en producción, desde el editor SQL de Supabase, y decime el resultado:

```sql
select count(*) from product_variants where promotional_price is not null;
```

- Si da 0, seguimos sin problema.
- Si da más de 0, esas variantes se van a vender a su precio normal. Opciones:
  - (a) Antes de publicar, armar una campaña por cada caso. Puedo pasarte la lista con otra consulta.
  - (b) Que yo arme un script que cree las campañas automáticamente. Ojo: hoy las campañas son por producto y no por variante, así que puede no quedar exacto si el promocional era solo para un talle o color.

**4. Código muerto.**
`ProductVariantSection` y la cadena `StoreTabs` → `ProductGrid` → `ProductCard` de `features/products` no se usan en ningún lado y tienen referencias al precio promocional. Son 4 archivos más sus tipos y exportaciones. ¿Los borro en este punto, en vez de editarlos?
