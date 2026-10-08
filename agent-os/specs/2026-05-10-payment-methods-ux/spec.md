# Specification: Payment Methods UX — Sub-Dialog Config

## Goal

Move per-method configuration out of the cramped inline `Collapsible` cards and into a `Dialog` / bottom drawer, so the payment method grid stays compact while all config fields (label, collection data, surcharge, notes) remain accessible through a dedicated config surface.

## User Stories

- As a store owner setting up a branch, I want payment method cards to stay compact in the grid so I can see all methods at once without excessive scrolling.
- As a store owner, I want to configure a payment method's details (alias, CBU, surcharge, notes) in a focused dialog rather than an inline expansion so the form is easier to read and fill out.

## Specific Requirements

**REQ-1: Replace inline Collapsible expansion with Dialog/Drawer**
- The ⚙️ configure button on each payment method card opens a `Dialog` (desktop) or Vaul bottom drawer (mobile)
- Use the existing `Dialog` from `features/global/components/dialog/dialog` with `responsive="drawer-mobile"`
- The dialog contains all config fields: custom label, `PaymentCollectionDataFields`, and `AdvancedPaymentSection`
- Dialog has a visible title (the method name), a Cancel button, and a Save button
- Save commits the draft config changes back into the local `methods` array — no additional server round-trip
- Cancel discards any unsaved draft changes and closes the dialog

**REQ-2: Draft state inside the dialog**
- When the dialog opens, copy the current method config into local draft state
- Save writes the draft back via `updateMethod`; Cancel discards the draft
- This prevents partial edits from leaking into the card list when the user closes without saving

**REQ-3: Compact cards — remove inline expansion**
- Remove the `Collapsible` / `CollapsibleContent` wrapper from each payment method card
- Each card shows only: method icon, method name, alias pill (`AliasPill`), `MissingConfigBadge`, configure button (`Settings2`), optional delete button (custom methods), and the `Switch`
- Cards have consistent height regardless of config state
- The configure button variant still reflects configured state (`secondary` if `hasConfig`, `outline` otherwise)

**REQ-4: New `PaymentMethodConfigDialog` component**
- Location: `features/stores/components/create-branch-form/payment-method-config-dialog.tsx`
- Props defined in `features/stores/types/branch-payment-methods.types.ts` as `PaymentMethodConfigDialogProps`
- Props: `open: boolean`, `config: BranchPaymentMethodConfig`, `onSave: (patch: BranchPaymentMethodConfig) => void`, `onClose: () => void`
- Component manages its own draft state initialized from `config` when `open` changes to `true`
- Uses `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogFooter` from the global Dialog component
- Renders `InputField` for label, `PaymentCollectionDataFields`, and `AdvancedPaymentSection` inside a scrollable body
- `DialogContent` uses `size="md"` and `responsive="drawer-mobile"`

**REQ-5: Changes to `PaymentMethodsStep`**
- Replace the per-card `Collapsible` with a flat card `div` (no `Collapsible` wrapper)
- Add state: `configOpen: string | null` to track which method's dialog is open (replaces `openConfig`)
- Clicking the configure button sets `configOpen` to the method key
- Render one `PaymentMethodConfigDialog` outside the grid, controlled by `configOpen`; pass the matching config and wire `onSave` to `updateMethod`, `onClose` to clear `configOpen`
- Remove imports for `Collapsible`, `CollapsibleContent`, `CollapsibleTrigger` from this file

**REQ-6: Edit flow — no dialog-in-dialog**
- `PaymentMethodsStep` is reused inside `EditBranchPaymentMethodsDialog` (already a Dialog) via `BridgeContent`
- To avoid nesting a Dialog inside a Dialog, `PaymentMethodsStep` accepts an optional prop `inlineConfigMode?: boolean`
- When `inlineConfigMode` is `true`, clicking ⚙️ renders the config fields inline in an internal panel view (list view → detail view swap within the same container) instead of opening a new Dialog
- `BridgeContent` passes `inlineConfigMode={true}` to `PaymentMethodsStep`
- The inline panel shows a back arrow button, the method name as heading, the same config fields, and Save/Cancel actions at the bottom — all within the existing dialog scroll area
- `PaymentMethodsStep` prop type is extended with `inlineConfigMode?: boolean` in `features/stores/types/branch-payment-methods.types.ts`

**REQ-7: Architecture conventions**
- `PaymentMethodConfigDialogProps` and any new props interfaces go into `features/stores/types/branch-payment-methods.types.ts` — never inline in component files
- Components call actions only; no direct service or data-layer imports from components
- Use `Dialog`, `Button`, `InputField`, and existing form field components — no raw layout divs where a global component fits
- No Prisma imports in components or actions; Prisma stays in `data/` files

**REQ-8: File locations summary**
- New file: `features/stores/components/create-branch-form/payment-method-config-dialog.tsx`
- Modified: `features/stores/components/create-branch-form/steps/payment-methods-step.tsx`
- Modified: `features/stores/components/edit-branch-payment-methods/bridge-content.tsx`
- Modified: `features/stores/types/branch-payment-methods.types.ts` (add new prop interfaces)
- No changes needed to `advanced-payment-section.tsx`, `payment-collection-data-fields.tsx`, or `edit-branch-payment-methods-dialog.tsx`

## Existing Code to Leverage

**`features/global/components/dialog/dialog.tsx` — Dialog with `responsive="drawer-mobile"`**
- Supports `responsive="drawer-mobile"` which renders as a Vaul bottom drawer on mobile and a centered Radix dialog on desktop
- Use `Dialog`, `DialogContent` (with `size` and `responsive` props), `DialogHeader`, `DialogTitle`, `DialogFooter` — no custom overlay or drawer primitives needed
- `DialogContent size="md"` is appropriate for a single-method config panel

**`features/stores/components/create-branch-form/advanced-payment-section.tsx`**
- Already encapsulates the surcharge + internal note collapsible panel
- Accepts `config`, `onChange`, and `isPercentage` — reuse as-is inside `PaymentMethodConfigDialog` without modification

**`features/stores/components/create-branch-form/payment-collection-data-fields.tsx`**
- Already encapsulates all collection data fields for TRANSFER and MERCADOPAGO; returns null for other methods
- Accepts `method`, `config`, `onChange` — reuse as-is inside `PaymentMethodConfigDialog` without modification

**`features/stores/types/branch-payment-methods.types.ts`**
- Already contains `BranchPaymentMethodConfig`, `AdvancedSectionProps`, `PaymentCollectionDataFieldsProps`, and all existing prop interfaces
- Add `PaymentMethodConfigDialogProps` and the `inlineConfigMode` extension to `PaymentMethodsStep` props here

**`features/stores/components/create-branch-form/steps/payment-methods-step.tsx` — existing card + state logic**
- `openConfig` state, `updateMethod`, `sync`, `toggleConfig`, `handleToggle`, `removeCustom`, `confirmAddCustom` can all be retained with minimal changes
- The `hasConfig` and `showAliasPill` derived values remain valid; only the `Collapsible` wrapper and `CollapsibleContent` block are removed from each card

## Out of Scope

- Card brand selector (Visa, Mastercard, etc.) for the CARD method
- QR image upload for MercadoPago
- WhatsApp sharing button for Transfer/MercadoPago collection data
- POS visibility configurator (what the seller sees when collecting payment)
- Activity rail redesign on order detail
- Any new server actions or database schema changes
- Validation schemas for the config dialog (fields are already optional; no new validation layer needed)
- Animations or transitions beyond what the existing Dialog component provides
