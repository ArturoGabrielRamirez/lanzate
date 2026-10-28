# Punto 10 — Campañas por variante

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **implementado (2026-10-26), falta la prueba manual**.

## Resultado

- **Migración:** `20261026222413_add_sale_event_variants`, solo la tabla nueva `sale_event_variants`. Se aplicó en la base de desarrollo sin errores ni drift.
- **Tests:**
  - `features/sale-events/__tests__/resolve-effective-price.test.ts`: 4 casos nuevos de la regla por variante (21/21);
  - `features/sale-events/__tests__/sale-event-targets.test.ts`: `buildSaleEventTargets`, `describeSaleEventTargets` y el schema (12/12);
  - `__tests__/features/sale-events/variant-campaigns.test.ts`: integración con la base de desarrollo (16/16): validación de destinos, crear y editar (incluida la campaña de otra tienda, que queda intacta), resolver, venta del POS con `lineCampaigns` solo en el renglón con campaña, orden de la tienda online y vencidos por variante.
  - Los tests de integración de los puntos 4 a 7 siguen pasando corridos solos: POS 17/17, tienda 5/5, pantalla del POS 13/13, ticket 8/8.
- **Suite completa:** **1120 pass / 450 fail / 129 errors**. Antes daba 1104 / 424 / 127. Las fallas nuevas son **solo** los 16 tests de integración de este punto: en la suite completa otro archivo reemplaza Prisma por un mock para todo el proceso (`prisma.product` queda `undefined`). Es el mismo problema conocido de los tests de integración de los puntos 4 y 6. Corridos solos pasan.
- **`tsc --noEmit`:** 0 errores fuera de `__tests__/`.
- **eslint:** sin errores nuevos en los archivos tocados. Los que quedan en `features/sale-events` ya estaban: `subdomain` sin usar en el diálogo del flyer, `DialogDescription` sin usar en el detalle, import relativo en `hooks/index.ts`, `SUBDOMAIN` en un test y `event` en la ruta del flyer.
- **Desvíos del plan:**
  - **Lista y detalle de campañas:** antes no mostraban los productos de la campaña, solo el alcance. Ahora la tabla muestra hasta dos líneas debajo del alcance ("y N más") y el detalle muestra la lista completa.
  - **Borrador del formulario de crear:** ya no guarda los productos elegidos. Antes guardaba solo los ids, sin nombres: al restaurar el borrador, la campaña llevaba productos que el formulario no mostraba. Ahora el borrador guarda nombre, descuento y fechas, y los productos se vuelven a elegir.
  - **Estructura:** la consulta de campañas del panel (lista, edición y flyer) quedó en un solo lugar, `data/sale-event-admin-include.ts`, con su serializador.
  - **"Ninguna variante marcada" se controla en el formulario.** Al servidor solo llegan las variantes elegidas, así que ese caso no existe del lado del servidor.
- **Componentes globales:** `ToggleGroup` para "Todas / Elegir", `SelectableChip` para cada variante, `Checkbox` e `InputField` para el filtro (según `agent-os/refactor-log.md`).
- **Pruebas manuales:** sección "Punto 10" de `pos-manual-test-plan.md` (23 escenarios, incluido el de ventas sin conexión, 10.19).

## Objetivo

Que una campaña de "productos seleccionados" pueda apuntar a **variantes puntuales** (por ejemplo, "Remera Rojo / M y Rojo / L al 20%") y no solo al producto entero. Tiene que valer igual en el POS y en la tienda online: en la pantalla, en el cobro y en lo que se graba.

---

## Qué encontré

### Cómo funciona hoy
- **Modelo:**
  - `SaleEvent` tiene un alcance (`scope`): `ALL_STORE` o `SPECIFIC_PRODUCTS`. Además existe `BUNDLE`, desactivado desde el punto 2.
  - La lista de productos va en `SaleEventProduct (saleEventId, productId)`, única por par. No hay forma de nombrar una variante.
- **Precio:** todo pasa por `computeEffectivePrice` (punto 2) a través del único resolver, `resolveEffectivePricesBatch`. Los dos **ya reciben `variantId`** en cada renglón: el POS (preview y venta), la tienda online (grilla, detalle, carrito, checkout y orden) y `get-pos-variant-prices`. Solo falta que la regla lo mire: hoy `appliesToProduct(event, productId)` compara únicamente el producto.
- **Pantallas que ya muestran el precio por variante:** la búsqueda y el carrito del POS, la tarjeta de variante de la tienda (`storefront-variant-card.tsx`) y el detalle del producto (el precio cambia al elegir la variante). **No hace falta tocarlas.**
- **Formulario de campaña** (`sale-event-form.tsx`): un buscador de productos con checkboxes. La búsqueda (`getProductsAction`) ya trae las variantes con sus atributos, así que no hace falta otra consulta para mostrarlas.

### Lugares que leen la lista de productos de una campaña

| Lugar | Archivo | Qué cambia |
|---|---|---|
| Regla de precio | `compute-effective-price.ts` | aplica si coincide el producto **o** la variante |
| Campañas vigentes (para el resolver) | `get-running-events-for-store.data.ts` | trae también las variantes |
| Crear / editar | `create-sale-event.data.ts`, `update-sale-event.data.ts`, `sale-event.schema.ts`, las dos actions | guardan y validan las variantes |
| Formulario y edición | `sale-event-form.tsx`, `edit-sale-event-dialog.tsx`, `get-sale-event-by-id.data.ts` | elegir variantes y cargarlas al editar |
| Lista y detalle de campañas | `get-sale-events.data.ts`, `sale-events-table.tsx`, `sale-event-detail-sheet.tsx` | mostrar "Remera (Rojo / M, Rojo / L)" |
| Aviso "tiene productos vencidos" | `get-sale-events.data.ts:56-75` | si la campaña elige variantes, mira los lotes **de esas variantes** |
| Flyer | `get-sale-event-for-flyer.data.ts`, `generate-flyer.service.ts` | nombres con las variantes |
| Marca "En campaña" de la lista de productos del panel | `get-products.data.ts:107-158` | también cuenta los productos con alguna variante en campaña |

### Fallas que encontré de paso (en las funciones que se reescriben igual)
1. **Editar una campaña no es atómico, y borra antes de verificar la tienda.** `updateSaleEventData` primero borra los productos de la campaña (`deleteMany where saleEventId`) y recién después actualiza con `where: { id, storeId }`. Esto trae dos problemas:
   - si falla a mitad, la campaña queda **sin productos**: si era "productos seleccionados", deja de aplicar a todo;
   - el dueño de otra tienda que conozca el id podría **vaciar** la lista de una campaña ajena. La actualización falla por la tienda, pero el borrado ya ocurrió.
2. **No se valida que los productos sean de la tienda.** Se pueden guardar `productIds` de otra tienda. Hoy no cambia ningún precio, porque el resolver solo trae campañas de la tienda de la venta, pero son datos basura. Con variantes, el mismo hueco sería igual.

---

## Qué se hace

### A. Base de datos (migración aditiva)
Tabla nueva **`SaleEventVariant`**:
```prisma
model SaleEventVariant {
  id          String   @id @default(cuid())
  saleEventId String   @map("sale_event_id")
  variantId   String   @map("variant_id")
  createdAt   DateTime @default(now()) @map("created_at")

  saleEvent SaleEvent      @relation(fields: [saleEventId], references: [id], onDelete: Cascade)
  variant   ProductVariant @relation(fields: [variantId], references: [id], onDelete: Cascade)

  @@unique([saleEventId, variantId])
  @@index([variantId])
  @@map("sale_event_variants")
}
```
- Se agregan `saleEventVariants SaleEventVariant[]` en `SaleEvent` y en `ProductVariant`.
- **Significado:**
  - un producto en `SaleEventProduct` = el producto **entero**, incluidas las variantes que se creen después;
  - una variante en `SaleEventVariant` = **solo esa** variante.
  - Un mismo producto no puede estar de las dos formas: el servidor lo rechaza.
- **¿Por qué una tabla nueva y no un `variantId` opcional en `SaleEventProduct`?** Con un campo opcional, la regla "un producto entero, una sola vez" necesita un índice único con nulos (`NULLS NOT DISTINCT`), que Prisma no maneja, y cada consulta tiene que distinguir "nulo = todo". Con dos tablas, cada una tiene su único simple y las campañas existentes **no se tocan**.
- No se migran datos: las campañas actuales siguen siendo de "producto entero".
- Pasos:
  1. `bunx prisma migrate dev --name add_sale_event_variants`.
  2. `bunx prisma generate`.
  3. **Si da error o drift, freno y te pregunto**: la base de desarrollo es compartida.

### B. Regla de precio
- `computeEffectivePrice` recibe `variantId`, obligatorio en `EffectivePriceInput`. La regla de alcance pasa a ser:
  - `ALL_STORE`: aplica;
  - `SPECIFIC_PRODUCTS`: aplica si el producto está entero en la campaña **o** si la variante está elegida.
- Todo lo demás de la regla queda igual: la más barata gana, nunca sube el precio, desempate y `allowPromotions`.
- `getRunningEventsForStoreData` incluye `saleEventVariants: { select: { variantId: true } }`.
- `resolveEffectivePricesBatch` le pasa `variantId` a la regla, porque ya lo tiene. **Ningún llamador cambia.**

### C. Guardar y validar (crear / editar)
- **Schema** (`sale-event.schema.ts`): se agrega `variantIds: string[]`. Con "productos seleccionados" se exige **al menos un producto o una variante**; el mensaje pasa a ser "Elegí al menos un producto o una variante".
- **Servicio nuevo** `validate-sale-event-targets.service.ts`, usado por las dos actions. Verifica que:
  - todos los `productIds` y `variantIds` sean **de la tienda** y no estén archivados;
  - ningún producto venga entero **y** con variantes a la vez.
  - Si falla, error claro, sin guardar nada.
- **`createSaleEventData`:** crea la campaña con `saleEventProducts` y `saleEventVariants` en una sola operación.
- **`updateSaleEventData`:** todo en **una transacción**. Primero verifica que la campaña sea de la tienda (si no, error y no toca nada); después reemplaza productos y variantes y actualiza la campaña. Corrige las fallas 1 y 2.
- Si se cambia el alcance a "toda la tienda", se borran las dos listas, como hoy.

### D. Formulario de campaña
En la lista de **productos elegidos**, cada producto con **más de una variante** muestra un selector chico:
- **"Todas las variantes"** (por defecto): se guarda como producto entero, igual que hoy;
- **"Elegir variantes"**: se despliegan las variantes como opciones marcables, con la etiqueta "Rojo / M" (`attributeValues.join(' / ')`, la misma que usa el POS) y su precio.
  - Si queda **ninguna** marcada, aparece el aviso "Elegí al menos una variante" y no deja guardar.
  - Si se marcan **todas**, se guarda como "Todas las variantes", así una variante nueva también entra.
- Los productos con una sola variante no muestran el selector.
- Se usan los componentes globales del catálogo de `agent-os/refactor-log.md` (toggle o chips, checkbox): se lee antes de tocar la UI.
- **Al editar,** `get-sale-event-by-id.data.ts` trae las variantes elegidas con su producto, y el formulario arranca con "Elegir variantes" en esos productos.

### E. Mostrar la campaña
- **Tabla y detalle de campañas:**
  - un producto entero se ve como hoy: "Remera";
  - con variantes elegidas: "Remera · Rojo / M, Rojo / L".
  - Se agrega la función pura `describeSaleEventTargets(event)`, que comparten la tabla, el detalle y el flyer.
- **Flyer:** la misma descripción.
- **"Tiene productos vencidos":**
  - si el producto entra entero, se miran todos sus lotes, como hoy;
  - si entran variantes, solo los lotes de esas variantes.
- **Marca "En campaña" en la lista de productos del panel:** se prende también si alguna variante del producto está en una campaña.

### F. Tests (antes que el código)
- **Puros:**
  - `computeEffectivePrice`, con estos casos:
    - una campaña con una variante elegida le baja el precio a esa variante y **no** a su hermana;
    - un producto entero sigue aplicando a todas las variantes;
    - una variante en una campaña y el producto entero en otra: gana la más barata;
    - `ALL_STORE` sin cambios.
  - Los tests existentes de la grilla del punto 2 se ajustan para pasar `variantId`.
  - `describeSaleEventTargets`.
  - El schema: "productos seleccionados" sin productos ni variantes da error, y solo con variantes es válido.
- **Integración (base de desarrollo, como los de los puntos 4 y 6):**
  - crear una campaña con variantes las guarda; con una variante de **otra tienda**, la rechaza y no guarda nada;
  - un producto entero y con variantes a la vez: lo rechaza;
  - editar una campaña de **otra tienda**: error, y **la lista de productos de esa campaña sigue intacta** (la falla 1);
  - editar de producto entero a dos variantes: queda solo con las variantes;
  - el resolver: una campaña "Rojo / M 20%" aplica a Rojo / M y no a Azul / M;
  - el POS (`previewPosCartAction` + venta): cobra Rojo / M con campaña y Azul / M a precio de lista, y `lineCampaigns` guarda la campaña solo en el renglón de Rojo / M;
  - la tienda online: lo mismo en la orden.

---

## Archivos

| Archivo | Cambio |
|---|---|
| `prisma/schema.prisma` + migración `add_sale_event_variants` | tabla nueva `sale_event_variants` |
| `features/sale-events/utils/compute-effective-price.ts` | alcance por producto o variante |
| `features/sale-events/types/sale-event.types.ts` | `variantId` en la entrada de la regla, `saleEventVariants` en los tipos |
| `features/sale-events/data/get-running-events-for-store.data.ts` | incluye las variantes |
| `features/sale-events/services/resolve-effective-prices-batch.service.ts` | pasa `variantId` |
| `features/sale-events/schemas/sale-event.schema.ts` | `variantIds` y "al menos uno" |
| `features/sale-events/services/validate-sale-event-targets.service.ts` | **nuevo** |
| `features/sale-events/actions/create-sale-event.action.ts`, `update-sale-event.action.ts` | validan los destinos |
| `features/sale-events/data/create-sale-event.data.ts`, `update-sale-event.data.ts` | guardan las variantes; editar pasa a una transacción con verificación de tienda |
| `features/sale-events/components/sale-event-form.tsx`, `edit-sale-event-dialog.tsx` | selector de variantes |
| `features/sale-events/data/get-sale-event-by-id.data.ts`, `get-sale-events.data.ts`, `get-sale-event-for-flyer.data.ts` | traen las variantes; vencidos por variante |
| `features/sale-events/utils/describe-sale-event-targets.ts` | **nuevo**, puro |
| `features/sale-events/components/sale-events-table.tsx`, `sale-event-detail-sheet.tsx`, `services/generate-flyer.service.ts` | muestran las variantes |
| `features/products/data/get-products.data.ts` | "En campaña" cuenta las variantes |
| `messages/es.json`, `messages/en.json` | textos del selector y los errores |
| tests | ver F |

**No se tocan:** el POS, la tienda online, el ticket ni el historial de la orden. Ya trabajan por variante y toman el precio de la regla única.

## Pruebas manuales (se suman a `pos-manual-test-plan.md`)
Con una "Remera" de 4 variantes: Rojo / M, Rojo / L, Azul / M y Azul / L, a $1.000.
1. **Campaña de dos variantes:** "Rojo 20%" con "Elegir variantes" en Rojo / M y Rojo / L.
   - **POS:** al buscar "Remera", Rojo / M y Rojo / L salen a $800 con la campaña; Azul / M y Azul / L salen a $1.000. Una venta de Rojo / M + Azul / M da $1.800 y el ticket muestra "Descuento · Rojo 20%" solo debajo de Rojo / M.
   - **Tienda online:** en el detalle de la Remera, al elegir Rojo / M se ve $800 y al elegir Azul / M, $1.000. La orden cobra lo mismo.
2. **Editar:** al abrir la campaña de 1, arranca en "Elegir variantes" con las dos marcadas. Pasala a "Todas las variantes" y guardá: ahora las cuatro salen a $800.
3. **Marcar todas:** "Elegir variantes" con las cuatro marcadas, y guardá. Al reabrirla dice "Todas las variantes". Creá una variante nueva, Verde / M: también sale con descuento.
4. **Ninguna marcada:** "Elegir variantes" sin marcar ninguna. No deja guardar y muestra "Elegí al menos una variante".
5. **Producto de una sola variante:** no aparece el selector.
6. **Dos campañas:** "Remera entera 10%" y "Rojo / M 20%" a la vez. Rojo / M sale a $800 (gana la más barata) y Azul / M a $900.
7. **Lista y flyer:** la lista de campañas muestra "Remera · Rojo / M, Rojo / L". El flyer, igual.
8. **Vencidos:** un lote vencido solo en Azul / M. La campaña "Rojo 20%" **no** muestra el aviso de vencidos; una campaña de la Remera entera **sí**.
9. **Panel → Productos:** la Remera tiene la marca "En campaña" con la campaña de 1.
10. **Campañas existentes:** las que ya estaban creadas siguen funcionando igual, como producto entero.

---

## Decisiones (2026-10-26)

1. **Variantes nuevas:** opción (a).
   - "Todas las variantes": las variantes que se carguen después **entran** en la campaña.
   - "Elegir variantes": solo valen las variantes elegidas. Las nuevas **no** entran; para sumarlas, se edita la campaña.
   - Campañas por atributo ("todo lo Rojo"): no se hacen ahora.
2. **Formulario:** opción (a). Cada producto elegido tiene un selector "Todas las variantes / Elegir variantes", con un filtro de texto si el producto tiene muchas variantes.
3. **Fallas de guardado:** se arreglan en este punto, con test:
   - la edición pasa a ser atómica y verifica la tienda antes de tocar nada;
   - se valida que los productos y las variantes sean de la tienda.

## Preguntas (respondidas, se dejan como referencia)

**1. Variantes nuevas en una campaña de "variantes elegidas".**
- **Contexto:** la campaña "Rojo 20%" tiene Rojo / M y Rojo / L. Después cargás Rojo / XL.
- **Opciones:**
  - **(a) No entra:** la campaña dice exactamente qué variantes tiene. Si querés sumarla, editás la campaña.
  - **(b) Entra si "se parece":** por ejemplo, si comparte el atributo "Rojo". Esto implica guardar reglas por atributo y es bastante más trabajo.
- **Recomiendo (a).** Es predecible y es lo que se ve en el formulario. Si elegiste "Todas las variantes", las nuevas sí entran. Lo de campañas por atributo ("todo lo Rojo") se puede anotar para más adelante.

**2. ¿Cómo se eligen las variantes en el formulario?**
- **Opción (a):** dentro de cada producto elegido, el selector "Todas las variantes / Elegir variantes" con sus opciones (lo que describo en D). Es claro cuando hay pocos productos con pocas variantes.
- **Opción (b):** un buscador aparte de variantes (por nombre o SKU) que las suma de a una. Sirve si hay productos con decenas de variantes, pero es más confuso.
- **Recomiendo (a).** Si un producto tiene muchas variantes, la lista se puede filtrar por texto dentro del mismo producto.

**3. ¿Arreglo las dos fallas de guardado en este punto?**
- **Contexto:**
  - **la edición no es atómica:** si falla a mitad, la campaña puede quedar sin productos y deja de aplicar;
  - **no se valida que los productos sean de tu tienda,** y el dueño de otra tienda podría vaciar la lista de una campaña ajena si conoce su id.
- Las dos están en las funciones que reescribo igual para las variantes.
- **Recomiendo arreglarlas acá:** es poco trabajo extra y tiene test.
