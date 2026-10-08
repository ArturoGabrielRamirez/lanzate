# Spec: product-expiry-ux

**Rama:** `feature/product-expiry-ux`
**Versión objetivo:** v0.72.0
**Fecha:** 2026-10-04

---

## Contexto y motivación

La feature de vencimientos (v0.53.0 + v0.66.0) está funcionando pero deja tres brechas abiertas identificadas en el audit de 2026-10-04:

1. **Auth incompleta:** las actions de write no verifican si la tienda está cerrada o deshabilitada (usan el patrón viejo sin `requireStoreAccessForAction`).
2. **Riesgo de stock drift:** `variantId` es opcional en el schema de creación de lote — si llega null, el sync de `VariantInventory` se salta silenciosamente.
3. **Sin gate en resolve-hold:** `creditedQuantity` no tiene validación de upper bound (`≤ batch.quantity`), permitiendo acreditar más de lo que había.

Además hay dos problemas de UX descubiertos en el uso real:

4. **Campo stock engañoso:** el placeholder "Sin límite" en el form de creación de producto implica que dejar el campo vacío equivale a stock ilimitado. En la práctica esto es confuso — los usuarios asumen que deben poner un número siempre. Se necesita un checkbox explícito.
5. **Tracking de vencimiento solo en edición:** no hay forma de activar `tracksExpiry` durante la creación del producto. El usuario tiene que crear el producto, luego ir a editarlo, activar el tracking, y recién entonces ir a Operaciones → Vencimientos a cargar el primer lote. Son 3 pasos extra innecesarios.

---

## Alcance

### A. Fixes del audit (auth + integridad de datos)

#### A1. Migrar actions de expiry a `requireStoreAccessForAction`

**Archivos:** todas las actions de write en `features/product-expiry/actions/`
- `create-batch.action.ts`
- `report-batch-for-review.action.ts`
- `approve-batch-adjustment.action.ts`
- `handle-enable-expiry-tracking.action.ts`
- `handle-disable-expiry-tracking.action.ts`
- `handle-update-expiry-alert-days.action.ts`
- `resolve-batch-hold.action.ts`

**Cambio:** reemplazar el patrón:
```ts
const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
if (!accessContext) throw new Error(...)
if (!accessContext.isOwner && !accessContext.permissions?.can_manage_stock) throw ...
```
por:
```ts
const accessContext = await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_stock');
```

**Nota:** las actions que reciben `subdomain` en lugar de `storeId` pueden usar `requireStoreAccessForActionBySubdomain`. Las que solo requieren ownership (approve, resolve-hold) pasan sin `requiredPermission` y hacen el check de `isOwner` después.

#### A2. Forzar `variantId` en creación de lote

**Archivo:** `features/product-expiry/services/create-batch.service.ts`

Si `input.variantId` es null, resolver la variante por defecto del producto (la más antigua):
```ts
let resolvedVariantId = input.variantId;
if (!resolvedVariantId) {
  const defaultVariant = await tx.productVariant.findFirst({
    where: { productId: input.productId },
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  });
  resolvedVariantId = defaultVariant?.id ?? null;
}
```
El resto del servicio usa `resolvedVariantId`. Si aun así es null (producto sin variantes — caso imposible en el modelo actual pero defensivo), el sync se salta como antes.

#### A3. Validar `creditedQuantity ≤ batch.quantity` en resolve-hold

**Archivo:** `features/product-expiry/schemas/product-expiry.schema.ts`

No se puede hacer con Yup puro (necesitaría acceder al batch), así que va en el servicio:
```ts
// features/product-expiry/services/resolve-batch-hold.service.ts
if (input.creditedQuantity !== null && input.creditedQuantity > batch.quantity) {
  throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.CREDITED_QUANTITY_EXCEEDS_BATCH);
}
```
Agregar la constante de mensaje en `constants/messages.ts` y la key de i18n en es/en.

---

### B. UX: campo stock con checkbox "Ilimitado"

**Problema:** el campo `stock` con placeholder "Sin límite" es un número nullable. Dejar vacío = null = ilimitado. Esto no es obvio.

**Solución:** agregar un toggle/checkbox explícito "Stock ilimitado" que:
- Cuando está ON: deshabilita el input numérico y setea el valor a `null`
- Cuando está OFF: habilita el input y pone foco en él
- Default: OFF (el usuario debe elegir explícitamente)
- Si el producto ya tiene `stock = null` al editar: aparece ON

**Archivos a modificar:**
- `features/products/components/create-form/steps/options-variants-step.tsx` — simple variant stock field
- `features/products/components/variant-form/edit-variant-form.tsx` — edición de variante
- `messages/es.json` + `messages/en.json` — nueva key `unlimitedStock` label

**No cambia el tipo de dato ni el backend** — `stock: null` sigue siendo el valor almacenado. Solo cambia la representación en UI.

---

### C. UX: `tracksExpiry` y lote inicial en el form de creación

#### C1. Toggle de seguimiento por vencimiento en ConfigurationsStep

**Archivo:** `features/products/components/create-form/steps/configurations-step.tsx`

Agregar un `Item` toggle para `tracksExpiry` junto a los demás flags de configuración. Solo visible para usuarios con `can_manage_stock` (el form recibe `isOwnerOrHasManageStock` como prop).

Cuando se activa:
- Setea `configurations.tracksExpiry = true` en el context del form
- El stock en options-variants-step se deshabilita automáticamente (ya tiene este comportamiento — `stockExpiryManagedTooltip`)

**Cambio en el form context:** agregar `tracksExpiry: boolean` a `configurations` en `create-product-form.types.ts` y su valor por defecto en `create-product-form.ts`.

#### C2. Sección "Lote inicial (opcional)" en options-variants-step

Cuando `tracksExpiry === true`, mostrar una sección colapsada por defecto al final del step de opciones/variantes:

```
┌─ Lote inicial (opcional) ────────────────────────┐
│  Cantidad   Fecha de vencimiento   Código de lote │
│  [____]     [__/__/____]           [__________]   │
│                            ↑ todos opcionales     │
└──────────────────────────────────────────────────┘
```

- Si el usuario completa `cantidad` y `fecha de vencimiento`, se crea el lote al guardar el producto
- Si deja todo vacío, el producto se crea sin lotes (flujo actual — sin regresión)
- `branchId`: usar la sucursal principal del store (ya disponible en el action context)
- `batchCode`: opcional, puede quedar vacío

**Flujo de creación:** en `create-product.action.ts`, después de crear el producto, si `initialBatch` tiene `quantity` y `expiryDate`, llamar a `createBatchService` con los datos.

**No bloquea el step:** la sección es colapsable y completamente opcional. El step sigue siendo válido sin lote.

---

## Lo que NO entra en esta rama

- Rediseño del form de creación de producto
- Badge de vencimiento en POS
- Dashboard counter de vencimientos
- Paginación en `getProductsWithExpiryTrackingData` (backlog, no urgente)
- Race condition en VariantInventory aggregate+upsert (backlog baja)

---

## Orden de implementación sugerido

1. **A1** — auth migration (mecánico, sin riesgo de regresión)
2. **A2** — variantId derivation (defensivo, dentro de servicio existente)
3. **A3** — creditedQuantity validation (una línea en el servicio + i18n)
4. **B** — checkbox stock ilimitado (UI only, sin cambio de datos)
5. **C1** — toggle tracksExpiry en ConfigurationsStep
6. **C2** — sección lote inicial (la más compleja — toca el form context, el step y el action)

---

## Archivos clave

| Archivo | Cambio |
|---------|--------|
| `features/product-expiry/actions/*.action.ts` (7 archivos) | A1: migrar a requireStoreAccessForAction |
| `features/product-expiry/services/create-batch.service.ts` | A2: derivar variantId |
| `features/product-expiry/services/resolve-batch-hold.service.ts` | A3: upper bound check |
| `features/product-expiry/constants/messages.ts` | A3: nueva constante |
| `features/products/components/create-form/steps/options-variants-step.tsx` | B + C2 |
| `features/products/components/create-form/steps/configurations-step.tsx` | C1 |
| `features/products/components/variant-form/edit-variant-form.tsx` | B |
| `features/products/types/create-product-form.types.ts` | C1: agregar tracksExpiry |
| `features/products/constants/create-product-form.ts` | C1: default tracksExpiry = false |
| `features/products/actions/create-product.action.ts` | C2: crear lote inicial post-creación |
| `messages/es.json` + `messages/en.json` | B + A3: nuevas keys |
