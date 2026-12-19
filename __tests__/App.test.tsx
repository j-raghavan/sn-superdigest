/**
 * Smoke test over App: it renders the home screen, and the Close button reaches
 * PluginManager.closePluginView. HomeScreen's own states are covered in
 * HomeScreen.test.tsx; here the engine is mocked empty.
 */
jest.mock('sn-plugin-lib', () => ({
  PluginManager: {
    closePluginView: jest.fn().mockResolvedValue(true),
    getPluginDirPath: jest.fn().mockResolvedValue(null),
  },
}));

jest.mock('../src/native/engine', () => ({
  engine: {
    all: jest.fn().mockResolvedValue([]),
    refresh: jest.fn().mockResolvedValue(0),
    map: jest.fn().mockResolvedValue([]),
    themes: jest.fn().mockResolvedValue([]),
    importBackup: jest.fn().mockResolvedValue(0),
    search: jest.fn().mockResolvedValue([]),
    helpSeen: jest.fn().mockResolvedValue(true),
    markHelpSeen: jest.fn().mockResolvedValue(undefined),
    onProgress: jest.fn().mockReturnValue(() => {}),
  },
}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import App from '../App';
import {textOf} from './helpers/render';

test('renders the home screen title and empty state', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  const content = textOf(renderer!.toJSON());
  expect(content).toContain('SuperDigest');
  expect(content).toContain('No digests yet');
  expect(content).toContain('import a backup');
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
