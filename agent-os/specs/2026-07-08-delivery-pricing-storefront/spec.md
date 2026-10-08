# Specification: Delivery Pricing en el Storefront del Comprador

## Goal

Apply branch/store shipping flat rates and free-shipping thresholds throughout the buyer checkout flow — fix the data layer bug where `shippingTotal` is never set, surface a shipping line in `CheckoutOrderSummary`, add the missing `deliveryFreeAbove` field to the branch wizard, and add per-store T&C with a confirmation dialog at order submission.

## User Stories

- As a buyer, I want to see the delivery cost (or "Gratis") in my checkout summary before I confirm my order, so I know the exact total I will pay.
- As a merchant, I want to set a free-shipping threshold per branch or store so that buyers are encouraged to reach a minimum subtotal.
- As a merchant, I want to publish my store's sales terms so buyers must acknowledge them before completing a purchase.

## Specific Requirements

**1. Data Layer Bug Fix — `createStorefrontOrderData`**
- Confirm the bug at line `const total = subtotal` in `features/storefront/orders/data/create-storefront-order.data.ts`
- Resolution precedence: branch `deliveryFlatRate` → store `StoreCheckoutSettings.shippingFlatRate` → 0 (no charge)
- Free-threshold precedence: branch `deliveryFreeAbove` (new field) → store `StoreCheckoutSettings.shippingFreeAbove` → null
- Shipping charge rule: if `fulfillment.type === 'DELIVERY'` AND effective rate > 0 AND (no threshold OR subtotal < threshold) → `shippingTotal = effectiveRate`; else `shippingTotal = 0`
- Set `Order.shippingTotal = shippingTotal` and `Order.total = subtotal + shippingTotal` in the `tx.order.create` call; `Order.shippingTotal` field already exists in the Prisma schema
- The function must receive store checkout settings as input parameters (passed from the service/action layer) — do NOT call `getCheckoutSettingsData` inline inside `createStorefrontOrderData`; keep the action → service → data layering clean

**2. Branch Model Migration — Add `deliveryFreeAbove`**
- Add `deliveryFreeAbove Decimal? @map("delivery_free_above") @db.Decimal(10, 2)` to the `Branch` model in `prisma/schema.prisma`
- Combine with the `StoreLegalContent` model addition into a single migration file
- Update `branchFulfillmentSchema` in `features/stores/schemas/branch.schema.ts` to add `deliveryFreeAbove`: nullable number, min 0, same `transform` pattern as `deliveryFlatRate`
- Add `deliveryFreeAbove` to branch upsert/update data path so the value is persisted; follow existing `deliveryFlatRate` persistence pattern
- When returning from data functions, call `.toNumber()` on the Prisma `Decimal` to avoid serialization errors across server/client boundary

**3. Branch Wizard Inventario Step — Add `deliveryFreeAbove` Input**
- In `features/stores/components/create-branch-form/steps/inventory-step.tsx`, add a `deliveryFreeAbove` input directly below the existing `deliveryFlatRate` block
- Only visible when `supportsDelivery` is true (same conditional that already wraps `deliveryFlatRate`)
- Same visual pattern: label left (bold, sm) + muted description (xs) on the left, `<Input type="number" min={0} step={0.01} className="w-28 text-right" />` on the right
- i18n keys: `store.create.branch.steps.fulfillment.deliveryFreeAbove.label` and `store.create.branch.steps.fulfillment.deliveryFreeAbove.description` in both es and en

**4. Store-Level ShippingSettingsCard — Verify Only**
- `features/stores/components/settings/payments/shipping-settings-card.tsx` already implements both `shippingFlatRate` and `shippingFreeAbove` with the toggle+`NumberField` inline-edit pattern
- Verify both fields render and persist correctly during implementation; make no changes if already working

**5. CheckoutOrderSummary — Shipping Line**
- Add a new "Envío" row always visible in `features/storefront/components/checkout-order-summary.tsx`, positioned below the subtotal row and above the surcharge row
- Display logic: PICKUP or effective rate is null/0 → show translated "Gratis" string; DELIVERY + rate applies → show formatted amount (`$200.00`); DELIVERY + threshold reached (subtotal >= threshold) → strikethrough amount + green `<Badge variant="success">` with "Gratis" text using the global Badge at `features/global/components/badge/badge.tsx`
- Grand total formula: `total = subtotal + surchargeAmount + shippingAmount` (surchargeAmount already computed)
- Add `shippingFlatRate: number | null`, `shippingFreeAbove: number | null`, and `fulfillmentType: 'PICKUP' | 'DELIVERY' | null` to `CheckoutOrderSummaryProps` in `features/storefront/types/checkout.types.ts`

**6. Checkout Data Flow — Server Page to Client**
- In `app/[locale]/s/[subdomain]/checkout/page.tsx`, call `getCheckoutSettingsData(store.id)` (already exists at `features/stores/data/get-checkout-settings.data.ts`) to fetch `shippingFlatRate` and `shippingFreeAbove`
- Fetch the store's published `StoreLegalContent` (new data function) in the same server page
- Add `shippingFlatRate: number | null`, `shippingFreeAbove: number | null`, and `storeLegalContent: string | null` to `CheckoutFormProps` in `features/storefront/types/checkout.types.ts`
- `CheckoutForm` already tracks `selectedFulfillmentType` in state — pass it along with the new shipping props down to `CheckoutOrderSummary`

**7. Per-Store T&C — `StoreLegalContent` Prisma Model**
- Add model `StoreLegalContent` to `prisma/schema.prisma`: fields `id (cuid)`, `storeId (FK → Store, cascade delete)`, `docType (StoreLegalDocType enum: SALES_TERMS)`, `content (Text)`, `version (Int, default 1)`, `publishedAt (DateTime?)`, `createdAt`, `updatedAt`
- Add unique constraint on `(storeId, docType)` and index on `storeId`; map to table `store_legal_contents`
- Add `StoreLegalDocType` enum mapped to `store_legal_doc_type` — separate from existing platform `LegalDocType` enum; do NOT modify existing `LegalContent` model or its routes
- Create data layer: `features/stores/data/get-store-legal-content.data.ts` and `features/stores/data/upsert-store-legal-content.data.ts`
- Create action layer: `features/stores/actions/get-store-legal-content.action.ts` and `features/stores/actions/update-store-legal-content.action.ts`
- All new types go in `features/stores/types/store-legal-content.types.ts`

**8. Per-Store T&C — Merchant Admin Editor Page**
- New page at `app/[locale]/(private)/stores/[subdomain]/settings/legal/page.tsx`
- Server component: fetch existing `StoreLegalContent` via `get-store-legal-content.action.ts`, pass content string as prop to a new `StoreLegalEditForm` client component
- `StoreLegalEditForm` mirrors `features/legal/components/legal-edit-form.tsx` pattern: markdown textarea + section navigator + preview dialog (via global `Dialog`) + "Publicar" button that calls `update-store-legal-content.action.ts`
- On publish: increment `version`, set `publishedAt = now()`, toast success
- Add navigation entry to `features/stores/components/bottom-nav/settings-actions-panel.tsx` for the new legal settings route (`/settings/legal`) using a suitable HugeIcons icon; add `onLegal` active-state detection and `labels.legalSettings` label; update `SettingsActionsPanelProps` in `features/stores/types` to include the new label

**9. Checkout Confirmation Dialog**
- When buyer clicks "Confirmar compra" and all yup validations pass (via `handleSubmit`), intercept submission — open a shadcn-compatible `Dialog` from `features/global/components/dialog/dialog` instead of immediately submitting
- Dialog body: render `StoreLegalContent.content` via `MarkdownRenderer` (scrollable `overflow-y-auto max-h-[60vh]`); if no content published, show fallback: "Al confirmar tu compra aceptás las condiciones de venta de [store.name] y la política de devoluciones vigente."
- Two actions: "Acepto y confirmo" (primary button, triggers the actual order-creation call) and "Cancelar" (closes dialog, no submission)
- Store name must be passed from the checkout server page into `CheckoutFormProps` alongside shipping and T&C props (store name is already available via `getStorePublicDataAction`)
- Dialog state is a `useState<boolean>` in `CheckoutForm`; the resolved `CheckoutUiValues` are stashed in a `useRef` between the `handleSubmit` gate and the dialog's "Acepto" handler

**10. i18n Keys (es + en)**
- Under `storefront.checkout.orderSummary`: `shipping` ("Envío"), `shippingFree` ("Gratis")
- Under `storefront.checkout.confirmationDialog`: `title`, `fallbackContent`, `acceptButton`, `cancelButton`
- Under `store.create.branch.steps.fulfillment`: `deliveryFreeAbove.label`, `deliveryFreeAbove.description`
- Under `store.settings.legal`: `title`, `description`, and any action labels for the new legal settings page
- Under `store.settings.navigation` (or equivalent labels object): `legalSettings` label

## Visual Design

**`planning/visuals/order-tracking-no-shipping-line.png`**
- Order tracking card for Pedido #0023 shows item line ("restos × 1" at $10000.00), then immediately "Total: ARS $10000.00" with no shipping row between them — confirms `shippingTotal` is never applied
- Card layout: item lines, then a "Total" row at the bottom — the shipping row in `CheckoutOrderSummary` must slot in between line items and total, consistent with this structure
- The bug is visible in the tracking page too, but fixing the tracking page display is out of scope for this spec

**`planning/visuals/branch-settings-missing-free-threshold.png`**
- Branch wizard step 4 "Inventario": shows "Soporta delivery" toggle (ON), "Soporta retiro en sucursal" toggle (ON), and "Tarifa de delivery" with value $200 — but no free-threshold field anywhere
- New `deliveryFreeAbove` field must appear directly below "Tarifa de delivery" using identical visual pattern: label (font-medium text-sm) + description (text-xs text-muted-foreground) on left, numeric input (w-28 text-right) on right
- Both delivery fields are only visible when the "Soporta delivery" toggle is ON — the new field must be inside the same `supportsDelivery` conditional block

## Existing Code to Leverage

**`features/storefront/orders/data/create-storefront-order.data.ts`**
- Bug site at `const total = subtotal` (line 109) — fix by computing `shippingTotal` from passed-in shipping params and updating both `Order.shippingTotal` and `Order.total`
- Shipping params must arrive via `CreateStorefrontOrderDataInput` type (extend it); do not call data functions inline inside this data function

**`features/stores/data/get-checkout-settings.data.ts` + `CheckoutSettingsRow`**
- Already fetches `shippingFlatRate` and `shippingFreeAbove` with `.toNumber()` serialization; reuse this function in the checkout server page to pass shipping settings to `CheckoutForm`

**`features/legal/components/legal-edit-form.tsx` + `markdown-renderer.tsx` + `legal-page-shell.tsx`**
- `LegalEditForm` pattern (markdown textarea + section navigator + preview dialog + publish button) must be mirrored for `StoreLegalEditForm` scoped to a single `SALES_TERMS` doc type per store
- `MarkdownRenderer` is reused as-is for both the dialog preview and the checkout confirmation dialog content

**`features/global/components/badge/badge.tsx`**
- Use `<Badge variant="success">` (or whichever green variant exists) for the "Gratis" badge shown when the free-shipping threshold is reached in `CheckoutOrderSummary`

**`features/stores/components/create-branch-form/steps/inventory-step.tsx`**
- Existing `deliveryFlatRate` block (label/description left + `<Input className="w-28 text-right" />` right, inside `supportsDelivery` conditional, border-t separator) is the direct template for the new `deliveryFreeAbove` block — replicate the structure verbatim

**`features/stores/components/bottom-nav/settings-actions-panel.tsx`**
- Existing pattern of HugeiconsIcon + Link + active-state detection with `cn` — replicate for the new legal settings link; update `SettingsActionsPanelProps` labels type to include `legalSettings`

## Out of Scope

- Fixing the shipping line display on the order tracking page (`order-summary-section.tsx`) — screenshot confirms the missing row but this is a separate concern
- Branch-level `deliveryFreeAbove` override in `ShippingSettingsCard` — store level already handles `shippingFreeAbove`; branch adds the override only via the wizard
- Per-store Privacy Policy or Cookies policy — only `SALES_TERMS` in this spec; other `StoreLegalDocType` values deferred
- Email notifications showing a shipping amount breakdown
- Shipping zones or variable rates by zip/postal code — flat rate only
- Checkbox-based T&C acceptance — replaced by the confirmation dialog approach
- Storefront theming/customization — deferred to its own spec
- URL normalization between subdomain and path-based storefront routes — deferred to its own spec
- `StoreLegalContent` multi-locale support (column `locale`) — deferred to a future migration
