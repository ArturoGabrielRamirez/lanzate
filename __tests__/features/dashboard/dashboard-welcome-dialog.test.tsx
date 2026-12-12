/**
 * DashboardFirstStepHero + DashboardWelcomeDialog (first-time guidance, stage 2A)
 * Esc / X / "Ahora no" / "Crear mi tienda" close the dialog and write the flag; "Crear mi tienda"
 * clicks the hero button only if it exists; with the flag set the dialog is not shown.
 */

import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { DashboardFirstStepHero } from '@/features/dashboard/components/dashboard-first-step-hero';
import { DashboardWelcomeDialog } from '@/features/dashboard/components/dashboard-welcome-dialog';
import { ONBOARDING_IDS } from '@/features/onboarding/constants/onboarding-ids';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GuideManagerProvider } from '@/features/onboarding/guides/providers/guide-manager-provider';
import { clearOnboardingCompleted, isOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import es from '@/messages/es.json';

import type { ReactNode } from 'react';

// An SVG imported in a test is a plain path string, not the object next/image needs: a plain <img> stands in.
mock.module('next/image', () => ({
  default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={className} />
  ),
}));

const USER = 'u-welcome';
const g = es.onboarding.guides;

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <OnboardingUserContext.Provider value={{ userId: USER, hasAnyStore: false, hasOwnStore: false, isRecentAccount: true }}>
      <GuideManagerProvider>{children}</GuideManagerProvider>
    </OnboardingUserContext.Provider>
  );
}

const flagSet = () => isOnboardingCompleted('guide-welcome-dialog', USER);

// The flag is also kept in memory (see onboarding-storage), so clear it through the module too.
const resetFlag = () => {
  clearOnboardingCompleted('guide-welcome-dialog', USER);
  window.localStorage.clear();
};

beforeEach(resetFlag);
afterEach(() => {
  cleanup();
  resetFlag();
});

describe('DashboardFirstStepHero', () => {
  it('shows the title, the three steps and the create-store button at full opacity', () => {
    render(
      <Wrapper>
        <DashboardFirstStepHero accountType="FREE" />
      </Wrapper>,
    );
    expect(screen.getAllByText(g.hero.title).length).toBeGreaterThan(0);
    expect(screen.getByText(g.hero.step1)).toBeTruthy();
    expect(screen.getByText(g.hero.step2)).toBeTruthy();
    expect(screen.getByText(g.hero.step3)).toBeTruthy();
    const button = document.getElementById(ONBOARDING_IDS.firstStoreButton) as HTMLButtonElement;
    expect(button).toBeTruthy();
    expect(button.disabled).toBe(false);
    // The create-store card used to dim itself (opacity-50 until hover): no ancestor may do that now.
    for (let el: HTMLElement | null = button.parentElement; el; el = el.parentElement) {
      expect(el.classList.contains('opacity-50')).toBe(false);
    }
  });

  it('the button is enabled for a FREE account (count 0 never reaches the limit)', () => {
    render(
      <Wrapper>
        <DashboardFirstStepHero accountType="FREE" />
      </Wrapper>,
    );
    expect((document.getElementById(ONBOARDING_IDS.firstStoreButton) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('DashboardWelcomeDialog', () => {
  it('opens by itself with the welcome texts and writes nothing just by showing', () => {
    render(
      <Wrapper>
        <DashboardWelcomeDialog />
      </Wrapper>,
    );
    expect(screen.getByText(g.welcome.title)).toBeTruthy();
    expect(screen.getByText(g.welcome.body)).toBeTruthy();
    expect(flagSet()).toBe(false);
  });

  it('shows the three general points of Lanzate with their titles and hints (stage 3b)', () => {
    render(
      <Wrapper>
        <DashboardWelcomeDialog />
      </Wrapper>,
    );
    expect(g.welcome.point1Title).toBe('Una tienda online para tus clientes');
    expect(g.welcome.point2Title).toBe('Un lugar para vender en el mostrador');
    expect(g.welcome.point3Title).toBe('Todo tu negocio ordenado en un solo panel');
    for (const label of [
      g.welcome.point1Title, g.welcome.point1,
      g.welcome.point2Title, g.welcome.point2,
      g.welcome.point3Title, g.welcome.point3,
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('is not shown when the flag is already set', () => {
    window.localStorage.setItem(`onboarding-tour-completed-guide-welcome-dialog-${USER}`, '1');
    render(
      <Wrapper>
        <DashboardWelcomeDialog />
      </Wrapper>,
    );
    expect(screen.queryByText(g.welcome.title)).toBeNull();
  });

  it('"Ahora no" closes it and sets the flag', async () => {
    render(
      <Wrapper>
        <DashboardWelcomeDialog />
      </Wrapper>,
    );
    fireEvent.click(screen.getByRole('button', { name: g.dialog.later }));
    await waitFor(() => expect(screen.queryByText(g.welcome.body)).toBeNull());
    expect(flagSet()).toBe(true);
  });

  it('Esc closes it and sets the flag', async () => {
    render(
      <Wrapper>
        <DashboardWelcomeDialog />
      </Wrapper>,
    );
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
    await waitFor(() => expect(screen.queryByText(g.welcome.body)).toBeNull());
    expect(flagSet()).toBe(true);
  });

  it('the X closes it and sets the flag', async () => {
    render(
      <Wrapper>
        <DashboardWelcomeDialog />
      </Wrapper>,
    );
    const close = screen
      .getAllByRole('button')
      .find((b) => /cerrar|close/i.test(`${b.getAttribute('aria-label') ?? ''} ${b.textContent ?? ''}`));
    expect(close).toBeTruthy();
    fireEvent.click(close as HTMLElement);
    await waitFor(() => expect(screen.queryByText(g.welcome.body)).toBeNull());
    expect(flagSet()).toBe(true);
  });

  it('"Crear mi tienda" closes it, sets the flag and clicks the hero button (once the dialog closed)', async () => {
    let clicks = 0;
    render(
      <Wrapper>
        <button id={ONBOARDING_IDS.firstStoreButton} onClick={() => clicks++}>
          hero
        </button>
        <DashboardWelcomeDialog />
      </Wrapper>,
    );
    fireEvent.click(screen.getByRole('button', { name: g.welcome.cta }));
    expect(flagSet()).toBe(true);
    await waitFor(() => expect(clicks).toBe(1), { timeout: 1500 });
    expect(screen.queryByText(g.welcome.body)).toBeNull();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600));
    });
    expect(clicks).toBe(1);
  });

  it('"Crear mi tienda" with no hero button closes and marks without throwing', async () => {
    render(
      <Wrapper>
        <DashboardWelcomeDialog />
      </Wrapper>,
    );
    fireEvent.click(screen.getByRole('button', { name: g.welcome.cta }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600));
    });
    expect(flagSet()).toBe(true);
    expect(screen.queryByText(g.welcome.body)).toBeNull();
  });

  it('"Crear mi tienda" with the hero button disabled does not open anything (no click event)', async () => {
    let clicks = 0;
    render(
      <Wrapper>
        <button id={ONBOARDING_IDS.firstStoreButton} disabled onClick={() => clicks++}>
          hero
        </button>
        <DashboardWelcomeDialog />
      </Wrapper>,
    );
    fireEvent.click(screen.getByRole('button', { name: g.welcome.cta }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600));
    });
    expect(clicks).toBe(0);
    expect(flagSet()).toBe(true);
  });

  it('the focus is on "Crear mi tienda" when it opens (so Enter activates it)', () => {
    render(
      <Wrapper>
        <DashboardWelcomeDialog />
      </Wrapper>,
    );
    const cta = screen.getByRole('button', { name: g.welcome.cta });
    expect(document.activeElement).toBe(cta);
    expect(document.activeElement).not.toBe(screen.getByRole('button', { name: g.dialog.later }));
  });

  it('the first Esc closes it even with the focus on the main button', async () => {
    render(
      <Wrapper>
        <DashboardWelcomeDialog />
      </Wrapper>,
    );
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape', code: 'Escape' });
    await waitFor(() => expect(screen.queryByText(g.welcome.body)).toBeNull());
    expect(flagSet()).toBe(true);
  });
});
