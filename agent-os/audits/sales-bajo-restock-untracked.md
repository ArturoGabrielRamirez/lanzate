# Bajo (Órdenes y stock): cancelar no repone si después se apagó el control de stock

**Estado: implementado (2026-11-07), con la opción Y y las decisiones 1-A ("Digital" pone las variantes en ∞) y 2-A (las variantes nuevas heredan el ∞). Ver "Lo que cambió al implementar" al final.**

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Órdenes y stock". La línea dice: *"Si se apaga el control de stock después de vender, cancelar no repone."* Verificado el 2026-10-31. Sigue ⏳ al 2026-11-07.

Docs relacionados:
- `docs/inventory-cancel-refund.md`: el tope "descontado − ya repuesto".
- `docs/inventory-stock-write.md` y C5/M14 de la auditoría: qué hace el formulario con el stock al pasar a "ilimitado".
- `docs/inventory-availability.md`: `trackInventory=false` como "sin límite".

> **Para quien implemente:** antes de tocar nada, volvé a leer todos los archivos de "Cambio". Otra sesión puede haberlos cambiado desde el 2026-11-07. Al 2026-11-07, la integración de dev/main no tocó ninguno.

---

## El problema, en simple

Hay dos campos "controla stock": uno en el producto (`Product.trackInventory`, de enero de 2026) y otro en cada variante (`ProductVariant.trackInventory`, agregado el 2026-10-16 para que una variante pueda ser ilimitada y otra no). Una variante controla stock solo si **los dos** están prendidos (`isStockTracked`).

El formulario tiene un solo botón para esto, el **∞ ("Stock ilimitado")** al lado del campo de stock. Pero guarda cosas distintas según el caso:

| Caso | Qué guarda el ∞ | Qué pasa con las filas de stock (`VariantInventory`) |
|---|---|---|
| **Producto simple** | `product.trackInventory = false` (la variante oculta queda en `true`) | Nada: quedan guardadas con sus números |
| **Variante** | `variant.trackInventory = false` | Se borran, con un `MANUAL_ADJUSTMENT` por sucursal (motivo `UNLIMITED_STOCK`) |
| **Elegir "Digital"** (con o sin variantes) | `product.trackInventory = false` | Nada |

Las consecuencias:

1. **El bajo:** al cancelar o devolver, `restockOrderInventoryData` no repone nada de lo que hoy no controla stock. Con el producto simple, las filas guardadas quedan cortas, y al prender el control de nuevo aparecen unidades de menos. (Esas filas ya estaban mal antes de cancelar: mientras el control está apagado, las ventas no descuentan.)
2. **Variantes que parecen controladas y no lo están:** si un producto simple en ∞ pasa a tener variantes (por ejemplo talles), las variantes nuevas nacen con su campo prendido. El producto sigue en `false`, así que todas son ilimitadas, pero el formulario las muestra con su campo de stock y sin el ∞ marcado. No hay forma visible de arreglarlo, porque el ∞ del producto no aparece en modo variantes. Pasa lo mismo con un producto "Digital" con variantes.

**La decisión (2026-11-07): opción Y.** El ∞ se guarda siempre en la variante, también la oculta del producto simple. Se mantiene el ∞ por variante. Así, "ilimitado" funciona de una sola forma (sin filas, con su ajuste) y lo que muestra el formulario es lo que pasa. El bajo se cierra porque no quedan filas guardadas que reponer mal.

## Revisión del código (2026-11-07)

### Quién escribe los dos campos

| Camino | Hoy | Con Y |
|---|---|---|
| ∞ del producto simple (`handleTrackInventoryToggle`, `options-variants-step.tsx:274`) | Cambia `configurations.trackInventory`, que los mapeos mandan al producto | Mismo estado en el formulario; los mapeos lo mandan a la **variante oculta** |
| ∞ de una variante (`handleToggleVariantUnlimited`, `:749`) | `variant.trackInventory` | Sin cambio |
| Físico/Digital (`handleTypeChange`, `:300`) | `configurations.trackInventory = !digital` (producto), y el stock del simple en `null`/0 | Ver decisión 1 |
| Activar vencimiento al crear (`handleTracksExpiryToggle`, `:426`) | Fuerza `configurations.trackInventory = true` | Sin cambio en el formulario; con el mapeo nuevo prende la variante oculta |
| Pasar de simple a variantes (`handleToggleVariants`, `:618`; `generate-variant-combinations.ts:58`) | Las variantes nuevas nacen con `trackInventory: true` | Ver decisión 2 |
| Mapeo al crear (`map-form-state-to-action-input.ts:111-153`) | Variante simple sin `trackInventory` (queda `true`); producto = `configurations.trackInventory` | Variante simple = `configurations.trackInventory`; producto = `true` |
| Mapeo al editar (`map-form-state-to-update-input.ts:53-104`) | Igual que al crear | Igual que al crear |
| Mapeo al abrir para editar (`map-product-to-form-state.ts:162,181`) | `configurations.trackInventory = product.trackInventory` | Producto simple: `product.trackInventory && variante.trackInventory`. Con variantes: `product.trackInventory` (que queda siempre `true`) |
| `update-full-product.data.ts:89-111` (producto) | Si llega `false`, valida M14 y guarda el campo; no toca filas | El formulario ya no manda `false`. Si otro llamador lo manda, se trata igual que pasar todas las variantes a ∞: las borra con su ajuste. Es solo una red de seguridad |
| `update-full-product.data.ts:263-290` (variante) | `clear-rows` con su ajuste y la validación M14 por variante | Sin cambio. Ahora también lo usa el producto simple |
| `create-full-product.data.ts:59,100,134-148` | Crea la fila de stock inicial aunque la variante o el producto no controlen stock, si llega un número | No crea filas para una variante que no controla stock |
| `duplicate-full-product.data.ts:64,115` | Copia los dos campos | Sin cambio (copia lo que haya) |
| `create-product-from-ai.data.ts:48` | Producto `true` | Sin cambio |

### Quién lee solo el campo del producto (se rompería con Y)

Con Y, un producto simple en ∞ queda con el producto en `true` y la variante en `false`. Todo lo que ya usa `isStockTracked` o combina los dos campos sigue bien: POS, tienda (`get-storefront-availability.data.ts:80`, `get-available-quantity.data.ts:43,81`), venta, reposición, devoluciones (`get-order-refund-lines.ts`), "Ajustar stock" (`adjust-inventory.service.ts:31`), el lápiz nuevo de stock (`to-stock-adjust-variant.ts`), la lista de productos (`product-card-row.tsx:103`), el detalle (`get-product-admin-detail.data.ts:83,127`) y vencimientos (`find-expiry-variant-branch.service.ts:21`).

Hay que corregir los que miran **solo el producto**:
- `features/products/components/admin-detail/product-details-card.tsx:220`: la línea "Inventario: controlado / no controlado" del detalle. Pasa a `product.hasTrackedStock`, que ya existe y significa "alguna variante controla stock".
- `features/products/components/admin-detail/variant-detail-actions-card.tsx:134`: el botón "Transferir stock" de la variante. Pasa a usar si **esa variante** controla stock (`isStockTracked`), no solo el producto.
- `get-variant-admin-detail.data.ts:110` pasa `product.trackInventory` a la pantalla de la variante. Se revisa al implementar a dónde llega, y si decide algo de stock, se corrige igual.

### Lo que no cambia

- **`restock-order-inventory.data.ts`:** sigue salteando lo que no controla stock. Con Y no hay filas guardadas, así que eso es lo correcto.
- **Reservas:** solo se crean para lo que controla stock.
- **Lotes:** M14 sigue impidiendo pasar a ∞ una variante con unidades o lotes, en el servidor (`hasUnitsInStockOrLots` por variante) y en el formulario (el ∞ del simple está bloqueado con vencimiento).
- **"Ajustar stock" y transferencias:** rechazan o no muestran lo que no controla stock.

### Datos en la base de dev (2026-11-07)

- 14 productos con `product.trackInventory = false`: 13 simples, 1 con variantes, ninguno digital. Tienen 21 variantes en total, de las cuales 16 ya están en `false`.
- 1 fila de stock guardada, con unidades, del producto con variantes.
- 1 variante en `false` bajo un producto en `true` (el caso normal del ∞ por variante), sin filas.

Producción no la revisé.

## Decisiones (confirmadas el 2026-11-07: 1-A y 2-A)

**1. "Digital".** Hoy apaga el campo del producto para todo el producto.
- **A (recomendada):** que haga lo mismo que el ∞: pone en ∞ la variante oculta (simple) o **todas** las variantes (con variantes). "Físico" las vuelve a controladas. Así nadie escribe más el campo del producto en `false`: queda siempre en `true` y todo se decide por variante. Se puede seguir ajustando variante por variante después, como hoy promete el comentario de `handleTypeChange` ("una licencia digital limitada").
- **B:** que "Digital" siga apagando el campo del producto. Mantiene dos mecanismos, y el problema de las variantes digitales que parecen controladas sigue.

**2. Pasar de simple a variantes con el simple en ∞.**
- **A (recomendada):** las variantes nuevas **heredan el ∞**. Es lo que pasa hoy en la práctica (quedan ilimitadas), pero ahora se ve en cada fila y se puede cambiar una por una.
- **B:** las variantes nuevas nacen controladas (stock 0). Cambia el comportamiento de hoy: lo que antes era ilimitado empieza a agotarse.

## Cambio (con 1-A y 2-A)

1. **Mapeos** (`features/products/utils/`):
   - `map-form-state-to-action-input.ts` y `map-form-state-to-update-input.ts`: la variante simple lleva `trackInventory: configurations.trackInventory` y el producto siempre `trackInventory: true`.
   - `map-product-to-form-state.ts`: en un producto simple, `configurations.trackInventory = product.trackInventory && variantes[0].trackInventory`, en los dos lugares (`basicInfo` y `configurations`).
2. **Formulario** (`options-variants-step.tsx`):
   - `handleTypeChange`: con variantes, "Digital" pone todas en ∞ (`trackInventory: false`, `stock: null`) y "Físico" las pone controladas (`trackInventory: true`; `stock: 0` solo en las que no tienen stock cargado). Sin variantes, sigue como hoy, a través de `configurations.trackInventory`.
   - Al generar o convertir variantes (`handleToggleVariants` y el efecto que arma las combinaciones con `generate-variant-combinations`): las **nuevas** nacen con `trackInventory = configurations.trackInventory` (heredan el ∞ del simple o el de "Digital"). Las que ya existían conservan el suyo.
   - Se actualizan los comentarios que dicen que el ∞ simple es "product-wide".
3. **Servidor:**
   - `update-full-product.data.ts`: si llega `basicInfo.trackInventory === false` (red de seguridad), después del bloque de variantes, todas las variantes del producto pasan a `trackInventory: false` y sus filas se borran con su ajuste (la misma función que `clear-rows`, sacada a un helper local). El producto se guarda en `true`. Se mantiene la validación M14 de antes.
   - `create-full-product.data.ts`: no crea filas de stock para una variante que no controla stock. Si llega `trackInventory: false` en el producto, se aplica la misma regla: las variantes quedan en `false` y el producto en `true`.
4. **Pantallas que leen solo el producto:** `product-details-card.tsx:220` → `hasTrackedStock`; `variant-detail-actions-card.tsx:134` → `isStockTracked` de la variante; y revisar `get-variant-admin-detail.data.ts:110`.
5. **Migración de datos de Prisma** (solo SQL, sin cambio de esquema, idempotente; se crea con `prisma migrate dev --create-only` y se escribe a mano, como `20261022003507_backfill_attribute_definitions`). Para cada producto con `track_inventory = false`:
   1. inserta un `MANUAL_ADJUSTMENT` en `inventory_movements` por cada fila de stock con unidades de sus variantes: `quantity_delta = -quantity`, `metadata = { reason: 'UNLIMITED_STOCK', previousQuantity, newQuantity: 0 }`, sin usuario, `id = gen_random_uuid()::text`;
   2. borra esas filas;
   3. pone `track_inventory = false` en todas sus variantes;
   4. pone `track_inventory = true` en el producto.

   También limpia las filas que pudieran quedar de variantes en `false` bajo productos en `true` (en dev no hay). El comportamiento visible no cambia, porque lo que era ilimitado sigue ilimitado; solo se corrige dónde está guardado y se borran los números viejos.

   Si `prisma migrate dev` da error o avisa de cambios en la base que no reconoce (drift), freno y pregunto.
6. **Docs:** `docs/inventory-stock-write.md`, `docs/inventory-availability.md` y `docs/inventory-cancel-refund.md`: "ilimitado" se decide por variante, el campo del producto queda siempre en `true` (sin borrarlo del esquema) y pasar a ∞ borra las filas con su ajuste.

`restock-order-inventory.data.ts` no se toca. El campo `Product.trackInventory` no se borra del esquema: queda siempre en `true`, y sacarlo sería un refactor aparte (ver "Fuera de alcance").

### Tests

- **Unitarios, sin base:**
  - `map-form-state-to-action-input` y `map-form-state-to-update-input`: un simple en ∞ manda la variante en `false` y el producto en `true`; uno controlado, los dos en `true`.
  - `map-product-to-form-state`: un simple con la variante en `false` abre con el ∞ marcado. Un simple viejo (producto en `false`) también, por si la migración no corrió.
  - `generate-variant-combinations`: las variantes nuevas toman el valor por defecto que se les pase.
- **Contra la base de dev** (nuevo `__tests__/features/products/unlimited-stock-per-variant.integration.test.ts`, con dueño y tienda propios):
  - Simple con 7 unidades en Centro y 3 en Norte → guardar con ∞ → la variante queda en `false`, el producto en `true`, no hay filas y hay dos `MANUAL_ADJUSTMENT` (−7, −3).
  - Volver a controlado con stock inicial 5 → una fila de 5 en la sucursal principal.
  - Guardar otra vez un simple que ya era ∞ → no escribe ajustes de más.
  - Vencimiento con unidades → sigue rechazando con `UNLIMITED_STOCK_WITH_LOTS` sin borrar nada.
  - Llamador que manda el producto en `false` (red de seguridad) → todas las variantes en `false`, filas borradas, producto en `true`.
  - Crear un simple en ∞ con un número de stock → no se crea fila.
  - **El bajo de punta a punta:** vender 3 de 10 → pasar a ∞ → cancelar → no hay filas ni `CANCEL_RESTOCK` → volver a controlado cargando 10 → queda en 10.
  - **La migración:** se arma a mano un producto viejo (producto en `false`, variante en `true`, una fila con 4) y se corre el SQL de la migración → la variante queda en `false`, el producto en `true`, la fila se borró y quedó su ajuste. Correrla dos veces no cambia nada.
- **Tests existentes que tienen que seguir pasando:**
  - los de edición de producto y stock (`product-stock-edit`, `batch-stock-delta`, `create-product-initial-batch` y los que usen `updateFullProductData`, `mapProductToFormState` o los mapeos);
  - los de disponibilidad de la tienda y el POS;
  - `cancel-order-deposit` y `reserved-units`.

## Documentación (al terminar)

- **Este doc:** `Estado` pasa a `implementado (fecha)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:**
  - la línea del bajo pasa a ✅ **Hecho (fecha)**, con link y una frase sobre el caso de las variantes que también se arregla;
  - el tablero de Bajos pasa de `10 | 1 | 16` a `11 | 1 | 15`;
  - "Qué queda" baja a 15;
  - el punto 8 suma este bajo a "Ya hechos" (y se corrige la coma que falta en esa lista, antes de "los montos reales").
- **`pos-manual-test-plan.md`:** una sección nueva con estas pruebas:
  - simple con stock en dos sucursales → ∞ → guardar → el historial de stock muestra los dos ajustes y el resumen de la sucursal ya no lo cuenta;
  - volver a controlado cargando 10 → queda en 10;
  - simple en ∞ → agregar talles → los talles aparecen con el ∞ marcado y se puede controlar uno solo;
  - "Digital" con variantes → todas en ∞; "Físico" → todas controladas;
  - vender, pasar a ∞, cancelar, volver a controlado → el stock es el que se cargó;
  - el detalle del producto dice "No controlado" para un simple en ∞, y "Transferir stock" no aparece en una variante en ∞.

## Fuera de alcance

- Borrar `Product.trackInventory` del esquema y simplificar `isStockTracked`. Con Y queda siempre en `true`, pero se sigue leyendo en muchos lugares: es un refactor aparte.
- Avisar en el diálogo de cancelar que una línea no repone porque es ilimitada.

---

## Lo que cambió al implementar

- **Código:** como el plan, con estos detalles:
  - **`update-full-product.data.ts`:** el borrado de filas pasó a un helper, `clearVariantStockRows`, que usan la variante y la red de seguridad del producto (desde el 2026-11-09 es `clearVariantStockRowsData`, en `features/products/data/clear-variant-stock-rows.data.ts`, con el motivo como parámetro; también lo usa el archivado de una variante, con `VARIANT_ARCHIVED`: `sales-bajo-archived-variant-stock.md`). A diferencia del código anterior, **bloquea las filas primero** (`FOR UPDATE`, en orden `variant_id, branch_id`), así una venta al mismo tiempo queda contada en el ajuste o espera. También escribe el ajuste de filas en **sucursales archivadas** (antes se borraban sin ajuste).
  - **`create-full-product.data.ts`:** una variante ilimitada salta todo el bloque de stock inicial (filas, `inventory` explícito y lotes).
  - **`generate-variant-combinations.ts`:** `generateVariantCombinations` y `mergeVariantCombinations` reciben con qué `trackInventory` nacen las variantes nuevas (por defecto `true`). Una nueva en ∞ arranca con `stock: null`.
  - **`variant-detail-actions-card.tsx`:** después de la integración, la línea 134 ya no era "Transferir" sino "Ajustar stock". Ahora los dos botones usan `variant.isStockTracked`. Antes, "Transferir" no tenía ninguna condición.
  - **`get-variant-admin-detail.data.ts:110`:** no se tocó. El `product.trackInventory` que pasa no lo lee ninguna pantalla.
- **Migración** `20261107195347_unlimited_stock_per_variant`: se aplicó en dev sin errores ni drift. Antes había 14 productos en `false`, 17 variantes en `false` y 1 fila de una variante ilimitada. Después quedaron 0 productos en `false`, 22 variantes en `false`, 0 filas y 1 ajuste `UNLIMITED_STOCK` nuevo, que es lo esperado. El SQL no usa tabla temporal: repite la subconsulta, porque Prisma no garantiza que la migración corra en una sola transacción.
- **Tests nuevos:**
  - `edit-form-stock-mappers.test.ts`, describe "Stock ilimitado per variant" (6 casos): abrir un simple en ∞ (nuevo y viejo), abrir un producto con variantes viejo, guardar un simple en ∞ y uno controlado, y las variantes nuevas con su valor por defecto.
  - `create-product-form.test.ts`: el caso "Digital" ahora espera el producto en `true` y la variante en `false`.
  - Nuevo `unlimited-stock-per-variant.integration.test.ts` (8 casos), contra la base: el simple en ∞ con dos ajustes, volver a controlado, guardar dos veces, M14 con lotes, la red de seguridad del producto, crear con stock en ∞ (2 casos) y el bajo de punta a punta (venta con retiro en otra sucursal para que quede abierta, ∞, cancelar, volver a controlar).
- **Cambio respecto del plan:** el test de la migración no corre el SQL desde el test. La base de dev es compartida y el SQL actúa sobre toda la base, así que podría pisar fixtures de otras sesiones que crean productos en `false`. La migración se verificó contra los datos reales de dev con los conteos de arriba.
- **Tests corridos que pasan:**
  - `edit-form-stock-mappers` (10), `create-product-form` (13) y `unlimited-stock-per-variant` (8);
  - `product-stock-edit` (10), `adjust-inventory` (3 archivos, 17), `admin-stock-closed-branches` (5) y `create-product-initial-batch` (6);
  - `storefront-availability` (2 archivos, 19), `batch-stock-delta` (13), `stock-lot-gaps` (12), `reserved-units` (10) y `cancel-order-deposit` (7).
- **Lint y tipos:** tsc limpio en los archivos tocados. Lint da un error que ya estaba en `variant-detail-actions-card.tsx` (`variantLabel` sin usar, de la integración), que no se tocó.
- **Docs:** se agregó una nota con la regla nueva en `docs/inventory-stock-write.md`, `docs/inventory-availability.md` y `docs/inventory-cancel-refund.md`.
- **Prueba manual:** sección UV de `pos-manual-test-plan.md`.
