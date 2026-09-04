# Spec Requirements: Sale Events

## Initial Description

Campañas promocionales para comercios. Concepto central: "Llevá Coca + Fernet por $X hasta el viernes" — eventos con precio especial fijo o descuento %, fechas start/end, scope por productos/categorías/toda la tienda, y panel de gestión para el admin con estados (programado/en curso/vencido).

**Schema already in place:**
- `ProductVariant.promotionalPrice` — precio promo estático por variante (manual, sin tiempo)
- `Product.isOnSale` + `Product.allowPromotions` — flags por producto
- `Order.discountTotal` + `OrderItem.lineDiscount` — campos para capturar descuento en orden
- `PosSettings.allowCashierDiscounts` + `maxDiscountPercent` — descuento manual del cajero

**Explicit out-of-scope from raw idea:**
- `feature/product-expiry` — vencimiento por lote/variante
- `feature/social-share` — flyer shareable para RRSS

---

## Requirements Discussion

### First Round Questions

**Q1:** How should COMBO_PRICE mechanics work — is it a new concept or does it extend the existing ProductBundle model? When does combo pricing apply?

**Answer:** Reuses and extends the existing `ProductBundle` concept by attaching `startAt`/`endAt` validity windows. Combos apply special pricing when all bundled items are present in the cart simultaneously.

**Q2:** What scope options should V1 include — ALL_STORE, SPECIFIC_PRODUCTS, SPECIFIC_CATEGORIES, and/or BUNDLE?

**Answer:** V1 scope is limited to `ALL_STORE`, `SPECIFIC_PRODUCTS`, and `BUNDLE`. Category scope is deferred until the Category module is built.

**Q3:** Should `endAt` be required, or can events run indefinitely until manually stopped?

**Answer:** `endAt` is optional. Events without `endAt` remain `ACTIVE` indefinitely until manually paused or archived (`isActive = false`).

**Q4:** If multiple active events target the same product (e.g., an ALL_STORE 10% off and a SPECIFIC_PRODUCTS 20% off), which one wins?

**Answer:** Best Deal Wins: if multiple active events target the same product, the system automatically applies the discount resulting in the lowest final price for the customer.

**Q5:** How strictly should `Product.allowPromotions = false` be enforced? Should it block even ALL_STORE events?

**Answer:** Strictly respected. Products with `allowPromotions = false` are automatically excluded from ALL SaleEvents, including ALL_STORE events.

**Q6:** How do SaleEvent prices interact with the existing POS cashier discount (PosSettings.allowCashierDiscounts / maxDiscountPercent)?

**Answer:** Event price acts as the new base unit price in POS. Any manual cashier discount is calculated on top of the already-discounted event price (subject to PosSettings limits).

**Q7:** What is the storefront visual treatment when a product has an active SaleEvent?

**Answer:** Displays crossed-out original price alongside a promotional badge showing the event name (e.g., "Promo: Verano 2026"). Badge appears on both the product card and detail page.

**Q8:** Where does the admin access Sale Events from, and should it follow existing admin panel design patterns?

**Answer:** Active event indicator/chip in the store's main admin panel (`/stores/[subdomain]`) linking directly to the Sale Events management section. UI follows existing admin panel design patterns. Keep consistent with existing panels (employees, analytics, etc.). UX/UI improvements are welcome.

---

### Existing Code to Reference

**Similar Features Identified:**

- Feature: Employees list — Pattern: table + dialog/drawer. Path: feature-based structure under store employees feature.
- Feature: Analytics — Pattern: server-fetched sections with Suspense (React Server Components). Path: analytics feature folder.
- Feature: Products admin — Pattern: paginated list with filter bar. Path: products admin feature folder.
- Component: `BaseCard` — used across admin panels for consistent card-based layouts.
- Architecture: Feature-based, Next.js App Router, Server Actions for mutations, components only interact with actions (never services/data directly).

---

### Follow-up Questions

No follow-up questions needed. All requirements are clear from the first round.

---

## Visual Assets

### Files Provided

No visual assets provided.

### Visual Insights

Not applicable.

---

## Requirements Summary

### Functional Requirements

**SaleEvent Model:**
- Fields: `name`, `discountType` (`PERCENTAGE` | `FIXED_PRICE` | `COMBO_PRICE`), `value` (numeric — percentage or fixed price amount), `startAt`, `endAt` (optional), `storeId`, `scope` (`ALL_STORE` | `SPECIFIC_PRODUCTS` | `BUNDLE`), `isActive` (boolean, defaults true)
- Derived status (computed, not stored): `SCHEDULED` (startAt in future), `ACTIVE` (currently running), `EXPIRED` (endAt passed and not null), `ARCHIVED` (isActive = false)

**BUNDLE / COMBO_PRICE:**
- Extends the existing `ProductBundle` concept
- Attaches `startAt`/`endAt` validity windows to the bundle
- COMBO_PRICE applies only when ALL bundled items are simultaneously present in the cart

**Scope — V1:**
- `ALL_STORE`: applies to every product in the store that has `allowPromotions = true`
- `SPECIFIC_PRODUCTS`: applies only to explicitly linked products
- `BUNDLE`: applies to a product bundle (existing ProductBundle model, extended with validity window)
- Category scope is deferred (not in V1)

**allowPromotions Enforcement:**
- `Product.allowPromotions = false` excludes the product from every SaleEvent type, including ALL_STORE events
- Exclusion is automatic; no manual override

**Conflict Resolution:**
- When multiple active events target the same product, the lowest resulting final price wins and is applied
- Applies across all scope types

**Event Lifecycle:**
- `endAt` is optional; events without it stay ACTIVE until manually set to `isActive = false`
- Admin can pause (isActive = false) or archive events manually
- Statuses: SCHEDULED, ACTIVE, EXPIRED, ARCHIVED

**Admin Panel:**
- Route: `/stores/[subdomain]/promotions`
- Features: list of events with status chips, create, edit, pause/resume, archive
- Entry point: active event indicator/chip on `/stores/[subdomain]` main admin panel linking to the promotions section
- UI pattern: consistent with existing panels (employees table+dialog/drawer, analytics Suspense sections, products paginated list with filter bar)

**Storefront:**
- Show crossed-out original price alongside promotional badge showing event name (e.g., "Promo: Verano 2026")
- Badge appears on product card (listing) and product detail page

**POS:**
- Event price replaces the base unit price shown in POS
- Cashier manual discounts (if enabled in PosSettings) are calculated on top of the event-discounted price
- PosSettings.maxDiscountPercent limit still applies on the post-event price

### Reusability Opportunities

- Extend `ProductBundle` model rather than creating a parallel bundle concept
- Reuse table + dialog/drawer pattern from employees feature for the admin list
- Reuse Suspense + server-fetched pattern from analytics for the admin panel sections
- Reuse paginated list + filter bar pattern from products admin for the event list
- Reuse `BaseCard` for event cards in the admin UI
- Leverage existing `Order.discountTotal`, `OrderItem.lineDiscount` fields for recording event-applied discounts on orders
- Leverage `PosSettings.allowCashierDiscounts` / `maxDiscountPercent` for POS interoperability logic

### Scope Boundaries

**In Scope:**
- `SaleEvent` model with `PERCENTAGE`, `FIXED_PRICE`, and `COMBO_PRICE` discount types
- Scope options: `ALL_STORE`, `SPECIFIC_PRODUCTS`, `BUNDLE`
- Optional `endAt`; indefinite events supported
- Best-Deal-Wins conflict resolution
- `allowPromotions = false` hard exclusion
- Admin panel at `/stores/[subdomain]/promotions` (list, create, edit, pause, archive)
- Active events chip/indicator on main admin dashboard linking to promotions
- Storefront: crossed-out price + event name badge on card and detail page
- POS: event price as new base; cashier discounts stack on top

**Out of Scope:**
- Category scope (deferred until Category module, roadmap item 13)
- `feature/product-expiry` — vencimiento por lote/variante
- `feature/social-share` — flyer shareable para RRSS
- Analytics or reporting on sale event performance (future enhancement)
- Customer-facing event landing pages or promotional campaign pages

### Technical Considerations

- Next.js App Router with React Server Components; mutations via Server Actions
- Prisma + PostgreSQL (Supabase) for data layer
- Feature-based architecture; components only call actions, never services/data directly
- Types defined in `types/` directory; no inline prop types in component files
- `ProductBundle` model to be extended with `startAt`, `endAt`, and event linkage rather than duplicated
- Conflict resolution (Best Deal Wins) computed at query time or in a service function — not stored
- Status (SCHEDULED / ACTIVE / EXPIRED / ARCHIVED) derived from `startAt`, `endAt`, and `isActive` at read time
- `isActive = false` serves as both "paused" and "archived" — may need a separate `archivedAt` or `status` enum if distinction matters at implementation time
- shadcn/ui components, Tailwind CSS, react-hook-form + yup for admin forms
- nuqs for URL state (filters, pagination) in the admin event list
- i18n via next-intl; all UI strings must go through translation keys (rioplatense voseo convention for es.json)
