# Implementation Plan

- [x] 1. Write bug condition exploration test
  - **Property 1: Fault Condition** - Default State Shows Filter Indicators Bug
  - **CRITICAL**: This test MUST FAIL on unfixed code - failure confirms the bug exists
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior - it will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate the bug exists
  - **Scoped PBT Approach**: For deterministic bugs, scope the property to the concrete failing case(s) to ensure reproducibility
  - Test that ProductFilters component with default parameters `{ search: '', status: '', sort: 'createdAt' }` should NOT display filter indicators
  - Assert no filter badge, no "filtrado" text, no clear button should be visible
  - Assert only "Total" status should be displayed
  - Test the root cause: verify 'createdAt' vs 'createdAt-desc' mismatch in activeFiltersCount calculation
  - Run test on UNFIXED code
  - **EXPECTED OUTCOME**: Test FAILS (this is correct - it proves the bug exists)
  - Document counterexamples found: "Filter badge shows '1 filtro activo' when all parameters are default"
  - Mark task complete when test is written, run, and failure is documented
  - _Requirements: 2.1, 2.2, 2.3, 2.4_

- [x] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - Active Filter Display and Functionality
  - **IMPORTANT**: Follow observation-first methodology
  - Observe behavior on UNFIXED code for non-buggy inputs (when users have applied actual filters)
  - Test search functionality: non-empty search queries should show correct filter count
  - Test status functionality: non-empty status selections should show correct filter count
  - Test sort functionality: non-default sort selections should show correct filter count
  - Test combined filters: multiple active filters should show correct total count
  - Test clear functionality: clearing filters should reset all to defaults
  - Write property-based tests capturing observed behavior patterns from Preservation Requirements
  - Property-based testing generates many test cases for stronger guarantees
  - Run tests on UNFIXED code
  - **EXPECTED OUTCOME**: Tests PASS (this confirms baseline behavior to preserve)
  - Mark task complete when tests are written, run, and passing on unfixed code
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

- [~] 3. Fix for product table filter indicators bug

  - [x] 3.1 Fix default sort value mismatch in ProductListContainer
    - Update `features/products/components/product-list-container.tsx`
    - Change default sort from 'createdAt' to 'createdAt-desc' in nuqs parseAsString.withDefault()
    - Update handleClearFilters to reset sort to 'createdAt-desc' instead of 'createdAt'
    - Ensure consistency between default value and comparison logic in ProductFilters
    - _Bug_Condition: isBugCondition(input) where input.sort === 'createdAt' and activeFiltersCount > 0_
    - _Expected_Behavior: Default state shows no filter indicators from design_
    - _Preservation: All existing filter functionality must remain unchanged_
    - _Requirements: 2.1, 2.4_

  - [x] 3.2 Integrate clear button into filter badge and remove "filtrado" text
    - Update `features/products/components/product-filters.tsx`
    - Move clear (X) button inside the filter count badge instead of separate button
    - Remove "Filtrado" text display when filters are active
    - Keep only "Total" text when no filters are active
    - Remove colored dot indicator for filtered state
    - Update Badge styling to accommodate integrated clear button with proper spacing
    - Maintain accessibility with proper aria-labels for clear button
    - Preserve responsive behavior (hide text on small screens)
    - Ensure hover states and visual feedback work correctly
    - _Bug_Condition: UI shows separate clear button and redundant "filtrado" text_
    - _Expected_Behavior: Integrated clear button in badge, no "filtrado" text from design_
    - _Preservation: Filter count accuracy and responsive design must be preserved_
    - _Requirements: 2.2, 2.5, 2.6_

  - [x] 3.3 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Default State Shows No Filter Indicators
    - **IMPORTANT**: Re-run the SAME test from task 1 - do NOT write a new test
    - The test from task 1 encodes the expected behavior
    - When this test passes, it confirms the expected behavior is satisfied
    - Run bug condition exploration test from step 1
    - **EXPECTED OUTCOME**: Test PASSES (confirms bug is fixed)
    - Verify default parameters `{ search: '', status: '', sort: 'createdAt-desc' }` show no filter indicators
    - Verify only "Total" status is displayed, no filter badge or clear button
    - _Requirements: Expected Behavior Properties from design_

  - [-] 3.4 Verify preservation tests still pass
    - **Property 2: Preservation** - Active Filter Display and Functionality
    - **IMPORTANT**: Re-run the SAME tests from task 2 - do NOT write new tests
    - Run preservation property tests from step 2
    - **EXPECTED OUTCOME**: Tests PASS (confirms no regressions)
    - Confirm search, status, sort, and combined filter functionality still works correctly
    - Confirm filter count accuracy is maintained
    - Confirm clear functionality still resets to proper defaults
    - Confirm all tests still pass after fix (no regressions)

- [~] 4. Checkpoint - Ensure all tests pass
  - Run complete test suite to verify all functionality works correctly
  - Verify no TypeScript errors with `bun typecheck`
  - Verify no linting errors with `bun lint`
  - Test manual scenarios: page load, apply filters, clear filters, various combinations
  - Ensure all tests pass, ask the user if questions arise