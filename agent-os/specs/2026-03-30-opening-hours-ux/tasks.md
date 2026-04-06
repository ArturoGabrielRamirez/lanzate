# Task Breakdown: Opening Hours UX Enhancements

## Overview
Total Tasks: 3 groups, 18 sub-tasks

Feature branch: `feature/opening-hours-ux`
Base: `feature/edit-branch` (opening-hours-step.tsx already exists there)

## Task List

---

### Group 1: Wheel Time Picker

#### Task Group 1: WheelPicker infrastructure and TimePickerField component
**Dependencies:** None

- [x] 1.0 Complete wheel time picker layer
  - [x] 1.1 Write 2–4 focused tests for `TimePickerField`
    - Test that the trigger displays the formatted "HH:mm" value passed via `value` prop
    - Test that `onChange` is called with the correct "HH:mm" string when the hours wheel changes
    - Test that `onChange` is called with the correct "HH:mm" string when the minutes wheel changes
    - Limit to these 3 tests; skip edge cases and popover open/close internals
  - [x] 1.2 Install `@ncdai/react-wheel-picker` package
    - Run `npm install @ncdai/react-wheel-picker`
    - Verify it appears in `package.json` under `dependencies`
  - [x] 1.3 Add `popover.tsx` to the shadcn ui folder
    - Run `npx shadcn@latest add popover` (or equivalent for the project's shadcn CLI setup)
    - Confirm `features/shadcn/components/ui/popover.tsx` exists after installation
  - [x] 1.4 Copy `wheel-picker.tsx` from backup
    - Copy `backup/features/shadcn/components/wheel-picker.tsx` to `features/shadcn/components/wheel-picker.tsx` without modification
    - The CSS import (`@ncdai/react-wheel-picker/style.css`) must remain inside this file as-is
    - Exports: `WheelPicker`, `WheelPickerWrapper`
  - [x] 1.5 Add `TimePickerFieldProps` to `features/stores/types/branch.ts`
    - New exported type `TimePickerFieldProps`:
      ```
      value: string        // "HH:mm"
      onChange: (value: string) => void
      ```
    - Add JSDoc comment above the type following the style in `branch.ts`
    - Do NOT define props inline in the component file
  - [x] 1.6 Create `features/stores/components/create-branch-form/time-picker-field.tsx`
    - `"use client"` directive at top
    - Import `TimePickerFieldProps` from `@/features/stores/types/branch`
    - Import `Popover`, `PopoverTrigger`, `PopoverContent` from `@/features/shadcn/components/ui/popover`
    - Import `Button` from `@/features/shadcn/components/ui/button`
    - Import `Clock` from `lucide-react`
    - Import `WheelPicker`, `WheelPickerWrapper` from `@/features/shadcn/components/wheel-picker`
    - Derive `HOURS` and `MINUTES` option arrays (same pattern as `backup/features/stores/components/create-form/time-picker.tsx` lines 24–32)
    - Split `value` into `[hours, minutes]` via `value.split(":")`
    - Use local `useState<boolean>` for popover open state
    - Render a `Button` (variant `"ghost"`) as `PopoverTrigger`; show `Clock` icon beside the "HH:mm" display string
    - `PopoverContent` contains `WheelPickerWrapper` with two `WheelPicker` columns separated by a `:` divider
    - When either wheel changes via `onValueChange`, compose new "HH:mm" string and call `onChange`
    - No `useFormContext`, no `useWatch`, no `setValue` — pure callback component
    - Export as named export `TimePickerField`
  - [x] 1.7 Replace native time `<input>` elements in `ScheduleCard`
    - In `features/stores/components/create-branch-form/steps/opening-hours-step.tsx`:
    - Import `TimePickerField` from `@/features/stores/components/create-branch-form/time-picker-field`
    - In `ScheduleCard`, replace the two `<input type="time" ...>` elements with `<TimePickerField>` components
    - Wire `openTime` field: `value={slot.openTime}` and `onChange={(v) => onTimeChange(index, "openTime", v)}`
    - Wire `closeTime` field: `value={slot.closeTime}` and `onChange={(v) => onTimeChange(index, "closeTime", v)}`
    - Keep existing `<label>` elements using `t("openTime")` and `t("closeTime")` unchanged
  - [x] 1.8 Verify Group 1 tests pass
    - Run ONLY the 2–4 tests written in task 1.1
    - Confirm the wheel picker renders and calls `onChange` correctly
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- `@ncdai/react-wheel-picker` is in `package.json`
- `features/shadcn/components/ui/popover.tsx` exists
- `features/shadcn/components/wheel-picker.tsx` is a verbatim copy of the backup file
- `TimePickerFieldProps` is defined in `features/stores/types/branch.ts`
- `TimePickerField` is a pure callback component with no RHF dependency
- Both time inputs in `ScheduleCard` use `TimePickerField`
- The 2–4 tests from 1.1 pass

---

### Group 2: Overlap Validation

#### Task Group 2: Overlap detection utility and inline error display
**Dependencies:** Task Group 1

- [x] 2.0 Complete overlap validation layer
  - [x] 2.1 Write 2–4 focused tests for `detectOverlaps`
    - Test that two groups sharing a day with overlapping intervals returns one `OverlapError`
    - Test that two groups sharing a day with non-overlapping intervals returns an empty array
    - Test that two groups with no shared days returns an empty array
    - Limit to these 3 tests; skip midnight-crossing and single-minute boundary cases (out of scope per spec)
  - [x] 2.2 Add `OverlapError` type to `features/stores/types/branch.ts`
    - New exported type `OverlapError`:
      ```
      { indexA: number; indexB: number; day: WeekDayKey }
      ```
    - Add JSDoc comment following existing style in the file
  - [x] 2.3 Create `features/stores/utils/opening-hours.utils.ts`
    - File header JSDoc following the pattern from `features/stores/utils/format.utils.ts`
    - Import only `TimeSlotGroup`, `OverlapError`, `WeekDayKey` from `@/features/stores/types/branch` and `@/features/stores/constants/create-branch-form`
    - No React imports, no Next.js imports — pure utility
    - Export named function `detectOverlaps(schedules: TimeSlotGroup[]): OverlapError[]`
    - Implementation:
      - For each pair of distinct indices `(i, j)` where `i < j`, find days present in both `schedules[i].days` and `schedules[j].days`
      - For each shared day, convert "HH:mm" to total minutes (`parseInt(HH) * 60 + parseInt(mm)`)
      - Check overlap condition: `openA < closeB && openB < closeA`
      - Push `{ indexA: i, indexB: j, day }` for each conflict found
    - Add JSDoc comment on the function following the style in `format.utils.ts`
  - [x] 2.4 Add `overlaps` prop to `ScheduleCardProps` in `features/stores/types/branch.ts`
    - Add optional field `overlaps?: OverlapError[]` to the existing `ScheduleCardProps` type
    - Add JSDoc inline comment: `// conflicts involving this card's index`
  - [x] 2.5 Integrate overlap detection into `OpeningHoursStep`
    - In `opening-hours-step.tsx`:
    - Import `detectOverlaps` from `@/features/stores/utils/opening-hours.utils`
    - Import `OverlapError` from `@/features/stores/types/branch`
    - Add `const [overlaps, setOverlaps] = useState<OverlapError[]>([])`
    - Update `setOpeningHoursState` to also call `setOverlaps(detectOverlaps(next.schedules))` after updating state
    - Pass the relevant subset to each `ScheduleCard`: `overlaps={overlaps.filter(o => o.indexA === index || o.indexB === index)}`
  - [x] 2.6 Display overlap errors inside `ScheduleCard`
    - `ScheduleCard` destructures the new `overlaps` prop (defaults to `[]`)
    - After the time pickers section, map over `overlaps` and render a short error line per entry:
      - Use `t("overlap", { day: o.day, otherIndex: o.indexA === index ? o.indexB + 1 : o.indexA + 1 })`
      - Style with `text-xs text-destructive`
    - Add `"overlap"` as a new i18n key in the existing message files (the value should read something like: `"{day} tiene conflicto con el grupo {otherIndex}"`)
    - Error display is cosmetic only — it must NOT disable or conditionally block the form submit button
  - [x] 2.7 Verify Group 2 tests pass
    - Run ONLY the 2–4 tests written in task 2.1
    - Confirm overlap detection logic is correct for the three scenarios
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- `OverlapError` type is defined in `features/stores/types/branch.ts`
- `detectOverlaps` is a pure function in `opening-hours.utils.ts` with no React/Next.js imports
- `ScheduleCardProps.overlaps` is optional and typed `OverlapError[]`
- Overlaps recompute on every `setOpeningHoursState` call
- Each `ScheduleCard` shows conflict messages for its own index only
- The 2–4 tests from 2.1 pass

---

### Group 3: Copy Schedule

#### Task Group 3: CopyScheduleButton component and handler
**Dependencies:** Task Group 1, Task Group 2

- [x] 3.0 Complete copy schedule layer
  - [x] 3.1 Write 2–3 focused tests for copy schedule behavior
    - Test that `handleCopySchedule` copies `openTime` and `closeTime` from source to target while keeping target's `days` unchanged
    - Test that clicking a target in `CopyScheduleButton` calls `onCopy` with the correct `targetIndex`
    - Limit to these 2 tests; skip popover open/close state internals
  - [x] 3.2 Add `CopyScheduleButtonProps` to `features/stores/types/branch.ts`
    - New exported type `CopyScheduleButtonProps`:
      ```
      {
        sourceIndex: number;
        schedules: TimeSlotGroup[];
        onCopy: (targetIndex: number) => void;
      }
      ```
    - Add JSDoc comment following existing style
  - [x] 3.3 Add `onCopyTo` prop to `ScheduleCardProps` in `features/stores/types/branch.ts`
    - Add `onCopyTo: (sourceIndex: number, targetIndex: number) => void` to `ScheduleCardProps`
    - This is a required prop (not optional) so that every card wires the handler
  - [x] 3.4 Implement `CopyScheduleButton` inside `opening-hours-step.tsx`
    - Add internal function component `CopyScheduleButton` in the same file as `ScheduleCard`
    - Import `CopyScheduleButtonProps` from `@/features/stores/types/branch`
    - Import `Copy` from `lucide-react`
    - Import `Popover`, `PopoverTrigger`, `PopoverContent` from `@/features/shadcn/components/ui/popover`
    - Import `Button` from `@/features/shadcn/components/ui/button`
    - Render a small icon-only `Button` (variant `"ghost"`, size `"icon"`) showing the `Copy` icon
    - On click, open a popover listing all OTHER schedule groups (filter out `sourceIndex`)
    - Display each target group by its day abbreviations joined with commas (use `schedules[i].days.map(d => t(\`days.${d.slice(0,3)}\`)).join(", ")` or similar)
    - Clicking a target item calls `onCopy(targetIndex)` and closes the popover
    - Use local `useState<boolean>` for the popover open state
    - No RHF dependency
  - [x] 3.5 Integrate `CopyScheduleButton` into `ScheduleCard`
    - `ScheduleCard` destructures the new `onCopyTo` prop
    - In the header / controls area of `ScheduleCard` (beside the existing `Trash2` remove button), render:
      ```
      <CopyScheduleButton
        sourceIndex={index}
        schedules={allSchedules}
        onCopy={(targetIndex) => onCopyTo(index, targetIndex)}
      />
      ```
    - This requires passing `allSchedules` into `ScheduleCard`; add `schedules: TimeSlotGroup[]` as a new required prop on `ScheduleCardProps` in `features/stores/types/branch.ts`
    - Hide or disable `CopyScheduleButton` when there is only one schedule group (`schedules.length <= 1`); use `disabled` prop on the trigger button or a conditional render
  - [x] 3.6 Implement `handleCopySchedule` in `OpeningHoursStep`
    - Add handler in `opening-hours-step.tsx`:
      ```
      const handleCopySchedule = (sourceIndex: number, targetIndex: number) => {
          const source = openingHours.schedules[sourceIndex];
          const updated = openingHours.schedules.map((slot, i) =>
              i === targetIndex
                  ? { ...slot, openTime: source.openTime, closeTime: source.closeTime }
                  : slot
          );
          setOpeningHoursState({ ...openingHours, schedules: updated });
      };
      ```
    - Wire to each `ScheduleCard`: `onCopyTo={handleCopySchedule}`
    - Also pass the full `schedules` array: `schedules={openingHours.schedules}`
  - [x] 3.7 Verify Group 3 tests pass
    - Run ONLY the 2–3 tests written in task 3.1
    - Confirm copy handler preserves target `days` and updates times correctly
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- `CopyScheduleButtonProps` and `onCopyTo` are defined in `features/stores/types/branch.ts`
- `CopyScheduleButton` is a pure callback component with no RHF dependency
- Clicking a target in the copy popover updates `openTime`/`closeTime` on the target slot, keeping its `days` unchanged
- The copy button is hidden or disabled when only one schedule group exists
- The 2–3 tests from 3.1 pass

---

### Testing

#### Task Group 4: Test Review and Gap Analysis
**Dependencies:** Task Groups 1–3

- [x] 4.0 Review existing tests and fill critical gaps only
  - [x] 4.1 Review the tests written in Groups 1–3
    - Review 2–4 tests from task 1.1 (`TimePickerField`)
    - Review 2–4 tests from task 2.1 (`detectOverlaps`)
    - Review 2–3 tests from task 3.1 (copy schedule handler)
    - Total existing feature tests: approximately 6–11
  - [x] 4.2 Identify critical gaps for this feature only
    - Focus exclusively on the three user stories in the spec: wheel picker, overlap display, copy schedule
    - Do NOT assess general application coverage
    - Prioritize end-to-end integration points: does the time change in a `ScheduleCard` via `TimePickerField` flow back into the form state correctly? Does `setOpeningHoursState` recompute overlaps?
  - [x] 4.3 Write up to 10 additional tests maximum if critical gaps exist
    - Candidate gap: integration test that adding a schedule, setting overlapping times on two groups sharing a day, and verifying that overlap error text appears
    - Candidate gap: integration test that copy schedule updates the target card's displayed times
    - Do NOT add exhaustive coverage; skip edge cases, accessibility, and performance tests
  - [x] 4.4 Run feature-specific tests only
    - Run ONLY the tests from tasks 1.1, 2.1, 3.1, and 4.3
    - Expected total: approximately 8–21 tests maximum
    - Do NOT run the full application test suite

**Acceptance Criteria:**
- All feature-specific tests pass
- No more than 10 additional tests added in task 4.3
- Test coverage addresses the three core user stories from the spec

---

## Execution Order

1. Group 1 — Wheel Time Picker (package install, shadcn popover, copy wheel-picker.tsx, build TimePickerField, wire into ScheduleCard)
2. Group 2 — Overlap Validation (OverlapError type, detectOverlaps utility, ScheduleCard error display)
3. Group 3 — Copy Schedule (CopyScheduleButtonProps, CopyScheduleButton, handleCopySchedule handler)
4. Group 4 — Test Review and Gap Analysis

## Key Files

| File | Change Type |
|------|-------------|
| `features/stores/types/branch.ts` | Add `TimePickerFieldProps`, `OverlapError`, `CopyScheduleButtonProps`; extend `ScheduleCardProps` |
| `features/shadcn/components/wheel-picker.tsx` | New file (copy from backup) |
| `features/shadcn/components/ui/popover.tsx` | New file (shadcn CLI install) |
| `features/stores/components/create-branch-form/time-picker-field.tsx` | New component |
| `features/stores/utils/opening-hours.utils.ts` | New pure utility |
| `features/stores/components/create-branch-form/steps/opening-hours-step.tsx` | Extend with overlap state, copy handler, CopyScheduleButton |
