# Specification: Opening Hours UX Enhancements

## Goal
Improve the opening hours step (Step 5) of the branch creation/editing form with a mobile-style wheel time picker, real-time overlap validation, and a copy-schedule action per ScheduleCard.

## User Stories
- As a store owner on mobile, I want to pick opening/closing times with a scroll-wheel picker so that setting times feels native and precise.
- As a store owner, I want to be warned immediately when two schedule groups have overlapping times on the same day so that I can fix conflicts before saving.
- As a store owner, I want to copy one group's open/close times to other day groups so that I don't have to re-enter the same times manually.

## Specific Requirements

**1. WheelPicker shadcn wrapper — `features/shadcn/components/wheel-picker.tsx`**
- Copy `backup/features/shadcn/components/wheel-picker.tsx` as-is into `features/shadcn/components/wheel-picker.tsx`; it is already a clean wrapper around `@ncdai/react-wheel-picker` with project-consistent styling
- No modification to the wrapper itself is needed; it exports `WheelPicker` and `WheelPickerWrapper`
- The CSS import (`@ncdai/react-wheel-picker/style.css`) must be kept inside this file
- Verify `@ncdai/react-wheel-picker` is listed in `package.json`; if missing, it must be installed

**2. TimePickerField component — `features/stores/components/create-branch-form/time-picker-field.tsx`**
- New callback-based component (NOT RHF — no `useFormContext`); accepts `value: string` ("HH:mm") and `onChange: (value: string) => void`
- Props type `TimePickerFieldProps` goes in `features/stores/types/branch.ts`
- Internally splits `value` into `[hours, minutes]` via `value.split(":")`; derives HOURS (00–23) and MINUTES (00–59) option arrays
- Renders a read-only display trigger (shows the current "HH:mm" value) that opens a Popover containing a `WheelPickerWrapper` with two `WheelPicker` columns (hours | minutes), separated by a `:` divider — adapted directly from the backup `time-picker.tsx` pattern but without any RHF dependency
- When either wheel changes, compose the new "HH:mm" string and call `onChange`
- Use shadcn `Popover` / `PopoverTrigger` / `PopoverContent` from `@/features/shadcn/components/ui/` (add `popover.tsx` to the ui folder via shadcn CLI if not present)
- Use `Button` (variant ghost or outline) from shadcn as the trigger element; show a `Clock` icon beside the time value

**3. Replace native `<input type="time">` in ScheduleCard**
- In `opening-hours-step.tsx`, replace both native time inputs (openTime and closeTime) inside `ScheduleCard` with the new `TimePickerField` component
- `onTimeChange` callback already has the correct signature `(index, field, value)` — wire it directly to `TimePickerField`'s `onChange`
- Keep existing labels ("openTime", "closeTime") from the `t()` translator

**4. Overlap detection utility — `features/stores/utils/opening-hours.utils.ts`**
- New file containing a pure function `detectOverlaps(schedules: TimeSlotGroup[]): OverlapError[]`
- `OverlapError` type goes in `features/stores/types/branch.ts`: `{ indexA: number; indexB: number; day: WeekDayKey }`
- Logic: for each pair of distinct schedule groups, find days that appear in both; for shared days, parse "HH:mm" into total minutes and check if intervals `[openA, closeA)` and `[openB, closeB)` overlap (i.e., `openA < closeB && openB < closeA`); collect all conflicts
- Function must be pure (no side effects, no imports from React or Next.js)

**5. Inline overlap error display in ScheduleCard**
- `ScheduleCardProps` in `features/stores/types/branch.ts` gains an optional `overlaps: OverlapError[]` prop
- In `OpeningHoursStep`, after each `setOpeningHoursState` call, recompute overlaps with `detectOverlaps` and store them in local state; pass the relevant subset to each `ScheduleCard`
- `ScheduleCard` filters its `overlaps` array to find conflicts involving its own `index` and displays a short error message per conflicting day beneath the time pickers (e.g., "Lunes tiene conflicto con el grupo 2")
- Error text uses the existing `t()` function with new i18n key `overlap` (e.g., `t("overlap", { day, otherIndex })`)
- Errors are purely cosmetic — they do NOT block form submission in this spec

**6. Copy schedule action — `CopyScheduleButton` inside `opening-hours-step.tsx`**
- New internal function component `CopyScheduleButton`; its props type `CopyScheduleButtonProps` goes in `features/stores/types/branch.ts`
- Props: `sourceIndex: number`, `schedules: TimeSlotGroup[]`, `onCopy: (targetIndex: number) => void`
- Renders a small icon button (use `Copy` from lucide-react) on each `ScheduleCard` header area, beside or near the existing `Trash2` remove button
- On click opens a small popover or inline list showing all OTHER schedule groups as selectable targets (display them by their day abbreviations); clicking a target calls `onCopy(targetIndex)` and closes the picker
- `ScheduleCardProps` gains `onCopyTo: (sourceIndex: number, targetIndex: number) => void`
- In `OpeningHoursStep`, implement `handleCopySchedule(sourceIndex, targetIndex)`: copy `openTime` and `closeTime` from the source slot to the target slot, keep target's `days` unchanged, then call `setOpeningHoursState`

## Visual Design
No mockups provided for this spec. The wheel picker popover should match the visual style established in `backup/features/stores/components/create-form/time-picker.tsx`: a compact popover containing `WheelPickerWrapper` with two `WheelPicker` columns.

## Existing Code to Leverage

**`backup/features/shadcn/components/wheel-picker.tsx`**
- Already a finished, styled wrapper around `@ncdai/react-wheel-picker`; copy it directly to `features/shadcn/components/wheel-picker.tsx` without modification

**`backup/features/stores/components/create-form/time-picker.tsx`**
- Reference implementation of the popover + WheelPickerWrapper + two WheelPicker columns pattern; adapt it by removing all `useFormContext` / `useWatch` / `setValue` dependencies and replacing them with `value` / `onChange` props

**`features/stores/components/create-branch-form/steps/opening-hours-step.tsx`**
- Contains the existing `ScheduleCard` sub-component and all state handlers (`handleTimeChange`, `handleToggleDay`, `handleRemoveSchedule`); extend this file for overlap detection state and copy-schedule handler rather than creating a new file

**`features/stores/types/branch.ts`**
- Already holds `TimeSlotGroup`, `OpeningHours`, and `ScheduleCardProps`; add `TimePickerFieldProps`, `OverlapError`, and `CopyScheduleButtonProps` here

**`features/stores/utils/format.utils.ts`**
- Establishes the pattern for pure utility functions in the stores feature; follow the same JSDoc comment style and function naming convention for the new `opening-hours.utils.ts` file

## Out of Scope
- Minute-step increments (e.g., only 00/15/30/45) — full 0–59 minutes range is used
- Preventing form submission when overlaps exist — errors are warnings only
- Overnight schedules (closeTime < openTime crossing midnight)
- Drag-to-reorder schedule groups
- Any changes to the edit-branch form beyond what is already shared via the same `opening-hours-step.tsx`
- i18n key additions for languages other than those already in the project's message files
- Unit tests for the overlap utility (tracked separately)
- Any backend / API / Prisma schema changes
