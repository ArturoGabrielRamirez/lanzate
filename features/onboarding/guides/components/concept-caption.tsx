import { Info } from 'lucide-react';

import { Text } from '@/features/global/components/typography/text/text';
import type { ConceptCaptionProps } from '@/features/onboarding/guides/types/guides.types';

/**
 * The hint below a concept diagram: what the lit part is. While the tour runs by itself it is not
 * announced (it would talk every few seconds); once the user points at something, it is (`live`).
 */
export function ConceptCaption({ title, body, live }: ConceptCaptionProps) {
  return (
    <div className="mt-3 flex min-h-14 gap-2 border-t border-border pt-2.5" aria-live={live ? 'polite' : 'off'}>
      <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0">
        {title && <Text size="sm" weight="medium">{title}</Text>}
        <Text size="caption">{body}</Text>
      </div>
    </div>
  );
}
