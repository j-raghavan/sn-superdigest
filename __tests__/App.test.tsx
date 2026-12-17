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

test('renders the home screen', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  expect(renderer!.toJSON()).not.toBeNull();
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
