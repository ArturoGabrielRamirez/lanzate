# Specification: Opening Hours UX Redesign

## Goal
Replace the tall, inline-everything schedule cards in `OpeningHoursStep` with compact summary cards that open a Dialog (desktop) / bottom drawer (mobile) for time configuration, making the step lighter, easier to scan, and reliable on mobile.

## User Stories
- As a branch owner configuring opening hours, I want each schedule row to be a compact one-line card so the form does not feel overwhelming when I have several schedules.
- As a user on mobile, I want to edit a schedule in a bottom drawer with inline wheel pickers so I never have to fight nested popovers.
- As a keyboard user, I want the focused schedule card to be visually highlighted the same way the keyboard-shortcuts focus ring works elsewhere in the app so mouse and keyboard affordances stay consistent.

## Specific Requirements

**Compact ScheduleCard component**
- New file `features/stores/components/create-branch-form/schedule-card.tsx`, function component, no classes.
- Single clickable row: clicking anywhere on the card body opens the `ScheduleEditDialog` for that index.
- Renders: group label (e.g. "Horario 1"), comma/dot-separated day pills, time range summary ("09:00 – 18:00"), trash icon button, overlap warning icon (when present).
- Day pills are read-only on the card (use short translation key `days.<key>`) and each pill uses `Tooltip` to expose the full day name on hover/focus.
- Delete button is disabled when `schedules.length === 1`; clicking trash must not bubble to the card click handler (stop propagation).
- Overlap warning is a destructive-tinted icon with a `Tooltip` containing the specific conflict text (e.g. "Lunes choca con el horario 2"); if multiple conflicts exist, tooltip lists them.
- Prop types live in `features/stores/types/branch.ts` (extend existing `ScheduleCardProps`; remove `onToggleDay`, `onTimeChange`, `onCopyTo` fields and add `onEdit`).

**ScheduleEditDialog component**
- New file `features/stores/components/create-branch-form/schedule-edit-dialog.tsx`, follows the draft-state pattern used in `payment-method-config-dialog.tsx`.
- Uses `Dialog` from `features/global/components/dialog/dialog` with `responsive="drawer-mobile"`; no sidebar drawer variants.
- Holds local `draft: TimeSlotGroup` state initialized from the incoming `slot` prop; re-syncs to incoming value on `open` transition (same `useEffect` shape as the reference dialog).
- Body contains: interactive day-toggle badges (current inline behavior), two labeled `WheelPickerWrapper` blocks (open time, close time) rendered inline — no nested Popover, no `TimePickerField`.
- Renders inline overlap detail text inside the dialog (full descriptive copy, not just an icon) when the current slot conflicts with another.
- Footer: Cancel (calls `onClose`, discards draft) and Confirm (calls `onSave(draft)` then `onClose`).
- Prop type `ScheduleEditDialogProps` added to `features/stores/types/branch.ts`: `{ open, slot, index, schedules, onSave, onClose }`.

**Wheel picker inline inside the Dialog**
- Reuse `WheelPicker` and `WheelPickerWrapper` from `features/shadcn/components/wheel-picker` as-is.
- Render hour and minute wheels side-by-side inside a small panel labeled "Apertura" and another labeled "Cierre"; values are stored in the `draft` state as `"HH:mm"`.
- Reuse the `HOURS` and `MINUTES` option arrays currently defined in `time-picker-field.tsx`; move them into the dialog file (or co-locate inside the component) and delete `time-picker-field.tsx`.
- No Popover, no absolute positioning, no outside-click handler: the Dialog itself owns dismissal.

**"+ Add schedule" flow via Dialog**
- The add button no longer mutates the schedules array on click.
- It opens `ScheduleEditDialog` in "create mode" pre-filled with `{ days: [], openTime: "09:00", closeTime: "18:00" }`.
- On Confirm, append the draft to `openingHours.schedules`; on Cancel, do nothing.
- Use a single `editingIndex: number | null | "new"` state in `OpeningHoursStep` to control whether the dialog is open and what mode it is in.

**Hover and keyboard focus parity**
- The whole card uses a single shared className for hover (`hover:bg-accent/40` or equivalent token already used by other interactive cards) and `focus-visible` styling.
- The `focus-visible` style must match the focus ring used by the global keyboard-shortcuts navigation (`focus-visible:ring-3 focus-visible:ring-ring/50` as in `features/shadcn/components/ui/button.tsx`) so a card focused via Tab and a card hovered with the mouse share the same visual affordance.
- Card is a `<button type="button">` (or `role="button"` div with `tabIndex={0}` and Enter/Space handlers) so it participates in keyboard navigation.
- Inner buttons (trash, overlap icon trigger if interactive) must stop event propagation to avoid opening the dialog when the user clicks them.

**Remove CopyScheduleButton**
- Delete the `CopyScheduleButton` function from `opening-hours-step.tsx`.
- Delete `CopyScheduleButtonProps` from `features/stores/types/branch.ts`.
- Delete the `handleCopySchedule` handler and its wiring.
- Remove the `copySchedule`, `copyTo`, `noDays` translation keys for copy-schedule only (keep other keys); audit `messages/*.json` accordingly.

**24h toggle card**
- Keep the existing `Switch`-based card behavior unchanged.
- Allowed minor visual tweaks: spacing, sub-text styling, icon alignment — no behavioural changes, no new props.
- Continues to hide the schedules list when toggled on.

**Architecture and conventions**
- No types defined inline in `.tsx` files; all prop types in `features/stores/types/branch.ts`.
- Functions only; no classes anywhere.
- Imports via `@/` alias.
- Components do not import services or data layer directly; state stays within `useCreateBranchContext` as today.
- Reuse global components (`Dialog`, `Button` from `features/global/components/button/button`, `Tooltip` from `features/shadcn/components/ui/tooltip`, `WheelPicker`, `WheelPickerWrapper`) — no new layout primitives.
- `detectOverlaps` in `features/stores/utils/opening-hours.utils.ts` is untouched and used both at the step level (for card warnings) and inside the dialog (for full detail text).

**i18n**
- Reuse existing keys under `store.create.branch.steps.openingHours`: `scheduleLabel`, `addSchedule`, `deleteSchedule`, `openTime`, `closeTime`, `overlap`, `noSchedule`, `open24Hours`, `open24HoursHelper`, `days.*`.
- Add new keys: `editSchedule` (aria-label for card), `daysFull.<key>` (full day name for pills tooltip), `overlapBadge` (tooltip prefix on the card warning icon), `cancel`/`confirm` may reuse `global.actions.cancel|confirm`.
- Remove keys related to copy-schedule (`copySchedule`, `copyTo`).

## Existing Code to Leverage

**`features/stores/components/create-branch-form/payment-method-config-dialog.tsx`**
- Direct reference for the Dialog + draft state + `useEffect` re-init pattern.
- Copy the structure: `Dialog responsive="drawer-mobile"`, `DialogContent size="md"`, `DialogHeader/Title`, scrollable body, `DialogFooter` with Cancel/Confirm.
- Use the same `handleChange` (partial patch into `draft`) and `handleSave`/`handleCancel` shape.

**`features/stores/components/create-branch-form/steps/payment-methods-step.tsx`**
- Reference for parent-side dialog open state pattern (`configOpen`, `openConfig`) and Confirm-applies / Cancel-discards wiring.
- Mirror its approach where the dialog is rendered once at the bottom of the step and driven by a single index/key state.

**`features/shadcn/components/wheel-picker.tsx`**
- Reused as-is for hour/minute selection inside the new dialog; no changes.
- The `HOURS` and `MINUTES` arrays from `time-picker-field.tsx` are migrated into the new dialog file before that file is deleted.

**`features/stores/utils/opening-hours.utils.ts`**
- `detectOverlaps` is reused unchanged to produce `OverlapError[]` for both card-level warning icons and dialog-level full detail text.
- No new utility functions needed for this spec.

**`features/global/components/dialog/dialog.tsx` and `features/shadcn/components/ui/tooltip.tsx`**
- `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogFooter` provide all chrome; do not build a custom modal.
- `Tooltip`, `TooltipTrigger`, `TooltipContent` already used in `payment-methods-step.tsx` provide the day-name and overlap tooltips.

## Out of Scope
- Real-time overlap validation while moving wheel pickers inside the dialog (deferred per `project_opening_hours_future.md`).
- Copy-schedule functionality in any form (explicitly removed, not replaced).
- Changes to `opening-hours-card-display.tsx` or `opening-hours-display.tsx` (read-only display components).
- Changes to `detectOverlaps` or any other util in `opening-hours.utils.ts`.
- New persisted fields on `OpeningHours` / `TimeSlotGroup` types.
- Drag-to-reorder schedules.
- Bulk apply (e.g. "weekdays" / "weekends" presets) inside the dialog.
- Side/lateral drawer variants on any breakpoint.
- Changes to the multi-step form navigation or `useFormStepSync` wiring.
- Schema, migration, or server action changes — this spec is UI-only.
