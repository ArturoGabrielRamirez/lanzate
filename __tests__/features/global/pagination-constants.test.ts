/**
 * Pagination constants tests
 *
 * Every list paginates with the same options (10/25/50/100) and starts at 10, so each list's
 * default page size has to be one of the options the footer offers.
 */

import { describe, it, expect } from 'bun:test';

import { ACTIVITY_LOG_DEFAULTS } from '@/features/activity-log/constants';
import { MY_ORDERS_DEFAULT_PAGE_SIZE } from '@/features/auth/constants';
import { BILLING_DEFAULT_PAGE_SIZE } from '@/features/billing/constants/invoice.constants';
import { CASH_SHIFT_HISTORY_PAGE_SIZE } from '@/features/cash-registers/constants/cash-registers.constants';
import { EMPLOYEE_DEFAULT_PAGE_SIZE } from '@/features/employees/constants/employee-pagination.constants';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '@/features/global/constants';
import {
  BATCH_ADJUSTMENT_PAGE_SIZE,
  BATCH_PAGE_SIZE,
} from '@/features/product-expiry/constants';
import {
  PRODUCT_DEFAULT_PAGE_SIZE,
  PRODUCT_PAGE_SIZE_OPTIONS,
} from '@/features/products/constants';
import { SALE_EVENT_DEFAULT_PAGE_SIZE } from '@/features/sale-events/constants';
import { ORDER_DEFAULT_PAGE_SIZE } from '@/features/sales/constants';
import { BRANCH_DEFAULT_PAGE_SIZE } from '@/features/stores/constants/branch-pagination.constants';
import { WITHDRAWAL_LIST_PAGE_SIZE } from '@/features/withdrawal-requests/constants/withdrawal-admin.constants';

describe('pagination constants', () => {
  it('offers 10, 25, 50 and 100, with 10 as the default', () => {
    expect([...PAGE_SIZE_OPTIONS]).toEqual(['10', '25', '50', '100']);
    expect(DEFAULT_PAGE_SIZE).toBe(10);
  });

  it('every list default page size is one of PAGE_SIZE_OPTIONS', () => {
    const defaults = [
      PRODUCT_DEFAULT_PAGE_SIZE,
      ORDER_DEFAULT_PAGE_SIZE,
      BRANCH_DEFAULT_PAGE_SIZE,
      EMPLOYEE_DEFAULT_PAGE_SIZE,
      CASH_SHIFT_HISTORY_PAGE_SIZE,
      BATCH_PAGE_SIZE,
      BATCH_ADJUSTMENT_PAGE_SIZE,
      SALE_EVENT_DEFAULT_PAGE_SIZE,
      WITHDRAWAL_LIST_PAGE_SIZE,
      MY_ORDERS_DEFAULT_PAGE_SIZE,
      BILLING_DEFAULT_PAGE_SIZE,
      ACTIVITY_LOG_DEFAULTS.PAGE_SIZE,
    ];

    for (const value of defaults) {
      expect(PAGE_SIZE_OPTIONS as readonly string[]).toContain(String(value));
    }
  });

  it('the product options are derived from PAGE_SIZE_OPTIONS', () => {
    expect([...PRODUCT_PAGE_SIZE_OPTIONS]).toEqual(PAGE_SIZE_OPTIONS.map(Number));
  });
});
