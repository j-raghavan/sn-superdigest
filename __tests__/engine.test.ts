const mockGetStatus = jest.fn();
const mockImportBackup = jest.fn();
const mockAll = jest.fn();
const mockSearch = jest.fn();

jest.mock('react-native', () => ({
  NativeModules: {
    SuperDigestEngine: {
      getStatus: () => mockGetStatus(),
      importBackup: () => mockImportBackup(),
      all: () => mockAll(),
      search: (query: string, limit: number) => mockSearch(query, limit),
    },
  },
}));

import {DEFAULT_SEARCH_LIMIT, engine} from '../src/native/engine';

beforeEach(() => {
  [mockGetStatus, mockImportBackup, mockAll, mockSearch].forEach(m =>
    m.mockReset(),
  );
});

test('getStatus forwards to the native module', async () => {
  mockGetStatus.mockResolvedValue({version: 1, digestCount: 0});
  await expect(engine.getStatus()).resolves.toEqual({version: 1, digestCount: 0});
});

test('importBackup forwards and returns the count', async () => {
  mockImportBackup.mockResolvedValue(3);
  await expect(engine.importBackup()).resolves.toBe(3);
});

test('all forwards to the native module', async () => {
  mockAll.mockResolvedValue([]);
  await expect(engine.all()).resolves.toEqual([]);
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
