// Use direct DB connection for tests: Transaction Mode PgBouncer (port 6543) routes
// statements across different PostgreSQL backends, breaking interactive transactions.
if (process.env.PRISMA_DIRECT_URL) {
  process.env.PRISMA_DATABASE_URL = process.env.PRISMA_DIRECT_URL;
}

import { Window } from 'happy-dom';

// Create a new Window instance
const window = new Window({
  url: 'http://localhost:3000',
  width: 1024,
  height: 768,
});

// Set global DOM variables
Object.assign(global, {
  window,
  document: window.document,
  navigator: window.navigator,
  HTMLElement: window.HTMLElement,
  Element: window.Element,
  Node: window.Node,
  Text: window.Text,
  DocumentFragment: window.DocumentFragment,
  MutationObserver: window.MutationObserver,
  KeyboardEvent: window.KeyboardEvent,
  getComputedStyle: window.getComputedStyle.bind(window),
});

// More DOM classes that popovers, dialogs and react-aria fields read as globals (they only exist on
// window in happy-dom). Without them a test that opens one of those fails on a missing global.
const extraDomGlobals = [
  'NodeFilter',
  'SVGElement',
  'HTMLInputElement',
  'HTMLTextAreaElement',
  'HTMLButtonElement',
  'HTMLAnchorElement',
  'HTMLSelectElement',
  'HTMLFormElement',
  'InputEvent',
  'FocusEvent',
  'PointerEvent',
  'MouseEvent',
] as const;
for (const name of extraDomGlobals) {
  const value = (window as unknown as Record<string, unknown>)[name];
  if (value !== undefined && (global as Record<string, unknown>)[name] === undefined) {
    Object.assign(global, { [name]: value });
  }
}

// happy-dom has no layout, so these observers never fire. Components that use them (viewport
// animations, resize hooks) only need them to exist.
class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
Object.assign(global, {
  IntersectionObserver: window.IntersectionObserver ?? NoopObserver,
  ResizeObserver: window.ResizeObserver ?? NoopObserver,
});

// Testing Library reads `document` when it is first evaluated (`screen` binds to document.body then),
// so it has to be imported after the globals above exist, not hoisted with the other imports.
const { configure } = await import('@testing-library/react');

// Configure testing library
configure({ testIdAttribute: 'data-testid' });
