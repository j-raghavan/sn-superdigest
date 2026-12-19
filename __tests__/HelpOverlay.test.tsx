jest.mock('../src/native/engine', () => ({engine: {}}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import HelpOverlay, {OVERVIEW_SIZE} from '../src/ui/HelpOverlay';

const mockClose = jest.fn();

beforeEach(() => {
  mockClose.mockReset();
});

async function render() {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<HelpOverlay onClose={mockClose} />);
  });
  return renderer!;
}

function tap(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  return act(async () => {
    renderer.root.findByProps({testID}).props.onPress();
  });
}

test('shows the illustrated overview, fitted to the screen', async () => {
  const renderer = await render();
  const image = renderer.root.findByProps({testID: 'superdigest-help-image'});
  // The image keeps the overview's aspect ratio and fits within the screen.
  const {width, height} = image.props.style;
  expect(width).toBeGreaterThan(0);
  expect(height).toBeGreaterThan(0);
  expect(Math.abs(width / height - OVERVIEW_SIZE.width / OVERVIEW_SIZE.height)).toBeLessThan(0.02);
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
