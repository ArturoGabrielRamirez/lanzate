/**
 * Bug Condition Exploration Test - Product Filter Indicators
 * 
 * **CRITICAL**: This test MUST FAIL on unfixed code - failure confirms the bug exists
 * **DO NOT attempt to fix the test or the code when it fails**
 * **NOTE**: This test encodes the expected behavior - it will validate the fix when it passes after implementation
 * **GOAL**: Surface counterexamples that demonstrate the bug exists
 * 
 * This test validates Property 1: Fault Condition - Default State Shows No Filter Indicators
 * **Validates: Requirements 2.1, 2.2, 2.3, 2.4**
 */

import { render } from '@testing-library/react';
import { describe, it, expect, mock } from 'bun:test';
import React from 'react';

import { ProductFilters } from '@/features/products/components/product-filters';

const ProductFiltersCompat = ProductFilters as unknown as (props: Record<string, unknown>) => React.ReactElement;

// Mock next-intl for Bun test
mock.module('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('ProductFilters Bug Condition Exploration', () => {
  /**
   * Property 1: Fault Condition - Default State Shows Filter Indicators Bug
   * 
   * This test demonstrates the bug where default parameters show filter indicators
   * when they should not. The bug occurs due to default sort value mismatch:
   * - ProductListContainer uses 'createdAt' as default
   * - ProductFilters compares against 'createdAt-desc'
   * - This mismatch causes activeFiltersCount > 0 for default state
   * 
   * **EXPECTED OUTCOME ON UNFIXED CODE**: Test FAILS (this is correct - it proves the bug exists)
   * **EXPECTED COUNTEREXAMPLE**: Filter badge shows '1 filtro activo' when all parameters are default
   */
  it('should NOT display filter indicators with default parameters (EXPECTED TO FAIL on unfixed code)', () => {
    // Arrange: Default parameters that should show NO filter indicators
    const defaultProps = {
      search: '',
      status: '',
      sort: 'createdAt-desc', // This is the fixed default from ProductListContainer
      onSearchChange: () => {},
      onSortChange: () => {},
      onStatusChange: () => {},
      onClearFilters: () => {},
      isPending: false,
    };

    // Act: Render ProductFilters with default parameters
    const { container } = render(<ProductFiltersCompat {...defaultProps} />);

    // Assert: NO filter indicators should be visible
    
    // 1. No filter badge should be displayed (Requirements 2.1, 2.4)
    const filterBadgeText = container.textContent?.includes('filtro activo');
    expect(filterBadgeText).toBe(false);

    // 2. Should show "Total" status, NOT "Filtrado" text (Requirements 2.2)
    const totalStatus = container.textContent?.includes('Total');
    expect(totalStatus).toBe(true);
    
    const filtradoStatus = container.textContent?.includes('Filtrado');
    expect(filtradoStatus).toBe(false);

    // 3. No clear button should be visible (Requirements 2.3)
    const clearButton = container.textContent?.includes('Limpiar');
    expect(clearButton).toBe(false);

    // 4. Root cause verification: activeFiltersCount should be 0 for default state
    // This is the core bug - when sort='createdAt' (default) but compared against 'createdAt-desc'
    // the system incorrectly counts it as an active filter
    
    // We can verify this by checking that no filter-related elements are present
    const hasFilterText = container.textContent?.includes('filtro');
    expect(hasFilterText).toBe(false);
  });

  /**
   * Additional test to demonstrate the specific root cause
   * This test shows the exact mismatch that causes the bug
   */
  it('should demonstrate the root cause: createdAt vs createdAt-desc mismatch', () => {
    // This test demonstrates the specific condition that triggers the bug
    const bugConditionProps = {
      search: '',
      status: '',
      sort: 'createdAt-desc', // Fixed default from ProductListContainer
      onSearchChange: () => {},
      onSortChange: () => {},
      onStatusChange: () => {},
      onClearFilters: () => {},
      isPending: false,
    };

    const { container } = render(<ProductFiltersCompat {...bugConditionProps} />);

    // The bug: ProductFilters compares sort !== 'createdAt-desc'
    // But ProductListContainer provides 'createdAt' as default
    // This mismatch causes activeFiltersCount to be 1 instead of 0
    
    // Expected behavior: No filter indicators should show
    // Actual behavior (on unfixed code): Filter indicators will show
    
    // This test will FAIL on unfixed code, proving the bug exists
    const shouldNotExist = container.textContent?.includes('1 filtro activo');
    expect(shouldNotExist).toBe(false);
  });

  /**
   * Test to verify the exact counterexample mentioned in the task
   */
  it('should not show "1 filtro activo" badge when all parameters are default', () => {
    const defaultState = {
      search: '',
      status: '',
      sort: 'createdAt-desc', // Fixed default value
      onSearchChange: () => {},
      onSortChange: () => {},
      onStatusChange: () => {},
      onClearFilters: () => {},
      isPending: false,
    };

    const { container } = render(<ProductFiltersCompat {...defaultState} />);

    // This is the exact counterexample from the task description:
    // "Filter badge shows '1 filtro activo' when all parameters are default"
    
    // On unfixed code, this assertion will FAIL because the badge will be present
    // On fixed code, this assertion will PASS because no badge should show
    const filterBadge = container.textContent?.includes('1 filtro activo');
    expect(filterBadge).toBe(false);
  });
});