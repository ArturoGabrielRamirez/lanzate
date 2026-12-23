'use client';

import { useServerInsertedHTML } from 'next/navigation';
import { useRef } from 'react';

import { INSTALL_PROMPT_CAPTURE_SCRIPT } from '@/features/offline/constants/install-prompt-capture.constants';

/**
 * Puts the `beforeinstallprompt` capture script in the `<head>` of the initial HTML, before hydration. Rendered only by
 * the private layout (the public storefront must not change). `useServerInsertedHTML` runs on the server render only,
 * so the script is not re-inserted on client navigations (it already ran with the document).
 */
export function InstallPromptCapture() {
  const inserted = useRef(false);

  useServerInsertedHTML(() => {
    if (inserted.current) {
      return null;
    }

    inserted.current = true;

    return <script dangerouslySetInnerHTML={{ __html: INSTALL_PROMPT_CAPTURE_SCRIPT }} />;
  });

  return null;
}
