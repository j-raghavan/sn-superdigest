/**
 * SuperDigest asks for read, write and delete as it loads: each only when not
 * granted yet, a failed request counting as not granted, and true only when all
 * three are granted.
 */
const mockHasPermission = jest.fn();
const mockRequestPermission = jest.fn();

jest.mock('sn-plugin-lib', () => ({
  PluginManager: {
    hasPermission: (name: string) => mockHasPermission(name),
    requestPermission: (name: string) => mockRequestPermission(name),
  },
}));

import {
  FILE_DELETE,
  FILE_READ,
  FILE_WRITE,
  requestFileAccess,
} from '../src/infrastructure/filePermissions';

let warn: jest.SpyInstance;
beforeEach(() => {
  mockHasPermission.mockReset();
  mockRequestPermission.mockReset();
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

test('asks for read, write and delete in turn when none is granted, and is true when all are', async () => {
  mockHasPermission.mockResolvedValue(0);
  mockRequestPermission.mockResolvedValue(2);
  expect(await requestFileAccess()).toBe(true);
  expect(mockRequestPermission.mock.calls.map(([name]) => name)).toEqual([
    FILE_READ,
    FILE_WRITE,
    FILE_DELETE,
  ]);
  expect(warn).toHaveBeenCalledWith(
    '[SUPERDIGEST][PERM] plugin.permission.FILE:READ -> 2',
  );
});

test('keeps asking after a refusal and a throw, so later permissions are still requested', async () => {
  mockHasPermission.mockResolvedValue(0);
  mockRequestPermission.mockImplementation(async (name: string) => {
    if (name === FILE_READ) {
      return 0; // refused first
    }
    if (name === FILE_WRITE) {
      throw new Error('boom'); // throws in the middle
    }
    return 2; // DELETE granted last
  });
  expect(await requestFileAccess()).toBe(false);
  // The per-iteration try/catch must not short-circuit the loop: READ was
  // refused and WRITE threw, yet DELETE is still requested afterward.
  expect(mockRequestPermission.mock.calls.map(([name]) => name)).toEqual([
    FILE_READ,
    FILE_WRITE,
    FILE_DELETE,
  ]);
});

test('does not ask for what is already granted', async () => {
  mockHasPermission.mockResolvedValue(1);
  expect(await requestFileAccess()).toBe(true);
  expect(mockRequestPermission).not.toHaveBeenCalled();
});

test('is false when a permission is refused', async () => {
  mockHasPermission.mockResolvedValue(0);
  mockRequestPermission.mockImplementation(async (name: string) =>
    name === FILE_DELETE ? 0 : 2,
  );
  expect(await requestFileAccess()).toBe(false);
});

test('is false, and logs, when a request throws', async () => {
  mockHasPermission.mockResolvedValue(0);
  mockRequestPermission.mockImplementation(async (name: string) => {
    if (name === FILE_WRITE) {
      throw new Error('not declared');
    }
    return 2;
  });
  expect(await requestFileAccess()).toBe(false);
  expect(warn).toHaveBeenCalledWith(
    '[SUPERDIGEST][PERM] plugin.permission.FILE:WRITE failed: Error: not declared',
  );
});
