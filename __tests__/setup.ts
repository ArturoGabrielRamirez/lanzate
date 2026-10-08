// Use direct DB connection for tests: Transaction Mode PgBouncer (port 6543) routes
// statements across different PostgreSQL backends, breaking interactive transactions.
if (process.env.PRISMA_DIRECT_URL) {
  process.env.PRISMA_DATABASE_URL = process.env.PRISMA_DIRECT_URL;
}

import { configure } from '@testing-library/react';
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

// Configure testing library
configure({ testIdAttribute: 'data-testid' });
