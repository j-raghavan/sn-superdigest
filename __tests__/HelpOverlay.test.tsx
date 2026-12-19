jest.mock('../src/native/engine', () => ({engine: {}}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import * as ReactNative from 'react-native';
import HelpOverlay from '../src/ui/HelpOverlay';

const mockClose = jest.fn();

// The screen and the overview asset the component is told about, so the fit can
// be checked on more than one device. Both are mutable so each test can set the
// screen size.
const mockWindow = {width: 1920, height: 2560, scale: 1, fontScale: 1};
const mockAsset = {width: 2152, height: 1856};

beforeEach(() => {
  mockClose.mockReset();
  mockWindow.width = 1920;
  mockWindow.height = 2560;
  // useWindowDimensions reads Dimensions.get('window'); drive it from there.
  jest.spyOn(ReactNative.Dimensions, 'get').mockImplementation(() => mockWindow);
  jest
    .spyOn(ReactNative.Image, 'resolveAssetSource')
    .mockImplementation(() => mockAsset as ReturnType<typeof ReactNative.Image.resolveAssetSource>);
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function render() {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<HelpOverlay onClose={mockClose} />);
  });
  return renderer!;
}

function shownImage(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findByProps({testID: 'superdigest-help-image'}).props
    .style as {width: number; height: number};
}

function tap(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  return act(async () => {
    renderer.root.findByProps({testID}).props.onPress();
  });
}

test.each([
  ['Manta', 1920, 2560],
  ['Nomad', 1404, 1872],
])('sizes the overview to fit the %s screen', async (_name, w, h) => {
  mockWindow.width = w;
  mockWindow.height = h;
  const renderer = await render();
  const {width, height} = shownImage(renderer);
  // Fits inside the screen.
  expect(width).toBeGreaterThan(0);
  expect(width).toBeLessThanOrEqual(w);
  expect(height).toBeLessThanOrEqual(h);
  // Keeps the overview's own aspect ratio (no stretching).
  expect(Math.abs(width / height - mockAsset.width / mockAsset.height)).toBeLessThan(0.02);
});

test('a smaller screen gets a smaller overview', async () => {
  mockWindow.width = 1920;
  mockWindow.height = 2560;
  const big = shownImage(await render());
  mockWindow.width = 1404;
  mockWindow.height = 1872;
  const small = shownImage(await render());
  expect(small.width).toBeLessThan(big.width);
});

test('Got it closes it', async () => {
  const renderer = await render();
  await tap(renderer, 'superdigest-help-done');
  expect(mockClose).toHaveBeenCalled();
});

test('tapping the scrim closes it', async () => {
  const renderer = await render();
  await tap(renderer, 'superdigest-help-scrim');
  expect(mockClose).toHaveBeenCalled();
});
