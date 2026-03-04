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
  getComputedStyle: window.getComputedStyle.bind(window),
});

// Configure testing library
configure({ testIdAttribute: 'data-testid' });
