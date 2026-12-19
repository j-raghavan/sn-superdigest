const mockSelectFile = jest.fn();
const mockOpenFile = jest.fn();

jest.mock('sn-plugin-lib', () => ({
  RattaFileSelector: {selectFile: (opts: unknown) => mockSelectFile(opts)},
  PluginFileAPI: {openFile: (path: string, page: number) => mockOpenFile(path, page)},
}));

import {openSource, pickBackup} from '../src/native/host';
import {makeDigest} from './helpers/render';

beforeEach(() => {
  mockSelectFile.mockReset();
  mockOpenFile.mockReset();
});

test('pickBackup returns the chosen .snbak path', async () => {
  mockSelectFile.mockResolvedValue(['/storage/emulated/0/EXPORT/My Digest.snbak']);
  await expect(pickBackup()).resolves.toBe(
    '/storage/emulated/0/EXPORT/My Digest.snbak',
  );
  expect(mockSelectFile).toHaveBeenCalledWith(
    expect.objectContaining({suffixList: ['snbak']}),
  );
});

test('pickBackup returns null when the picker is cancelled', async () => {
  mockSelectFile.mockResolvedValue([]);
  await expect(pickBackup()).resolves.toBeNull();
});

test('pickBackup returns null when the picker gives nothing', async () => {
  mockSelectFile.mockResolvedValue(null);
  await expect(pickBackup()).resolves.toBeNull();
});

test('openSource opens the document at its page', async () => {
  mockOpenFile.mockResolvedValue(true);
  const digest = makeDigest({id: '1', documentName: 'Book', page: '17'});
  await expect(openSource(digest)).resolves.toBe(true);
  expect(mockOpenFile).toHaveBeenCalledWith('Source/Book', 17);
});

test('openSource opens at the last page when the digest has none', async () => {
  mockOpenFile.mockResolvedValue({success: true});
  const digest = makeDigest({id: '1', documentName: 'Book', page: null});
  await expect(openSource(digest)).resolves.toBe(true);
  expect(mockOpenFile).toHaveBeenCalledWith('Source/Book', -1);
});

test('openSource opens at the last page when the page is not a number', async () => {
  mockOpenFile.mockResolvedValue(true);
  const digest = makeDigest({id: '1', documentName: 'Book', page: 'cover'});
  await expect(openSource(digest)).resolves.toBe(true);
  expect(mockOpenFile).toHaveBeenCalledWith('Source/Book', -1);
});

test('openSource opens at the last page when the page is blank', async () => {
  mockOpenFile.mockResolvedValue(true);
  const digest = makeDigest({id: '1', documentName: 'Book', page: '  '});
  await expect(openSource(digest)).resolves.toBe(true);
  expect(mockOpenFile).toHaveBeenCalledWith('Source/Book', -1);
});

test('openSource reports failure from the host', async () => {
  mockOpenFile.mockResolvedValue({success: false});
  await expect(openSource(makeDigest({id: '1'}))).resolves.toBe(false);
});

test('openSource does nothing without a source path', async () => {
  const digest = makeDigest({id: '1'});
  digest.provenance.path = '';
  await expect(openSource(digest)).resolves.toBe(false);
  expect(mockOpenFile).not.toHaveBeenCalled();
});
