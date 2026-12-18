const mockGetStatus = jest.fn();
const mockImportBackup = jest.fn();
const mockAll = jest.fn();
const mockSearch = jest.fn();
const mockRelated = jest.fn();

jest.mock('react-native', () => ({
  NativeModules: {
    SuperDigestEngine: {
      getStatus: () => mockGetStatus(),
      importBackup: (path: string) => mockImportBackup(path),
      all: () => mockAll(),
      search: (query: string, limit: number) => mockSearch(query, limit),
      related: (id: string, limit: number) => mockRelated(id, limit),
      map: () => mockMap(),
      approveLink: (a: string, b: string) => mockApproveLink(a, b),
      rejectLink: (a: string, b: string) => mockRejectLink(a, b),
    },
  },
}));

const mockMap = jest.fn();
const mockApproveLink = jest.fn();
const mockRejectLink = jest.fn();

import {
  DEFAULT_RELATED_LIMIT,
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
  };
}

beforeEach(() => {
  [
    mockGetStatus,
    mockImportBackup,
    mockAll,
    mockSearch,
    mockRelated,
    mockMap,
    mockApproveLink,
    mockRejectLink,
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

test('approveLink forwards both ids to the native module', async () => {
  mockApproveLink.mockResolvedValue(undefined);
  await engine.approveLink('a', 'b');
  expect(mockApproveLink).toHaveBeenCalledWith('a', 'b');
});

test('rejectLink forwards both ids to the native module', async () => {
  mockRejectLink.mockResolvedValue(undefined);
  await engine.rejectLink('a', 'b');
  expect(mockRejectLink).toHaveBeenCalledWith('a', 'b');
});
