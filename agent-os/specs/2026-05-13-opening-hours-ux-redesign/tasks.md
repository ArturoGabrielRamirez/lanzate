# Task Breakdown: Opening Hours UX Redesign

## Overview
Total Tasks: 4 groups, 24 sub-tasks

## Task List

### Types and Cleanup

#### Task Group 1: Type Definitions and Dead Code Removal
**Dependencies:** None

- [x] 1.0 Complete type layer and remove obsolete code
  - [x] 1.1 Write 2–4 focused tests for the type shape changes
    - Verify `ScheduleCardProps` no longer contains `onToggleDay`, `onTimeChange`, `onCopyTo`
    - Verify `ScheduleCardProps` contains the new `onEdit` callback
    - Verify `ScheduleEditDialogProps` exists with fields: `open`, `slot`, `index`, `schedules`, `onSave`, `onClose`
    - Test that `TimeSlotGroup` still satisfies both the card and dialog prop contracts
  - [x] 1.2 Update `features/stores/types/branch.ts`
    - Remove `CopyScheduleButtonProps` type (entire type definition)
    - Remove `TimeSpinnerProps` type (belongs only to the deleted file)
    - Remove `TimePickerFieldProps` type (belongs only to the deleted file)
    - Update `ScheduleCardProps`: remove `onToggleDay`, `onTimeChange`, `onCopyTo`, `t` fields; add `onEdit: (index: number) => void`
    - Add `ScheduleEditDialogProps`: `{ open: boolean; slot: TimeSlotGroup; index: number | "new"; schedules: TimeSlotGroup[]; onSave: (draft: TimeSlotGroup) => void; onClose: () => void }`
    - Keep `OverlapError`, `TimeSlotGroup`, `OpeningHours`, `Branch`, `SerializedBranch` untouched
  - [x] 1.3 Delete `features/stores/components/create-branch-form/time-picker-field.tsx`
    - Confirm no other file imports from this path before deleting (search with grep)
  - [x] 1.4 Ensure type tests pass
    - Run ONLY the 2–4 tests written in 1.1
    - TypeScript compiler must report no errors for the updated `branch.ts`

**Acceptance Criteria:**
- `branch.ts` exports `ScheduleEditDialogProps` and the revised `ScheduleCardProps`
- `CopyScheduleButtonProps`, `TimePickerFieldProps`, `TimeSpinnerProps` are gone
- `time-picker-field.tsx` is deleted and no file imports it
- TypeScript compiles without errors

---

### i18n Keys

#### Task Group 2: Translation Files
**Dependencies:** Task Group 1 (new keys reference the updated type contract; keys must exist before the components that use them are built)

- [x] 2.0 Complete i18n layer
  - [x] 2.1 Write 2–3 focused tests for i18n key presence
    - Verify `messages/es.json` contains the new keys: `editSchedule`, `daysFull.*` (all 7 days), `overlapBadge`
    - Verify `messages/es.json` does NOT contain `copySchedule`, `copyTo`, `noDays`
    - Verify `messages/en.json` matches the same key structure (no extra or missing keys between locales)
  - [x] 2.2 Update `messages/es.json` under `store.create.branch.steps.openingHours`
    - Remove keys: `copySchedule`, `copyTo`, `noDays`
    - Add keys:
      - `"editSchedule": "Editar horario {n}"` (aria-label for the compact card button)
      - `"overlapBadge": "Conflicto de días"` (tooltip prefix on the card warning icon)
      - `"daysFull": { "mon": "Lunes", "tue": "Martes", "wed": "Miércoles", "thu": "Jueves", "fri": "Viernes", "sat": "Sábado", "sun": "Domingo" }`
    - Confirm `global.actions.cancel` and `global.actions.confirm` already exist (reused by the dialog footer)
  - [x] 2.3 Mirror the same changes in `messages/en.json` under the same path
    - Remove: `copySchedule`, `copyTo`, `noDays`
    - Add: `editSchedule`, `overlapBadge`, `daysFull.*` with English values
  - [x] 2.4 Ensure i18n tests pass
    - Run ONLY the 2–3 tests written in 2.1

**Acceptance Criteria:**
- Both locale files have identical key structures under `openingHours`
- Copy-schedule keys are gone from both files
- New keys (`editSchedule`, `overlapBadge`, `daysFull.*`) are present in both locales
- No reference to `copySchedule`, `copyTo`, or `noDays` remains in the codebase

---

### New Components

#### Task Group 3: ScheduleCard and ScheduleEditDialog Components
**Dependencies:** Task Groups 1 and 2

- [x] 3.0 Complete new component layer
  - [x] 3.1 Write 4–8 focused tests for the two new components
    - `ScheduleCard` renders the group label, time range summary, and day pills for a given slot
    - `ScheduleCard` calls `onEdit` when the card body is clicked
    - `ScheduleCard` does NOT call `onEdit` when the trash button is clicked (event propagation is stopped)
    - `ScheduleCard` disables the trash button when `isLast` is `true`
    - `ScheduleCard` shows the overlap warning icon when `overlaps` is non-empty
    - `ScheduleEditDialog` renders day-toggle badges and both wheel picker panels in the dialog body
    - `ScheduleEditDialog` calls `onClose` (not `onSave`) when Cancel is pressed
    - `ScheduleEditDialog` calls `onSave` with the current draft and then `onClose` when Confirm is pressed
  - [x] 3.2 Create `features/stores/components/create-branch-form/schedule-card.tsx`
    - `"use client"` directive; function component only, no classes
    - Import `ScheduleCardProps` from `@/features/stores/types/branch`
    - Import `Button` from `@/features/global/components/button/button`
    - Import `Tooltip`, `TooltipTrigger`, `TooltipContent` from `@/features/shadcn/components/ui/tooltip`
    - Root element is `<button type="button">` with `onClick={() => onEdit(index)}`
    - Hover and focus-visible styles: `hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 rounded-lg`
      (matches the focus ring in `features/shadcn/components/ui/button.tsx`)
    - Render: schedule label (`scheduleLabel` key with `{n: index + 1}`), time range `slot.openTime – slot.closeTime`, day pills (read-only, short key `days.<key>`), each pill wrapped in `Tooltip` showing `daysFull.<key>`
    - Trash `Button` with `variant="ghost"` and `size="icon"`: `disabled={isLast}`, `onClick` calls `onRemove(index)` with `e.stopPropagation()` before the call; `aria-label` uses `deleteSchedule` key
    - Overlap warning icon (`AlertTriangle` from lucide-react) with `Tooltip` containing the conflict text; rendered only when `overlaps.length > 0`; click on icon must also `stopPropagation`
    - No inline type definitions; no service imports
  - [x] 3.3 Create `features/stores/components/create-branch-form/schedule-edit-dialog.tsx`
    - `"use client"` directive; function component only, no classes
    - Import `ScheduleEditDialogProps` from `@/features/stores/types/branch`
    - Import `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogFooter` from `@/features/global/components/dialog/dialog`
    - Import `Button` from `@/features/global/components/button/button`
    - Import `WheelPicker`, `WheelPickerWrapper` from `@/features/shadcn/components/wheel-picker`
    - Import `WEEK_DAY_KEYS`, `WeekDayKey` from `@/features/stores/constants/create-branch-form`
    - Import `detectOverlaps` from `@/features/stores/utils/opening-hours.utils`
    - Migrate `HOURS` and `MINUTES` option arrays verbatim from the deleted `time-picker-field.tsx` into this file
    - Local state: `const [draft, setDraft] = useState<TimeSlotGroup>(slot)`
    - `useEffect(() => { if (open) setDraft(slot); }, [open])` — re-sync on open (same pattern as `payment-method-config-dialog.tsx`; add eslint-disable comment for exhaustive-deps)
    - `handleDayToggle(day: WeekDayKey)`: toggles `day` in `draft.days`
    - `handleHourChange` / `handleMinuteChange` (open and close): updates `draft.openTime` / `draft.closeTime` as `"HH:mm"`
    - `handleSave`: calls `onSave(draft)` then `onClose()`
    - `handleCancel`: calls `onClose()`
    - Render `<Dialog responsive="drawer-mobile" open={open} onOpenChange={(isOpen) => { if (!isOpen) handleCancel(); }}>`
    - `DialogContent size="md"` with `DialogHeader` / `DialogTitle` showing `scheduleLabel {n+1}`
    - Scrollable body (`overflow-y-auto px-6 py-4 space-y-4`):
      - Interactive day-toggle badges (same active/inactive styling as the current `ScheduleCard` badges, but toggling draft state)
      - "Apertura" section: label + `WheelPickerWrapper` with two `WheelPicker` (hours / minutes) for `draft.openTime`
      - "Cierre" section: label + `WheelPickerWrapper` with two `WheelPicker` (hours / minutes) for `draft.closeTime`
      - Inline overlap detail text when `detectOverlaps` on the draft vs other schedules produces errors (full `overlap` key text, not just an icon)
    - `DialogFooter`: Cancel button (`variant="outline"`, uses `global.actions.cancel`) and Confirm button (`variant="default"`, uses `global.actions.confirm`)
    - No Popover, no absolute-positioned overlay, no outside-click handler
    - No inline type definitions; no service imports
  - [x] 3.4 Ensure component tests pass
    - Run ONLY the 4–8 tests written in 3.1
    - TypeScript compiler must report no errors in the two new files

**Acceptance Criteria:**
- `schedule-card.tsx` exports `ScheduleCard` that is fully keyboard-navigable and matches the visual spec
- `schedule-edit-dialog.tsx` exports `ScheduleEditDialog` with draft-state isolation (Cancel discards, Confirm applies)
- Wheel pickers are rendered inline inside the dialog body — no nested Popovers
- Overlap text is shown inside the dialog body in full (not icon-only)
- Both files contain zero inline type definitions

---

### Step Integration

#### Task Group 4: OpeningHoursStep Refactor and Final Wiring
**Dependencies:** Task Groups 1–3

- [x] 4.0 Complete step integration and cleanup
  - [x] 4.1 Write 2–4 focused tests for the refactored step
    - Clicking "+ Add schedule" does NOT immediately append a card; it opens `ScheduleEditDialog` in create mode
    - Confirming in create mode appends a new schedule card to the list
    - Cancelling in create mode does not change the schedule list
    - Clicking a compact card's body opens `ScheduleEditDialog` pre-filled with that slot's data
  - [x] 4.2 Refactor `features/stores/components/create-branch-form/steps/opening-hours-step.tsx`
    - Remove import of `TimePickerField` (file deleted in Task Group 1)
    - Remove import of `Popover`, `PopoverContent`, `PopoverTrigger` (no longer used)
    - Remove import of `Copy` from lucide-react
    - Remove `CopyScheduleButtonProps` from the type import in the same line
    - Add imports: `ScheduleCard` from `./schedule-card`, `ScheduleEditDialog` from `./schedule-edit-dialog`
    - Replace `editingIndex: number | null` state — use `const [editingIndex, setEditingIndex] = useState<number | null | "new">(null)`
    - Remove `handleToggleDay`, `handleTimeChange`, `handleCopySchedule` handlers (editing now happens inside the dialog)
    - Keep `handleRemoveSchedule` and `handleToggle24Hours` as-is
    - Update `handleAddSchedule`: instead of mutating `schedules`, call `setEditingIndex("new")`
    - Add `handleEditSchedule(index: number)`: calls `setEditingIndex(index)`
    - Add `handleSave(draft: TimeSlotGroup)`:
      - If `editingIndex === "new"`: append `draft` to `openingHours.schedules` via `setOpeningHoursState`
      - If `editingIndex` is a number: replace `schedules[editingIndex]` with `draft` via `setOpeningHoursState`
    - Add `handleClose()`: calls `setEditingIndex(null)`
    - Delete the `CopyScheduleButton` function entirely
    - Replace the existing `ScheduleCard` sub-component in this file with the imported `ScheduleCard` from `./schedule-card`
    - Update `ScheduleCard` usage: pass `onEdit={handleEditSchedule}`, `onRemove={handleRemoveSchedule}`, `overlaps={...}` — remove `onToggleDay`, `onTimeChange`, `onCopyTo`, `t` props
    - Render `ScheduleEditDialog` once at the bottom of the JSX (same pattern as `PaymentMethodConfigDialog` in `payment-methods-step.tsx`):
      - `open={editingIndex !== null}`
      - `slot={editingIndex === "new" ? { days: [], openTime: "09:00", closeTime: "18:00" } : openingHours.schedules[editingIndex as number]}`
      - `index={editingIndex}`
      - `schedules={openingHours.schedules}`
      - `onSave={handleSave}`
      - `onClose={handleClose}`
    - Keep `useFormStepSync`, `useCreateBranchContext`, `handleToggle24Hours`, the 24h toggle card, `noSchedule` empty-state text, and the `+ Add schedule` button unchanged in behavior except for the new `onClick`
  - [x] 4.3 Visual review of 24h toggle card
    - Confirm the existing `Switch`-based card still functions correctly and has not been altered
    - Apply minor spacing or alignment tweaks only if they do not require new props or behavior changes
  - [x] 4.4 Run all feature-specific tests
    - Run ONLY the tests from Task Groups 1.1, 2.1, 3.1, and 4.1
    - Expected total: approximately 10–19 tests
    - TypeScript compiler must report no errors across all changed files
    - Do NOT run the entire application test suite

**Acceptance Criteria:**
- `OpeningHoursStep` renders compact `ScheduleCard` rows (no inline day toggles or time pickers)
- "+ Add schedule" opens the dialog in create mode; Confirm appends; Cancel does nothing
- Editing a card opens the dialog pre-filled; Confirm patches the correct slot; Cancel discards
- `CopyScheduleButton` function and its `handleCopySchedule` wiring are fully deleted
- All feature-specific tests pass
- No TypeScript errors in any changed file

## Execution Order

1. Types and Cleanup (Task Group 1) — establishes the type contracts and removes `time-picker-field.tsx`
2. i18n Keys (Task Group 2) — adds new translation keys; no component dependency
3. New Components (Task Group 3) — builds `ScheduleCard` and `ScheduleEditDialog` against the finalized types and keys
4. Step Integration (Task Group 4) — wires the new components into `OpeningHoursStep` and removes all obsolete handlers and sub-components
