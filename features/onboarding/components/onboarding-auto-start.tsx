'use client';

/**
 * Placeholder of the dashboard tour auto-start. Renders nothing and, for now, does nothing: the
 * dashboard tour no longer starts by itself, so it cannot compete with the welcome dialog of an
 * account with no store. It stays mounted in the shell on purpose, because stage 2B gives it its
 * effects back (claim the turn in the guide manager, start for recent accounts with an own store,
 * and the replay requested from another route).
 */
export function OnboardingAutoStart() {
  return null;
}
