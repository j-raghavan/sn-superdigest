/**
 * Smoke test over App: it renders the home screen, and the Close button reaches
 * PluginManager.closePluginView.
 */
jest.mock('sn-plugin-lib', () => ({
  PluginManager: {closePluginView: jest.fn().mockResolvedValue(true)},
}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import App from '../App';

// Flatten a rendered tree to its visible text, so a test asserts the copy the
// user sees rather than merely that something rendered.
type Json = ReactTestRenderer.ReactTestRendererJSON;
function textOf(node: Json | Json[] | null): string {
  if (node == null) {
    return '';
  }
  if (Array.isArray(node)) {
    return node.map(textOf).join(' ');
  }
  const children = node.children ?? [];
  return children
    .map(child => (typeof child === 'string' ? child : textOf(child)))
    .join(' ');
}

test('renders the home screen title and empty state', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  const content = textOf(renderer!.toJSON());
  expect(content).toContain('SuperDigest');
  expect(content).toContain('No digests imported yet');
  expect(content).toContain('Import a Digest backup');
});

test('the close button closes the plugin view', async () => {
  const {PluginManager} = require('sn-plugin-lib');
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  await act(async () => {
    renderer!.root.findByProps({testID: 'superdigest-close'}).props.onPress();
  });
  expect(PluginManager.closePluginView).toHaveBeenCalled();
});
