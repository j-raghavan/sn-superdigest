const mockAll = jest.fn();
const mockImportBackup = jest.fn();

jest.mock('sn-plugin-lib', () => ({
  PluginManager: {closePluginView: jest.fn()},
}));

jest.mock('../src/native/engine', () => ({
  engine: {
    all: () => mockAll(),
    importBackup: () => mockImportBackup(),
    search: jest.fn(),
  },
}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import HomeScreen from '../src/ui/HomeScreen';
import {makeDigest, textOf} from './helpers/render';

beforeEach(() => {
  mockAll.mockReset();
  mockImportBackup.mockReset();
});

async function render(): Promise<ReactTestRenderer.ReactTestRenderer> {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<HomeScreen />);
  });
  return renderer!;
}

test('shows the empty state when nothing is imported', async () => {
  mockAll.mockResolvedValue([]);
  const renderer = await render();
  expect(textOf(renderer.toJSON())).toContain('No digests imported yet');
});

test('lists imported digests grouped by category with provenance', async () => {
  mockAll.mockResolvedValue([
    makeDigest({
      id: '1',
      text: 'a highlighted passage',
      type: 'DOCUMENT',
      documentName: 'Book',
      page: '17',
      hasHandwriting: true,
    }),
    makeDigest({
      id: '2',
      text: 'a captured note',
      type: 'NOTE',
      documentName: 'Ideas',
    }),
  ]);

  const content = textOf((await render()).toJSON());

  expect(content).toContain('Documents (1)');
  expect(content).toContain('Notes (1)');
  expect(content).toContain('a highlighted passage');
  expect(content).toContain('Book · p.17');
  expect(content).toContain('(handwritten)');
  expect(content).toContain('a captured note');
  expect(content).toContain('Ideas');
});

test('import shows progress, pulls a backup, then reloads the list', async () => {
  mockAll.mockResolvedValueOnce([]); // first load: empty
  let finishImport: (count: number) => void = () => {};
  mockImportBackup.mockReturnValueOnce(
    new Promise<number>(resolve => {
      finishImport = resolve;
    }),
  );
  mockAll.mockResolvedValueOnce([
    makeDigest({id: '9', text: 'freshly imported', type: 'MANUAL'}),
  ]);

  const renderer = await render();

  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-import'}).props.onPress();
  });
  expect(textOf(renderer.toJSON())).toContain('Importing...');

  await act(async () => {
    finishImport(1);
  });

  expect(mockImportBackup).toHaveBeenCalledTimes(1);
  expect(textOf(renderer.toJSON())).toContain('freshly imported');
});
