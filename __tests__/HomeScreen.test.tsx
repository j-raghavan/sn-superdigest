const mockAll = jest.fn();
const mockRediscover = jest.fn();
const mockFlashcards = jest.fn();
const mockRefresh = jest.fn();
const mockImportBackup = jest.fn();
const mockSearch = jest.fn();
const mockRelated = jest.fn();
const mockMap = jest.fn();
const mockThemes = jest.fn();
const mockThemeGraph = jest.fn();
const mockRenameTheme = jest.fn();
const mockPinTheme = jest.fn();
const mockMergeThemes = jest.fn();
const mockUnmergeTheme = jest.fn();
const mockCreateCustomTheme = jest.fn();
const mockCreateCustomThemeWith = jest.fn();
const mockCreateSearchTheme = jest.fn();
const mockRenameCustomTheme = jest.fn();
const mockDeleteCustomTheme = jest.fn();
const mockAddToCustomTheme = jest.fn();
const mockRemoveFromCustomTheme = jest.fn();
const mockHideDigest = jest.fn();
const mockUnhideDigest = jest.fn();
const mockHideDigests = jest.fn();
const mockUnhideDigests = jest.fn();
const mockAddKeyword = jest.fn();
const mockRemoveKeyword = jest.fn();
const mockAddKeywordToMany = jest.fn();
const mockAddManyToCustomTheme = jest.fn();
const mockCreateCustomThemeWithMany = jest.fn();
const mockExport = jest.fn();
const mockExportResearch = jest.fn();
const mockHelpSeen = jest.fn();
const mockMarkHelpSeen = jest.fn();
const mockOnProgress = jest.fn();
const mockPickBackup = jest.fn();
const mockOpenSource = jest.fn();

jest.mock('sn-plugin-lib', () => ({
  PluginManager: {
    closePluginView: jest.fn(),
    getPluginDirPath: jest.fn().mockResolvedValue('/plugin/dir'),
  },
}));

jest.mock('../src/native/host', () => ({
  pickBackup: () => mockPickBackup(),
  openSource: (digest: unknown) => mockOpenSource(digest),
}));

jest.mock('../src/native/engine', () => ({
  engine: {
    all: () => mockAll(),
    rediscover: () => mockRediscover(),
    flashcards: () => mockFlashcards(),
    refresh: () => mockRefresh(),
    importBackup: (path: string) => mockImportBackup(path),
    search: (query: string) => mockSearch(query),
    related: (digest: unknown) => mockRelated(digest),
    map: () => mockMap(),
    themes: () => mockThemes(),
    themeGraph: () => mockThemeGraph(),
    renameTheme: (signature: string, name: string) =>
      mockRenameTheme(signature, name),
    pinTheme: (signature: string, pin: boolean) => mockPinTheme(signature, pin),
    mergeThemes: (a: string, b: string) => mockMergeThemes(a, b),
    unmergeTheme: (signature: string) => mockUnmergeTheme(signature),
    createCustomTheme: (name: string) => mockCreateCustomTheme(name),
    createCustomThemeWith: (name: string, digestId: string) =>
      mockCreateCustomThemeWith(name, digestId),
    createSearchTheme: (name: string, query: string) =>
      mockCreateSearchTheme(name, query),
    renameCustomTheme: (id: string, name: string) =>
      mockRenameCustomTheme(id, name),
    deleteCustomTheme: (id: string) => mockDeleteCustomTheme(id),
    addToCustomTheme: (id: string, digestId: string) =>
      mockAddToCustomTheme(id, digestId),
    removeFromCustomTheme: (id: string, digestId: string) =>
      mockRemoveFromCustomTheme(id, digestId),
    hideDigest: (id: string) => mockHideDigest(id),
    unhideDigest: (id: string) => mockUnhideDigest(id),
    hideDigests: (ids: string[]) => mockHideDigests(ids),
    unhideDigests: (ids: string[]) => mockUnhideDigests(ids),
    addKeyword: (id: string, keyword: string) => mockAddKeyword(id, keyword),
    removeKeyword: (id: string, keyword: string) =>
      mockRemoveKeyword(id, keyword),
    addKeywordToMany: (ids: string[], keyword: string) =>
      mockAddKeywordToMany(ids, keyword),
    addManyToCustomTheme: (id: string, digestIds: string[]) =>
      mockAddManyToCustomTheme(id, digestIds),
    createCustomThemeWithMany: (name: string, digestIds: string[]) =>
      mockCreateCustomThemeWithMany(name, digestIds),
    exportDigests: (asMarkdown: boolean) => mockExport(asMarkdown),
    exportResearch: () => mockExportResearch(),
    helpSeen: (dir: string | null) => mockHelpSeen(dir),
    markHelpSeen: (dir: string | null) => mockMarkHelpSeen(dir),
    onProgress: (listener: (progress: unknown) => void) =>
      mockOnProgress(listener),
  },
}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import HomeScreen, {SEARCH_DEBOUNCE_MS} from '../src/ui/HomeScreen';
import {APP_VERSION} from '../src/version';
import {flatStyle, makeDigest, textOf} from './helpers/render';

beforeEach(() => {
  jest.useFakeTimers();
  mockAll.mockReset();
  mockRediscover.mockReset().mockResolvedValue([]);
  mockFlashcards.mockReset().mockResolvedValue([]);
  mockRefresh.mockReset().mockResolvedValue(0);
  mockImportBackup.mockReset();
  mockSearch.mockReset();
  mockRelated.mockReset();
  mockMap.mockReset().mockResolvedValue([]);
  mockThemes.mockReset().mockResolvedValue([]);
  mockThemeGraph.mockReset().mockResolvedValue({themes: [], links: []});
  mockRenameTheme.mockReset().mockResolvedValue(undefined);
  mockPinTheme.mockReset().mockResolvedValue(undefined);
  mockMergeThemes.mockReset().mockResolvedValue(undefined);
  mockUnmergeTheme.mockReset().mockResolvedValue(undefined);
  mockCreateCustomTheme.mockReset().mockResolvedValue('custom-1');
  mockCreateCustomThemeWith.mockReset().mockResolvedValue('custom-1');
  mockCreateSearchTheme.mockReset().mockResolvedValue('custom-s');
  mockRenameCustomTheme.mockReset().mockResolvedValue(undefined);
  mockDeleteCustomTheme.mockReset().mockResolvedValue(undefined);
  mockAddToCustomTheme.mockReset().mockResolvedValue(undefined);
  mockRemoveFromCustomTheme.mockReset().mockResolvedValue(undefined);
  mockHideDigest.mockReset().mockResolvedValue(undefined);
  mockUnhideDigest.mockReset().mockResolvedValue(undefined);
  mockHideDigests.mockReset().mockResolvedValue(undefined);
  mockUnhideDigests.mockReset().mockResolvedValue(undefined);
  mockAddKeyword.mockReset().mockResolvedValue(undefined);
  mockRemoveKeyword.mockReset().mockResolvedValue(undefined);
  mockAddKeywordToMany.mockReset().mockResolvedValue(undefined);
  mockAddManyToCustomTheme.mockReset().mockResolvedValue(undefined);
  mockCreateCustomThemeWithMany.mockReset().mockResolvedValue('custom-new');
  mockExport.mockReset().mockResolvedValue('/sdcard/export/superdigest-export.md');
  mockExportResearch
    .mockReset()
    .mockResolvedValue('/sdcard/export/superdigest-research.md');
  // Default: help already seen, so the tour does not open on its own and the
  // existing tests are unaffected. The first-run test overrides this.
  mockHelpSeen.mockReset().mockResolvedValue(true);
  mockMarkHelpSeen.mockReset().mockResolvedValue(undefined);
  mockOnProgress.mockReset().mockReturnValue(() => {});
  mockPickBackup.mockReset();
  mockOpenSource.mockReset().mockResolvedValue(true);
});

afterEach(() => {
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

async function render(): Promise<ReactTestRenderer.ReactTestRenderer> {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<HomeScreen />);
  });
  return renderer!;
}

// Type into the search box, then let the debounce fire so the search runs.
function type(renderer: ReactTestRenderer.ReactTestRenderer, text: string) {
  return act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-search'})
      .props.onChangeText(text);
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
  });
}

function tap(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  return act(async () => {
    renderer.root.findByProps({testID}).props.onPress();
  });
}

// A theme opens from the Themes index now, not a rail tab: open the index,
// then tap the theme's row.
async function openTheme(
  renderer: ReactTestRenderer.ReactTestRenderer,
  index = 0,
) {
  await tap(renderer, 'superdigest-tab-themes');
  await tap(renderer, `superdigest-theme-row-${index}`);
}

// Import lives in the header's "More" menu now; open it, then tap import.
async function tapImport(renderer: ReactTestRenderer.ReactTestRenderer) {
  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-import');
}

test('shows the empty state when nothing is imported', async () => {
  mockAll.mockResolvedValue([]);
  const renderer = await render();
  expect(textOf(renderer.toJSON())).toContain('No digests yet');
});

test('shows the build version in the header', async () => {
  mockAll.mockResolvedValue([]);
  const renderer = await render();
  expect(textOf(renderer.toJSON())).toContain(`v${APP_VERSION}`);
});

test('on open it reads the live collection automatically, then lists it', async () => {
  mockRefresh.mockResolvedValue(1);
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'a live digest', type: 'NOTE'}),
  ]);

  const content = textOf((await render()).toJSON());

  expect(mockRefresh).toHaveBeenCalledTimes(1);
  expect(content).toContain('a live digest');
});

test('shows the digests before clustering finishes, then fills the themes in', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'a live digest', type: 'NOTE'}),
  ]);
  // Hold the clustering open so the launch cannot have waited on it.
  let finishThemes: (themes: unknown[]) => void = () => {};
  mockThemes.mockReturnValueOnce(
    new Promise<unknown[]>(resolve => {
      finishThemes = resolve;
    }),
  );

  const renderer = await render();

  // The list is up and usable while the themes are still being found.
  const content = textOf(renderer.toJSON());
  expect(content).toContain('a live digest');
  expect(content).toContain('finding themes');

  // Opening the Map while themes are pending says so rather than showing empty.
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-tab-map'}).props.onPress();
  });
  expect(textOf(renderer.toJSON())).toContain('Finding themes');

  // When clustering finishes the notice clears and the theme is reachable from
  // the index.
  await act(async () => {
    finishThemes([themeFixture({})]);
  });
  expect(textOf(renderer.toJSON())).not.toContain('finding themes');
  await tap(renderer, 'superdigest-tab-themes');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-row-0'}),
  ).not.toHaveLength(0);
});

test('when the live provider is unavailable it still renders for a backup import', async () => {
  mockRefresh.mockRejectedValue(new Error('provider unavailable'));
  mockAll.mockResolvedValue([]);
  mockPickBackup.mockResolvedValue('/storage/emulated/0/EXPORT/digest.snbak');
  mockImportBackup.mockResolvedValue(1);

  const renderer = await render();
  expect(textOf(renderer.toJSON())).toContain('No digests yet');

  await tapImport(renderer);
  expect(mockImportBackup).toHaveBeenCalledWith(
    '/storage/emulated/0/EXPORT/digest.snbak',
  );
});

test('manual refresh from the menu reloads and confirms with a count', async () => {
  mockRefresh.mockResolvedValue(3);
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'a note', type: 'NOTE'})]);
  const renderer = await render();

  // The automatic refresh on mount is silent: no notice until the user taps.
  expect(textOf(renderer.toJSON())).not.toContain('Refreshed');

  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-refresh');
  expect(textOf(renderer.toJSON())).toContain('Refreshed. 3 digests.');

  // A single digest reads in the singular.
  mockRefresh.mockResolvedValue(1);
  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-refresh');
  expect(textOf(renderer.toJSON())).toContain('Refreshed. 1 digest.');

  // With no active search, a refresh does not run one.
  expect(mockSearch).not.toHaveBeenCalled();
});

test('manual refresh failure tells the user and keeps the loaded digests', async () => {
  // First load succeeds, so there are digests on screen...
  mockRefresh.mockResolvedValueOnce(1);
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'a note', type: 'NOTE'})]);
  const renderer = await render();
  expect(textOf(renderer.toJSON())).toContain('a note');

  // ...then the live provider fails on a manual refresh.
  mockRefresh.mockRejectedValue(new Error('provider unavailable'));
  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-refresh');

  const content = textOf(renderer.toJSON());
  expect(content).toContain("Couldn't refresh. Showing your loaded digests.");
  // On a failed live read the list still falls back to the engine's records, so
  // engine.all() ran again and the loaded digests stay on screen.
  expect(mockAll).toHaveBeenCalledTimes(2);
  expect(content).toContain('a note');
});

test('a failed live read on mount still shows the digests the engine holds', async () => {
  // A fresh mount starts with an empty list; if the live provider rejects but the
  // engine already holds an imported backup, the list must fall back to it rather
  // than show the empty state.
  mockRefresh.mockRejectedValue(new Error('provider unavailable'));
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'a backed-up note', type: 'NOTE'}),
  ]);
  const renderer = await render();

  const content = textOf(renderer.toJSON());
  expect(content).toContain('a backed-up note');
  expect(content).not.toContain('No digests yet');
});

test('a reload failure clears busy, reports failure, and leaves themes and search untouched', async () => {
  // The live read succeeds but reloading the All list throws: the screen must not
  // be left stuck on the loading overlay, and themes and the active search must
  // keep their previous generation rather than following the newer engine.
  mockRefresh.mockResolvedValue(2);
  mockThemes.mockResolvedValue([themeFixture({})]);
  mockSearch.mockResolvedValue([
    {digest: makeDigest({id: '1', text: 'deep work is valuable'}), score: 1},
  ]);
  // Mount reads the list once; the manual refresh's reload then fails.
  mockAll
    .mockResolvedValueOnce([
      makeDigest({id: '1', text: 'deep work is valuable', type: 'NOTE'}),
    ])
    .mockRejectedValue(new Error('read failed'));
  const renderer = await render();
  await type(renderer, 'deep');
  expect(textOf(renderer.toJSON())).toContain('deep work is valuable');

  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-refresh');

  const content = textOf(renderer.toJSON());
  expect(content).toContain("Couldn't refresh. Showing your loaded digests.");
  expect(content).not.toContain('Working...');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-loading'}),
  ).toHaveLength(0);
  // The reload failed, so themes and the active search were not re-read.
  expect(mockThemes).toHaveBeenCalledTimes(1);
  expect(mockSearch).toHaveBeenCalledTimes(1);
});

test('a refresh re-runs the active search so new matches appear', async () => {
  mockRefresh.mockResolvedValue(1);
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'alpha one', type: 'NOTE'}),
  ]);
  // The first search finds only the first digest.
  mockSearch.mockResolvedValueOnce([
    {digest: makeDigest({id: '1', text: 'alpha one', type: 'NOTE'}), score: 1},
  ]);
  const renderer = await render();

  await type(renderer, 'alpha');
  expect(textOf(renderer.toJSON())).toContain('alpha one');
  expect(textOf(renderer.toJSON())).not.toContain('alpha two');

  // After a refresh, the same query now matches a newly added digest.
  mockSearch.mockResolvedValue([
    {digest: makeDigest({id: '1', text: 'alpha one', type: 'NOTE'}), score: 1},
    {digest: makeDigest({id: '2', text: 'alpha two', type: 'NOTE'}), score: 1},
  ]);
  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-refresh');

  expect(mockSearch).toHaveBeenLastCalledWith('alpha');
  expect(textOf(renderer.toJSON())).toContain('alpha two');
});

test('a slow refresh search cannot overwrite a newer query', async () => {
  mockRefresh.mockResolvedValue(1);
  mockAll.mockResolvedValue([makeDigest({id: '9', text: 'browse item'})]);

  // Type alpha and let its search resolve, so alpha is the active query.
  mockSearch.mockResolvedValueOnce([
    {digest: makeDigest({id: '1', text: 'stale alpha'}), score: 1},
  ]);
  const renderer = await render();
  await type(renderer, 'alpha');
  expect(textOf(renderer.toJSON())).toContain('stale alpha');

  // The next two searches hang so their resolution order can be controlled: the
  // refresh re-runs the active query (alpha), then the user switches to beta.
  let resolveAlpha!: (value: unknown[]) => void;
  let resolveBeta!: (value: unknown[]) => void;
  mockSearch
    .mockImplementationOnce(
      () => new Promise<unknown[]>(res => (resolveAlpha = res)),
    )
    .mockImplementationOnce(
      () => new Promise<unknown[]>(res => (resolveBeta = res)),
    );

  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-refresh');
  await type(renderer, 'beta');

  // Beta (the newer query) resolves first, then the older alpha resolves last.
  await act(async () => {
    resolveBeta([{digest: makeDigest({id: '2', text: 'beta two'}), score: 1}]);
  });
  await act(async () => {
    resolveAlpha([{digest: makeDigest({id: '1', text: 'stale alpha'}), score: 1}]);
  });

  // The stale alpha result is dropped; beta stays on screen.
  const content = textOf(renderer.toJSON());
  expect(content).toContain('beta two');
  expect(content).not.toContain('stale alpha');
});

test('refreshing inside a theme keeps the user on that theme when the order changes', async () => {
  const focus = themeFixture({
    label: 'Focus',
    signature: 'sig-focus',
    members: [makeDigest({id: '1', text: 'deep work is valuable'})],
  });
  const garden = themeFixture({
    label: 'Garden',
    signature: 'sig-garden',
    members: [makeDigest({id: '2', text: 'tomato planting tips'})],
  });
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'deep work is valuable'}),
    makeDigest({id: '2', text: 'tomato planting tips'}),
  ]);
  // Mount sees Focus first; the refresh returns the two themes swapped.
  mockThemes.mockResolvedValueOnce([focus, garden]).mockResolvedValue([garden, focus]);
  const renderer = await render();
  await openTheme(renderer, 0);
  expect(textOf(renderer.toJSON())).toContain('deep work is valuable');

  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-refresh');

  // Focus is now at index 1, but the user stays on Focus by signature, not on the
  // theme that slid into the old index.
  const content = textOf(renderer.toJSON());
  expect(content).toContain('deep work is valuable');
  expect(content).not.toContain('tomato planting tips');
});

test('refreshing inside a theme that disappears returns to the Themes list', async () => {
  const focus = themeFixture({
    label: 'Focus',
    signature: 'sig-focus',
    members: [makeDigest({id: '1', text: 'deep work is valuable'})],
  });
  const garden = themeFixture({
    label: 'Garden',
    signature: 'sig-garden',
    members: [makeDigest({id: '2', text: 'tomato planting tips'})],
  });
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  // Mount has Focus; after the refresh Focus is gone.
  mockThemes.mockResolvedValueOnce([focus, garden]).mockResolvedValue([garden]);
  const renderer = await render();
  await openTheme(renderer, 0);

  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-refresh');

  // Focus vanished, so we land on the Themes index (its rows), not a theme page.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-controls'}),
  ).toHaveLength(0);
  expect(
    renderer.root.findByProps({testID: 'superdigest-theme-row-0'}),
  ).toBeTruthy();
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
  expect(content).toContain('handwritten');
  expect(content).toContain('a captured note');
  expect(content).toContain('Ideas');
});

test('import shows progress, pulls a backup, then reloads the list', async () => {
  mockAll.mockResolvedValueOnce([]);
  mockPickBackup.mockResolvedValue('/storage/emulated/0/EXPORT/digest.snbak');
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

  await tapImport(renderer);
  expect(textOf(renderer.toJSON())).toContain('Working...');

  await act(async () => {
    finishImport(1);
  });

  expect(mockImportBackup).toHaveBeenCalledWith(
    '/storage/emulated/0/EXPORT/digest.snbak',
  );
  expect(textOf(renderer.toJSON())).toContain('freshly imported');
});

test('cancelling the backup picker imports nothing', async () => {
  mockAll.mockResolvedValueOnce([]);
  mockPickBackup.mockResolvedValue(null);

  const renderer = await render();

  await tapImport(renderer);

  expect(mockImportBackup).not.toHaveBeenCalled();
  expect(textOf(renderer.toJSON())).not.toContain('Working...');
});

test('exports from the menu and shows where the file was written', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'a note', type: 'NOTE'})]);
  mockExport.mockResolvedValue('/sdcard/export/superdigest-export.json');
  const renderer = await render();

  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-export-json');

  expect(mockExport).toHaveBeenCalledWith(false);
  expect(textOf(renderer.toJSON())).toContain('/sdcard/export/superdigest-export.json');

  // The notice can be dismissed.
  await tap(renderer, 'superdigest-notice');
  expect(textOf(renderer.toJSON())).not.toContain('superdigest-export.json');
});

test('exports Markdown from the menu', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'a note', type: 'NOTE'})]);
  const renderer = await render();

  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-export-md');
  expect(mockExport).toHaveBeenCalledWith(true);
});

test('rediscover resurfaces older digests, opens one, and returns on Back', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'a note', type: 'NOTE'})]);
  mockRediscover.mockResolvedValue([
    makeDigest({id: 'old', text: 'an older idea', type: 'NOTE'}),
  ]);
  mockRelated.mockResolvedValue([]);
  const renderer = await render();

  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-rediscover');
  expect(mockRediscover).toHaveBeenCalled();
  expect(textOf(renderer.toJSON())).toContain('an older idea');

  // Opening one from the panel shows its detail.
  await tap(renderer, 'superdigest-card-old');
  expect(textOf(renderer.toJSON())).toContain('Explore connections');

  // Closing the detail returns to the rediscover panel, and Back leaves it.
  await tap(renderer, 'superdigest-detail-back');
  expect(textOf(renderer.toJSON())).toContain('an older idea');
  await tap(renderer, 'superdigest-rediscover-back');
  expect(textOf(renderer.toJSON())).toContain('a note');
});

test('the help tour opens on its own the first time and records being seen', async () => {
  mockHelpSeen.mockResolvedValue(false);
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'a note', type: 'NOTE'})]);
  const renderer = await render();

  expect(
    renderer.root.findAllByProps({testID: 'superdigest-help'}),
  ).not.toHaveLength(0);
  // The first-open check uses the plugin's own directory, so it resets on reinstall.
  expect(mockHelpSeen).toHaveBeenCalledWith('/plugin/dir');
  // Dismissing the tour (here by tapping outside it) records it as seen.
  await tap(renderer, 'superdigest-help-scrim');
  expect(mockMarkHelpSeen).toHaveBeenCalledWith('/plugin/dir');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-help'}),
  ).toHaveLength(0);
});

test('help can be reopened from the More menu', async () => {
  // Default mockHelpSeen is true, so it does not open on its own here.
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'a note', type: 'NOTE'})]);
  const renderer = await render();

  expect(
    renderer.root.findAllByProps({testID: 'superdigest-help'}),
  ).toHaveLength(0);
  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-menu-help');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-help'}),
  ).not.toHaveLength(0);
});

test('the More menu closes when tapping anywhere else', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'a note', type: 'NOTE'})]);
  const renderer = await render();

  await tap(renderer, 'superdigest-more');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-menu'}),
  ).not.toHaveLength(0);
  await tap(renderer, 'superdigest-menu-backdrop');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-menu'}),
  ).toHaveLength(0);
});

test('flashcards step through reveal and next, ending on the last card', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'a note', type: 'NOTE'})]);
  mockFlashcards.mockResolvedValue([
    {prompt: 'deep _____ matters', answer: 'work', source: 'Book p.1'},
    {prompt: 'rest _____ too', answer: 'helps', source: 'Book p.2'},
  ]);
  const renderer = await render();

  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-flashcards');
  expect(mockFlashcards).toHaveBeenCalled();
  expect(textOf(renderer.toJSON())).toContain('deep _____ matters');
  expect(textOf(renderer.toJSON())).toContain('Card 1 of 2');

  // Next appears only after revealing, so recall comes first.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-flashcard-next'}),
  ).toHaveLength(0);
  await tap(renderer, 'superdigest-flashcard-reveal');
  expect(textOf(renderer.toJSON())).toContain('work');

  // Next moves to the second card, hiding the answer again.
  await tap(renderer, 'superdigest-flashcard-next');
  expect(textOf(renderer.toJSON())).toContain('rest _____ too');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-flashcard-answer'}),
  ).toHaveLength(0);

  // Revealing the last card shows there is no next.
  await tap(renderer, 'superdigest-flashcard-reveal');
  expect(textOf(renderer.toJSON())).toContain('helps');
  expect(textOf(renderer.toJSON())).toContain('That is the last card.');

  await tap(renderer, 'superdigest-flashcards-back');
  expect(textOf(renderer.toJSON())).toContain('a note');
});

test('flashcards say so when there are none', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'a note', type: 'NOTE'})]);
  mockFlashcards.mockResolvedValue([]);
  const renderer = await render();

  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-flashcards');
  expect(textOf(renderer.toJSON())).toContain('No flashcards yet');
});

test('rediscover says so when there is nothing to resurface', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'a note', type: 'NOTE'})]);
  mockRediscover.mockResolvedValue([]);
  const renderer = await render();

  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-rediscover');
  expect(textOf(renderer.toJSON())).toContain('No digests to rediscover yet');
});

test('toggles between two-column and single-column reading', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'a note', type: 'NOTE'}),
  ]);
  const renderer = await render();

  // Starts in two columns, offering the switch to one.
  expect(textOf(renderer.toJSON())).toContain('Switch to one column');

  await tap(renderer, 'superdigest-columns');
  expect(textOf(renderer.toJSON())).toContain('Switch to two columns');

  await tap(renderer, 'superdigest-columns');
  expect(textOf(renderer.toJSON())).toContain('Switch to one column');
});

test('the browse list virtualizes, pairing digests into rows under each heading', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'first note', type: 'NOTE'}),
    makeDigest({id: '2', text: 'second note', type: 'NOTE'}),
    makeDigest({id: '3', text: 'third note', type: 'NOTE'}),
  ]);
  const renderer = await render();

  // The grid is a virtualized list fed flattened rows: a category heading,
  // then the three notes chunked two to a row for the two-column layout.
  const list = renderer.root
    .findAllByProps({testID: 'superdigest-grid'})
    .find(node => Array.isArray(node.props.data));
  const rows = list!.props.data;
  expect(rows).toHaveLength(3);
  expect(rows[0]).toMatchObject({kind: 'head', label: 'Notes (3)'});
  expect(rows[1].cells.map((digest: {id: string}) => digest.id)).toEqual([
    '1',
    '2',
  ]);
  expect(rows[2].cells.map((digest: {id: string}) => digest.id)).toEqual(['3']);
});

test('opening a digest keeps the browse list mounted so it holds its place', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'deep work is valuable', type: 'NOTE'}),
  ]);
  mockRelated.mockResolvedValue([]);
  const renderer = await render();

  expect(
    renderer.root.findAllByProps({testID: 'superdigest-grid'}),
  ).not.toHaveLength(0);

  // Open a digest: the detail is shown over the browse view.
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-card-1'}).props.onPress();
  });
  expect(textOf(renderer.toJSON())).toContain('Explore connections');

  // The browse list is still mounted underneath rather than replaced, so its
  // scroll position survives and returning needs no rebuild.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-grid'}),
  ).not.toHaveLength(0);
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

test('tapping a digest opens its detail, then its related panel, then back', async () => {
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
    renderer.root.findByProps({testID: 'superdigest-card-1'}).props.onPress();
  });
  expect(textOf(renderer.toJSON())).toContain('Explore connections');

  // Opening the source asks the host to open the digest's document.
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-open-source'}).props.onPress();
  });
  expect(mockOpenSource).toHaveBeenCalledWith(
    expect.objectContaining({id: '1'}),
  );

  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-see-related'})
      .props.onPress();
  });
  expect(textOf(renderer.toJSON())).toContain('Related to:');

  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-related-back'})
      .props.onPress();
  });
  // Back from related returns to the digest detail it was opened from.
  expect(textOf(renderer.toJSON())).toContain('Explore connections');

  // Back from detail returns to the browse list.
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-detail-back'}).props.onPress();
  });
  expect(textOf(renderer.toJSON())).toContain('deep work');
});

test('a theme tab shows its digests, and the Map tab opens the knowledge map', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'deep work is valuable'}),
  ]);
  mockThemes.mockResolvedValue([
    {
      label: '',
      keywords: ['deep'],
      summary: 'deep work is valuable',
      members: [makeDigest({id: '1', text: 'deep work is valuable'})],
    },
  ]);
  mockRelated.mockResolvedValue([]);

  const renderer = await render();

  // Open the Themes index; an empty cluster label falls back to "Theme".
  await tap(renderer, 'superdigest-tab-themes');
  expect(textOf(renderer.toJSON())).toContain('Theme');

  // Opening its row shows the theme's member full screen.
  await tap(renderer, 'superdigest-theme-row-0');
  expect(textOf(renderer.toJSON())).toContain('deep work is valuable');

  // The Map tab opens the knowledge map.
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-tab-map'}).props.onPress();
  });
  expect(textOf(renderer.toJSON())).toContain('Knowledge map');

  // The theme is a node in the map; tapping it reveals its digest.
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-tree-t0'}).props.onPress();
  });
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-tree-t0/d1'}),
  ).not.toHaveLength(0);

  // Tapping the digest opens it (the digest detail), on the first tap.
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-tree-t0/d1'}).props.onPress();
  });
  expect(textOf(renderer.toJSON())).toContain('Open source');
});

test('a theme opens from the Themes index, and Back returns to it', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'deep work is valuable'}),
  ]);
  mockThemes.mockResolvedValue([themeFixture({label: 'Focus'})]);
  const renderer = await render();

  await openTheme(renderer);
  // The theme page is shown.
  expect(textOf(renderer.toJSON())).toContain('deep work is valuable');

  // Back leaves the theme page and returns to the Themes index.
  await tap(renderer, 'superdigest-theme-back');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-filter'}),
  ).not.toHaveLength(0);
});

test('the map switches to the graph, and a graph theme opens that theme', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockThemes.mockResolvedValue([
    {
      label: 'Focus',
      keywords: ['focus'],
      summary: 'deep work is valuable',
      members: [makeDigest({id: '1', text: 'deep work is valuable'})],
    },
  ]);
  mockThemeGraph.mockResolvedValue({
    themes: [{label: 'Focus', size: 1, keywords: ['focus'], summary: 'deep work is valuable'}],
    links: [],
  });

  const renderer = await render();

  await tap(renderer, 'superdigest-tab-map');
  expect(textOf(renderer.toJSON())).toContain('Knowledge map');

  // Switch to the graph mode.
  await tap(renderer, 'superdigest-map-graph');
  expect(textOf(renderer.toJSON())).toContain('Knowledge graph');

  // Lay the graph surface out so its nodes render.
  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-graph-surface'})
      .props.onLayout({nativeEvent: {layout: {width: 800, height: 900}}});
  });

  // Switching back to the tree restores the tree view.
  await tap(renderer, 'superdigest-map-tree');
  expect(textOf(renderer.toJSON())).toContain('Knowledge map');

  // Back to the graph, tapping a theme node drills into its passages, and the
  // Open tab control from there navigates to that theme's tab.
  await tap(renderer, 'superdigest-map-graph');
  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-graph-surface'})
      .props.onLayout({nativeEvent: {layout: {width: 800, height: 900}}});
  });
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-graph-theme-0'}).props.onPress();
  });
  expect(renderer.root.findByProps({testID: 'superdigest-digestgraph'})).toBeTruthy();
  await tap(renderer, 'superdigest-digestgraph-opentab');
  expect(textOf(renderer.toJSON())).toContain('deep work is valuable');
});

test('the map charts a theme timeline, and a bar opens that theme', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work'})]);
  mockThemes.mockResolvedValue([
    {
      label: 'Focus',
      keywords: ['focus'],
      summary: 'deep work',
      members: [
        makeDigest({
          id: '1',
          text: 'deep work',
          createdAt: new Date(2024, 0, 1).getTime(),
        }),
      ],
      signature: 'focus',
      pinned: false,
      merged: false,
      custom: false,
      query: '',
      excludedIds: [],
    },
    {
      label: 'Health',
      keywords: ['health'],
      summary: 'sleep well',
      members: [
        makeDigest({
          id: '2',
          text: 'sleep well',
          createdAt: new Date(2025, 0, 1).getTime(),
        }),
      ],
      signature: 'health',
      pinned: false,
      merged: false,
      custom: false,
      query: '',
      excludedIds: [],
    },
  ]);

  const renderer = await render();
  await tap(renderer, 'superdigest-tab-map');
  await tap(renderer, 'superdigest-map-timeline');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-timeline'}),
  ).not.toHaveLength(0);

  // Tapping the first theme's bar opens its tab.
  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-timeline-0'})
      .props.onPress();
  });
  expect(textOf(renderer.toJSON())).toContain('deep work');
});

test('exports a research document from the menu', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'a note', type: 'NOTE'})]);
  const renderer = await render();

  await tap(renderer, 'superdigest-more');
  await tap(renderer, 'superdigest-export-research');
  expect(mockExportResearch).toHaveBeenCalled();
  expect(textOf(renderer.toJSON())).toContain('superdigest-research.md');
});

test('selecting the All tab returns to the grouped browse list', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'a plain note', type: 'NOTE'}),
  ]);
  mockThemes.mockResolvedValue([
    {
      label: 'Focus',
      keywords: ['deep'],
      summary: 'a theme summary',
      members: [makeDigest({id: '2', text: 'theme member only'})],
    },
  ]);

  const renderer = await render();
  await openTheme(renderer);
  expect(textOf(renderer.toJSON())).toContain('theme member only');

  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-tab-all'}).props.onPress();
  });
  const content = textOf(renderer.toJSON());
  expect(content).toContain('Notes (1)');
  expect(content).toContain('a plain note');
});

test('the clear button empties the query and returns to the browse list', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'kept note', type: 'NOTE'})]);
  mockSearch.mockResolvedValue([]);
  const renderer = await render();

  await type(renderer, 'zzz');
  expect(textOf(renderer.toJSON())).toContain('No matches');

  await tap(renderer, 'superdigest-search-clear');
  expect(textOf(renderer.toJSON())).toContain('kept note');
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

test('a theme page bolds its keyword in each digest, without the search underline', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'deep work is valuable'}),
  ]);
  mockThemes.mockResolvedValue([
    themeFixture({
      keywords: ['deep'],
      members: [makeDigest({id: '1', text: 'deep work is valuable'})],
    }),
  ]);
  const renderer = await render();
  await openTheme(renderer, 0);

  const bold = renderer.root.findAll(
    node =>
      String(node.type) === 'Text' &&
      node.props.children === 'deep' &&
      flatStyle(node.props.style).fontWeight === '700',
  );
  expect(bold).toHaveLength(1);
  // Theme keywords bold only; the underline is reserved for a live search match.
  expect(flatStyle(bold[0].props.style).textDecorationLine).toBeUndefined();
});

function themeFixture(overrides: Record<string, unknown>) {
  return {
    label: 'Focus',
    signature: 'sig-focus',
    pinned: false,
    merged: false,
    custom: false,
    query: '',
    excludedIds: [],
    keywords: ['focus'],
    summary: 'deep work is valuable',
    members: [makeDigest({id: '1', text: 'deep work is valuable'})],
    ...overrides,
  };
}

function setText(
  renderer: ReactTestRenderer.ReactTestRenderer,
  testID: string,
  text: string,
) {
  return act(async () => {
    renderer.root.findByProps({testID}).props.onChangeText(text);
  });
}

test('renaming a theme saves the custom name, then pinning floats it to the front', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockThemes
    .mockResolvedValueOnce([themeFixture({})])
    .mockResolvedValueOnce([themeFixture({label: 'My Focus'})])
    .mockResolvedValueOnce([themeFixture({label: 'My Focus', pinned: true})]);

  const renderer = await render();
  await openTheme(renderer);

  // Open the rename editor, type a new name, and save it.
  await tap(renderer, 'superdigest-theme-rename');
  await setText(renderer, 'superdigest-theme-name', 'My Focus');
  await tap(renderer, 'superdigest-theme-save');
  expect(mockRenameTheme).toHaveBeenCalledWith('sig-focus', 'My Focus');
  expect(textOf(renderer.toJSON())).toContain('My Focus');

  // Pin the theme; the control now reads Pinned.
  await tap(renderer, 'superdigest-theme-pin');
  expect(mockPinTheme).toHaveBeenCalledWith('sig-focus', true);
  expect(textOf(renderer.toJSON())).toContain('Pinned');
});

test('cancelling a rename keeps the old name, and a pinned theme can be unpinned', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockThemes
    .mockResolvedValueOnce([themeFixture({pinned: true})])
    .mockResolvedValueOnce([themeFixture({pinned: false})]);

  const renderer = await render();
  await openTheme(renderer);

  // Start a rename, type, then cancel: the name is unchanged and never saved.
  await tap(renderer, 'superdigest-theme-rename');
  await setText(renderer, 'superdigest-theme-name', 'Discarded');
  await tap(renderer, 'superdigest-theme-cancel');
  expect(mockRenameTheme).not.toHaveBeenCalled();
  expect(textOf(renderer.toJSON())).toContain('Focus');

  // The theme is pinned, so the control unpins it.
  await tap(renderer, 'superdigest-theme-pin');
  expect(mockPinTheme).toHaveBeenCalledWith('sig-focus', false);
});

test('selecting the All tab from a theme hides the theme controls', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockThemes.mockResolvedValue([themeFixture({})]);

  const renderer = await render();
  await openTheme(renderer);
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-controls'}),
  ).not.toHaveLength(0);

  // On the All tab there is no single theme, so no theme controls show.
  await tap(renderer, 'superdigest-tab-all');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-controls'}),
  ).toHaveLength(0);
});

test('pinning falls back to the All tab when the theme is gone after a reload', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockThemes
    .mockResolvedValueOnce([themeFixture({})])
    .mockResolvedValueOnce([]);

  const renderer = await render();
  await openTheme(renderer);

  await tap(renderer, 'superdigest-theme-pin');
  expect(mockPinTheme).toHaveBeenCalledWith('sig-focus', true);
  expect(textOf(renderer.toJSON())).toContain('All digests');
});

test('merging a theme folds in another, then the merged theme can be unmerged', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'deep work is valuable'}),
    makeDigest({id: '2', text: 'gardening in spring'}),
  ]);
  const focus = themeFixture({});
  const garden = themeFixture({label: 'Garden', signature: 'sig-garden'});
  const mergedView = themeFixture({
    label: 'Focus + Garden',
    signature: 'sig-focus',
    merged: true,
    custom: false,
    query: '',
    excludedIds: [],
  });
  mockThemes
    .mockResolvedValueOnce([focus, garden])
    .mockResolvedValueOnce([mergedView])
    .mockResolvedValueOnce([focus, garden]);

  const renderer = await render();
  await openTheme(renderer);

  // Open the merge picker and choose the other theme.
  await tap(renderer, 'superdigest-theme-merge');
  await tap(renderer, 'superdigest-theme-merge-sig-garden');
  expect(mockMergeThemes).toHaveBeenCalledWith('sig-focus', 'sig-garden');
  expect(textOf(renderer.toJSON())).toContain('Focus + Garden');

  // A merged theme offers Unmerge instead of Merge.
  await tap(renderer, 'superdigest-theme-unmerge');
  expect(mockUnmergeTheme).toHaveBeenCalledWith('sig-focus');
});

test('cancelling the merge picker returns to the theme controls', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'deep work is valuable'}),
    makeDigest({id: '2', text: 'gardening in spring'}),
  ]);
  mockThemes.mockResolvedValue([
    themeFixture({}),
    // An unlabelled theme falls back to "Theme" in the merge picker.
    themeFixture({label: '', signature: 'sig-garden'}),
  ]);

  const renderer = await render();
  await openTheme(renderer);

  await tap(renderer, 'superdigest-theme-merge');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-merge-list'}),
  ).not.toHaveLength(0);

  await tap(renderer, 'superdigest-theme-merge-cancel');
  expect(mockMergeThemes).not.toHaveBeenCalled();
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-merge'}),
  ).not.toHaveLength(0);
});

test('merging falls back to the All tab when the merged theme is gone after a reload', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'deep work is valuable'}),
    makeDigest({id: '2', text: 'gardening in spring'}),
  ]);
  mockThemes
    .mockResolvedValueOnce([
      themeFixture({}),
      themeFixture({label: 'Garden', signature: 'sig-garden'}),
    ])
    .mockResolvedValueOnce([]);

  // Merge from the second theme (its signature sorts after the first), which
  // also exercises picking the smaller signature as the merged identity.
  const renderer = await render();
  await openTheme(renderer, 1);
  await tap(renderer, 'superdigest-theme-merge');
  await tap(renderer, 'superdigest-theme-merge-sig-focus');
  expect(mockMergeThemes).toHaveBeenCalledWith('sig-garden', 'sig-focus');
  expect(textOf(renderer.toJSON())).toContain('All digests');
});

test('search results bold the matched term', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep learning works'})]);
  mockSearch.mockResolvedValue([
    {digest: makeDigest({id: '1', text: 'deep learning works'}), score: 2},
  ]);
  const renderer = await render();
  await type(renderer, 'deep');

  const bold = renderer.root.findAll(
    node => Boolean(node.props.style) && node.props.style.fontWeight === '700',
  );
  expect(bold.some(node => node.props.children === 'deep')).toBe(true);
});

test('search scope can be narrowed to the current theme and back', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'deep in theme'}),
    makeDigest({id: '2', text: 'deep outside'}),
  ]);
  mockThemes.mockResolvedValue([
    themeFixture({members: [makeDigest({id: '1', text: 'deep in theme'})]}),
  ]);
  mockSearch.mockResolvedValue([
    {digest: makeDigest({id: '1', text: 'deep in theme'}), score: 2},
    {digest: makeDigest({id: '2', text: 'deep outside'}), score: 1},
  ]);

  const renderer = await render();
  await openTheme(renderer);
  await type(renderer, 'deep');
  expect(textOf(renderer.toJSON())).toContain('deep outside');

  // Narrow to this theme: only the member result remains.
  await tap(renderer, 'superdigest-search-scope');
  let content = textOf(renderer.toJSON());
  expect(content).toContain('deep in theme');
  expect(content).not.toContain('deep outside');

  // Widen back to all themes: the outside result returns.
  await tap(renderer, 'superdigest-search-scope');
  content = textOf(renderer.toJSON());
  expect(content).toContain('deep outside');
});

test('a recent search is offered again and re-runs when tapped', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'the quick fox'})]);
  mockSearch.mockResolvedValue([
    {digest: makeDigest({id: '1', text: 'the quick fox'}), score: 2},
  ]);
  const renderer = await render();
  await type(renderer, 'fox');

  // Clear the box; the recent search is offered below it.
  await tap(renderer, 'superdigest-search-clear');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-recent'}),
  ).not.toHaveLength(0);

  mockSearch.mockClear();
  await tap(renderer, 'superdigest-recent-fox');
  expect(mockSearch).toHaveBeenCalledWith('fox');
});

test('rapid typing searches once after the debounce, not per keystroke', async () => {
  mockAll.mockResolvedValue([]);
  mockSearch.mockResolvedValue([]);
  const renderer = await render();
  const input = () => renderer.root.findByProps({testID: 'superdigest-search'});

  await act(async () => {
    input().props.onChangeText('f');
    input().props.onChangeText('fo');
    input().props.onChangeText('fox');
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
  });

  expect(mockSearch).toHaveBeenCalledTimes(1);
  expect(mockSearch).toHaveBeenCalledWith('fox');
});

test('creating a custom theme from the index opens it with custom controls', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  const custom = themeFixture({
    label: 'Reading list',
    signature: 'custom-1',
    custom: true,
    query: '',
    excludedIds: [],
    members: [],
  });
  mockThemes
    .mockResolvedValueOnce([]) // initial load on mount
    .mockResolvedValue([custom]); // after the theme is created

  const renderer = await render();
  await tap(renderer, 'superdigest-tab-themes');

  await tap(renderer, 'superdigest-theme-new');
  await setText(renderer, 'superdigest-theme-new-name', 'Reading list');
  await tap(renderer, 'superdigest-theme-new-save');
  expect(mockCreateCustomTheme).toHaveBeenCalledWith('Reading list');

  // The new theme opens, offering Delete (custom) and not Pin or Merge.
  const content = textOf(renderer.toJSON());
  expect(content).toContain('Reading list');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-delete'}),
  ).not.toHaveLength(0);
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-pin'}),
  ).toHaveLength(0);
});

test('a custom theme can be renamed and deleted from its page', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  const custom = themeFixture({
    label: 'Reading list',
    signature: 'custom-1',
    custom: true,
    query: '',
    excludedIds: [],
  });
  mockThemes.mockResolvedValue([custom]);

  const renderer = await render();
  await openTheme(renderer);

  // Rename routes to the custom-theme rename, keyed by the theme's id.
  await tap(renderer, 'superdigest-theme-rename');
  await setText(renderer, 'superdigest-theme-name', 'Later');
  await tap(renderer, 'superdigest-theme-save');
  expect(mockRenameCustomTheme).toHaveBeenCalledWith('custom-1', 'Later');
  expect(mockRenameTheme).not.toHaveBeenCalled();

  // Delete removes it and falls back to the Themes index.
  mockThemes.mockResolvedValue([]);
  await tap(renderer, 'superdigest-theme-delete');
  expect(mockDeleteCustomTheme).toHaveBeenCalledWith('custom-1');
});

test('a digest detail files an idea into a custom theme it is not yet in', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockRelated.mockResolvedValue([]);
  mockThemes.mockResolvedValue([
    themeFixture({
      label: 'Reading list',
      signature: 'custom-1',
      custom: true,
      query: '',
      excludedIds: [],
      members: [],
    }),
  ]);

  const renderer = await render();
  await tap(renderer, 'superdigest-card-1');

  await tap(renderer, 'superdigest-detail-theme-custom-1');
  expect(mockAddToCustomTheme).toHaveBeenCalledWith('custom-1', '1');
  expect(mockRemoveFromCustomTheme).not.toHaveBeenCalled();
});

test('a digest detail takes an idea out of the custom theme it is in', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockRelated.mockResolvedValue([]);
  mockThemes.mockResolvedValue([
    themeFixture({
      label: 'Reading list',
      signature: 'custom-1',
      custom: true,
      query: '',
      excludedIds: [],
      members: [makeDigest({id: '1', text: 'deep work is valuable'})],
    }),
  ]);

  const renderer = await render();
  await tap(renderer, 'superdigest-card-1');

  await tap(renderer, 'superdigest-detail-theme-custom-1');
  expect(mockRemoveFromCustomTheme).toHaveBeenCalledWith('custom-1', '1');
  expect(mockAddToCustomTheme).not.toHaveBeenCalled();
});

test('a digest detail can create a new theme with the idea already in it', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockRelated.mockResolvedValue([]);
  mockThemes.mockResolvedValue([]);

  const renderer = await render();
  await tap(renderer, 'superdigest-card-1');

  await tap(renderer, 'superdigest-detail-theme-new');
  await setText(renderer, 'superdigest-detail-theme-new-name', 'Reading');
  await tap(renderer, 'superdigest-detail-theme-new-save');
  // One atomic bridge call creates the theme with the idea already in it, so a
  // failed save cannot leave an orphan empty theme behind.
  expect(mockCreateCustomThemeWith).toHaveBeenCalledWith('Reading', '1');
  expect(mockCreateCustomTheme).not.toHaveBeenCalled();
  expect(mockAddToCustomTheme).not.toHaveBeenCalled();
});

test('the merge picker offers only automatic themes, never a custom one', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockThemes.mockResolvedValue([
    themeFixture({}), // automatic: sig-focus
    themeFixture({label: 'Garden', signature: 'sig-garden'}), // automatic
    themeFixture({label: 'Reading', signature: 'custom-1', custom: true}),
  ]);

  const renderer = await render();
  await openTheme(renderer); // opens the automatic sig-focus theme

  await tap(renderer, 'superdigest-theme-merge');
  // The other automatic theme is a destination; the custom theme is not.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-merge-sig-garden'}),
  ).not.toHaveLength(0);
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-merge-custom-1'}),
  ).toHaveLength(0);
});

test('an automatic theme beside only a custom theme offers no merge target', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockThemes.mockResolvedValue([
    themeFixture({}), // automatic
    themeFixture({label: 'Reading', signature: 'custom-1', custom: true}),
  ]);

  const renderer = await render();
  await openTheme(renderer);
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-merge'}),
  ).toHaveLength(0);
});

test('a membership edit keeps the user on the theme open behind the detail when the order changes', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: 'm1', text: 'alpha one'}),
    makeDigest({id: 'm2', text: 'beta two'}),
    makeDigest({id: 'm3', text: 'beta three'}),
  ]);
  mockRelated.mockResolvedValue([]);
  const beta2 = themeFixture({
    label: 'Beta',
    signature: 'custom-b',
    custom: true,
    query: '',
    excludedIds: [],
    members: [
      makeDigest({id: 'm2', text: 'beta two'}),
      makeDigest({id: 'm3', text: 'beta three'}),
    ],
  });
  const alpha1 = themeFixture({
    label: 'Alpha',
    signature: 'custom-a',
    custom: true,
    query: '',
    excludedIds: [],
    members: [makeDigest({id: 'm1', text: 'alpha one'})],
  });
  // After the edit the sizes swap, so the themes reorder: Beta is no longer first.
  const alpha2 = themeFixture({
    label: 'Alpha',
    signature: 'custom-a',
    custom: true,
    query: '',
    excludedIds: [],
    members: [
      makeDigest({id: 'm1', text: 'alpha one'}),
      makeDigest({id: 'm2', text: 'beta two'}),
    ],
  });
  const beta1 = themeFixture({
    label: 'Beta',
    signature: 'custom-b',
    custom: true,
    query: '',
    excludedIds: [],
    members: [makeDigest({id: 'm3', text: 'beta three'})],
  });
  mockThemes
    .mockResolvedValueOnce([beta2, alpha1]) // mount: Beta first (bigger)
    .mockResolvedValue([alpha2, beta1]); // after the move: Alpha first

  const renderer = await render();
  await openTheme(renderer, 0); // Beta, at theme-0

  // Open a Beta member and move it into Alpha.
  await tap(renderer, 'superdigest-card-m2');
  await tap(renderer, 'superdigest-detail-theme-custom-a');
  expect(mockAddToCustomTheme).toHaveBeenCalledWith('custom-a', 'm2');

  // Closing the detail still shows Beta (re-found by signature), not Alpha, even
  // though Beta is now at theme-1.
  await tap(renderer, 'superdigest-detail-back');
  const content = textOf(renderer.toJSON());
  expect(content).toContain('Beta');
  expect(content).toContain('beta three');
  expect(content).not.toContain('alpha one');
});

test('moving the last member out of an automatic theme falls back to the index, not a wrong theme', async () => {
  mockAll.mockResolvedValue([makeDigest({id: 'm1', text: 'focus member'})]);
  mockRelated.mockResolvedValue([]);
  const focus = themeFixture({
    label: 'Focus',
    signature: 'sig-focus',
    members: [makeDigest({id: 'm1', text: 'focus member'})],
  });
  const emptyReading = themeFixture({
    label: 'Reading',
    signature: 'custom-1',
    custom: true,
    query: '',
    excludedIds: [],
    members: [],
  });
  const filledReading = themeFixture({
    label: 'Reading',
    signature: 'custom-1',
    custom: true,
    query: '',
    excludedIds: [],
    members: [makeDigest({id: 'm1', text: 'focus member'})],
  });
  mockThemes
    // Mount: the custom theme sorts first, so Focus is at theme-1.
    .mockResolvedValueOnce([emptyReading, focus])
    // After the move the now-empty automatic Focus is gone.
    .mockResolvedValue([filledReading]);

  const renderer = await render();
  await openTheme(renderer, 1); // the automatic Focus theme

  // File its only member into the custom theme, emptying Focus.
  await tap(renderer, 'superdigest-card-m1');
  await tap(renderer, 'superdigest-detail-theme-custom-1');
  expect(mockAddToCustomTheme).toHaveBeenCalledWith('custom-1', 'm1');

  // Focus is gone, so closing the detail lands on the Themes index, not a stale
  // theme-1 that would now point elsewhere.
  await tap(renderer, 'superdigest-detail-back');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-filter'}),
  ).not.toHaveLength(0);
});

test('a search can be saved as a theme, which clears the search and opens it', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'gardening and soil'})]);
  mockSearch.mockResolvedValue([
    {digest: makeDigest({id: '1', text: 'gardening and soil'}), score: 1},
  ]);
  const saved = themeFixture({
    label: 'Gardens',
    signature: 'custom-s',
    custom: true,
    query: 'gardening',
    excludedIds: [],
    members: [makeDigest({id: '1', text: 'gardening and soil'})],
  });
  mockThemes
    .mockResolvedValueOnce([]) // mount
    .mockResolvedValue([saved]); // after the saved search is created

  const renderer = await render();
  await type(renderer, 'gardening');

  // The save box opens, takes a name, and creates the saved-search theme.
  await tap(renderer, 'superdigest-save-search');
  await setText(renderer, 'superdigest-save-search-name', 'Gardens');
  await tap(renderer, 'superdigest-save-search-save');
  expect(mockCreateSearchTheme).toHaveBeenCalledWith('Gardens', 'gardening');

  // The search box is cleared and the new theme is open.
  const content = textOf(renderer.toJSON());
  expect(content).toContain('Gardens');
  expect(
    renderer.root.findByProps({testID: 'superdigest-search'}).props.value,
  ).toBe('');
});

test('the save-search box can be cancelled without creating a theme', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'gardening and soil'})]);
  mockSearch.mockResolvedValue([
    {digest: makeDigest({id: '1', text: 'gardening and soil'}), score: 1},
  ]);

  const renderer = await render();
  await type(renderer, 'gardening');
  await tap(renderer, 'superdigest-save-search');
  await tap(renderer, 'superdigest-save-search-cancel');
  expect(mockCreateSearchTheme).not.toHaveBeenCalled();
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-save-search'}),
  ).not.toHaveLength(0);
});

test('a blank saved-search name creates nothing', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'gardening and soil'})]);
  mockSearch.mockResolvedValue([
    {digest: makeDigest({id: '1', text: 'gardening and soil'}), score: 1},
  ]);

  const renderer = await render();
  await type(renderer, 'gardening');
  await tap(renderer, 'superdigest-save-search');
  await setText(renderer, 'superdigest-save-search-name', '   ');
  await tap(renderer, 'superdigest-save-search-save');
  expect(mockCreateSearchTheme).not.toHaveBeenCalled();
});

test('a double tap on save creates the saved search only once', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'gardening and soil'})]);
  mockSearch.mockResolvedValue([
    {digest: makeDigest({id: '1', text: 'gardening and soil'}), score: 1},
  ]);
  // Hold the first save open so the second tap lands while it is still in flight.
  let release: (id: string) => void = () => {};
  mockCreateSearchTheme.mockReturnValue(
    new Promise<string>(resolve => {
      release = resolve;
    }),
  );

  const renderer = await render();
  await type(renderer, 'gardening');
  await tap(renderer, 'superdigest-save-search');
  await setText(renderer, 'superdigest-save-search-name', 'Gardens');

  await tap(renderer, 'superdigest-save-search-save');
  await tap(renderer, 'superdigest-save-search-save');
  expect(mockCreateSearchTheme).toHaveBeenCalledTimes(1);

  // Let the held save finish so nothing is left pending.
  await act(async () => {
    release('custom-s');
  });
});

test('a long press on a card opens the actions panel and files the idea in', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockThemes.mockResolvedValue([
    themeFixture({
      label: 'Reading list',
      signature: 'custom-1',
      custom: true,
      query: '',
      excludedIds: [],
      members: [],
    }),
  ]);

  const renderer = await render();
  // Long-press the browse card to open the actions panel.
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-card-1'}).props.onLongPress();
  });
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-actions'}),
  ).not.toHaveLength(0);

  await tap(renderer, 'superdigest-actions-theme-custom-1');
  expect(mockAddToCustomTheme).toHaveBeenCalledWith('custom-1', '1');

  // Done closes the panel.
  await tap(renderer, 'superdigest-actions-done');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-actions'}),
  ).toHaveLength(0);
});

test('tapping the actions backdrop closes it without a change', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockThemes.mockResolvedValue([
    themeFixture({
      label: 'Reading list',
      signature: 'custom-1',
      custom: true,
      query: '',
      excludedIds: [],
      members: [],
    }),
  ]);

  const renderer = await render();
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-card-1'}).props.onLongPress();
  });
  await tap(renderer, 'superdigest-actions-backdrop');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-actions'}),
  ).toHaveLength(0);
  expect(mockAddToCustomTheme).not.toHaveBeenCalled();
});

async function openActions(
  renderer: ReactTestRenderer.ReactTestRenderer,
  id: string,
) {
  await act(async () => {
    renderer.root
      .findByProps({testID: `superdigest-card-${id}`})
      .props.onLongPress();
  });
}

test('adding a keyword from the actions panel saves it', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockThemes.mockResolvedValue([]);
  const renderer = await render();
  await openActions(renderer, '1');

  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-actions-keyword-input'})
      .props.onChangeText('focus');
  });
  await tap(renderer, 'superdigest-actions-keyword-add');

  expect(mockAddKeyword).toHaveBeenCalledWith('1', 'focus');
});

test('removing a keyword from the actions panel saves the removal', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'deep work', keywords: ['focus']}),
  ]);
  mockThemes.mockResolvedValue([]);
  const renderer = await render();
  await openActions(renderer, '1');

  await tap(renderer, 'superdigest-actions-keyword-focus');

  expect(mockRemoveKeyword).toHaveBeenCalledWith('1', 'focus');
});

test('a failed keyword save shows a notice', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work'})]);
  mockThemes.mockResolvedValue([]);
  mockAddKeyword.mockReset().mockRejectedValue(new Error('no'));
  const renderer = await render();
  await openActions(renderer, '1');

  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-actions-keyword-input'})
      .props.onChangeText('focus');
  });
  await tap(renderer, 'superdigest-actions-keyword-add');

  expect(textOf(renderer.toJSON())).toContain("Couldn't save the keyword");
});

test('removing a digest offers an undo that restores it', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockThemes.mockResolvedValue([]);
  const renderer = await render();
  await openActions(renderer, '1');

  await tap(renderer, 'superdigest-actions-remove');

  expect(mockHideDigest).toHaveBeenCalledWith('1');
  // The panel closes and an Undo banner appears.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-actions'}),
  ).toHaveLength(0);
  expect(textOf(renderer.toJSON())).toContain('Removed from SuperDigest');

  await tap(renderer, 'superdigest-undo-action');

  expect(mockUnhideDigest).toHaveBeenCalledWith('1');
  // The banner clears once undone.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-undo'}),
  ).toHaveLength(0);
});

test('a failed removal shows a notice and offers no undo', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work'})]);
  mockThemes.mockResolvedValue([]);
  mockHideDigest.mockReset().mockRejectedValue(new Error('no'));
  const renderer = await render();
  await openActions(renderer, '1');

  await tap(renderer, 'superdigest-actions-remove');

  expect(textOf(renderer.toJSON())).toContain("Couldn't remove the digest");
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-undo'}),
  ).toHaveLength(0);
});

async function enterSelection(
  renderer: ReactTestRenderer.ReactTestRenderer,
  id: string,
) {
  await openActions(renderer, id);
  await tap(renderer, 'superdigest-actions-select-multiple');
}

function toggleCard(
  renderer: ReactTestRenderer.ReactTestRenderer,
  id: string,
) {
  return act(async () => {
    renderer.root.findByProps({testID: `superdigest-card-${id}`}).props.onPress();
  });
}

async function renderTwo() {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'deep work is valuable'}),
    makeDigest({id: '2', text: 'shallow work is common'}),
  ]);
  mockThemes.mockResolvedValue([]);
  return render();
}

test('selecting multiple seeds the bar and tapping cards adds and removes them', async () => {
  const renderer = await renderTwo();
  await enterSelection(renderer, '1');

  // The actions panel closed and the selection bar shows the seed digest.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-actions'}),
  ).toHaveLength(0);
  expect(textOf(renderer.toJSON())).toContain('1 selected');

  await toggleCard(renderer, '2');
  expect(textOf(renderer.toJSON())).toContain('2 selected');

  await toggleCard(renderer, '2');
  expect(textOf(renderer.toJSON())).toContain('1 selected');

  // Deselecting the last digest leaves the bar at zero with Apply disabled.
  await toggleCard(renderer, '1');
  expect(textOf(renderer.toJSON())).toContain('0 selected');
  expect(
    renderer.root.findByProps({testID: 'superdigest-selection-apply'}).props
      .disabled,
  ).toBe(true);
});

test('removing a single-digest selection reads in the singular', async () => {
  const renderer = await renderTwo();
  await enterSelection(renderer, '1');
  await tap(renderer, 'superdigest-selection-apply');

  await tap(renderer, 'superdigest-selection-remove');

  expect(mockHideDigests).toHaveBeenCalledWith(['1']);
  expect(textOf(renderer.toJSON())).toContain('Removed 1 digest.');
});

test('a failed bulk restore shows a notice', async () => {
  const renderer = await renderTwo();
  await enterSelection(renderer, '1');
  await toggleCard(renderer, '2');
  await tap(renderer, 'superdigest-selection-apply');
  await tap(renderer, 'superdigest-selection-remove');
  mockUnhideDigests.mockReset().mockRejectedValue(new Error('no'));

  await tap(renderer, 'superdigest-undo-action');

  expect(textOf(renderer.toJSON())).toContain("Couldn't restore the digests");
});

test('a keyword applied from the selection panel tags the whole selection', async () => {
  const renderer = await renderTwo();
  await enterSelection(renderer, '1');
  await toggleCard(renderer, '2');
  await tap(renderer, 'superdigest-selection-apply');

  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-selection-keyword-input'})
      .props.onChangeText('focus');
  });
  await tap(renderer, 'superdigest-selection-keyword-add');

  expect(mockAddKeywordToMany).toHaveBeenCalledWith(['1', '2'], 'focus');
  // The selection clears once the action lands.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-selection-bar'}),
  ).toHaveLength(0);
});

test('filing the selection into an existing theme saves it in one call', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: '1', text: 'deep work'}),
    makeDigest({id: '2', text: 'shallow work'}),
  ]);
  mockThemes.mockResolvedValue([
    themeFixture({
      label: 'Keepers',
      signature: 'custom-1',
      custom: true,
      query: '',
      excludedIds: [],
      members: [],
    }),
  ]);
  const renderer = await render();
  await enterSelection(renderer, '1');
  await toggleCard(renderer, '2');
  await tap(renderer, 'superdigest-selection-apply');

  await tap(renderer, 'superdigest-selection-theme-custom-1');

  expect(mockAddManyToCustomTheme).toHaveBeenCalledWith('custom-1', ['1', '2']);
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-selection-bar'}),
  ).toHaveLength(0);
});

test('filing the selection into a new theme creates it with every member', async () => {
  const renderer = await renderTwo();
  await enterSelection(renderer, '1');
  await toggleCard(renderer, '2');
  await tap(renderer, 'superdigest-selection-apply');

  await tap(renderer, 'superdigest-selection-theme-new');
  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-selection-theme-new-name'})
      .props.onChangeText('Keepers');
  });
  await tap(renderer, 'superdigest-selection-theme-new-save');

  expect(mockCreateCustomThemeWithMany).toHaveBeenCalledWith('Keepers', [
    '1',
    '2',
  ]);
});

test('removing the selection offers one undo that restores them all', async () => {
  const renderer = await renderTwo();
  await enterSelection(renderer, '1');
  await toggleCard(renderer, '2');
  await tap(renderer, 'superdigest-selection-apply');

  await tap(renderer, 'superdigest-selection-remove');

  expect(mockHideDigests).toHaveBeenCalledWith(['1', '2']);
  expect(textOf(renderer.toJSON())).toContain('Removed 2 digests.');

  await tap(renderer, 'superdigest-undo-action');
  expect(mockUnhideDigests).toHaveBeenCalledWith(['1', '2']);
});

test('Cancel leaves selection mode without a change', async () => {
  const renderer = await renderTwo();
  await enterSelection(renderer, '1');

  await tap(renderer, 'superdigest-selection-cancel');

  expect(
    renderer.root.findAllByProps({testID: 'superdigest-selection-bar'}),
  ).toHaveLength(0);
  expect(mockHideDigests).not.toHaveBeenCalled();
});

test('a failed bulk keyword shows a notice and keeps the selection', async () => {
  const renderer = await renderTwo();
  mockAddKeywordToMany.mockReset().mockRejectedValue(new Error('no'));
  await enterSelection(renderer, '1');
  await tap(renderer, 'superdigest-selection-apply');

  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-selection-keyword-input'})
      .props.onChangeText('focus');
  });
  await tap(renderer, 'superdigest-selection-keyword-add');

  expect(textOf(renderer.toJSON())).toContain("Couldn't save the keyword");
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-selection-bar'}),
  ).not.toHaveLength(0);
});

test('a saved-search chip shows on a matching digest and excluding it removes the match', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'gardening and soil'})]);
  mockRelated.mockResolvedValue([]);
  mockThemes.mockResolvedValue([
    themeFixture({
      label: 'Gardens',
      signature: 'custom-s',
      custom: true,
      query: 'gardening',
      excludedIds: [],
      members: [makeDigest({id: '1', text: 'gardening and soil'})],
    }),
  ]);

  const renderer = await render();
  await tap(renderer, 'superdigest-card-1');

  // The digest matches the saved search, so its chip is shown; tapping it
  // excludes the digest (a remove, routed to the saved-search exclusion).
  await tap(renderer, 'superdigest-detail-theme-custom-s');
  expect(mockRemoveFromCustomTheme).toHaveBeenCalledWith('custom-s', '1');
  expect(mockAddToCustomTheme).not.toHaveBeenCalled();
});

test('a saved-search theme the digest does not match offers no chip to add it', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockRelated.mockResolvedValue([]);
  mockThemes.mockResolvedValue([
    themeFixture({
      label: 'Gardens',
      signature: 'custom-s',
      custom: true,
      query: 'gardening',
      excludedIds: [],
      members: [], // this digest is not a match
    }),
  ]);

  const renderer = await render();
  await tap(renderer, 'superdigest-card-1');
  // A saved-search theme is query-defined, so there is no chip to hand-add to it.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-detail-theme-custom-s'}),
  ).toHaveLength(0);
});

test('creating a custom theme that does not come back falls to the Themes index', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work'})]);
  mockThemes
    .mockResolvedValueOnce([]) // mount
    .mockResolvedValue([]); // the new theme does not appear in the reload

  const renderer = await render();
  await tap(renderer, 'superdigest-tab-themes');
  await tap(renderer, 'superdigest-theme-new');
  await setText(renderer, 'superdigest-theme-new-name', 'Reading');
  await tap(renderer, 'superdigest-theme-new-save');

  // With nothing to open, it stays on the Themes index rather than a wrong page.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-filter'}),
  ).not.toHaveLength(0);
});

test('a saved search that does not come back falls to the Themes index', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'gardening and soil'})]);
  mockSearch.mockResolvedValue([
    {digest: makeDigest({id: '1', text: 'gardening and soil'}), score: 1},
  ]);
  mockThemes
    .mockResolvedValueOnce([]) // mount
    .mockResolvedValue([]); // the saved search does not appear in the reload

  const renderer = await render();
  await type(renderer, 'gardening');
  await tap(renderer, 'superdigest-save-search');
  await setText(renderer, 'superdigest-save-search-name', 'Gardens');
  await tap(renderer, 'superdigest-save-search-save');

  expect(mockCreateSearchTheme).toHaveBeenCalledWith('Gardens', 'gardening');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-filter'}),
  ).not.toHaveLength(0);
});

test('a custom theme with no name shows a chip labelled "Theme"', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockThemes.mockResolvedValue([
    themeFixture({
      label: '',
      signature: 'custom-1',
      custom: true,
      query: '',
      excludedIds: [],
      members: [],
    }),
  ]);

  const renderer = await render();
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-card-1'}).props.onLongPress();
  });
  // A nameless theme still renders its chip, falling back to the "Theme" label.
  expect(
    renderer.root.findAllByProps({
      testID: 'superdigest-actions-theme-custom-1',
    }),
  ).not.toHaveLength(0);
  expect(textOf(renderer.toJSON())).toContain('Theme');
});

test('a failed theme save shows a notice rather than a silent change', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'deep work is valuable'})]);
  mockThemes.mockResolvedValue([
    themeFixture({
      label: 'Reading',
      signature: 'custom-1',
      custom: true,
      query: '',
      excludedIds: [],
      members: [],
    }),
  ]);
  // The bridge rejects (and rolls back) when the atomic write fails.
  mockDeleteCustomTheme
    .mockReset()
    .mockRejectedValue(new Error('E_PERSIST_CUSTOM_THEMES'));

  const renderer = await render();
  await openTheme(renderer);
  await tap(renderer, 'superdigest-theme-delete');

  expect(textOf(renderer.toJSON())).toContain("Couldn't save your themes");
});

test('an excluded saved-search digest can be added back from the detail', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'gardening and soil'})]);
  mockRelated.mockResolvedValue([]);
  mockThemes.mockResolvedValue([
    themeFixture({
      label: 'Gardens',
      signature: 'custom-s',
      custom: true,
      query: 'gardening',
      members: [], // excluded, so not a current match
      excludedIds: ['1'],
    }),
  ]);

  const renderer = await render();
  await tap(renderer, 'superdigest-card-1');

  // The excluded digest still shows the saved-search chip; tapping it adds it back
  // (a no-op exclusion is cleared), rather than there being no way to undo.
  await tap(renderer, 'superdigest-detail-theme-custom-s');
  expect(mockAddToCustomTheme).toHaveBeenCalledWith('custom-s', '1');
  expect(mockRemoveFromCustomTheme).not.toHaveBeenCalled();
});

test('Save as theme is offered only when the search spans all digests', async () => {
  mockAll.mockResolvedValue([
    makeDigest({id: 'in', text: 'alpha inside'}),
    makeDigest({id: 'out', text: 'alpha outside'}),
  ]);
  mockThemes.mockResolvedValue([
    themeFixture({
      label: 'Focus',
      signature: 'sig-focus',
      members: [makeDigest({id: 'in', text: 'alpha inside'})],
    }),
  ]);
  mockSearch.mockResolvedValue([
    {digest: makeDigest({id: 'in', text: 'alpha inside'}), score: 1},
    {digest: makeDigest({id: 'out', text: 'alpha outside'}), score: 1},
  ]);

  const renderer = await render();
  await openTheme(renderer); // open the automatic Focus theme
  await type(renderer, 'alpha');

  // All-themes scope (the default): what is shown is every match, so Save is safe.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-save-search'}),
  ).not.toHaveLength(0);

  // Narrowed to this theme, the shown matches are a subset a bare query cannot
  // reproduce, so Save is withdrawn rather than silently broadening the theme.
  await tap(renderer, 'superdigest-search-scope');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-save-search'}),
  ).toHaveLength(0);
});

test('a failed saved-search save keeps the query and name for a retry', async () => {
  mockAll.mockResolvedValue([makeDigest({id: '1', text: 'gardening and soil'})]);
  mockSearch.mockResolvedValue([
    {digest: makeDigest({id: '1', text: 'gardening and soil'}), score: 1},
  ]);
  mockCreateSearchTheme
    .mockReset()
    .mockRejectedValue(new Error('E_PERSIST_CUSTOM_THEMES'));

  const renderer = await render();
  await type(renderer, 'gardening');
  await tap(renderer, 'superdigest-save-search');
  await setText(renderer, 'superdigest-save-search-name', 'Gardens');
  await tap(renderer, 'superdigest-save-search-save');

  // The failure is shown, and nothing is thrown away: the query still stands, its
  // results are still on screen, and the name box stays open holding "Gardens".
  expect(textOf(renderer.toJSON())).toContain("Couldn't save your themes");
  expect(
    renderer.root.findByProps({testID: 'superdigest-search'}).props.value,
  ).toBe('gardening');
  const nameBox = renderer.root.findByProps({
    testID: 'superdigest-save-search-name',
  });
  expect(nameBox.props.value).toBe('Gardens');
});

describe('the Themes shown slider', () => {
  const makeThemes = (count: number) =>
    Array.from({length: count}, (_, i) =>
      themeFixture({
        label: `Theme ${i}`,
        signature: `s${i}`,
        members: [makeDigest({id: `${i}`, text: `passage ${i}`})],
      }),
    );
  const graphOf = (count: number) => ({
    themes: Array.from({length: count}, (_, i) => ({
      label: `Theme ${i}`,
      size: 1,
      keywords: [],
      summary: '',
    })),
    links: [],
  });
  type Renderer = Awaited<ReturnType<typeof render>>;
  const has = (renderer: Renderer, testID: string) =>
    renderer.root.findAllByProps({testID}).length > 0;
  const layout = (renderer: Renderer, testID: string, width: number) =>
    act(async () => {
      renderer.root
        .findByProps({testID})
        .props.onLayout({nativeEvent: {layout: {width, height: 900}}});
    });
  // The track is one 10pt step per stop plus the 24pt thumb.
  const slideTo = async (renderer: Renderer, stop: number, total: number) => {
    await layout(renderer, 'superdigest-theme-slider', (total - 3) * 10 + 24);
    const x = 12 + (stop - 3) * 10;
    for (const handler of ['onResponderGrant', 'onResponderRelease']) {
      await act(async () => {
        renderer.root
          .findByProps({testID: 'superdigest-theme-slider'})
          .props[handler]({nativeEvent: {locationX: x, pageX: 200 + x}});
      });
    }
  };

  beforeEach(() => {
    mockAll.mockResolvedValue([makeDigest({id: '0', text: 'passage 0'})]);
  });

  test('is shared by the tree and graph, and steps aside in a drill-down', async () => {
    mockThemes.mockResolvedValue(makeThemes(20));
    mockThemeGraph.mockResolvedValue(graphOf(15));
    const renderer = await render();
    await tap(renderer, 'superdigest-tab-map');
    expect(textOf(renderer.toJSON())).toContain('Themes shown: 15 of 15');

    await slideTo(renderer, 5, 15);
    expect(has(renderer, 'superdigest-tree-t4')).toBe(true);
    expect(has(renderer, 'superdigest-tree-t5')).toBe(false);

    await tap(renderer, 'superdigest-map-graph');
    await layout(renderer, 'superdigest-graph-surface', 800);
    expect(textOf(renderer.toJSON())).toContain('Themes shown: 5 of 15');
    expect(has(renderer, 'superdigest-graph-theme-4')).toBe(true);
    expect(has(renderer, 'superdigest-graph-theme-5')).toBe(false);

    await tap(renderer, 'superdigest-graph-theme-0');
    expect(has(renderer, 'superdigest-theme-slider')).toBe(false);
    await tap(renderer, 'superdigest-digestgraph-back');
    expect(textOf(renderer.toJSON())).toContain('Themes shown: 5 of 15');

    await tap(renderer, 'superdigest-map-timeline');
    expect(has(renderer, 'superdigest-theme-slider')).toBe(false);
    expect(has(renderer, 'superdigest-timeline-19')).toBe(true);
  });

  test('a refresh with the graph open redraws it to match the count', async () => {
    mockThemes.mockResolvedValue(makeThemes(6));
    mockThemeGraph.mockResolvedValue(graphOf(6));
    const renderer = await render();
    await tap(renderer, 'superdigest-tab-map');
    await tap(renderer, 'superdigest-map-graph');
    await layout(renderer, 'superdigest-graph-surface', 800);
    expect(has(renderer, 'superdigest-graph-theme-8')).toBe(false);

    mockThemes.mockResolvedValue(makeThemes(9));
    mockThemeGraph.mockResolvedValue(graphOf(9));
    await tap(renderer, 'superdigest-more');
    await tap(renderer, 'superdigest-refresh');
    expect(textOf(renderer.toJSON())).toContain('Themes shown: 9 of 9');
    expect(has(renderer, 'superdigest-graph-theme-8')).toBe(true);
  });

  test('follows the available count until a limit is chosen, then keeps it', async () => {
    mockThemes.mockResolvedValue(makeThemes(6));
    const renderer = await render();
    await tap(renderer, 'superdigest-tab-map');
    expect(textOf(renderer.toJSON())).toContain('Themes shown: 6 of 6');

    const reload = async (count: number) => {
      mockThemes.mockResolvedValue(makeThemes(count));
      await tap(renderer, 'superdigest-more');
      await tap(renderer, 'superdigest-refresh');
    };
    await reload(9);
    expect(textOf(renderer.toJSON())).toContain('Themes shown: 9 of 9');

    await slideTo(renderer, 4, 9);
    await reload(12);
    expect(textOf(renderer.toJSON())).toContain('Themes shown: 4 of 12');

    // Back at the top stop it means "all" again.
    await slideTo(renderer, 12, 12);
    await reload(14);
    expect(textOf(renderer.toJSON())).toContain('Themes shown: 14 of 14');
  });
});
