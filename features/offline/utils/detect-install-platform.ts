export type InstallPlatform = 'ios' | 'chromium' | 'other';

export interface DetectInstallPlatformInput {
  userAgent: string;
  /** `navigator.platform` (iPadOS in desktop mode reports `MacIntel`). */
  platform: string;
  maxTouchPoints: number;
  /** `matchMedia('(display-mode: standalone)').matches` or `navigator.standalone`. */
  isStandalone: boolean;
}

export interface InstallPlatformInfo {
  platform: InstallPlatform;
  isInstalled: boolean;
}

const IOS_USER_AGENT = /iPad|iPhone|iPod/;
const CHROMIUM_USER_AGENT = /Chrome|Chromium|Edg|OPR|SamsungBrowser/;

/**
 * Tells how the app can be installed on this device.
 * - `ios`: Safari (and Chrome/Edge on iOS, which are Safari underneath) has no `beforeinstallprompt`; the person
 *   follows the Share > "Add to Home Screen" steps. iPadOS in desktop mode shows up as `MacIntel` with touch.
 * - `chromium`: Chrome, Edge and Opera (Android and desktop) fire `beforeinstallprompt`.
 * - `other`: Firefox on desktop and anything else: no install button.
 */
export function detectInstallPlatform(input: DetectInstallPlatformInput): InstallPlatformInfo {
  const { userAgent, platform, maxTouchPoints, isStandalone } = input;

  const isIos = IOS_USER_AGENT.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);

  if (isIos) {
    return { platform: 'ios', isInstalled: isStandalone };
  }

  if (CHROMIUM_USER_AGENT.test(userAgent)) {
    return { platform: 'chromium', isInstalled: isStandalone };
  }

  return { platform: 'other', isInstalled: isStandalone };
}
