# Requirements: Opening Hours UX Redesign

## Context

The current `OpeningHoursStep` (`features/stores/components/create-branch-form/steps/opening-hours-step.tsx`) renders each schedule group as a tall inline card that contains day-toggle badges, two `TimePickerField` inputs (each opens a Popover with a wheel picker), a `CopyScheduleButton` (Popover-based), and inline overlap error text. As the number of schedule groups grows, the list becomes very tall and visually noisy. The wheel picker Popovers are also fragile on mobile.

The goal of this feature is to replace the current inline-everything card design with compact summary cards that open a Dialog for time configuration, making the step lighter and the time picker easier to use on all screen sizes.

## Current State

In `OpeningHoursStep`:
- Each schedule group is rendered as a `ScheduleCard` with:
  - Header: label ("Grupo 1"), time range text, `CopyScheduleButton` (Popover), delete button
  - Day badges rendered inline (toggle on click)
  - Two `TimePickerField` inputs: each triggers an absolutely-positioned Popover with a `WheelPicker`
  - Inline `<p>` error text for each overlap
- `TimePickerField` uses a Popover + absolute-positioned div with `WheelPickerWrapper` / `WheelPicker`
- `CopyScheduleButton` uses a Popover listing target groups to copy times to
- "+ Add schedule" button immediately appends a new schedule to the list with default values

## Requirements

### REQ-1: Compact schedule cards

Each schedule group is displayed as a compact card that shows only:
- Group label (e.g., "Grupo 1")
- Day pills/badges (read-only display, showing which days are selected)
- Time range summary (e.g., "09:00 – 18:00")
- An edit button (pencil icon) to open the configuration Dialog
- A delete button (trash icon), disabled when only one group remains
- An overlap warning badge/icon (see REQ-5)

Day toggles are **not** interactive directly on the compact card. All editing happens inside the Dialog (see REQ-2).

### REQ-2: Dialog-based schedule configuration

Clicking the edit button on a compact card opens a Dialog (desktop) / bottom drawer (mobile) containing:
- Day-toggle badges (interactive — same behaviour as current inline badges)
- Open time picker (hour + minute wheel)
- Close time picker (hour + minute wheel)
- Full overlap error detail for this group (see REQ-5)
- Cancel and Confirm buttons

**Desktop**: use the existing `Dialog` from `features/global/components/dialog/dialog`.
**Mobile**: use `responsive="drawer-mobile"` on the same Dialog component.

Confirm applies the changes to the local schedule array (no extra server round-trip; the parent form saves everything together). Cancel discards unsaved changes.

The Dialog holds **draft state** — changes are not applied to the parent list until the user presses Confirm.

### REQ-3: Dialog-based time picker (wheel picker inside Dialog)

The `TimePickerField` Popover is replaced. Time selection uses the existing `WheelPicker` / `WheelPickerWrapper` components rendered **directly inside the Dialog body** — no nested Popovers. The Dialog provides enough space so the wheel pickers can be shown inline without any additional overlay.

### REQ-4: Adding a new schedule group

Clicking "+ Add schedule" **opens the Dialog** pre-filled with default values (`days: []`, `openTime: "09:00"`, `closeTime: "18:00"`). The new card is **only added to the list** after the user presses Confirm. If the user cancels, nothing is added to the list.

### REQ-5: Overlap error display

**On the compact card**: if a schedule group has one or more day overlaps with another group, show a warning badge/icon on the card. The badge has a tooltip describing the specific conflict (e.g., "Lunes tiene conflicto con el grupo 2") so the user understands the problem without opening the dialog.

**Inside the Dialog**: show the full overlap error detail (same descriptive text, not just an icon) so the user can act on it while editing.

Overlap detection logic remains in `detectOverlaps` from `features/stores/utils/opening-hours.utils.ts` — no changes to the utility.

### REQ-6: Remove CopyScheduleButton

The `CopyScheduleButton` component and all its usages are removed entirely. It is not replaced with an equivalent feature in this redesign.

### REQ-7: Architecture conventions

- No types/interfaces defined outside of `types/` files — prop types for new components go into the relevant `types/` file (e.g., `features/stores/types/branch.ts`)
- Reuse existing global components (`Dialog`, `Button`, `WheelPicker`, `WheelPickerWrapper`) — no new layout divs where a global component fits
- Components interact with data only via actions — no direct service/data calls from components
- Functions only — no classes
- Imports use `@/` path alias

### REQ-8: No sidebar drawers

Per project design conventions:
- Desktop: Dialog
- Mobile: bottom drawer (`responsive="drawer-mobile"`)
- Never: lateral/side drawer

## Out of Scope (deferred)

Per `project_opening_hours_future.md`, the following are deferred to a separate branch post `feature/edit-branch`:
- Wheel picker overlap validation inside the Dialog (real-time as the user moves pickers)
- Copy-schedule functionality (removed, not rescheduled)
- Any changes to `opening-hours-card-display.tsx` or `opening-hours-display.tsx` (read-only display components)
