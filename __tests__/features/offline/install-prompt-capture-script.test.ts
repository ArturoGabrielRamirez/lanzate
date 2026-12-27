/**
 * Early capture script Tests
 *
 * The inline script is evaluated with `new Function` against the test window/document, as the browser would run it.
 */

import { readFileSync } from 'node:fs';

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import {
  APP_INSTALLED_EVENT,
  INSTALL_PROMPT_CAPTURE_SCRIPT,
  INSTALL_PROMPT_CAPTURED_EVENT,
} from '@/features/offline/constants/install-prompt-capture.constants';

const w = window as unknown as Record<string, unknown>;

function runScript() {
  new Function(INSTALL_PROMPT_CAPTURE_SCRIPT)();
}

function promptEvent() {
  return new window.Event('beforeinstallprompt', { cancelable: true });
}

// The script registers listeners on the shared window and cannot be removed, so it runs once for the file;
// beforeEach only clears the globals it writes.
runScript();

beforeEach(() => {
  delete w.__lanzateInstallPrompt;
  delete w.__lanzateAppInstalled;
});

describe('install prompt capture script', () => {
  it('is idempotent: running it again does not add listeners', () => {
    const spy = mock(() => {});
    document.addEventListener(INSTALL_PROMPT_CAPTURED_EVENT, spy);
    runScript();
    runScript();

    window.dispatchEvent(promptEvent());

    // One listener on window means one document event per beforeinstallprompt.
    expect(spy).toHaveBeenCalledTimes(1);
    document.removeEventListener(INSTALL_PROMPT_CAPTURED_EVENT, spy);
  });

  it('prevents default, stores the event and announces it on document', () => {
    const spy = mock(() => {});
    document.addEventListener(INSTALL_PROMPT_CAPTURED_EVENT, spy);
    const event = promptEvent();

    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(w.__lanzateInstallPrompt).toBe(event);
    expect(spy).toHaveBeenCalledTimes(1);
    document.removeEventListener(INSTALL_PROMPT_CAPTURED_EVENT, spy);
  });

  it('appinstalled sets the flag, clears the event and announces it', () => {
    const spy = mock(() => {});
    document.addEventListener(APP_INSTALLED_EVENT, spy);
    w.__lanzateInstallPrompt = promptEvent();

    window.dispatchEvent(new window.Event('appinstalled'));

    expect(w.__lanzateAppInstalled).toBe(true);
    expect(w.__lanzateInstallPrompt).toBeNull();
    expect(spy).toHaveBeenCalledTimes(1);
    document.removeEventListener(APP_INSTALLED_EVENT, spy);
  });
});

describe('requirement 14: the public storefront does not load the capture', () => {
  it.each(['app/layout.tsx', 'app/[locale]/layout.tsx'])('%s does not import InstallPromptCapture', (file) => {
    const source = readFileSync(file, 'utf8');

    expect(source).not.toContain('InstallPromptCapture');
    expect(source).not.toContain('install-prompt-capture');
  });
});
