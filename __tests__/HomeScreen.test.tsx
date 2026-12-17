const mockAll = jest.fn();
const mockImportBackup = jest.fn();
const mockSearch = jest.fn();
const mockRelated = jest.fn();

jest.mock('sn-plugin-lib', () => ({
  PluginManager: {closePluginView: jest.fn()},
}));

jest.mock('../src/native/engine', () => ({
  engine: {
    all: () => mockAll(),
    importBackup: () => mockImportBackup(),
    search: (query: string) => mockSearch(query),
    related: (digest: unknown) => mockRelated(digest),
  },
}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import HomeScreen from '../src/ui/HomeScreen';
import {makeDigest, textOf} from './helpers/render';

beforeEach(() => {
  mockAll.mockReset();
  mockImportBackup.mockReset();
  mockSearch.mockReset();
  mockRelated.mockReset();
});

async function render(): Promise<ReactTestRenderer.ReactTestRenderer> {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<HomeScreen />);
  });
  return renderer!;
}

function type(renderer: ReactTestRenderer.ReactTestRenderer, text: string) {
  return act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-search'})
      .props.onChangeText(text);
  });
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
  mockAll.mockResolvedValueOnce([]);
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

test('searching shows ranked matches and hides the browse list', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'the quick brown fox', type: 'NOTE'}),
    makeDigest({id: '2', text: 'unrelated note', type: 'NOTE'}),
  ]);
  mockSearch.mockResolvedValue([
    {
      digest: makeDigest({id: '1', text: 'the quick brown fox', type: 'NOTE'}),
      score: 2.5,
    },
  ]);

  const renderer = await render();
  await type(renderer, 'fox');

  const content = textOf(renderer.toJSON());
  expect(mockSearch).toHaveBeenCalledWith('fox');
  expect(content).toContain('the quick brown fox');
  expect(content).not.toContain('unrelated note');
});

test('a search with no matches shows No matches', async () => {
  mockAll.mockResolvedValue([]);
  mockSearch.mockResolvedValue([]);
  const renderer = await render();
  await type(renderer, 'zzz');
  expect(textOf(renderer.toJSON())).toContain('No matches');
});

test('tapping a digest opens its related panel, and back returns to the list', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'deep work', type: 'NOTE'}),
  ]);
  mockRelated.mockResolvedValue([
    {
      digest: makeDigest({id: '2', text: 'deep focus', type: 'NOTE'}),
      similarity: 0.7,
      sharedTerms: ['deep'],
      approved: false,
    },
  ]);

  const renderer = await render();
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-row-1'}).props.onPress();
  });

  const inPanel = textOf(renderer.toJSON());
  expect(inPanel).toContain('Related to:');
  expect(inPanel).toContain('deep focus');

  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-related-back'})
      .props.onPress();
  });

  const backInList = textOf(renderer.toJSON());
  expect(backInList).toContain('deep work');
  expect(backInList).not.toContain('Related to:');
});

test('clearing the query returns to the browse list', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'kept note', type: 'NOTE'}),
  ]);
  mockSearch.mockResolvedValue([]);
  const renderer = await render();

  await type(renderer, 'zzz');
  expect(textOf(renderer.toJSON())).toContain('No matches');

  await type(renderer, '');
  expect(textOf(renderer.toJSON())).toContain('kept note');
});
