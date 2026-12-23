/**
 * BranchEmployeesItem
 *
 * Employees are not assigned to a branch (each one works in the whole store), so the branch detail
 * does not list them: it has a row that says so, and whoever can manage employees gets a pencil
 * that leads to the employees page.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl';
import { BranchEmployeesItem } from '@/features/stores/components/branch-employees-item';

afterEach(cleanup);

const labels = { label: 'Empleados', value: 'Toda la tienda', tooltip: 'Ver empleados' };

describe('BranchEmployeesItem', () => {
  it('says the employees are of the whole store', () => {
    render(<BranchEmployeesItem subdomain="shop" canManage {...labels} />);
    expect(screen.getByText('Empleados')).toBeTruthy();
    expect(screen.getByText('Toda la tienda')).toBeTruthy();
  });

  it('whoever can manage employees gets a pencil to the employees page', () => {
    const { container } = render(<BranchEmployeesItem subdomain="shop" canManage {...labels} />);
    const link = container.querySelector('a[href$="/stores/shop/operations/employees"]');
    expect(link).toBeTruthy();
    expect(link?.getAttribute('aria-label')).toBe('Ver empleados');
  });

  it('whoever cannot manage employees gets the row without the pencil', () => {
    const { container } = render(<BranchEmployeesItem subdomain="shop" canManage={false} {...labels} />);
    expect(screen.getByText('Toda la tienda')).toBeTruthy();
    expect(container.querySelector('a')).toBeNull();
  });
});
