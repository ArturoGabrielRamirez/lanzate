# Requirements: Payment Methods UX — Sub-Dialog Config

## Context

`feature/payment-methods-alias` (v0.36.0) added collection data fields (alias, CBU, aliasMp, paymentLink, etc.) to the payment method config. This caused the inline `Collapsible` expansion inside each payment method card to become very tall and cramped, especially for TRANSFER (5 fields) and MERCADOPAGO (2 fields), plus the nested "Avanzado" collapsible inside.

The goal of this feature is to move the per-method configuration out of the inline card expansion and into a Dialog (desktop) / bottom drawer (mobile), keeping the card grid compact.

## Current State

In `PaymentMethodsStep` (`features/stores/components/create-branch-form/steps/payment-methods-step.tsx`):
- Methods are rendered in a 2-col grid of `Collapsible` cards
- Gear (⚙️) button triggers `Collapsible` → expands fields **inline** inside the card
- Inline expanded content: custom label field + `PaymentCollectionDataFields` (up to 5 fields) + `AdvancedPaymentSection` (another nested `Collapsible` for surcharge + internalNote)
- This inline expansion makes the grid uneven and very tall when open; nested collapsibles are confusing

The same `PaymentMethodsStep` is reused inside `EditBranchPaymentMethodsDialog` (already a dialog) via `BridgeContent`.

## Requirements

### REQ-1: Replace inline expansion with Dialog / Drawer

When the user clicks the ⚙️ configure button on a payment method card:
- **Desktop**: open a `Dialog` (use existing `Dialog` from `features/global/components/dialog/dialog`)
- **Mobile**: open a Vaul bottom drawer using `responsive="drawer-mobile"` on the same Dialog component
- The dialog/drawer contains all configuration fields: label, collection data fields (PaymentCollectionDataFields), and advanced section (AdvancedPaymentSection)
- The dialog/drawer has Cancel and Save buttons
- Save applies changes to the local method config array (same behavior as today — no extra server round-trip; the parent form saves everything together)

### REQ-2: Cards remain compact

After opening config via dialog:
- Cards in the grid show only: method icon + method name + alias pill + toggle switch + badges (MissingConfigBadge)
- Remove the `Collapsible` wrapper and inline `CollapsibleContent` from each card
- Cards now have a fixed compact height regardless of config state

### REQ-3: Handle both create and edit contexts

- **Create-branch flow** (PaymentMethodsStep inside multi-step form): open a new Dialog/Drawer
- **Edit flow** (PaymentMethodsStep inside `EditBranchPaymentMethodsDialog`): the step is already inside a Dialog. Use internal panel navigation — the same dialog switches between a "list view" and a "detail/config view" for the selected method, with a back button. No dialog-in-dialog.

### REQ-4: Component architecture

- New component: `PaymentMethodConfigDialog` — Dialog/Drawer wrapping the config form for a single method
  - Props: `config`, `onChange`, `onClose`, `open`
  - Used from `PaymentMethodsStep` directly (create flow)
- For the edit flow: extend `PaymentMethodsStep` (or its caller `BridgeContent`) to support an internal panel mode — when the step is inside a dialog, clicking ⚙️ pushes a config panel view instead of opening a new dialog
  - Alternative simpler approach: always use the Dialog, since Radix handles nested dialogs correctly in modern browsers. Evaluate during implementation.

### REQ-5: No sidebar drawers

Per project design conventions:
- Desktop: Dialog
- Mobile: bottom drawer (`responsive="drawer-mobile"`)
- Never: lateral/side drawer

### REQ-6: Architecture conventions

- No types/interfaces defined outside of `types/` files
- No prisma calls in actions or components
- Reuse existing global components (Dialog, Button, Form fields) — no new layout divs where a global component fits
- Prop types for new components must be added to the relevant `types/` file

## Out of Scope (deferred to feature/payment-methods-advanced)

- Card brand selector (Visa, Mastercard, etc.) for CARD method
- QR image upload for MercadoPago
- WhatsApp sharing button for Transfer/MP data
- POS visibility configurator (what the seller sees when collecting payment)
- Activity rail redesign on order detail
