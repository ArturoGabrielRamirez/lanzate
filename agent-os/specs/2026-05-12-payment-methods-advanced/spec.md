# Specification: Payment Methods Advanced

## Goal

Extend `PaymentMethodConfigDialog` and the POS `PaymentCollectionCard` with four deferred features: card brand selection, MercadoPago QR upload, WhatsApp sharing, and a per-method POS visibility configurator — all backed by new Prisma columns and a single migration.

## User Stories

- As a store owner, I want to configure which card brands my CARD method accepts, upload a QR image for MercadoPago, and control exactly what the seller sees at checkout, so that the POS screen shows only relevant information per payment method.
- As a seller at the POS, I want to see card brand chips, a scannable QR image, and a WhatsApp button to share payment details, so that I can guide customers more efficiently during checkout.

## Specific Requirements

**REQ-1: Card Brand Selector (CARD method)**
- New component `card-brand-selector.tsx` at `features/stores/components/create-branch-form/` renders a chip group with four options: Visa, Mastercard, Amex, Naranja
- Chips are multi-select toggles; selected state is visually highlighted; no selection means "accepts all"
- Selected brands stored as JSON string array in new Prisma column `cardBrands String? @map("card_brands")` on `BranchPaymentMethod`
- Add `CardBrand` union type and `CARD_BRANDS` constant array to `branch-payment-methods.constants.ts`
- Add `cardBrands?: string[] | null` to `BranchPaymentMethodConfig` and `BranchPaymentMethodRow`
- Chip group rendered inside `PaymentMethodConfigDialog` only when `config.method === 'CARD'` and not a custom method
- In `CheckoutPaymentStep`, render small text badges for each selected brand inline with the CARD payment row when `posShowBrands` is true and `cardBrands` is non-empty

**REQ-2: QR Image Upload (MERCADOPAGO method)**
- Inside `PaymentMethodConfigDialog`, when `config.method === 'MERCADOPAGO'` and not custom, render a QR upload section using `MediaUploadZone` directly (no new wrapper component — inline in the dialog)
- Add `'payment-qr'` to the `UploadType` union in `features/global/types/media.types.ts` and register it in `MEDIA_CONFIGS` with `aspectRatio: 1`, `maxWidth: 800`, `maxHeight: 800`, `quality: 0.85`, `accept: ['image/*']`
- Add `'payment-qr'` to `BUCKET_MAP` in `features/global/utils/media/storage-paths.ts` mapping to the `payment-qr` bucket
- Upload uses existing `useMediaManager` hook with `maxItems: 1`; the resulting `publicUrl` is stored as `qrImageUrl` on the draft config via `handleChange`
- New Prisma column: `qrImageUrl String? @map("qr_image_url")` on `BranchPaymentMethod`
- Add `qrImageUrl?: string | null` to `BranchPaymentMethodConfig` and `BranchPaymentMethodRow`
- In `PaymentCollectionCard`, when `method === 'MERCADOPAGO'` and `data.qrImageUrl` is present and `posConfig.showQr` is true, render the QR image (max display 200×200px) with label "Escaneá para pagar" above the alias/paymentLink rows

**REQ-3: WhatsApp Sharing Button**
- Inline inside `PaymentCollectionCard` (below all data fields), render a WhatsApp button only when: method is TRANSFER or MERCADOPAGO, at least one data field is populated, and `posConfig.showShareButtons` is true
- Button uses global `Button` component with `variant="outline"` `size="sm"`, icon `SiWhatsapp` from `react-icons/si`
- Opens `https://wa.me/?text=<urlencoded_text>` in a new tab (`target="_blank" rel="noreferrer"`)
- TRANSFER message composed from non-empty fields: `Alias: <alias>`, `CBU: <cbu>`, `Banco: <bank>`, `Titular: <accountHolder>`, `CUIT: <cuit>` (one per line, only present fields)
- MERCADOPAGO message composed from non-empty: `Alias MP: <aliasMp>`, `Link de pago: <paymentLink>`
- Button label i18n key: `store.sales.pos.checkout.collectionCard.shareWhatsApp`

**REQ-4: POS Visibility Configurator**
- New component `pos-visibility-section.tsx` at `features/stores/components/create-branch-form/` renders a "Visibilidad en POS" collapsible section (same `Collapsible` pattern as `AdvancedPaymentSection`)
- Section only renders for TRANSFER, MERCADOPAGO, or CARD (when `cardBrands` is non-empty); hidden for CASH, ACCOUNT, OTHER/custom
- Toggles (rendered as shadcn `Switch` + label pairs): `posShowCollectionCard` (TRANSFER, MERCADOPAGO), `posShowShareButtons` (TRANSFER, MERCADOPAGO), `posShowQr` (MERCADOPAGO only), `posShowBrands` (CARD only, when brands configured)
- Add four new Prisma columns to `BranchPaymentMethod`, all `Boolean @default(true)`: `posShowCollectionCard @map("pos_show_collection_card")`, `posShowShareButtons @map("pos_show_share_buttons")`, `posShowQr @map("pos_show_qr")`, `posShowBrands @map("pos_show_brands")`
- Add all four booleans to `BranchPaymentMethodConfig` and `BranchPaymentMethodRow` (non-optional, defaulting to `true`)
- `PaymentCollectionCard` receives a new `posConfig: { showCard: boolean; showShareButtons: boolean; showQr: boolean }` prop; when `showCard` is false the component returns null (equivalent to `isVisible=false`); the global eye toggle in `CheckoutPaymentStep` remains and still functions as an override

**REQ-5: Schema, Validation, and Data Layer**
- Single Prisma migration `add_payment_method_advanced_fields` adding all six new columns: `card_brands`, `qr_image_url`, `pos_show_collection_card`, `pos_show_share_buttons`, `pos_show_qr`, `pos_show_brands`
- `buildInitialState` in `branch-payment-methods.utils.ts` must initialize new boolean fields to `true` and `cardBrands`/`qrImageUrl` to `undefined`
- `branchPaymentMethodConfigSchema` in `branch-payment-methods.schema.ts` must add: `cardBrands` (nullable optional string array), `qrImageUrl` (nullable optional url string, max 2048), and all four boolean pos fields (boolean, default true)
- `updateBranchPaymentMethodsData` must map all six new fields when persisting, normalizing `cardBrands` to JSON string (`JSON.stringify`) on write and parsing on read
- `getBranchPaymentMethodsData` (and all sibling data functions that select `BranchPaymentMethod` fields) must include the six new columns in their `select` clause
- Add validation key constants for new fields to `PAYMENT_METHOD_VALIDATION_KEYS` in `branch-payment-methods.constants.ts`

**REQ-6: Type Updates**
- All new fields on `BranchPaymentMethodConfig` and `BranchPaymentMethodRow` declared in `features/stores/types/branch-payment-methods.types.ts`
- `PosPaymentMethodRow` in `features/sales/types/checkout-form.types.ts` derives from updated `BranchPaymentMethodRow` — verify the `Omit<BranchPaymentMethodRow, 'internalNote'>` still covers all new fields correctly (no action needed beyond schema update)
- New `CardBrandSelectorProps` and `PosVisibilitySectionProps` interfaces added to `features/stores/types/branch-payment-methods.types.ts`
- Updated `PaymentCollectionCardProps` to include `posConfig: { showCard: boolean; showShareButtons: boolean; showQr: boolean }` in `features/sales/types/checkout-form.types.ts`

**REQ-7: i18n**
- Add keys to both `messages/es.json` and `messages/en.json` for: card brand chip labels (`VISA`, `MASTERCARD`, `AMEX`, `NARANJA`), QR upload section label and "Escaneá para pagar" text, WhatsApp share button label, and all four POS visibility toggle labels and their section title
- i18n namespace for config dialog additions: `store.create.branch.steps.paymentMethods`
- i18n namespace for POS card additions: `store.sales.pos.checkout.collectionCard`

## Existing Code to Leverage

**`PaymentMethodConfigDialog` at `features/stores/components/create-branch-form/payment-method-config-dialog.tsx`**
- Already renders a `Dialog` with `responsive="drawer-mobile"`, `draft` state isolated via `useState`/`useEffect`, and `handleChange` pattern — new sections (card brand selector, QR upload, POS visibility) are added inside the scrollable body following the existing section ordering, gated by `config.method`

**`AdvancedPaymentSection` collapsible pattern**
- `pos-visibility-section.tsx` must replicate the exact `Collapsible` / `CollapsibleTrigger` / `CollapsibleContent` structure and auto-open logic from `advanced-payment-section.tsx`; reuse the same shadcn imports (`Collapsible`, `CollapsibleContent`, `CollapsibleTrigger`)

**`useMediaManager` + `MediaUploadZone`**
- The QR upload follows the identical pattern used in product image uploads: configure `useMediaManager` with the new `'payment-qr'` upload type and `maxItems: 1`, render `MediaUploadZone` with `multiple={false}`, sync `manager.items[0]?.url` back to `draft.qrImageUrl` via `handleChange`

**`PaymentCollectionCard` at `features/sales/components/checkout-form/payment-collection-card.tsx`**
- WhatsApp button and QR image are added inline into the existing TRANSFER and MERCADOPAGO render branches; the component's existing early-return guard (`if (!isVisible || !data) return null`) is extended to also check `posConfig.showCard`

**`updateBranchPaymentMethodsData` + `getBranchPaymentMethodsData`**
- Extend the existing `createMany` data mapping and `select` clause in these two files; all six new fields follow the same null-normalization pattern already established for `alias`, `cbu`, etc.

## Out of Scope

- Activity rail redesign on order detail
- Email sharing of payment details
- Storefront checkout QR or brand display (public-facing)
- Seller-per-sale override of visibility toggles (branch-level config only)
- Card brand logo image assets (text badges / pill labels only for this spec)
- QR image editing or cropping within the dialog
- Multiple QR images per method
- WhatsApp sharing for CASH, CARD, ACCOUNT, or OTHER methods
