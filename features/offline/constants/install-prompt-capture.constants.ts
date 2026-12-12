/**
 * Early capture of `beforeinstallprompt` (spec 4.11). Chrome fires it once, right after the page loads, and after a
 * previous install it can fire before the user-menu chunk is hydrated. A tiny inline script, rendered only in the
 * private area, stores the event on `window` and announces it on `document`; `use-install-prompt.ts` reads both.
 */

/** `window` property holding the captured `beforeinstallprompt` event (or `null` once used or after install). */
export const INSTALL_PROMPT_GLOBAL = '__lanzateInstallPrompt';

/** `window` property set to `true` when `appinstalled` fired before the hook was mounted. */
export const APP_INSTALLED_GLOBAL = '__lanzateAppInstalled';

/** `document` event fired when the script captures a new `beforeinstallprompt`. */
export const INSTALL_PROMPT_CAPTURED_EVENT = 'lanzate:install-prompt';

/** `document` event fired when the script sees `appinstalled`. */
export const APP_INSTALLED_EVENT = 'lanzate:app-installed';

/** Inline script source (plain ES5, runs while the HTML is parsed). Idempotent: a second run does nothing. */
export const INSTALL_PROMPT_CAPTURE_SCRIPT = `(function(){var w=window;if(w.__lanzateInstallCapture)return;w.__lanzateInstallCapture=true;w.addEventListener('beforeinstallprompt',function(e){e.preventDefault();w.${INSTALL_PROMPT_GLOBAL}=e;document.dispatchEvent(new Event('${INSTALL_PROMPT_CAPTURED_EVENT}'))});w.addEventListener('appinstalled',function(){w.${INSTALL_PROMPT_GLOBAL}=null;w.${APP_INSTALLED_GLOBAL}=true;document.dispatchEvent(new Event('${APP_INSTALLED_EVENT}'))})})();`;
