# Requirements: Payment Methods Advanced

## Context

`feature/payment-methods-ux` (v0.37.0) moved per-method config into a Dialog/Drawer, keeping payment method cards compact. Four features were deferred from `feature/payment-methods-alias` for this follow-up spec:

1. Card brand selector for CARD method
2. QR image upload for MercadoPago
3. WhatsApp sharing button in POS checkout
4. POS visibility configurator

This spec implements all four. Each touches `BranchPaymentMethodConfig` / `BranchPaymentMethodRow` (stored config) and the POS checkout `PaymentCollectionCard` / `CheckoutPaymentStep` (runtime display).

## Current State

- `BranchPaymentMethod` Prisma model: method, label, isEnabled, surchargeType, surchargeValue, alias, cbu, bank, accountHolder, cuit, aliasMp, paymentLink, internalNote, showInStorefront
- `PaymentMethodConfigDialog` renders config fields: label, `PaymentCollectionDataFields`, `AdvancedPaymentSection`
- `PaymentCollectionCard` (POS checkout): shows alias/CBU/aliasMp/paymentLink with Copy buttons; toggled by a global eye button in `CheckoutPaymentStep`
- No card brand data, no QR storage, no WhatsApp sharing, no per-method POS visibility flags

## REQ-1: Card Brand Selector (CARD method)

When editing a CARD payment method in `PaymentMethodConfigDialog`:
- Show a multi-select chip group: **Visa**, **Mastercard**, **Amex**, **Naranja**
- Each chip is toggleable; selected chips are visually highlighted
- Selected brands are stored in a new `cardBrands` JSON column on `BranchPaymentMethod` (array of strings: `"VISA"`, `"MASTERCARD"`, `"AMEX"`, `"NARANJA"`)
- No selection = accepts all (chips shown but none forced)
- Brands are displayed in the POS checkout when CARD is selected: small brand logo icons or text badges shown in the payment row

### Data model change
Add to `BranchPaymentMethod`:
```
cardBrands   String?   @map("card_brands")  // JSON array stored as string, e.g. '["VISA","MASTERCARD"]'
```

Add to `BranchPaymentMethodConfig` and `BranchPaymentMethodRow`:
```ts
cardBrands?: string[] | null;
```

Constants to add in `branch-payment-methods.constants.ts`:
```ts
export type CardBrand = 'VISA' | 'MASTERCARD' | 'AMEX' | 'NARANJA';
export const CARD_BRANDS: CardBrand[] = ['VISA', 'MASTERCARD', 'AMEX', 'NARANJA'];
```

## REQ-2: QR Image Upload for MercadoPago

When editing a MERCADOPAGO payment method in `PaymentMethodConfigDialog`:
- Show a single-image upload field (use existing `MediaUploadZone` / `MediaField` pattern from `features/global/components/media/`)
- Uploaded QR image stored in Supabase storage bucket `payment-qr` (new bucket, public read) and URL saved in a new `qrImageUrl` column
- In POS checkout: when MERCADOPAGO is selected and `qrImageUrl` exists, show the QR image inside `PaymentCollectionCard` above the alias/paymentLink fields
- The image should be reasonably sized (max 200×200px display) with a label "Escaneá para pagar"

### Data model change
Add to `BranchPaymentMethod`:
```
qrImageUrl   String?   @map("qr_image_url")
```

Add to `BranchPaymentMethodConfig` and `BranchPaymentMethodRow`:
```ts
qrImageUrl?: string | null;
```

### Storage
- Bucket: `payment-qr` (public)
- Path: `{storeId}/{branchId}/mp-qr.{ext}` (one QR per branch MP method, replace on re-upload)
- Use existing `features/global/hooks/media/use-media-manager` hook — same pattern as product images
- The media config: `accept: 'image/*'`, `maxWidth: 800`, `maxHeight: 800`, `quality: 0.85`, `aspectRatio: 1`

### QR display in POS
- Shown inside `PaymentCollectionCard` when `method === 'MERCADOPAGO'` and `data.qrImageUrl` exists
- Image shown above the alias/paymentLink rows
- Alt text: "QR MercadoPago"

## REQ-3: WhatsApp Sharing Button

In POS checkout, when a payment row uses TRANSFER or MERCADOPAGO and collection data is visible:
- Show a WhatsApp share button inside `PaymentCollectionCard` (below the data fields)
- Button opens `https://wa.me/?text=<urlencoded_text>` in a new tab
- Message text is composed from available fields:
  - For TRANSFER: line per field: `Alias: <alias>`, `CBU: <cbu>`, `Banco: <bank>`, `Titular: <accountHolder>`, `CUIT: <cuit>` (only non-empty)
  - For MERCADOPAGO: `Alias MP: <aliasMp>`, `Link de pago: <paymentLink>` (only non-empty)
- Button label: "Compartir por WhatsApp" (icon: WhatsApp icon from `react-icons/si`)
- Only rendered when at least one data field is present
- Button is `variant="outline"` `size="sm"` from global Button component

## REQ-4: POS Visibility Configurator

In `PaymentMethodConfigDialog`, add a new "Visibilidad en POS" section (below AdvancedPaymentSection) with per-method toggles controlling what the seller sees during checkout.

Toggles (all default `true`):

| Toggle | Field name | Applies to |
|--------|-----------|------------|
| Mostrar datos de cobro | `posShowCollectionCard` | TRANSFER, MERCADOPAGO |
| Mostrar botones de compartir | `posShowShareButtons` | TRANSFER, MERCADOPAGO |
| Mostrar QR | `posShowQr` | MERCADOPAGO only |

Rules:
- Toggles only render if relevant (e.g. `posShowQr` only for MERCADOPAGO, `posShowCollectionCard` only if the method is TRANSFER or MERCADOPAGO or has collection data fields)
- For CASH, CARD, ACCOUNT, OTHER: no visibility section shown
- For CARD: only show if card brands are configured (then `posShowBrands` toggle to show/hide brand chips in POS row)

### Data model changes
Add to `BranchPaymentMethod`:
```
posShowCollectionCard  Boolean  @default(true)  @map("pos_show_collection_card")
posShowShareButtons    Boolean  @default(true)  @map("pos_show_share_buttons")
posShowQr              Boolean  @default(true)  @map("pos_show_qr")
posShowBrands          Boolean  @default(true)  @map("pos_show_brands")
```

Add to `BranchPaymentMethodConfig` and `BranchPaymentMethodRow`:
```ts
posShowCollectionCard: boolean;
posShowShareButtons: boolean;
posShowQr: boolean;
posShowBrands: boolean;
```

### POS runtime behavior
- `PaymentCollectionCard` receives `posConfig: { showCard: boolean; showShareButtons: boolean; showQr: boolean }` and renders conditionally
- When `showCard` is false: `PaymentCollectionCard` renders nothing (same as `isVisible=false`)
- When `showShareButtons` is false: WhatsApp button hidden
- When `showQr` is false: QR image hidden even if `qrImageUrl` present
- The global eye toggle in `CheckoutPaymentStep` still works as an override (user can always hide everything)

## REQ-5: Architecture Conventions

- No types/interfaces defined outside of `types/` files (prop types, input shapes — all go in the appropriate `types/` file)
- No Prisma imports in actions or components — only in `data/` files
- Reuse existing global components (Dialog, Button, MediaField, CopyButton) — no new layout divs where a global component fits
- New Prisma migration: single migration for all 4 schema changes
- `buildInitialState` in `branch-payment-methods.utils.ts` must initialize new boolean fields with their defaults
- Validation in `update-branch-payment-methods.action.ts` must cover new fields
- i18n keys must be added to all locale files

## REQ-6: Component Placement

| Component | Location |
|-----------|----------|
| Card brand chip group | `features/stores/components/create-branch-form/card-brand-selector.tsx` |
| QR upload section | inline in `payment-method-config-dialog.tsx` (uses MediaUploadZone directly) |
| POS visibility section | `features/stores/components/create-branch-form/pos-visibility-section.tsx` |
| WhatsApp button | inline in `features/sales/components/checkout-form/payment-collection-card.tsx` |
| QR display | inline in `features/sales/components/checkout-form/payment-collection-card.tsx` |
| Brand chips display in POS | inline in `CheckoutPaymentStep` payment row area |

## Out of Scope

- Activity rail redesign on order detail (deferred to a future spec)
- Email sharing (WhatsApp only for this spec)
- Storefront checkout QR/brand display (deferred)
- Seller-per-sale override toggle (configuring happens at branch level only)
