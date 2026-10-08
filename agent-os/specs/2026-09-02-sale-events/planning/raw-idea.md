# Raw Idea: sale-events

**Captured:** 2026-09-02

---

## Description

Campañas promocionales para comercios. Concepto central: "Llevá Coca + Fernet por $X hasta el viernes" — eventos con precio especial fijo o descuento %, fechas start/end, scope por productos/categorías/toda la tienda, y panel de gestión para el admin con estados (programado/en curso/vencido).

---

## What Already Exists in the Schema

- `ProductVariant.promotionalPrice` — precio promo estático por variante (manual, sin tiempo)
- `Product.isOnSale` + `Product.allowPromotions` — flags por producto
- `Order.discountTotal` + `OrderItem.lineDiscount` — campos para capturar descuento en orden
- `PosSettings.allowCashierDiscounts` + `maxDiscountPercent` — descuento manual del cajero

---

## What Needs to Be Added

- Modelo `SaleEvent`: nombre, tipo descuento (`PERCENTAGE` / `FIXED_PRICE` / `COMBO_PRICE`), valor, `startAt`, `endAt`?, `storeId`, scope
- Relación con productos/categorías para el scope
- Panel admin `/stores/[slug]/promotions` con lista, estados, crear/editar/archivar
- Storefront: si hay evento activo que aplica → mostrar precio resultante
- POS: reflejar evento activo en precio de variante
- Acceso rápido desde dashboard (chip "N eventos en curso")

---

## Out of Scope (Related Planned Branches)

- `feature/product-expiry` — vencimiento por lote/variante
- `feature/social-share` — flyer shareable para RRSS
