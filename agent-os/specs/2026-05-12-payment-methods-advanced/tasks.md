# Task Breakdown: Payment Methods Advanced

## Overview

Total Tasks: 5 task groups, ~28 sub-tasks

Implements four deferred features on top of the `payment-methods-ux` foundation:
1. Card brand selector (CARD method config + POS display)
2. QR image upload for MercadoPago (dialog upload + POS display)
3. WhatsApp sharing button in POS `PaymentCollectionCard`
4. POS visibility configurator (per-method toggles in config dialog + runtime flags in checkout)

All four features share a single Prisma migration (6 new columns) and extend the same type/schema/data layer before any UI work begins.

---

## Task List

### Database & Schema Layer

#### Task Group 1: Prisma Migration and Type Definitions
**Dependencies:** None

- [x] 1.0 Complete database and type foundation
  - [x] 1.1 Write 2–4 focused tests for the data layer
    - Test that `getBranchPaymentMethodsData` returns the six new fields with correct defaults
    - Test that `updateBranchPaymentMethodsData` persists `cardBrands` as a JSON string and reads it back as a parsed array
    - Test that `posShowCollectionCard` / `posShowBrands` / `posShowQr` / `posShowShareButtons` default to `true` when not provided
  - [x] 1.2 Add six new columns to `prisma/schema.prisma` on `BranchPaymentMethod`
    - `cardBrands   String?  @map("card_brands")` — JSON array string, nullable
    - `qrImageUrl   String?  @map("qr_image_url")` — nullable URL
    - `posShowCollectionCard  Boolean  @default(true)  @map("pos_show_collection_card")`
    - `posShowShareButtons    Boolean  @default(true)  @map("pos_show_share_buttons")`
    - `posShowQr              Boolean  @default(true)  @map("pos_show_qr")`
    - `posShowBrands          Boolean  @default(true)  @map("pos_show_brands")`
  - [x] 1.3 Generate and review Prisma migration
    - Run `bunx prisma migrate dev --name add_payment_method_advanced_fields` (present SQL for user approval before running)
    - Run `bunx prisma generate` to regenerate types after migration
    - Verify migration SQL adds all six columns with correct defaults and no destructive changes
  - [x] 1.4 Extend `BranchPaymentMethodConfig` and `BranchPaymentMethodRow` in `features/stores/types/branch-payment-methods.types.ts`
    - Add `cardBrands?: string[] | null` to both interfaces
    - Add `qrImageUrl?: string | null` to both interfaces
    - Add `posShowCollectionCard: boolean`, `posShowShareButtons: boolean`, `posShowQr: boolean`, `posShowBrands: boolean` (non-optional, no `?`) to both interfaces
    - Add `CardBrandSelectorProps` and `PosVisibilitySectionProps` prop interfaces to this file
    - Note: `PosPaymentMethodRow` in `features/sales/types/checkout-form.types.ts` uses `Omit<BranchPaymentMethodRow, 'internalNote'>` — verify the new fields flow through automatically (no action needed)
    - Add `posConfig: { showCard: boolean; showShareButtons: boolean; showQr: boolean }` to `PaymentCollectionCardProps` in `features/sales/types/checkout-form.types.ts`
  - [x] 1.5 Add constants to `features/stores/constants/branch-payment-methods.constants.ts`
    - Add `export type CardBrand = 'VISA' | 'MASTERCARD' | 'AMEX' | 'NARANJA'`
    - Add `export const CARD_BRANDS: CardBrand[] = ['VISA', 'MASTERCARD', 'AMEX', 'NARANJA']`
    - Add validation key constants for new fields to `PAYMENT_METHOD_VALIDATION_KEYS`:
      - `CARD_BRANDS_INVALID`, `QR_IMAGE_URL_MAX`, `POS_SHOW_COLLECTION_CARD_REQUIRED`, `POS_SHOW_SHARE_BUTTONS_REQUIRED`, `POS_SHOW_QR_REQUIRED`, `POS_SHOW_BRANDS_REQUIRED`
  - [x] 1.6 Extend Yup schema in `features/stores/schemas/branch-payment-methods.schema.ts`
    - Add `cardBrands`: `yup.array(yup.string()).nullable().optional()` (no max count needed)
    - Add `qrImageUrl`: `yup.string().url().max(2048, PAYMENT_METHOD_VALIDATION_KEYS.QR_IMAGE_URL_MAX).nullable().optional()`
    - Add four boolean pos fields each as `yup.boolean().required().default(true)`
  - [x] 1.7 Extend `updateBranchPaymentMethodsData` in `features/stores/data/update-branch-payment-methods.data.ts`
    - In the `createMany` data mapping, add all six new fields
    - Normalize `cardBrands`: write as `JSON.stringify(config.cardBrands ?? null)` (null when undefined or empty array), read/parse handled in step 1.8
    - Write `qrImageUrl`: `config.qrImageUrl?.trim() || null`
    - Write boolean pos fields: `config.posShowCollectionCard ?? true`, etc.
  - [x] 1.8 Extend all `select` clauses in data files that query `BranchPaymentMethod` fields
    - `features/stores/data/get-branch-payment-methods.data.ts` — add all six new columns to `select` and to the return mapping; parse `cardBrands` via `JSON.parse(record.cardBrands ?? 'null') ?? null`
    - `features/stores/data/get-main-branch-payment-methods.data.ts` — same additions
    - `features/stores/data/get-branches-with-payment-methods.data.ts` — same additions
  - [x] 1.9 Update `buildInitialState` and `newCustomMethod` in `features/stores/utils/branch-payment-methods.utils.ts`
    - In the fallback default object inside `buildInitialState`, add: `cardBrands: undefined`, `qrImageUrl: undefined`, `posShowCollectionCard: true`, `posShowShareButtons: true`, `posShowQr: true`, `posShowBrands: true`
    - Apply the same additions to `newCustomMethod`
  - [x] 1.10 Register `'payment-qr'` upload type
    - Add `'payment-qr'` to `UploadType` union in `features/global/types/media.types.ts`
    - Add entry to `MEDIA_CONFIGS` in the same file: `aspectRatio: 1`, `maxWidth: 800`, `maxHeight: 800`, `quality: 0.85`, `maxFileSizeMB: 5`, `accept: ['image/*']`
    - Add `'payment-qr': 'payment-qr'` to `BUCKET_MAP` in `features/global/utils/media/storage-paths.ts`
  - [x] 1.11 Ensure data layer tests pass
    - Run ONLY the 2–4 tests written in 1.1
    - Verify migration applied cleanly and `prisma generate` produces updated types
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2–4 tests written in 1.1 pass
- Migration applies without errors and all six columns exist in the database
- `BranchPaymentMethodConfig` and `BranchPaymentMethodRow` include all new fields
- `CARD_BRANDS` constant and `CardBrand` type are exported
- `branchPaymentMethodConfigSchema` validates the six new fields
- `getBranchPaymentMethodsData`, `getMainBranchPaymentMethodsData`, `getBranchesWithPaymentMethodsData`, and `updateBranchPaymentMethodsData` handle all six new fields
- `buildInitialState` and `newCustomMethod` initialize all new fields correctly
- `'payment-qr'` is registered in `UploadType`, `MEDIA_CONFIGS`, and `BUCKET_MAP`

---

### Config Dialog Components

#### Task Group 2: CardBrandSelector and PosVisibilitySection Components
**Dependencies:** Task Group 1

- [x] 2.0 Complete config dialog UI components
  - [x] 2.1 Write 2–4 focused tests for config dialog components
    - Test that `CardBrandSelector` renders chips for all four brands and toggles selection on click
    - Test that `PosVisibilitySection` renders only the toggles relevant to the given method (e.g., `posShowQr` only for MERCADOPAGO, nothing for CASH)
    - Test that `PaymentMethodConfigDialog` renders `CardBrandSelector` when `method === 'CARD'` and not custom, and renders nothing for CASH
  - [x] 2.2 Create `features/stores/components/create-branch-form/card-brand-selector.tsx`
    - `'use client'` component
    - Props type: `CardBrandSelectorProps` from `features/stores/types/branch-payment-methods.types.ts`
      - `selected: string[] | null | undefined` — currently selected brands
      - `onChange: (brands: string[]) => void` — called with the new full array after each toggle
    - Iterate over `CARD_BRANDS` constant; render each as a toggle chip using shadcn `Badge` or `Button` with `variant="outline"` in unselected state and `variant="default"` (or a highlighted style) in selected state
    - Toggling a chip that is already selected removes it from the array; toggling an unselected chip appends it
    - No selection means "accepts all" — do not enforce a minimum selection
    - Label above the chip group uses i18n key `store.create.branch.steps.paymentMethods.cardBrands.sectionLabel`
    - Import `CARD_BRANDS` from constants; import `CardBrandSelectorProps` from types (never inline the type)
  - [x] 2.3 Create `features/stores/components/create-branch-form/pos-visibility-section.tsx`
    - `'use client'` component
    - Props type: `PosVisibilitySectionProps` from `features/stores/types/branch-payment-methods.types.ts`
      - `method: OrderPaymentMethod`
      - `config: BranchPaymentMethodConfig`
      - `onChange: (patch: Partial<BranchPaymentMethodConfig>) => void`
    - Replicate the exact `Collapsible` / `CollapsibleTrigger` / `CollapsibleContent` pattern from `advanced-payment-section.tsx`:
      - Same `ChevronDown` / `ChevronRight` icon toggle, same trigger button className, same `CollapsibleContent` animation classes
    - Section title i18n key: `store.create.branch.steps.paymentMethods.posVisibility.title`
    - Auto-opens when any toggle is `false` (at least one feature has been turned off)
    - Render toggles as shadcn `Switch` + `label` pairs only for applicable methods:
      - `posShowCollectionCard` toggle — show when `method === 'TRANSFER' || method === 'MERCADOPAGO'`
      - `posShowShareButtons` toggle — show when `method === 'TRANSFER' || method === 'MERCADOPAGO'`
      - `posShowQr` toggle — show only when `method === 'MERCADOPAGO'`
      - `posShowBrands` toggle — show only when `method === 'CARD'` and `config.cardBrands` is non-empty
    - Return `null` when none of the above conditions apply (e.g., CASH, ACCOUNT, or CARD with no brands)
    - Each `Switch` calls `onChange({ posShowXxx: newValue })`
    - Import shadcn `Collapsible`, `CollapsibleContent`, `CollapsibleTrigger`, and `Switch` from `@/features/shadcn/components/ui/`
  - [x] 2.4 Integrate new sections into `PaymentMethodConfigDialog` in `features/stores/components/create-branch-form/payment-method-config-dialog.tsx`
    - Add section 3a (card brand selector): after `PaymentCollectionDataFields`, before `AdvancedPaymentSection`; render only when `!isCustom && config.method === 'CARD'`
      - Wire: `selected={draft.cardBrands}` and `onChange={(brands) => handleChange({ cardBrands: brands.length ? brands : null })}`
    - Add QR upload section (inline, no new component): after card brand selector, before `AdvancedPaymentSection`; render only when `!isCustom && config.method === 'MERCADOPAGO'`
      - Instantiate `useMediaManager` with `mediaConfig: MEDIA_CONFIGS['payment-qr']`, `entityId: draft.id ?? 'new'`, `maxItems: 1`, `enableCamera: false`, `enableEditor: false`
      - Set `initialItems` from `draft.qrImageUrl` (map URL into a `MediaItem` with `status: 'uploaded'`)
      - Sync `manager.items[0]?.url` back to `draft.qrImageUrl` via `handleChange` in a `useEffect` on `manager.items`
      - Render `<MediaUploadZone onFilesSelected={manager.addFiles} multiple={false} accept={['image/*']} maxItems={1} currentCount={manager.items.length} />`
      - Render `<MediaGrid items={manager.items} onRemove={manager.removeItem} columns={1} />` below the upload zone
      - Section label i18n key: `store.create.branch.steps.paymentMethods.qrUpload.sectionLabel`
    - Add section 5 (POS visibility): as the last section inside the scrollable body, after `AdvancedPaymentSection`
      - Render `<PosVisibilitySection method={config.method} config={draft} onChange={handleChange} />`
    - Export `CardBrandSelector` and `PosVisibilitySection` from `features/stores/components/create-branch-form/index.ts`
  - [x] 2.5 Ensure config dialog component tests pass
    - Run ONLY the 2–4 tests written in 2.1
    - Verify chip toggling, method-gated rendering, and dialog section ordering
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 2–4 tests written in 2.1 pass
- `CardBrandSelector` renders all four brand chips, toggles correctly, and emits `null` when selection is cleared
- `PosVisibilitySection` renders only the relevant toggles per method and returns `null` for CASH / ACCOUNT
- `PaymentMethodConfigDialog` shows the card brand section only for CARD, QR upload section only for MERCADOPAGO, and POS visibility section for all applicable methods — all gated by `!isCustom`
- No prop types are defined inline in component files; all use types imported from `features/stores/types/branch-payment-methods.types.ts`

---

### POS Checkout Components

#### Task Group 3: PaymentCollectionCard and CheckoutPaymentStep Updates
**Dependencies:** Task Group 1

- [x] 3.0 Complete POS checkout UI updates
  - [x] 3.1 Write 2–4 focused tests for POS checkout components
    - Test that `PaymentCollectionCard` returns null when `posConfig.showCard` is `false`
    - Test that the WhatsApp button renders for TRANSFER when data fields are present and `posConfig.showShareButtons` is `true`, and is absent when `showShareButtons` is `false`
    - Test that the QR image renders for MERCADOPAGO when `data.qrImageUrl` is set and `posConfig.showQr` is `true`, and is absent when `showQr` is `false`
  - [x] 3.2 Update `PaymentCollectionCard` in `features/sales/components/checkout-form/payment-collection-card.tsx`
    - Destructure the new `posConfig` prop from `PaymentCollectionCardProps`
    - Extend the early-return guard: `if (!isVisible || !data || !posConfig.showCard) return null`
    - QR image block — add to the MERCADOPAGO branch above the `aliasMp` row:
      - Condition: `posConfig.showQr && !!data.qrImageUrl`
      - Render `<img src={data.qrImageUrl} alt="QR MercadoPago" style={{ maxWidth: 200, maxHeight: 200 }} />`
      - Render label above the image using i18n key `store.sales.pos.checkout.collectionCard.qrScanLabel` ("Escaneá para pagar")
    - WhatsApp button block — add to both TRANSFER and MERCADOPAGO branches, below all data field rows:
      - TRANSFER condition: `posConfig.showShareButtons && (data.alias || data.cbu || data.bank || data.accountHolder || data.cuit)`
      - MERCADOPAGO condition: `posConfig.showShareButtons && (data.aliasMp || data.paymentLink)`
      - Compose message text from non-empty fields only (one `Label: value` per line, joined with `\n`)
        - TRANSFER lines: `Alias: <alias>`, `CBU: <cbu>`, `Banco: <bank>`, `Titular: <accountHolder>`, `CUIT: <cuit>`
        - MERCADOPAGO lines: `Alias MP: <aliasMp>`, `Link de pago: <paymentLink>`
      - Build URL: `` `https://wa.me/?text=${encodeURIComponent(message)}` ``
      - Render global `Button` with `variant="outline"` `size="sm"`, icon `SiWhatsapp` from `react-icons/si` (left of label)
      - Button is an `<a>` with `href={waUrl}`, `target="_blank"`, `rel="noreferrer"` — use `Button` with `asChild` and a nested `<a>`, or use `Button` rendered as `<a>` if the global Button supports `as` prop; check existing Button usage in the codebase first
      - Label i18n key: `store.sales.pos.checkout.collectionCard.shareWhatsApp`
  - [x] 3.3 Pass `posConfig` from `CheckoutPaymentStep` (or the parent that renders `PaymentCollectionCard`)
    - Find where `PaymentCollectionCard` is rendered in the POS checkout flow
    - Map `posShowCollectionCard`, `posShowShareButtons`, `posShowQr` from the `BranchPaymentMethodRow` for the selected method into `posConfig`
    - Preserve the existing global eye toggle behavior: the eye toggle still hides everything (it sets `isVisible=false`); `posConfig.showCard` is an additional per-method override on top
  - [x] 3.4 Render card brand badges in POS checkout for CARD method
    - Locate the CARD payment row rendering area in `CheckoutPaymentStep`
    - When the selected method is CARD, `posConfig.showBrands` is `true`, and `cardBrands` is a non-empty array, render a small inline text badge row
    - Each badge: plain text pill using `<span>` with a small border and rounded style (or shadcn `Badge` with `variant="outline"` if it matches the existing POS style), containing the brand name (i18n key: `store.sales.pos.checkout.collectionCard.brands.<BRAND>`)
    - Badges render immediately below or beside the CARD method label in the payment row
  - [x] 3.5 Ensure POS checkout tests pass
    - Run ONLY the 2–4 tests written in 3.1
    - Verify null renders, WhatsApp URL construction, and conditional QR display
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- The 2–4 tests written in 3.1 pass
- `PaymentCollectionCard` respects `posConfig.showCard`, `showQr`, and `showShareButtons` flags
- WhatsApp button opens correct `wa.me` URL with the right fields included (only non-empty)
- QR image renders with `max 200×200px` display and correct alt text
- Card brand badges render inline in the CARD payment row only when `posShowBrands` is true and brands are configured
- The global eye toggle continues to function as a top-level override

---

### i18n

#### Task Group 4: i18n Keys
**Dependencies:** Task Groups 2 and 3 (to know all key names needed)

- [x] 4.0 Add all new i18n keys to both locale files
  - [x] 4.1 Add keys to `messages/es.json` under `store.create.branch.steps.paymentMethods`
    - `cardBrands.sectionLabel`: "Marcas de tarjeta"
    - `cardBrands.brands.VISA`: "Visa"
    - `cardBrands.brands.MASTERCARD`: "Mastercard"
    - `cardBrands.brands.AMEX`: "Amex"
    - `cardBrands.brands.NARANJA`: "Naranja"
    - `cardBrands.noSelectionHint`: "Sin selección = acepta todas"
    - `qrUpload.sectionLabel`: "Código QR de pago"
    - `posVisibility.title`: "Visibilidad en POS"
    - `posVisibility.showCollectionCard`: "Mostrar datos de cobro"
    - `posVisibility.showShareButtons`: "Mostrar botones de compartir"
    - `posVisibility.showQr`: "Mostrar QR"
    - `posVisibility.showBrands`: "Mostrar marcas de tarjeta"
  - [x] 4.2 Add keys to `messages/es.json` under `store.sales.pos.checkout.collectionCard`
    - `qrScanLabel`: "Escaneá para pagar"
    - `shareWhatsApp`: "Compartir por WhatsApp"
    - `brands.VISA`: "Visa"
    - `brands.MASTERCARD`: "Mastercard"
    - `brands.AMEX`: "Amex"
    - `brands.NARANJA`: "Naranja"
  - [x] 4.3 Mirror all new keys in `messages/en.json` with English translations
    - `cardBrands.sectionLabel`: "Card brands"
    - `cardBrands.brands.*`: same brand names (proper nouns, unchanged)
    - `cardBrands.noSelectionHint`: "No selection = accepts all"
    - `qrUpload.sectionLabel`: "Payment QR code"
    - `posVisibility.title`: "POS Visibility"
    - `posVisibility.showCollectionCard`: "Show collection data"
    - `posVisibility.showShareButtons`: "Show share buttons"
    - `posVisibility.showQr`: "Show QR"
    - `posVisibility.showBrands`: "Show card brands"
    - `qrScanLabel`: "Scan to pay"
    - `shareWhatsApp`: "Share via WhatsApp"
    - `brands.*`: same brand names

**Acceptance Criteria:**
- Both `es.json` and `en.json` contain all new keys with no missing entries
- No existing i18n keys are modified or removed
- Keys are placed under the correct namespaces

---

### Testing

#### Task Group 5: Test Review and Gap Analysis
**Dependencies:** Task Groups 1–4

- [x] 5.0 Review existing tests and fill critical gaps only
  - [x] 5.1 Review tests from Task Groups 1–3
    - Review the 2–4 tests from Task Group 1 (data layer)
    - Review the 2–4 tests from Task Group 2 (config dialog components)
    - Review the 2–4 tests from Task Group 3 (POS checkout components)
    - Total existing tests: approximately 6–12 tests
  - [x] 5.2 Analyze test coverage gaps for this feature only
    - Identify any critical end-to-end workflows not yet covered:
      - Full round-trip: save card brands in dialog → brands appear in POS row
      - Full round-trip: upload QR → QR displayed in `PaymentCollectionCard`
      - `posShowCollectionCard: false` → `PaymentCollectionCard` is hidden
    - Do NOT assess coverage for the broader application
  - [x] 5.3 Write up to 10 additional strategic tests if critical gaps exist
    - Focus on integration points between dialog state and POS display
    - Skip edge cases (empty string brands, URL encoding edge cases) unless they are business-critical
    - Do NOT add exhaustive unit tests for every utility function
  - [x] 5.4 Run feature-specific tests only
    - Run ONLY the tests from steps 1.1, 2.1, 3.1, and 5.3
    - Expected total: approximately 16–22 tests
    - Do NOT run the entire application test suite
    - Verify all feature-specific tests pass

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 16–22 tests total)
- Critical round-trip workflows are covered (config → POS display)
- No more than 10 additional tests added in gap-fill step
- No existing tests broken by the new code

---

## Execution Order

1. Database & Schema Layer (Task Group 1) — establishes the data foundation, types, constants, schema, and media config that all subsequent groups depend on
2. Config Dialog Components (Task Group 2) — builds the `CardBrandSelector` and `PosVisibilitySection` components and integrates them into `PaymentMethodConfigDialog`
3. POS Checkout Components (Task Group 3) — updates `PaymentCollectionCard` and `CheckoutPaymentStep` to consume the new fields; can begin in parallel with Task Group 2 once Task Group 1 is complete
4. i18n (Task Group 4) — best done in parallel with or immediately after Task Groups 2 and 3, since component keys are known at that point
5. Test Review & Gap Analysis (Task Group 5) — executed last, after all implementation is complete

## Key Files Modified

| File | Change |
|------|--------|
| `prisma/schema.prisma` | 6 new columns on `BranchPaymentMethod` |
| `features/stores/types/branch-payment-methods.types.ts` | New fields on `BranchPaymentMethodConfig` / `BranchPaymentMethodRow`; `CardBrandSelectorProps`; `PosVisibilitySectionProps` |
| `features/sales/types/checkout-form.types.ts` | `posConfig` prop on `PaymentCollectionCardProps` |
| `features/stores/constants/branch-payment-methods.constants.ts` | `CardBrand` type, `CARD_BRANDS` constant, new validation keys |
| `features/stores/schemas/branch-payment-methods.schema.ts` | Yup rules for 6 new fields |
| `features/stores/utils/branch-payment-methods.utils.ts` | Initialize new fields in `buildInitialState` and `newCustomMethod` |
| `features/stores/data/get-branch-payment-methods.data.ts` | Add 6 fields to `select` and return mapping; parse `cardBrands` |
| `features/stores/data/get-main-branch-payment-methods.data.ts` | Same as above |
| `features/stores/data/get-branches-with-payment-methods.data.ts` | Same as above |
| `features/stores/data/update-branch-payment-methods.data.ts` | Map 6 new fields; stringify `cardBrands` on write |
| `features/global/types/media.types.ts` | Add `'payment-qr'` to `UploadType` and `MEDIA_CONFIGS` |
| `features/global/utils/media/storage-paths.ts` | Add `'payment-qr'` to `BUCKET_MAP` |
| `features/stores/components/create-branch-form/card-brand-selector.tsx` | New component |
| `features/stores/components/create-branch-form/pos-visibility-section.tsx` | New component |
| `features/stores/components/create-branch-form/payment-method-config-dialog.tsx` | Integrate 3 new sections |
| `features/sales/components/checkout-form/payment-collection-card.tsx` | QR display + WhatsApp button + `posConfig` guard |
| `messages/es.json` | New i18n keys for all four features |
| `messages/en.json` | Mirror of all new i18n keys in English |
