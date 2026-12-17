/**
 * Host test for the native DigestEngine shim. With the Kotlin module mocked, it
 * pins the JS side of the bridge contract: getStatus forwards to
 * NativeModules.SuperDigestEngine and returns the {version, digestCount} shape.
 * The Kotlin marshalling that produces those keys is verified on the device.
 */
const mockGetStatus = jest.fn();

jest.mock('react-native', () => ({
  NativeModules: {SuperDigestEngine: {getStatus: () => mockGetStatus()}},
}));

import {engine} from '../src/native/engine';

beforeEach(() => mockGetStatus.mockReset());

test('getStatus forwards to the native module and returns its status', async () => {
  mockGetStatus.mockResolvedValue({version: 1, digestCount: 0});
  await expect(engine.getStatus()).resolves.toEqual({version: 1, digestCount: 0});
  expect(mockGetStatus).toHaveBeenCalledTimes(1);
});
