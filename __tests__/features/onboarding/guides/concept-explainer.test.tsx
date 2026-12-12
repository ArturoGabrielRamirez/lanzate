/**
 * ConceptExplainer, variant storeBranch (first-time guidance, stage 3)
 * Both sizes show the names and the three hints; the three boxes have square corners.
 */

import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { ConceptExplainer } from '@/features/onboarding/guides/components/concept-explainer';
import messages from '@/messages/es.json';

afterEach(cleanup);

const c = messages.onboarding.guides.concept.storeBranch;

describe('ConceptExplainer storeBranch', () => {
  it('full: names, "Principal" badge and both hints', () => {
    render(<ConceptExplainer variant="storeBranch" size="full" />);
    for (const label of [c.store, c.branch, c.register, c.mainBadge, c.branchHint, c.registerHint]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('full is the default size', () => {
    render(<ConceptExplainer variant="storeBranch" />);
    expect(screen.getByText(c.branchHint)).toBeTruthy();
  });

  it('compact: names, badge and the three hints (same content as full)', () => {
    render(<ConceptExplainer variant="storeBranch" size="compact" />);
    for (const label of [c.store, c.branch, c.register, c.mainBadge, c.storeHint, c.branchHint, c.registerHint]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('full also shows the store hint', () => {
    render(<ConceptExplainer variant="storeBranch" size="full" />);
    expect(screen.getByText(c.storeHint)).toBeTruthy();
  });

  it.each(['full', 'compact'] as const)('%s: the store, branch and register surfaces have square corners', (size) => {
    render(<ConceptExplainer variant="storeBranch" size={size} />);
    for (const label of [c.store, c.branch, c.register]) {
      const surface = screen.getByText(label).closest('.rounded-none');
      expect(surface).toBeTruthy();
      // The surface that holds the name also holds its hint, so it is the drawn box.
      expect(surface?.textContent).toContain(
        label === c.store ? c.storeHint : label === c.branch ? c.branchHint : c.registerHint,
      );
    }
  });
});
