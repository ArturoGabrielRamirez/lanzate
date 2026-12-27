'use client';

import { StoreModelDiagram } from '@/features/onboarding/guides/components/store-model-diagram';
import type { ConceptExplainerProps } from '@/features/onboarding/guides/types/guides.types';

/**
 * Diagram that explains one concept of the app, the same wherever it is used (dialogs and the "?" panel).
 * Today only the store one (`StoreModelDiagram`); the product one is `ProductModelDiagram`, used directly.
 */
export function ConceptExplainer({ variant }: ConceptExplainerProps) {
  switch (variant) {
    case 'storeBranch':
      return <StoreModelDiagram />;
  }
}
