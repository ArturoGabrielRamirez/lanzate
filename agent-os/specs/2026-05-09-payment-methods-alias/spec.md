# Specification: Payment Methods Alias & Collection Data

## Goal
Extend the existing `BranchPaymentMethod` model with collection data fields (alias, CBU, bank info, MP alias, payment link, internal note) so vendors can store and share where customers should send payments, and surface that data inline in the POS checkout, configuration UI, and order detail.

## User Stories
- As a store owner, I want to save the alias/CBU/bank for Transfer and the alias/link for MercadoPago per branch so I don't have to dictate them on every sale.
- As a cashier, I want the POS to show the configured alias and a copy button when I select Transfer or MercadoPago so I can quickly share it with the customer.
- As a store owner, I want active methods missing required collection data to be flagged with a "Falta configurar" badge so I can fix incomplete configuration before going live.

## Specific Requirements

**Prisma model: extend `BranchPaymentMethod` with collection data fields**
- Add optional fields: `alias` (String?), `cbu` (String?), `bank` (String?), `accountHolder` (String?, `account_holder`), `cuit` (String?), `aliasMp` (String?, `alias_mp`), `paymentLink` (String?, `payment_link`), `internalNote` (String?, `internal_note`)
- Keep all existing fields untouched (`method`, `customKey`, `label`, `isEnabled`, `surchargeType`, `surchargeValue`, `showInStorefront`)
- Single Prisma migration adding the eight columns; no data backfill needed (all nullable)
- No changes to indexes or `@@unique([branchId, method, customKey])` constraint

**Backend types and validation**
- Extend `BranchPaymentMethodConfig` and `BranchPaymentMethodRow` in `features/stores/types/branch-payment-methods.types.ts` with the new optional fields
- Extend `branchPaymentMethodConfigSchema` in `features/stores/schemas/branch-payment-methods.schema.ts`: each new field optional, trimmed, with sensible `.max()` (alias 60, CBU 22, bank 80, accountHolder 100, cuit 13, aliasMp 60, paymentLink 500, internalNote 500)
- Add new validation message keys to `PAYMENT_METHOD_VALIDATION_KEYS` constants for each field's max-length error
- Per-method conditional requirements live in the UI layer, not in Yup (all fields stay optional in DB and schema to allow partial saves)

**Backend actions and data layer**
- Update `features/stores/data/get-branch-payment-methods.data.ts` and `get-all-branch-payment-methods.data.ts` to `select` the new columns and serialize Decimal to number as today
- Update `features/stores/data/update-branch-payment-methods.data.ts` to upsert the new fields (empty string passed by the form is normalized to `null` before persisting)
- Update `update-branch-payment-methods.action.ts` to thread the new fields through; auth/ownership flow unchanged
- Update `features/sales/actions/get-branch-payment-methods.action.ts` (or equivalent) used by POS so checkout receives `alias`, `cbu`, `bank`, `accountHolder`, `aliasMp`, `paymentLink` per method (do not return `internalNote` to the POS payload — keep it internal to settings/order detail)

**Configuration UI: Method detail (in dialog/drawer)**
- Refactor `payment-methods-step.tsx` row content so each method's expanded "configure" panel shows three blocks: (1) custom label, (2) "Datos de cobro" block visible only for TRANSFER and MERCADOPAGO, (3) "Avanzado · Recargo y notas" Collapsible (default closed; auto-open if `surchargeValue > 0` or `internalNote` is set)
- TRANSFER block fields: `alias`, `cbu` (mono font via existing input style), `bank`, `accountHolder`, `cuit` — all optional, all using existing `InputField` from `features/global/components/form`
- MERCADOPAGO block fields: `aliasMp`, `paymentLink` (URL input) — both optional
- CASH, CARD, ACCOUNT, and custom OTHER methods show no "Datos de cobro" block
- "Avanzado" Collapsible contains the existing `SurchargeField` + a new `internalNote` textarea (using existing field wrapper pattern, max 500 chars, hint "Solo visible para tu equipo")
- Continue using `Dialog` from `features/global/components/dialog/dialog` with `responsive="drawer-mobile"` (existing `EditBranchPaymentMethodsDialog`); no new sidebar drawer pattern
- Method prop types in `branch-payment-methods.types.ts`; new shared `PaymentCollectionDataFieldsProps` and `AdvancedSectionProps` interfaces added there

**Configuration UI: list summary cues**
- Add an inline alias pill (rendered next to the method name in the row header) showing `config.alias` for TRANSFER or `config.aliasMp` for MERCADOPAGO when present (truncate to ~24 chars)
- Add a "Falta configurar" warning badge on enabled rows when required fields are empty: TRANSFER requires `alias`; MERCADOPAGO requires `aliasMp` OR `paymentLink`; other methods never show the badge
- Reuse `PaymentMethodBadge` for the settings card (`branch-payment-card.tsx`) and add the same warning indicator there based on `BranchPaymentMethodRow` data
- All copy lives in i18n keys under `store.create.branch.steps.paymentMethods.collectionData.*` and `.warnings.*`; update both `messages/es.json` and `messages/en.json`

**POS checkout: inline collection data card**
- In `features/sales/components/checkout-form/steps/checkout-payment-step.tsx`, when the row's selected method is TRANSFER or MERCADOPAGO and the corresponding branch config has any collection data, render an inline collapsible card below the method/amount row
- TRANSFER card content: alias (with Copy button), CBU (mono, with Copy button), bank, accountHolder; show only fields that have a value
- MERCADOPAGO card content: aliasMp (Copy), paymentLink (Copy + opens externally on click)
- Toggle button "Mostrar/ocultar datos al cliente" at the top of the payments section controls visibility for all rows (default: visible); store as local React state, no persistence
- Reuse the existing `Button` (ghost) and Lucide `Copy` / `Eye` / `EyeOff` icons; clipboard via `navigator.clipboard.writeText` with a `toast.success` confirmation
- No WhatsApp share, no QR rendering, no per-method visibility configurator in this phase
- Component prop types added to `features/sales/types/checkout-form.types.ts` (e.g., `PaymentCollectionCardProps`, extended `CheckoutPaymentStepProps`)

**Order detail: payment reference snapshot**
- When an order is created in the POS checkout action, snapshot the alias/aliasMp/paymentLink used at that moment into `OrderPayment.metadata` JSON (keys: `aliasSnapshot`, `aliasMpSnapshot`, `paymentLinkSnapshot`)
- Update the order detail UI (`features/sales/components/order-detail/`) to read the snapshot from `metadata` and display it under each payment line as muted text "Alias usado: tienda.lanzate"
- Extend `add-payment-dialog.tsx` with an optional "Referencia" input (transaction ID / MP payment ID, max 80 chars) persisted into `OrderPayment.metadata.reference`; show the value on the payment line when present
- No schema changes to `OrderPayment` (uses existing `metadata Json?` column)

**Wizard step 6: tip below the methods card**
- In the existing `payment-methods-step.tsx`, render a small muted info block below the methods grid with copy from i18n key `paymentMethods.aliasTip`: "Podés cargar el alias / CBU / link de pago ahora o desde Configuración → Pagos. Sin esos datos el método aparece activo en el POS pero sin información para compartir con el cliente."
- Use the existing `Info` Lucide icon and the same muted style used elsewhere in wizard steps (no new component)
- No other layout changes to the step

## Existing Code to Leverage

**`features/stores/components/create-branch-form/steps/payment-methods-step.tsx`**
- Already implements the per-row Collapsible config panel with custom label and `SurchargeField`; extend the `CollapsibleContent` body to include the new "Datos de cobro" block and wrap surcharge + internal note in a nested "Avanzado" Collapsible
- Already wired to `useCreateBranchContext` and `BranchPaymentMethodConfig`; only the rendered fields and the per-method conditional grouping need to change

**`features/stores/components/edit-branch-payment-methods-dialog.tsx` and `edit-branch-payment-methods/bridge-content.tsx`**
- Existing dialog that already uses `Dialog` + `responsive="drawer-mobile"` and renders `PaymentMethodsStep` inside `BridgeContent`; no structural changes — the new fields flow through automatically once added to `BranchPaymentMethodConfig` and the form sync helpers
- `buildInitialState` in `branch-payment-methods.utils.ts` is the place to default the new fields to `undefined` when seeding from DB rows

**`features/stores/components/payment-method-badge.tsx` and `branch-payment-card.tsx`**
- Existing badge + branch summary card already render the per-method chips on the settings page; extend `PaymentMethodBadgeProps` and the badge body to display the alias pill and the "Falta configurar" warning indicator using existing tokens (no new colors)

**`features/sales/components/checkout-form/steps/checkout-payment-step.tsx` and `resolvePaymentMethods` util**
- The step already receives `branchPaymentMethods` and resolves active methods + label map; extend the resolver utility to also expose the collection fields per method, and add the new inline card render path tied to the row's selected `method`

**`features/sales/components/order-detail/add-payment-dialog.tsx`**
- Existing add-payment dialog form is the integration point for the new optional "Referencia" field; reuse its existing form/yup pattern and persist via the existing add-payment server action by extending its input type and writing the value into `OrderPayment.metadata`

## Out of Scope
- Card brand selector (Visa, Master, Amex, Naranja) on CARD methods
- QR image upload field for MercadoPago
- WhatsApp / email / direct link share buttons in POS
- POS visibility configurator (per-method toggle for what the vendor sees)
- Activity rail / timeline redesign in order detail
- Surcharge amount applied automatically to the order total at checkout
- Migrating or backfilling collection data from any prior schema (none exists)
- Currency configuration per method or per branch
- New sidebar/panel drawer pattern (must continue using existing `Dialog` + Vaul mobile drawer)
- Per-method ordering / sorting preferences
