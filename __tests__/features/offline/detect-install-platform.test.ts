/**
 * detectInstallPlatform Tests
 *
 * Pure rule that decides which install flow a device gets: iOS (manual steps), Chromium (native
 * prompt) or other (no button). Covers iPhone Safari, iPadOS in desktop mode (MacIntel with touch),
 * Chrome on iOS, Chrome Android, Edge/Opera/Samsung, Firefox and Safari on desktop, and standalone.
 */

import { describe, expect, it } from 'bun:test';

import { detectInstallPlatform } from '@/features/offline/utils/detect-install-platform';

const UA = {
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  ipadSafari:
    'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  ipadDesktopMode:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0.6312.52 Mobile/15E148 Safari/604.1',
  iphoneEdge:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/123.0.2420.56 Version/17.0 Mobile/15E148 Safari/604.1',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36',
  samsung:
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0.0.0 Mobile Safari/537.36',
  desktopChrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
  desktopEdge:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36 Edg/123.0.0.0',
  desktopOpera:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36 OPR/109.0.0.0',
  desktopFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:124.0) Gecko/20100101 Firefox/124.0',
  firefoxAndroid: 'Mozilla/5.0 (Android 14; Mobile; rv:124.0) Gecko/124.0 Firefox/124.0',
  desktopSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
} as const;

function detect(userAgent: string, platform: string, maxTouchPoints: number, isStandalone = false) {
  return detectInstallPlatform({ userAgent, platform, maxTouchPoints, isStandalone });
}

describe('detectInstallPlatform', () => {
  describe('ios', () => {
    it('iPhone Safari', () => {
      expect(detect(UA.iphoneSafari, 'iPhone', 5)).toEqual({ platform: 'ios', isInstalled: false });
    });

    it('iPad Safari in mobile mode', () => {
      expect(detect(UA.ipadSafari, 'iPad', 5).platform).toBe('ios');
    });

    it('iPad in desktop mode (MacIntel with more than one touch point)', () => {
      expect(detect(UA.ipadDesktopMode, 'MacIntel', 5)).toEqual({ platform: 'ios', isInstalled: false });
    });

    it('Chrome and Edge on iOS are Safari underneath: still ios', () => {
      expect(detect(UA.iphoneChrome, 'iPhone', 5).platform).toBe('ios');
      expect(detect(UA.iphoneEdge, 'iPhone', 5).platform).toBe('ios');
    });

    it('MacIntel with exactly one touch point is not an iPad', () => {
      expect(detect(UA.desktopSafari, 'MacIntel', 1).platform).toBe('other');
    });
  });

  describe('chromium', () => {
    it('Chrome on Android', () => {
      expect(detect(UA.androidChrome, 'Linux armv81', 5)).toEqual({ platform: 'chromium', isInstalled: false });
    });

    it('Samsung Internet', () => {
      expect(detect(UA.samsung, 'Linux armv81', 5).platform).toBe('chromium');
    });

    it('Chrome on desktop', () => {
      expect(detect(UA.desktopChrome, 'Win32', 0).platform).toBe('chromium');
    });

    it('Edge on desktop', () => {
      expect(detect(UA.desktopEdge, 'Win32', 0).platform).toBe('chromium');
    });

    it('Opera on desktop', () => {
      expect(detect(UA.desktopOpera, 'Win32', 0).platform).toBe('chromium');
    });

    it('a Windows touch laptop is not mistaken for an iPad', () => {
      expect(detect(UA.desktopChrome, 'Win32', 10).platform).toBe('chromium');
    });
  });

  describe('other', () => {
    it('Firefox on desktop', () => {
      expect(detect(UA.desktopFirefox, 'Win32', 0)).toEqual({ platform: 'other', isInstalled: false });
    });

    it('Firefox on Android', () => {
      expect(detect(UA.firefoxAndroid, 'Linux armv81', 5).platform).toBe('other');
    });

    it('Safari on a Mac without touch', () => {
      expect(detect(UA.desktopSafari, 'MacIntel', 0).platform).toBe('other');
    });

    it('empty values', () => {
      expect(detect('', '', 0)).toEqual({ platform: 'other', isInstalled: false });
    });
  });

  describe('standalone (already installed)', () => {
    it.each([
      ['iPhone Safari', UA.iphoneSafari, 'iPhone', 5, 'ios'],
      ['Chrome Android', UA.androidChrome, 'Linux armv81', 5, 'chromium'],
      ['Edge desktop', UA.desktopEdge, 'Win32', 0, 'chromium'],
      ['Firefox desktop', UA.desktopFirefox, 'Win32', 0, 'other'],
    ])('%s keeps its platform and reports isInstalled', (_name, ua, platform, touch, expected) => {
      expect(detect(ua, platform, touch, true)).toEqual({ platform: expected as never, isInstalled: true });
    });
  });
});
