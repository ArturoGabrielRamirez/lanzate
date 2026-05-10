# Requirements: Payment Methods Alias & Collection Data

## Context

The existing `BranchPaymentMethod` model (spec `2026-04-06-branch-payment-methods`) already supports enabling/disabling methods, custom labels, and surcharge configuration per branch. What is missing is the ability to store and display **collection data** (alias, CBU, bank account details for bank transfers; alias and payment link for MercadoPago) so that vendors can share this information with customers at the point of sale.

The design reference was produced by Claude Designs and is available at `C:\Users\user\Downloads\LanzateIdea\`. Key components to reference: `method-drawer.jsx`, `pos-order.jsx`, `settings.jsx`.

## Problem

1. A branch enables "Transferencia bancaria" but there is nowhere to store the bank alias, CBU, bank name, or account holder. The vendor has to verbally dictate this data.
2. A branch enables "MercadoPago" but there is nowhere to store the MP alias or payment link.
3. The POS checkout shows no collection data after the vendor selects a payment method — the customer has no reference for where to send the money.
4. Order detail does not record which specific alias/account was used, making reconciliation harder.
5. The payment method configuration form is visually noisy because the surcharge fields are always expanded even though most merchants never use them.
6. There is no visual indicator when an active method is missing its required collection data.

## Goals

1. Add typed collection data fields per payment method to the Prisma model.
2. Update the configuration UI (used in both Settings dialog and the branch creation wizard step 6) to include the new fields, with surcharge moved to a collapsible "Advanced" section.
3. Show a "Falta configurar" warning badge on active methods that have required fields empty.
4. In the POS checkout, when the vendor selects Transfer or MercadoPago, show an inline card with the collection data and a copy button.
5. In order detail, show which alias/reference was used for each payment.
6. Add an internal notes field (visible only to the team, not customers).

## Scope

### In scope

**Prisma model changes:**
- Add optional fields to `BranchPaymentMethod`: `alias` (String?), `cbu` (String?), `bank` (String?), `accountHolder` (String?), `cuit` (String?), `aliasMP` (String?), `paymentLink` (String?), `internalNote` (String?)
- Keep existing fields: `method`, `label`, `isEnabled`, `surchargeType`, `surchargeValue`, `customKey`
- Rename `surchargeRate` → `surchargeValue` + add `surchargeType` enum (PERCENTAGE | FIXED) if not already present (check existing schema first)

**Backend:**
- Update `update-branch-payment-methods` action and data layer to accept and persist the new fields
- Update `get-branch-payment-methods` action to return the new fields
- Update Yup validation schema to include the new fields (all optional, with appropriate length limits)
- Update TypeScript types in `branch-payment-methods.types.ts`

**Configuration UI (method detail dialog/drawer):**
- Field group "Datos de cobro" shown only for relevant methods:
  - TRANSFER: alias, CBU (monospace), bank name, account holder, CUIT
  - MERCADOPAGO: MP alias, payment link
  - CASH, CARD, ACCOUNT, custom: no collection data fields
- Surcharge section collapsed under an "Avanzado · Recargo y notas" accordion (default closed, opens if surcharge > 0)
- Internal note textarea (all methods)
- Implementation: use existing `Dialog` (desktop) + `responsive="drawer-mobile"` Vaul (mobile). No new sidebar drawer pattern. Navigation between list and detail via internal state machine (`'list' | 'detail'`).

**Method list UI (settings page and wizard):**
- Inline alias pill shown in the method row summary when alias is configured
- "Falta configurar" warning badge on active methods with required fields empty (alias for Transfer; aliasMP or paymentLink for MP)
- Active method count in branch card

**POS checkout:**
- When vendor selects Transfer or MercadoPago, show an inline collapsible card below the method selector with:
  - Transfer: alias (+ copy button), CBU (+ copy button), bank, holder
  - MercadoPago: MP alias (+ copy button), payment link (+ copy button)
- Toggle button "Mostrar/ocultar datos al cliente" to show/hide the card (default: show)
- No WhatsApp/QR share in this phase

**Order detail:**
- Each payment record shows the alias or account reference used at time of payment (snapshot from branch config at the moment of order creation)
- Optional reference field (transaction ID, MP payment ID) — input field added to the "add payment" dialog

**Wizard step 6 (create-branch-form):**
- Add a tip below the methods card: "Podés cargar el alias / CBU / link de pago ahora o desde Configuración → Pagos. Sin esos datos el método aparece activo en el POS pero sin información para compartir con el cliente."
- No other changes to the wizard step layout

### Out of scope (deferred to `feature/payment-methods-advanced`)
- Card brand selector (Visa, Master, Amex, Naranja)
- QR image upload for MercadoPago
- WhatsApp share button
- POS visibility configurator (what the vendor sees per method)
- Activity rail redesign in order detail
- Surcharge applied automatically to order total

## UX Rules
- All new fields are optional except where noted.
- On desktop: configuration dialog uses `Dialog` component from `features/global/components/dialog/dialog`.
- On mobile: same dialog uses `responsive="drawer-mobile"` (Vaul bottom sheet).
- No new sidebar/panel drawer patterns.
- Do not change the color palette or global styles.
- Reuse existing components: `Button`, `Label`, `Input`, field wrappers, `Collapsible` from shadcn.

## Existing Spec Reference
See `agent-os/specs/2026-04-06-branch-payment-methods/spec.md` for the existing implementation details of the base payment methods feature that this spec extends.
