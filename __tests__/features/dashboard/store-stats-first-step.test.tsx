/**
 * StoreStats first-step branches (first-time guidance, stage 2A)
 * - loadFailed: ErrorState, no hero, no welcome dialog (a failed load looks like "0 stores").
 * - 0 stores: the hero (and with it the welcome dialog), not the grid.
 * - with stores (owner or employee with a seat): the grid, no hero, no dialog.
 */

import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { render } from '@/__tests__/helpers/render-with-intl';
import { DashboardModeProvider } from '@/features/dashboard/providers/dashboard-mode-provider';
import type { UserStoreItem } from '@/features/employees/types/employee.types';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GuideManagerProvider } from '@/features/onboarding/guides/providers/guide-manager-provider';
import es from '@/messages/es.json';

import type { ReactNode } from 'react';

// An SVG imported in a test is a plain path string, not the object next/image needs: a plain <img> stands in.
mock.module('next/image', () => ({
  default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={className} />
  ),
}));

mock.module(
  '@/features/stores/components',
  () => mockBarrelExports('features/stores/components/index.ts', { StoresGrid: () => <div data-testid="stores-grid" /> }),
);

const { StoreStats } = await import('@/features/dashboard/components/store-stats');

const heroTitle = es.onboarding.guides.hero.title;
const welcomeBody = es.onboarding.guides.welcome.body;

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <OnboardingUserContext.Provider value={{ userId: 'u-stats', hasAnyStore: false, hasOwnStore: false, isRecentAccount: true }}>
      <DashboardModeProvider>
        <GuideManagerProvider>{children}</GuideManagerProvider>
      </DashboardModeProvider>
    </OnboardingUserContext.Provider>
  );
}

function store(role: 'OWNER' | 'EMPLOYEE'): UserStoreItem {
  return { id: `s-${role}`, name: 'Tienda', subdomain: 'tienda', role } as unknown as UserStoreItem;
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('StoreStats', () => {
  it('loadFailed: shows the error, no hero, no welcome dialog, no grid', () => {
    render(
      <Wrapper>
        <StoreStats stores={[]} accountType="FREE" totalCount={0} userId="" loadFailed />
      </Wrapper>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText(es.dashboard.errors.loadingError)).toBeTruthy();
    expect(screen.queryByText(heroTitle)).toBeNull();
    expect(screen.queryByText(welcomeBody)).toBeNull();
    expect(screen.queryByTestId('stores-grid')).toBeNull();
  });

  it('loadFailed wins even if stores were somehow passed', () => {
    render(
      <Wrapper>
        <StoreStats stores={[store('OWNER')]} accountType="FREE" totalCount={1} userId="u" loadFailed />
      </Wrapper>,
    );
    expect(screen.queryByTestId('stores-grid')).toBeNull();
    expect(screen.queryByText(heroTitle)).toBeNull();
  });

  it('0 stores: the hero and the welcome dialog, not the grid', () => {
    render(
      <Wrapper>
        <StoreStats stores={[]} accountType="FREE" totalCount={0} userId="u-stats" />
      </Wrapper>,
    );
    expect(screen.getAllByText(heroTitle).length).toBeGreaterThan(0);
    expect(screen.getByText(welcomeBody)).toBeTruthy();
    expect(screen.queryByTestId('stores-grid')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('with stores: the grid, no hero, no dialog', () => {
    render(
      <Wrapper>
        <StoreStats stores={[store('OWNER')]} accountType="FREE" totalCount={1} userId="u-stats" />
      </Wrapper>,
    );
    expect(screen.getByTestId('stores-grid')).toBeTruthy();
    expect(screen.queryByText(heroTitle)).toBeNull();
    expect(screen.queryByText(welcomeBody)).toBeNull();
  });

  it('an employee with a seat (only an EMPLOYEE store): the grid, no hero, no dialog', () => {
    render(
      <Wrapper>
        <StoreStats stores={[store('EMPLOYEE')]} accountType="FREE" totalCount={1} userId="u-stats" />
      </Wrapper>,
    );
    expect(screen.getByTestId('stores-grid')).toBeTruthy();
    expect(screen.queryByText(heroTitle)).toBeNull();
    expect(screen.queryByText(welcomeBody)).toBeNull();
  });
});
