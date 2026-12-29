jest.mock('../src/native/engine', () => ({engine: {}}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import * as ReactNative from 'react-native';
import HelpOverlay from '../src/ui/HelpOverlay';

const mockClose = jest.fn();

// The screen and the slide the component is told about, so the fit can be
// checked on more than one device. Both are mutable so each test can set them.
const mockWindow = {width: 1920, height: 2560, scale: 1, fontScale: 1};
const mockAsset = {width: 1500, height: 1150};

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

function progress(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findByProps({testID: 'superdigest-help-progress'}).props
    .children.join('');
}

function has(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  return renderer.root.findAllByProps({testID}).length > 0;
}

function tap(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  return act(async () => {
    renderer.root.findByProps({testID}).props.onPress();
  });
}

test.each([
  ['Manta', 1920, 2560],
  ['Nomad', 1404, 1872],
])('sizes each slide to fit the %s screen', async (_name, w, h) => {
  mockWindow.width = w;
  mockWindow.height = h;
  const renderer = await render();
  const {width, height} = shownImage(renderer);
  expect(width).toBeGreaterThan(0);
  expect(width).toBeLessThanOrEqual(w);
  expect(height).toBeLessThanOrEqual(h);
  expect(Math.abs(width / height - mockAsset.width / mockAsset.height)).toBeLessThan(0.02);
});

test('steps forward and back through the carousel', async () => {
  const renderer = await render();
  // Starts on the first step, with no way back yet.
  expect(progress(renderer)).toBe('1 / 11');
  expect(has(renderer, 'superdigest-help-next')).toBe(true);
  expect(has(renderer, 'superdigest-help-done')).toBe(false);

  await tap(renderer, 'superdigest-help-next');
  expect(progress(renderer)).toBe('2 / 11');
  await tap(renderer, 'superdigest-help-back');
  expect(progress(renderer)).toBe('1 / 11');
});

test('the last step shows Got it, which closes it', async () => {
  const renderer = await render();
  for (let i = 0; i < 10; i++) {
    await tap(renderer, 'superdigest-help-next');
  }
  expect(progress(renderer)).toBe('11 / 11');
  expect(has(renderer, 'superdigest-help-next')).toBe(false);
  await tap(renderer, 'superdigest-help-done');
  expect(mockClose).toHaveBeenCalled();
});

test('tapping the scrim closes it from any step', async () => {
  const renderer = await render();
  await tap(renderer, 'superdigest-help-next');
  await tap(renderer, 'superdigest-help-scrim');
  expect(mockClose).toHaveBeenCalled();
});

test('Skip closes the tour and is hidden on the last step', async () => {
  const renderer = await render();
  // Skip is offered on the early steps and dismisses the whole tour.
  expect(has(renderer, 'superdigest-help-skip')).toBe(true);
  await tap(renderer, 'superdigest-help-skip');
  expect(mockClose).toHaveBeenCalled();

  // On the last step there is nothing left to skip, so only Got it remains.
  for (let i = 0; i < 10; i++) {
    await tap(renderer, 'superdigest-help-next');
  }
  expect(progress(renderer)).toBe('11 / 11');
  expect(has(renderer, 'superdigest-help-skip')).toBe(false);
});
