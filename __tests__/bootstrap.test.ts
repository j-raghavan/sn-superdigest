/**
 * Tests for the JS-side bootstrap in index.js. Pins:
 *   1. AppRegistry registers App under the app.json name.
 *   2. PluginManager.init runs.
 *   3. The NOTE/DOC sidebar button is registered (id 600, full-screen UI).
 *   4. File access (read, write, delete) is asked for as the plugin loads.
 *
 * App is mocked: this file is about host registration, not rendering
 * (HomeScreen has its own test via App).
 */
const mockRegisterComponent = jest.fn();
const mockInit = jest.fn();
const mockRegisterButton = jest.fn();
const mockHasPermission = jest.fn().mockResolvedValue(0);
const mockRequestPermission = jest.fn().mockResolvedValue(2);

jest.mock('react-native', () => ({
  AppRegistry: {
    registerComponent: (...args: unknown[]) => mockRegisterComponent(...args),
  },
  Image: {resolveAssetSource: () => ({uri: 'file:///icon.png'})},
}));

jest.mock('sn-plugin-lib', () => ({
  PluginManager: {
    init: () => mockInit(),
    registerButton: (...args: unknown[]) => mockRegisterButton(...args),
    hasPermission: (name: string) => mockHasPermission(name),
    requestPermission: (name: string) => mockRequestPermission(name),
  },
}));

jest.mock('../App', () => ({__esModule: true, default: () => null}));

let warn: jest.SpyInstance;

beforeAll(async () => {
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  require('../index');
  // The file-permission request runs asynchronously.
  await new Promise(resolve => setImmediate(resolve));
});

afterAll(() => {
  warn.mockRestore();
});

test('registers the app component under the app.json name', () => {
  expect(mockRegisterComponent).toHaveBeenCalledWith(
    'SuperDigest',
    expect.any(Function),
  );
});

test('the registered component factory returns the App component', () => {
  const factory = mockRegisterComponent.mock.calls[0][1] as () => unknown;
  expect(factory()).toBe(require('../App').default);
});

test('initialises the plugin manager', () => {
  expect(mockInit).toHaveBeenCalledTimes(1);
});

test('registers the sidebar button on NOTE and DOC as a full-screen entry point', () => {
  expect(mockRegisterButton).toHaveBeenCalledWith(1, ['NOTE', 'DOC'], {
    id: 600,
    name: 'SuperDigest',
    icon: 'file:///icon.png',
    showType: 1,
    // regionType 3 (fullscreen, won't dismiss) is what makes the entry open a
    // view; without it the host defaults to 0 (no show).
    regionType: 3,
  });
});

test('asks for read, write and delete access as the plugin loads', () => {
  expect(mockRequestPermission.mock.calls.map(([name]) => name)).toEqual([
    'plugin.permission.FILE:READ',
    'plugin.permission.FILE:WRITE',
    'plugin.permission.FILE:DELETE',
  ]);
});
