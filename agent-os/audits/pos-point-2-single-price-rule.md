# Punto 2 — Regla única de precio

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **implementado (2026-10-25)**.

## Resultado

- **Tests:** `bun test` antes daba 981 pass / 394 fail / 124 errors (fin del punto 1). Ahora da **1005 pass / 393 fail / 123 errors**, sin fallas nuevas. Los 24 tests nuevos:
  - 17 de la regla y del servicio en lote (`features/sale-events/__tests__/resolve-effective-price.test.ts`, reescrito en Bun; el viejo en Vitest no corría);
  - 1 de la action del POS sin sesión;
  - 6 de los valores del formulario.
- **`tsc --noEmit`:** 0 errores.
- **eslint de `features/sale-events`:** sin errores nuevos. Los 5 que quedan son previos y están en archivos que no se tocaron: `sale-event-actions.test.ts`, `generate-flyer-dialog.tsx`, `sale-event-detail-sheet.tsx`, `create-sale-event.data.ts` y `hooks/index.ts`.
- **Hecho:**
  - la regla pura `features/sale-events/utils/compute-effective-price.ts`;
  - el servicio en lote, único y filtrado por tienda, con `at` y `tx`;
  - el servicio individual queda como atajo, y se borra `evaluateRunningEventsForVariant`;
  - las campañas se ordenan por fecha de creación, sin Combo; el banner de promociones de la tienda tampoco los muestra;
  - la action del POS pide sesión y `can_create_orders`;
  - la ficha de la tienda hace una sola consulta;
  - la grilla (inicio y `/products`) muestra las campañas, con `features/storefront/services/with-event-prices.service.ts`;
  - el formulario tiene valor mínimo > 0 y ya no ofrece Combo.
- **Detalle a tener en cuenta:** las páginas de la tienda online se regeneran cada hora (`revalidate = 3600`). Ese comportamiento ya existía en la ficha. Por eso una campaña que empieza, termina o se pausa puede tardar hasta 1 hora en verse o dejar de verse en la grilla y la ficha. **Lo que se cobra no se ve afectado:** el checkout y la orden calculan siempre en el momento.
- La clave i18n `form.valueLabelCombo` queda para cuando se rehabiliten los combos.

## Objetivo

Una sola regla, en un solo lugar del código, que responda "¿cuánto sale esta variante ahora?":

> **Precio final = el más barato entre el precio normal y la mejor campaña vigente.**
> Nunca más caro que el precio normal, nunca menos de $0.

La usan **todos** los lugares que muestran o cobran un precio con campaña.

**Alcance:** este punto deja la regla lista y la conecta a todo lo que *muestra* precios y a la orden de la tienda online. El servidor del POS la empieza a usar en el **punto 4**, junto con la calculadora de totales. Hasta entonces sigue usando el precio de campaña que le manda la pantalla, que es justamente lo que arregla el punto 4.

---

## Qué encontré

### Dónde se calcula hoy el precio de campaña

| # | Lugar | Cómo | Problema |
|---|---|---|---|
| 1 | Carrito del POS (`use-pos-cart.ts` → `resolveEffectivePriceAction`) | Pregunta una vez por variante, al agregar | La action **no pide sesión** y no verifica que la variante sea de esa tienda |
| 2 | Ficha de producto de la tienda online (`app/[locale]/s/[subdomain]/products/[slug]/page.tsx:148`) | `resolveEffectivePrice` **una vez por variante** (N consultas) | Lento con muchas variantes |
| 3 | Checkout de la tienda online (`checkout-form.tsx:144` → `resolveStorefrontCartPricesAction`) | Versión en lote | — |
| 4 | Orden de la tienda online (`create-storefront-order.data.ts:93`) | Versión en lote | — |
| 5 | **Grilla de productos de la tienda online** (inicio y `/products`) | **No calcula nada:** `mapping.ts:78` pone `activeEventPrice: null` | **La grilla nunca muestra el precio de campaña.** El comprador ve el precio normal en la grilla, la promo recién en la ficha y se le cobra la promo |

Hay dos implementaciones (`resolveEffectivePrice` individual y `resolveEffectivePricesBatch` en lote). Comparten la evaluación (`evaluateRunningEventsForVariant`), pero cada una busca los datos por su lado.

### Bugs en la evaluación (`resolve-effective-price.service.ts:93-160`)

1. **Una campaña de precio fijo puede subir el precio.** Elige la más barata entre las campañas, pero nunca la compara contra el precio normal. Ejemplo: "precio fijo $500 a toda la tienda" pone en $500 un producto de $300.
2. **No hay piso.** Una campaña de "precio fijo $0" deja el producto gratis: el formulario permite valor 0.
3. **COMBO_PRICE se comporta como precio fijo.** Los combos están desactivados (siempre se guardan sin combo asociado), pero el tipo "Combo" sigue en el formulario. Elegido con alcance "productos específicos" o "toda la tienda", cae en el caso general y funciona como "precio fijo por unidad". **En la base de desarrollo hay una campaña así, activa:** "Combo $10" sobre productos específicos, que hoy los vende a $10 cada uno.
4. **Centavos sin redondear.** El 15% de $333,33 da $283,3305. Ese valor viaja a la pantalla y se suma así. La DB guarda 2 decimales, así que el total y la suma de los renglones pueden diferir en centavos.
5. **Empate:** si dos campañas dan el mismo precio, el nombre que se muestra depende del orden en que vuelvan de la DB, que no está definido.
6. **No filtra por tienda.** Las dos versiones buscan la variante solo por su ID. Las campañas sí se filtran por tienda, así que no se aplica una promo ajena; pero sí se puede consultar el precio de una variante de otra tienda.

### Tests
`features/sale-events/__tests__/resolve-effective-price.test.ts` está escrito para Vitest (`vi.mock`) y el proyecto corre con Bun: **no corre ni un test**. Hoy la regla de precio no tiene ningún test que funcione.

### Validación de campañas (`sale-event.schema.ts`)
- El valor tiene mínimo 0 para todos los tipos y máximo 100 solo si es porcentaje.
- Los mensajes de error están en español fijo, sin i18n. Lo anoto, pero no entra en este punto.

---

## Qué se hace

### A. La regla, como función pura
Archivo nuevo: `features/sale-events/utils/compute-effective-price.ts`. No accede a la DB, así que se puede testear directo.

```
computeEffectivePrice({ listPrice, productId, allowPromotions, runningEvents, at })
  → { listPrice, effectivePrice, eventName, saleEventId }
```

1. Si el producto no acepta promociones, devuelve el precio normal.
2. Mira cada campaña vigente **en el momento `at`** (por defecto, ahora): activa, `startAt ≤ at` y sin fin o `endAt > at`.
   - **Alcance:** "toda la tienda", o "productos específicos" si el producto está en la lista.
   - **Precio:**
     - porcentaje: `listPrice × (1 − valor/100)`, redondeado a centavos (ver la pregunta 1);
     - precio fijo: `valor`;
     - **combo: se ignora** (ver la pregunta 3).
   - Se descarta la campaña si el resultado es **mayor o igual al precio normal**: no mejora nada.
   - El resultado nunca baja de 0.
3. Gana la más barata. **Empate:** gana la que termina antes, y si siguen empatadas, la creada primero. Así el nombre que se muestra es siempre el mismo.
4. Devuelve también `saleEventId`, que va a servir para guardar qué campaña se aplicó (pendiente de reportes).

El parámetro `at` existe desde ahora porque el **punto 8** (ventas sin internet) necesita evaluar "a la hora de la venta". Hoy nadie lo pasa.

### B. Un solo servicio que busca los datos
`resolveEffectivePricesBatch` pasa a ser **el único** servicio:
- recibe `storeId`, la lista de variantes, `at` opcional y `tx` opcional;
- busca las variantes **filtrando por tienda** (`product.storeId`). Las que no son de la tienda no vuelven;
- busca las campañas vigentes **de esa tienda** en el momento `at`, ordenadas para que el desempate sea siempre el mismo;
- le aplica `computeEffectivePrice` a cada una.

`resolveEffectivePrice` (el individual) queda como un atajo que llama al de lote con una sola variante. `evaluateRunningEventsForVariant` se borra, reemplazada por la función pura.

`getRunningEventsForStoreData` pasa a recibir `at` y `tx` opcionales.

### C. Conectar todos los lugares

| Lugar | Cambio |
|---|---|
| Carrito del POS — `resolve-effective-price.action.ts` | **Pide sesión y permiso de vender en esa tienda** (`can_create_orders`). Usa el servicio en lote. El carrito no cambia todavía; la vista previa del servidor llega en el punto 5 |
| Ficha de producto de la tienda — `products/[slug]/page.tsx` | Una sola consulta en lote para todas las variantes, en vez de N |
| **Grilla de la tienda** — `featured-products-section.tsx` y `app/[locale]/s/[subdomain]/products/page.tsx` | Nueva función `withEventPrices(products, storeId)` en `features/storefront/services/`, que completa `activeEventPrice` / `activeEventName` con el servicio en lote. **La grilla muestra el precio de campaña con el normal tachado**: la tarjeta ya sabe dibujarlo y hoy nunca le llegan los datos (ver la pregunta 4) |
| Checkout y orden de la tienda | Ya usan el servicio en lote: toman la regla nueva sin cambios |
| Servidor del POS | **Punto 4** |

### D. Formulario de campañas
- **Precio fijo:** mínimo $0,01. Ya no se puede crear una campaña "gratis" por error.
- **Porcentaje:** entre 0,01 y 100 (ver la pregunta 2 sobre el 100%).
- **Combo:** sale de las opciones del formulario y del schema (ver la pregunta 3).

### E. Tests (antes que el código)
Se reescribe `resolve-effective-price.test.ts` en Bun, testeando la función pura:
- sin campañas;
- `allowPromotions = false`;
- porcentaje, con redondeo a centavos (15% de $333,33 da $283,33);
- precio fijo menor y mayor al normal (el mayor se descarta);
- precio fijo igual al normal (se descarta);
- dos campañas: gana la más barata;
- empate: gana la que termina antes;
- "productos específicos": aplica solo a los de la lista;
- campaña pausada, que todavía no empezó o ya terminó: no aplica;
- `at` en el pasado: evalúa las campañas de ese momento;
- combo: se ignora.

Tests del servicio en lote, con un `tx` falso: excluye variantes de otra tienda.
Test de la action del POS: sin sesión da error.

---

## Archivos

| Archivo | Cambio |
|---|---|
| `features/sale-events/utils/compute-effective-price.ts` | **nuevo**: la regla |
| `features/sale-events/services/resolve-effective-prices-batch.service.ts` | único servicio: filtro por tienda, `at`, `tx`, usa la regla |
| `features/sale-events/services/resolve-effective-price.service.ts` | atajo al de lote; se borra `evaluateRunningEventsForVariant` |
| `features/sale-events/data/get-running-events-for-store.data.ts` | `at`, `tx`, orden fijo |
| `features/sale-events/types/sale-event.types.ts` | `saleEventId` en el resultado; tipos de entrada |
| `features/sale-events/actions/resolve-effective-price.action.ts` | sesión y permiso |
| `features/sale-events/schemas/sale-event.schema.ts`, `constants/sale-event.constants.ts`, `components/sale-event-form.tsx` | mínimos y saca combo de las opciones |
| `app/[locale]/s/[subdomain]/products/[slug]/page.tsx` | una consulta en lote |
| `features/storefront/services/with-event-prices.service.ts` | **nuevo**: completa precios de campaña para la grilla |
| `features/storefront/components/sections/featured-products-section.tsx`, `app/[locale]/s/[subdomain]/products/page.tsx` | usan `withEventPrices` |
| `features/sale-events/__tests__/resolve-effective-price.test.ts` | reescrito en Bun |
| tests nuevos del servicio en lote y de la action | — |

No se toca la DB.

## Cambios que vas a notar

1. **La grilla de la tienda online muestra las campañas** (precio tachado y cartel con el nombre). Hoy solo se ven en la ficha.
2. **Ninguna campaña sube un precio.** Si una campaña de precio fijo queda más cara que un producto, ese producto simplemente no la toma.
3. **Las campañas tipo "Combo" dejan de aplicar.** La de desarrollo ("Combo $10") deja de vender esos productos a $10.
4. Los precios con porcentaje quedan redondeados a centavos ($283,33 y no $283,3305).
5. Ya no se puede crear una campaña de precio fijo $0. Combo deja de aparecer entre las opciones.

## Cómo lo probás

1. Campaña "20% toda la tienda":
   - en la grilla y en la ficha se ve el precio tachado y el de la campaña;
   - en el POS, al agregar el producto, se ve el descuento.
2. Campaña "precio fijo $500" sobre un producto de $300 y otro de $1000:
   - el de $300 queda en $300, sin promo;
   - el de $1000 queda en $500.
3. Dos campañas sobre el mismo producto: se ve la más barata.
4. Pausá la campaña: deja de verse en la grilla, en la ficha y en el POS.

---

## Decisiones (2026-10-25)

1. **Centavos:** el precio de cada unidad se redondea al centavo. El total no se redondea: sigue valiendo la decisión de "sin redondeo".
2. **100%:** se permite.
3. **Combo:**
   - sale del formulario y del schema, y la regla lo ignora;
   - las campañas Combo que ya existen se siguen viendo en la lista con su etiqueta, porque `DISCOUNT_TYPE_LABELS` se mantiene para mostrar;
   - al editar una de esas campañas hay que elegir otro tipo para poder guardarla;
   - queda registrado en la guía general como pendiente.
4. **Grilla de la tienda online:** se incluye.

## Preguntas (respondidas, se dejan como referencia)

**1. Centavos en los porcentajes.**
Un 15% de descuento sobre $333,33 da $283,3305. No es "redondear el total" (eso quedó descartado), sino que **un precio no puede tener más de 2 decimales**: la DB solo guarda 2.
- **Propuesta:** redondear el precio de cada unidad al centavo más cercano ($283,33). El total sale exacto sumando esos precios.
- ¿Ok?

**2. ¿Se puede hacer una campaña del 100%?**
Hoy el formulario lo permite y el producto queda gratis. Puede ser útil ("regalo con la compra"), o un error de tipeo.
- **Opciones:** (a) permitir hasta 100%; (b) tope en 99%.
- **Recomiendo (a):** es una decisión explícita del dueño, y en el formulario se ve claramente.

**3. Campañas tipo "Combo".**
Los combos no funcionan: nunca se guardan con su combo asociado y, si se eligen, se comportan como "precio fijo por unidad". La de desarrollo vende productos a $10 cada uno.
- **Propuesta:**
  - que la regla los ignore;
  - sacar "Combo" del formulario (las que ya existen en la DB quedan, pero no aplican);
  - cuando se haga el pendiente "combos", se vuelve a habilitar bien.
- ¿Ok? Antes de publicar conviene que revises en producción si alguna tienda tiene campañas tipo Combo activas, porque esos productos van a volver a su precio normal.

**4. Precio de campaña en la grilla de la tienda online.**
Hoy la grilla nunca muestra campañas: la tarjeta sabe dibujarlas pero nunca le llegan los datos. Mostrarlas es un cambio visible para los compradores. Es consistente con lo que se cobra, y la tarjeta ya tiene el diseño.
- ¿Lo incluyo en este punto?
