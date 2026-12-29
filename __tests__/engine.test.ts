const mockAddListener = jest.fn();
const mockRemove = jest.fn();
const mockGetStatus = jest.fn();
const mockRefresh = jest.fn();
const mockImportBackup = jest.fn();
const mockAll = jest.fn();
const mockRediscover = jest.fn();
const mockFlashcards = jest.fn();
const mockSearch = jest.fn();
const mockRelated = jest.fn();

jest.mock('react-native', () => ({
  NativeModules: {
    SuperDigestEngine: {
      getStatus: () => mockGetStatus(),
      refresh: () => mockRefresh(),
      importBackup: (path: string) => mockImportBackup(path),
      all: () => mockAll(),
      rediscover: (count: number) => mockRediscover(count),
      flashcards: (count: number) => mockFlashcards(count),
      search: (query: string, limit: number) => mockSearch(query, limit),
      related: (id: string, limit: number) => mockRelated(id, limit),
      map: () => mockMap(),
      themes: () => mockThemes(),
      themeGraph: () => mockThemeGraph(),
      decideLink: (a: string, b: string, approve: boolean) =>
        mockDecideLink(a, b, approve),
      setLinkType: (a: string, b: string, type: string) =>
        mockSetLinkType(a, b, type),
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
      export: (asMarkdown: boolean) => mockExport(asMarkdown),
      exportResearch: () => mockExportResearch(),
      helpSeen: (dir: string | null) => mockHelpSeen(dir),
      markHelpSeen: (dir: string | null) => mockMarkHelpSeen(dir),
      addListener: () => {},
      removeListeners: () => {},
    },
  },
  NativeEventEmitter: class {
    addListener(event: string, cb: (value: unknown) => void) {
      return mockAddListener(event, cb);
    }
  },
}));

const mockMap = jest.fn();
const mockThemes = jest.fn();
const mockThemeGraph = jest.fn();
const mockDecideLink = jest.fn();
const mockSetLinkType = jest.fn();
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

import {
  DEFAULT_FLASHCARDS,
  DEFAULT_RELATED_LIMIT,
  DEFAULT_REDISCOVER,
  DEFAULT_SEARCH_LIMIT,
  Digest,
  engine,
} from '../src/native/engine';

function makeDigest(id: string): Digest {
  return {
    id,
    text: 'text',
    comment: '',
    provenance: {type: 'NOTE', path: 'Note/a.note', page: null, documentName: 'a'},
    createdAt: 0,
    modifiedAt: 0,
    hasHandwriting: false,
    keywords: [],
  };
}

beforeEach(() => {
  [
    mockGetStatus,
    mockRefresh,
    mockImportBackup,
    mockAll,
    mockRediscover,
    mockFlashcards,
    mockSearch,
    mockRelated,
    mockMap,
    mockThemes,
    mockThemeGraph,
    mockDecideLink,
    mockSetLinkType,
    mockRenameTheme,
    mockPinTheme,
    mockMergeThemes,
    mockUnmergeTheme,
    mockCreateCustomTheme,
    mockCreateCustomThemeWith,
    mockCreateSearchTheme,
    mockRenameCustomTheme,
    mockDeleteCustomTheme,
    mockAddToCustomTheme,
    mockRemoveFromCustomTheme,
    mockHideDigest,
    mockUnhideDigest,
    mockHideDigests,
    mockUnhideDigests,
    mockAddKeyword,
    mockRemoveKeyword,
    mockAddKeywordToMany,
    mockAddManyToCustomTheme,
    mockCreateCustomThemeWithMany,
    mockExport,
    mockExportResearch,
    mockHelpSeen,
    mockMarkHelpSeen,
    mockAddListener,
    mockRemove,
  ].forEach(m => m.mockReset());
});

test('getStatus forwards to the native module', async () => {
  mockGetStatus.mockResolvedValue({version: 1, digestCount: 0});
  await expect(engine.getStatus()).resolves.toEqual({version: 1, digestCount: 0});
});

test('importBackup forwards the path and returns the count', async () => {
  mockImportBackup.mockResolvedValue(3);
  await expect(engine.importBackup('/EXPORT/digest.snbak')).resolves.toBe(3);
  expect(mockImportBackup).toHaveBeenCalledWith('/EXPORT/digest.snbak');
});

test('refresh reads the live collection and returns the count', async () => {
  mockRefresh.mockResolvedValue(12);
  await expect(engine.refresh()).resolves.toBe(12);
  expect(mockRefresh).toHaveBeenCalledTimes(1);
});

test('all forwards to the native module', async () => {
  mockAll.mockResolvedValue([]);
  await expect(engine.all()).resolves.toEqual([]);
});

test('rediscover forwards the default count', async () => {
  mockRediscover.mockResolvedValue([]);
  await engine.rediscover();
  expect(mockRediscover).toHaveBeenCalledWith(DEFAULT_REDISCOVER);
});

test('flashcards forwards the default count', async () => {
  mockFlashcards.mockResolvedValue([]);
  await engine.flashcards();
  expect(mockFlashcards).toHaveBeenCalledWith(DEFAULT_FLASHCARDS);
});

test('search forwards the query with the default limit', async () => {
  mockSearch.mockResolvedValue([]);
  await engine.search('fox');
  expect(mockSearch).toHaveBeenCalledWith('fox', DEFAULT_SEARCH_LIMIT);
});

test('search passes an explicit limit', async () => {
  mockSearch.mockResolvedValue([]);
  await engine.search('fox', 5);
  expect(mockSearch).toHaveBeenCalledWith('fox', 5);
});

test('related forwards the digest id with the default limit', async () => {
  mockRelated.mockResolvedValue([]);
  await engine.related(makeDigest('kb-1'));
  expect(mockRelated).toHaveBeenCalledWith('kb-1', DEFAULT_RELATED_LIMIT);
});

test('related passes an explicit limit', async () => {
  mockRelated.mockResolvedValue([]);
  await engine.related(makeDigest('kb-1'), 3);
  expect(mockRelated).toHaveBeenCalledWith('kb-1', 3);
});

test('map forwards to the native module', async () => {
  mockMap.mockResolvedValue([]);
  await expect(engine.map()).resolves.toEqual([]);
});

test('themes forwards to the native module', async () => {
  mockThemes.mockResolvedValue([]);
  await expect(engine.themes()).resolves.toEqual([]);
});

test('renameTheme forwards the signature and name', async () => {
  mockRenameTheme.mockResolvedValue(undefined);
  await engine.renameTheme('sig', 'My theme');
  expect(mockRenameTheme).toHaveBeenCalledWith('sig', 'My theme');
});

test('pinTheme forwards the signature and pin flag', async () => {
  mockPinTheme.mockResolvedValue(undefined);
  await engine.pinTheme('sig', true);
  expect(mockPinTheme).toHaveBeenCalledWith('sig', true);
});

test('mergeThemes forwards both signatures', async () => {
  mockMergeThemes.mockResolvedValue(undefined);
  await engine.mergeThemes('a', 'b');
  expect(mockMergeThemes).toHaveBeenCalledWith('a', 'b');
});

test('unmergeTheme forwards the signature', async () => {
  mockUnmergeTheme.mockResolvedValue(undefined);
  await engine.unmergeTheme('a');
  expect(mockUnmergeTheme).toHaveBeenCalledWith('a');
});

test('themeGraph forwards to the native module', async () => {
  mockThemeGraph.mockResolvedValue({themes: [], links: []});
  await expect(engine.themeGraph()).resolves.toEqual({themes: [], links: []});
});

test('createCustomTheme forwards the name and returns the new id', async () => {
  mockCreateCustomTheme.mockResolvedValue('custom-1');
  await expect(engine.createCustomTheme('Research')).resolves.toBe('custom-1');
  expect(mockCreateCustomTheme).toHaveBeenCalledWith('Research');
});

test('createCustomThemeWith forwards the name and digest id and returns the new id', async () => {
  mockCreateCustomThemeWith.mockResolvedValue('custom-1');
  await expect(engine.createCustomThemeWith('Reading', 'kb-9')).resolves.toBe(
    'custom-1',
  );
  expect(mockCreateCustomThemeWith).toHaveBeenCalledWith('Reading', 'kb-9');
});

test('createSearchTheme forwards the name and query and returns the new id', async () => {
  mockCreateSearchTheme.mockResolvedValue('custom-s');
  await expect(engine.createSearchTheme('Gardens', 'gardening')).resolves.toBe(
    'custom-s',
  );
  expect(mockCreateSearchTheme).toHaveBeenCalledWith('Gardens', 'gardening');
});

test('renameCustomTheme forwards the id and name', async () => {
  mockRenameCustomTheme.mockResolvedValue(undefined);
  await engine.renameCustomTheme('custom-1', 'New');
  expect(mockRenameCustomTheme).toHaveBeenCalledWith('custom-1', 'New');
});

test('deleteCustomTheme forwards the id', async () => {
  mockDeleteCustomTheme.mockResolvedValue(undefined);
  await engine.deleteCustomTheme('custom-1');
  expect(mockDeleteCustomTheme).toHaveBeenCalledWith('custom-1');
});

test('addToCustomTheme forwards the theme and digest ids', async () => {
  mockAddToCustomTheme.mockResolvedValue(undefined);
  await engine.addToCustomTheme('custom-1', 'kb-9');
  expect(mockAddToCustomTheme).toHaveBeenCalledWith('custom-1', 'kb-9');
});

test('removeFromCustomTheme forwards the theme and digest ids', async () => {
  mockRemoveFromCustomTheme.mockResolvedValue(undefined);
  await engine.removeFromCustomTheme('custom-1', 'kb-9');
  expect(mockRemoveFromCustomTheme).toHaveBeenCalledWith('custom-1', 'kb-9');
});

test('hideDigest forwards the digest id', async () => {
  mockHideDigest.mockResolvedValue(undefined);
  await engine.hideDigest('kb-9');
  expect(mockHideDigest).toHaveBeenCalledWith('kb-9');
});

test('unhideDigest forwards the digest id', async () => {
  mockUnhideDigest.mockResolvedValue(undefined);
  await engine.unhideDigest('kb-9');
  expect(mockUnhideDigest).toHaveBeenCalledWith('kb-9');
});

test('addKeyword forwards the digest id and keyword', async () => {
  mockAddKeyword.mockResolvedValue(undefined);
  await engine.addKeyword('kb-9', 'focus');
  expect(mockAddKeyword).toHaveBeenCalledWith('kb-9', 'focus');
});

test('removeKeyword forwards the digest id and keyword', async () => {
  mockRemoveKeyword.mockResolvedValue(undefined);
  await engine.removeKeyword('kb-9', 'focus');
  expect(mockRemoveKeyword).toHaveBeenCalledWith('kb-9', 'focus');
});

test('hideDigests forwards the whole selection of ids', async () => {
  mockHideDigests.mockResolvedValue(undefined);
  await engine.hideDigests(['kb-9', 'kb-3']);
  expect(mockHideDigests).toHaveBeenCalledWith(['kb-9', 'kb-3']);
});

test('unhideDigests forwards the whole selection of ids', async () => {
  mockUnhideDigests.mockResolvedValue(undefined);
  await engine.unhideDigests(['kb-9', 'kb-3']);
  expect(mockUnhideDigests).toHaveBeenCalledWith(['kb-9', 'kb-3']);
});

test('addKeywordToMany forwards the ids and keyword', async () => {
  mockAddKeywordToMany.mockResolvedValue(undefined);
  await engine.addKeywordToMany(['kb-9', 'kb-3'], 'focus');
  expect(mockAddKeywordToMany).toHaveBeenCalledWith(['kb-9', 'kb-3'], 'focus');
});

test('addManyToCustomTheme forwards the theme id and digest ids', async () => {
  mockAddManyToCustomTheme.mockResolvedValue(undefined);
  await engine.addManyToCustomTheme('custom-1', ['kb-9', 'kb-3']);
  expect(mockAddManyToCustomTheme).toHaveBeenCalledWith('custom-1', [
    'kb-9',
    'kb-3',
  ]);
});

test('createCustomThemeWithMany forwards the name and ids and returns the id', async () => {
  mockCreateCustomThemeWithMany.mockResolvedValue('custom-7');
  await expect(
    engine.createCustomThemeWithMany('Keepers', ['kb-9', 'kb-3']),
  ).resolves.toBe('custom-7');
  expect(mockCreateCustomThemeWithMany).toHaveBeenCalledWith('Keepers', [
    'kb-9',
    'kb-3',
  ]);
});

test('approveLink decides the link as confirmed', async () => {
  mockDecideLink.mockResolvedValue(undefined);
  await engine.approveLink('a', 'b');
  expect(mockDecideLink).toHaveBeenCalledWith('a', 'b', true);
});

test('rejectLink decides the link as dismissed', async () => {
  mockDecideLink.mockResolvedValue(undefined);
  await engine.rejectLink('a', 'b');
  expect(mockDecideLink).toHaveBeenCalledWith('a', 'b', false);
});

test('setLinkType forwards the pair and the type', async () => {
  mockSetLinkType.mockResolvedValue(undefined);
  await engine.setLinkType('a', 'b', 'Supports');
  expect(mockSetLinkType).toHaveBeenCalledWith('a', 'b', 'Supports');
});

test('exportDigests forwards the format and returns the file path', async () => {
  mockExport.mockResolvedValue('/sdcard/export/superdigest-export.md');
  await expect(engine.exportDigests(true)).resolves.toBe(
    '/sdcard/export/superdigest-export.md',
  );
  expect(mockExport).toHaveBeenCalledWith(true);
});

test('exportResearch returns the research document path', async () => {
  mockExportResearch.mockResolvedValue('/sdcard/export/superdigest-research.md');
  await expect(engine.exportResearch()).resolves.toBe(
    '/sdcard/export/superdigest-research.md',
  );
  expect(mockExportResearch).toHaveBeenCalled();
});

test('helpSeen and markHelpSeen forward the plugin dir to the native module', async () => {
  mockHelpSeen.mockResolvedValue(false);
  await expect(engine.helpSeen('/plugin/dir')).resolves.toBe(false);
  expect(mockHelpSeen).toHaveBeenCalledWith('/plugin/dir');
  mockMarkHelpSeen.mockResolvedValue(undefined);
  await engine.markHelpSeen('/plugin/dir');
  expect(mockMarkHelpSeen).toHaveBeenCalledWith('/plugin/dir');
});

test('onProgress subscribes to the progress event and returns an unsubscribe', () => {
  mockRemove.mockReturnValue(undefined);
  mockAddListener.mockReturnValue({remove: mockRemove});
  const listener = jest.fn();

  const off = engine.onProgress(listener);

  expect(mockAddListener).toHaveBeenCalledWith('SuperDigestProgress', listener);
  off();
  expect(mockRemove).toHaveBeenCalled();
});

test('onProgress reuses a single emitter across subscriptions', () => {
  mockAddListener.mockReturnValue({remove: mockRemove});

  engine.onProgress(jest.fn());
  engine.onProgress(jest.fn());

  // Both subscriptions go through the one lazily-built emitter.
  expect(mockAddListener).toHaveBeenCalledTimes(2);
});
