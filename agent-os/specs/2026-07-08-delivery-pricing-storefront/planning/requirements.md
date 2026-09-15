# Spec Requirements: Delivery Pricing en el Storefront del Comprador

## Initial Description

Delivery pricing en el storefront del comprador. Incluye:

1. Aplicar shippingFlatRate al total de la orden cuando fulfillment = DELIVERY, respetando umbral shippingFreeAbove si subtotal >= umbral → envío gratis
2. Línea "Envío" en CheckoutOrderSummary (sidebar del checkout) mostrando monto o "Gratis"
3. Exponer shippingFlatRate + shippingFreeAbove en la UI de configuración del admin (StoreCheckoutSettings)
4. Checkbox T&C antes del botón confirmar compra, linkea a /legal de la tienda

---

## Requirements Discussion

### First Round Questions

**Q1:** The admin UI for `shippingFlatRate` and `shippingFreeAbove` (item 3) already exists as `ShippingSettingsCard` and is live on the payments settings page. Should this spec skip admin UI work entirely, or is there something missing or broken?
**Answer:** The `ShippingSettingsCard` is partially built but appears to have both store-level fields. The real gap is in the **branch wizard**: the Inventario step shows "Tarifa de delivery" (branch-level `deliveryFlatRate` override) but has NO "mínimo para envío gratis" (`deliveryFreeAbove`) field at all. Additionally, even when a flat rate is set at any level, it is NOT being applied to checkout totals. This spec must fix: (a) add `deliveryFreeAbove` field to the branch wizard Inventario step, and (b) fix the data layer so charges actually apply.

**Q2:** When `fulfillmentType = PICKUP` or when no `shippingFlatRate` is configured, should the "Envío" row in `CheckoutOrderSummary` be hidden entirely, or show a placeholder?
**Answer:** Always show "Envío: Gratis" — do not hide the row. Applies when PICKUP, when rate is null, and when the free-shipping threshold is reached.

**Q3:** For shipping cost to appear in the checkout summary before order creation, `CheckoutForm` needs the store's shipping settings client-side. Best approach?
**Answer:** The server-page-to-props approach is fine. Fetch `shippingFlatRate` + `shippingFreeAbove` from `StoreCheckoutSettings` in the checkout server page and pass as props down to `CheckoutForm` → `CheckoutOrderSummary`.

**Q4:** The raw idea says the T&C checkbox should link to "/legal de la tienda". There is no `/s/[subdomain]/legal` route today. What should this link to?
**Answer:** Each store should have its own T&C for their sales. Reuse the existing legal panel pattern (already built for platform legals) but scoped per store — each merchant edits their own sales terms. Instead of a link, show the T&C content inside a confirmation popup/dialog on checkout submission.

**Q5:** Should the T&C checkbox block the submit button, or validate on submit?
**Answer:** Replace the checkbox entirely. When the user clicks "Confirmar compra" and all form validations pass, open a confirmation dialog showing the store's T&C (or a generic fallback). The buyer must explicitly click "Acepto" in the dialog for the order to be submitted. Cancelling the dialog returns to the form without submitting.

**Q6:** When subtotal >= shippingFreeAbove (free shipping threshold reached), how should the "Envío" row look?
**Answer:** Strikethrough the original shipping amount and show a green "Gratis" badge next to it. Example: "Envío: ~~$1000~~ [Gratis badge]". Use the existing global Badge component at `features/global/components/badge/badge.tsx`.

---

### Existing Code to Reference

**Similar Features Identified:**

- Feature: Store-level ShippingSettingsCard — Path: `features/stores/components/settings/payments/shipping-settings-card.tsx`
  - Toggle + NumberField pattern for optional decimal values; save/cancel inline editing
  - The `deliveryFreeAbove` field in the branch wizard should follow this same UX pattern

- Feature: Branch wizard Inventario step — Path: `features/stores/components/create-branch-form/steps/inventory-step.tsx`
  - This is where `deliveryFreeAbove` must be added; currently only has `deliveryFlatRate`
  - Uses `branchFulfillmentSchema` from `features/stores/schemas/branch.schema.ts`

- Feature: Platform LegalContent + LegalEditForm — Paths:
  - `features/legal/components/legal-edit-form.tsx`
  - `features/legal/components/legal-page-shell.tsx`
  - `features/legal/components/markdown-renderer.tsx`
  - `features/legal/data/get-legal-content.data.ts`
  - `features/legal/services/get-legal-content.service.ts`
  - Per-store `StoreLegalContent` should mirror this pattern exactly, scoped to `storeId`

- Feature: CheckoutOrderSummary — Path: `features/storefront/components/checkout-order-summary.tsx`
  - Currently shows subtotal, optional surcharge line, separator, grand total
  - The shipping line must be inserted between subtotal and the existing surcharge line

- Feature: Global Badge component — Path: `features/global/components/badge/badge.tsx`
  - Used for the green "Gratis" badge on the free-shipping threshold display

- Feature: Create Storefront Order data — Path: `features/storefront/orders/data/create-storefront-order.data.ts`
  - The confirmed bug site: `const total = subtotal` — `shippingTotal` field is never set

---

### Follow-up Questions

**Follow-up 1:** The `ShippingSettingsCard` code contains a `shippingFreeAbove` toggle/input — is it present in the admin UI or not?
**Answer:** Confirmed via screenshots that the branch wizard (Inventario step) is the location missing the field. The store-level `ShippingSettingsCard` may already be correct — verify during implementation and make no changes if it is working.

**Follow-up 2a:** Should per-store T&C be in this spec or deferred?
**Answer:** In scope for this spec.

**Follow-up 2b:** What should the checkout confirmation dialog show when a store has not published T&C yet?
**Answer:** Show a generic placeholder fallback: "Al confirmar tu compra aceptás las condiciones de venta de [Nombre Tienda] y la política de devoluciones vigente." Do NOT skip the dialog (removes legal protection) and do NOT block checkout (punishes buyers of unconfigured stores).

---

## Visual Assets

### Files Provided

- `order-tracking-no-shipping-line.png`: Order tracking page for Pedido #0023 ("restos × 1" at $10000.00). Total displays as "ARS $10000.00" with no shipping line — confirms the bug where `shippingTotal` is never applied even for DELIVERY orders. The order summary card shows item line, then immediately "Total" with no intervening delivery charge row.

- `branch-settings-missing-free-threshold.png`: Branch creation wizard on the Inventario step (Step 4 of 6). Shows "Soporta delivery" toggle (ON), "Soporta retiro en sucursal" toggle (ON), and "Tarifa de delivery" input field showing $200. There is NO "mínimo para envío gratis" or equivalent `deliveryFreeAbove` field. This confirms the missing UI gap at the branch level.

### Visual Insights

- The order tracking page uses a card layout showing line items, then a "Total" row — the shipping line must slot in between line items and total (consistent with how the checkout summary sidebar should also be structured)
- The branch wizard Inventario step is a compact form inside a multi-step dialog using simple row layout (label+description left, control right) — the new `deliveryFreeAbove` field should follow the same visual pattern as `deliveryFlatRate` directly below it, only visible when `supportsDelivery` is true
- Fidelity: both images are production screenshots (high-fidelity), not wireframes

---

## Requirements Summary

### Functional Requirements

**1. Data Layer Bug Fix — `createStorefrontOrderData`**
- When `fulfillment.type === 'DELIVERY'`, look up the effective shipping rate using this precedence: branch `deliveryFlatRate` → store `StoreCheckoutSettings.shippingFlatRate` → 0 (no charge)
- Look up the effective free-shipping threshold using the same precedence: branch `deliveryFreeAbove` (new field) → store `StoreCheckoutSettings.shippingFreeAbove` → null (no threshold)
- Apply shipping charge: if effective rate > 0 AND (threshold is null OR subtotal < threshold) → `shippingTotal = effectiveRate`; else `shippingTotal = 0`
- Set `Order.shippingTotal = shippingTotal` and `Order.total = subtotal + shippingTotal`
- The `Order.shippingTotal` field already exists on the schema (currently always defaults to 0)

**2. Branch Model + Migration — Add `deliveryFreeAbove`**
- Add `deliveryFreeAbove Decimal? @map("delivery_free_above") @db.Decimal(10, 2)` to the `Branch` Prisma model
- Generate and apply a migration
- Update `branchFulfillmentSchema` in `features/stores/schemas/branch.schema.ts` to include `deliveryFreeAbove` (nullable number, min 0)
- Add the field to the branch upsert/update data path so it is persisted

**3. Branch Wizard Inventario Step — Add `deliveryFreeAbove` Input**
- In `features/stores/components/create-branch-form/steps/inventory-step.tsx`, add a `deliveryFreeAbove` input field beneath `deliveryFlatRate`
- Only visible when `supportsDelivery` is true (same conditional as `deliveryFlatRate`)
- Same visual pattern: label + muted description on the left, numeric input on the right
- i18n key: `store.create.branch.steps.fulfillment.deliveryFreeAbove.label` and `.description`

**4. Store-Level ShippingSettingsCard — Verify Only**
- Confirm that `ShippingSettingsCard` (`features/stores/components/settings/payments/shipping-settings-card.tsx`) already renders and saves both `shippingFlatRate` and `shippingFreeAbove`
- If both fields are present and functional, no changes needed here

**5. CheckoutOrderSummary — Shipping Line**
- Add a new "Envío" row to `CheckoutOrderSummary`
- Row is always visible (never hidden)
- Display logic:
  - `fulfillmentType = PICKUP` or `effectiveRate = null` or `effectiveRate = 0`: show "Gratis"
  - `fulfillmentType = DELIVERY` + rate applies (subtotal < threshold or no threshold): show formatted rate amount (e.g., "$200.00")
  - `fulfillmentType = DELIVERY` + threshold reached (subtotal >= threshold): show strikethrough rate amount + green "Gratis" Badge component
- The summary needs `shippingFlatRate`, `shippingFreeAbove`, and `fulfillmentType` as inputs — update `CheckoutOrderSummaryProps` in `features/storefront/types/checkout.types.ts`
- Grand total must reflect shipping: `total = subtotal + surchargeAmount + shippingAmount`
- The shipping line should appear below subtotal and above surcharge (if any), before the final separator and total

**6. Checkout Data Flow — Server Page to Client**
- In `app/[locale]/s/[subdomain]/checkout/page.tsx`, fetch `StoreCheckoutSettings` for the store (using `getCheckoutSettingsData` or the existing action)
- Pass `shippingFlatRate` and `shippingFreeAbove` as props to `CheckoutForm`
- Update `CheckoutFormProps` in `features/storefront/types/checkout.types.ts`
- `CheckoutForm` already tracks `selectedFulfillmentType` — pass it along with the shipping props to `CheckoutOrderSummary`

**7. Per-Store T&C — New `StoreLegalContent` Model**
- Add new Prisma model `StoreLegalContent`:
  - Fields: `id (cuid)`, `storeId (FK → Store, cascade delete)`, `docType (StoreLegalDocType enum: SALES_TERMS)`, `content (Text)`, `version (Int, default 1)`, `publishedAt (DateTime?)`, `createdAt`, `updatedAt`
  - Unique constraint on `(storeId, docType)`
  - Index on `storeId`
- Generate and apply a migration
- Create data/service/action layer following the same pattern as `features/legal/`:
  - `features/stores/data/get-store-legal-content.data.ts`
  - `features/stores/data/upsert-store-legal-content.data.ts`
  - `features/stores/actions/get-store-legal-content.action.ts`
  - `features/stores/actions/update-store-legal-content.action.ts`

**8. Per-Store T&C — Merchant Admin Editor**
- New settings page at `app/[locale]/(private)/stores/[subdomain]/settings/legal/page.tsx`
- Reuse `LegalEditForm` + `MarkdownRenderer` pattern from `features/legal/components/`
- Allow merchant to write and publish their store's Sales Terms in markdown
- On publish, increment `version` and set `publishedAt`
- Add navigation entry to the store settings sidebar for "Legal" (or "Términos de venta")

**9. Checkout Confirmation Dialog**
- When the buyer clicks "Confirmar compra" / "Ir al pago" and all yup form validations pass, intercept submission and open a Dialog (shadcn `Dialog`) instead of submitting immediately
- The dialog shows:
  - Title: "Confirmar pedido" (or "Términos de venta")
  - Body: store's published `StoreLegalContent` content rendered via `MarkdownRenderer` (scrollable if long)
  - Fallback when no content published: "Al confirmar tu compra aceptás las condiciones de venta de [store.name] y la política de devoluciones vigente."
  - Two actions: "Acepto y confirmo" (primary, triggers actual order creation) and "Cancelar" (closes dialog, no submission)
- The T&C content must be fetched server-side at the checkout page and passed as a prop to `CheckoutForm` alongside shipping settings
- This replaces the originally described checkbox approach

**10. i18n — New Keys (es + en)**
- New keys under `storefront.checkout.orderSummary`:
  - `shipping`: "Envío"
  - `shippingFree`: "Gratis"
- New keys under `storefront.checkout.confirmationDialog`:
  - `title`, `fallbackContent`, `acceptButton`, `cancelButton`
- New keys under `store.create.branch.steps.fulfillment`:
  - `deliveryFreeAbove.label`, `deliveryFreeAbove.description`
- New keys under `store.settings.legal` (new section)

---

### Reusability Opportunities

- `LegalEditForm` + `MarkdownRenderer` from `features/legal/components/` — reuse as-is for per-store T&C editor
- Global `Badge` component at `features/global/components/badge/badge.tsx` — use for "Gratis" free-shipping badge
- `getCheckoutSettingsData` at `features/stores/data/get-checkout-settings.data.ts` — reuse to fetch store shipping settings in checkout page
- `ShippingSettingsCard` toggle+NumberField inline edit pattern — reference for branch wizard `deliveryFreeAbove` input styling
- shadcn `Dialog` component already used elsewhere in the app — reuse for confirmation dialog

---

### Scope Boundaries

**In Scope:**
- Bug fix: `createStorefrontOrderData` applying branch/store shipping rates with `shippingFreeAbove` threshold
- Branch model migration: add `deliveryFreeAbove` field
- Branch wizard Inventario step: add `deliveryFreeAbove` input
- Store-level `ShippingSettingsCard`: verify both fields present (no change if already correct)
- `CheckoutOrderSummary`: shipping line with "Gratis" / amount / strikethrough+badge display
- Checkout server page: fetch and pass shipping settings + T&C content as props
- `StoreLegalContent` Prisma model and migration
- Per-store T&C admin editor page (new settings section)
- Checkout confirmation dialog showing T&C with generic fallback
- i18n keys in es + en for all new UI strings

**Out of Scope:**
- Branch-level `deliveryFreeAbove` does not need its own override at the store `ShippingSettingsCard` level — store level already has `shippingFreeAbove`
- Per-store T&C for Privacy Policy or Cookies — only Sales Terms (`SALES_TERMS`) in this spec; other doc types deferred
- Displaying shipping cost on the order tracking page (`order-summary-section.tsx`) — the screenshot shows it missing but fixing the tracking page display is a separate concern from the checkout flow; note for follow-up
- Email notifications showing shipping amount breakdown — future work
- Shipping zones or variable rates by zip code — not in scope; flat rate only

**Deferred Items (do not include in this spec):**

- **Storefront Theming & Customization**: User mentioned preset color palettes per business type, logo color analysis to auto-generate theme, dynamic layout adjustments. This is a significant separate feature — defer to its own spec.

- **URL Normalization**: Currently both `subdomain.lanzate.com` and `lanzate.app/es/s/subdomain` serve the same storefront. User asked whether this is confusing and whether storefront links should be normalized to the subdomain format. This is a routing/infrastructure concern — defer to its own spec/discussion.

---

### Technical Considerations

- Convention: `createStorefrontOrderData` must not call Prisma directly for checkout settings — it should receive `shippingFlatRate` and `shippingFreeAbove` as parameters passed in from the service/action layer, or call `getCheckoutSettingsData` (which is a data function, not a Prisma call inline). Keep the layering clean: action → service → data → Prisma.
- The rate resolution logic (branch override → store fallback) should live in the data layer or service, not duplicated in the frontend display
- `StoreLegalContent` mirrors the `LegalContent` model structure but adds `storeId`; do not modify the existing platform `LegalContent` model or its routes
- The checkout confirmation dialog must fire only after all react-hook-form + yup validations pass — use the form's `handleSubmit` to gate the dialog open, then call the order creation action from inside the dialog's accept handler
- Two Prisma migrations are required: one for `Branch.deliveryFreeAbove` and one for the new `StoreLegalContent` model; these can be combined into one migration file
- Decimal serialization: `deliveryFreeAbove` on Branch will be a Prisma `Decimal` — follow existing pattern (`.toNumber()`) when returning from data functions to avoid serialization errors across server/client boundary
- All new types (component props, input types, etc.) go in `types/` files — never inline
- All new schemas (yup) go in `schemas/` files
- All new constants (messages, routes) go in `constants/` files
